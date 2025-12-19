import express, { type Request, Response, NextFunction } from "express";
import cors from "cors";
import { createServer } from "http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { db } from "./db";
import path from "path";
import { fileURLToPath } from "url";

import {
  accounts,
  workspaces,
  users,
  userWorkspaces,
  contacts,
  conversations,
  messages,
  tasks,
  forms,
  workflows,
  workflowRuns,
  knowledgeSources,
  campaigns,
  contactLists,
  departments,
  teams,
  userDepartments,
  userTeams,
  invitations,
  activityLog,
  passwordResetTokens,
  formSubmissions,
  contactListMembers,
  campaignResults,
  campaignSteps,
} from "../shared/schema";
import crypto from "crypto";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { eq, desc, and, inArray, sql } from "drizzle-orm";
import { elevenlabsService } from "./services/elevenlabs";
import { tavusService } from "./services/tavus";
import { ragService } from "./services/rag";
import { workflowExecutor } from "./services/workflowExecutor";
import { webScraperService } from "./services/webScraper";

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

const app = express();
const httpServer = createServer(app);

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error("FATAL: JWT_SECRET environment variable is required");
  process.exit(1);
}

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const TAVUS_API_KEY = process.env.TAVUS_API_KEY;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!ELEVENLABS_API_KEY) {
  console.warn(
    "WARNING: ELEVENLABS_API_KEY not configured - voice features will be disabled",
  );
}

if (!TAVUS_API_KEY) {
  console.warn(
    "WARNING: TAVUS_API_KEY not configured - avatar features will be disabled",
  );
}

if (!OPENAI_API_KEY) {
  console.warn(
    "WARNING: OPENAI_API_KEY not configured - RAG and AI features will be disabled",
  );
}

const io = new Server(httpServer, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

app.use(cors());
app.use("/api/voice/stt", express.raw({ type: "audio/webm", limit: "10mb" }));
app.use(express.json());
const distPath = path.join(__dirname, "..", "client", "dist"); // Adjust if server/ is nested differently

// Serve static files from the Vite build
app.use(express.static(distPath));

interface AuthUser {
  id: string;
  email: string;
  role: string;
  accountId: string;
}

interface AuthRequest extends Request {
  user?: AuthUser;
}

const authenticateToken = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ error: "Access token required" });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthUser;
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({ error: "Invalid or expired token" });
  }
};

async function verifyWorkspaceAccess(
  userId: string,
  workspaceId: string,
): Promise<boolean> {
  const membership = await db
    .select()
    .from(userWorkspaces)
    .where(
      and(
        eq(userWorkspaces.userId, userId),
        eq(userWorkspaces.workspaceId, workspaceId),
      ),
    )
    .limit(1);
  return membership.length > 0;
}

async function getUserWorkspaceIds(userId: string): Promise<string[]> {
  const memberships = await db
    .select({ workspaceId: userWorkspaces.workspaceId })
    .from(userWorkspaces)
    .where(eq(userWorkspaces.userId, userId));
  return memberships.map((m) => m.workspaceId);
}

const requireWorkspaceAccess = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  const { workspaceId } = req.params;
  if (!workspaceId) {
    return res.status(400).json({ error: "Workspace ID required" });
  }

  const hasAccess = await verifyWorkspaceAccess(req.user!.id, workspaceId);
  if (!hasAccess) {
    return res.status(403).json({ error: "Access denied to this workspace" });
  }

  next();
};

app.post("/api/auth/register", async (req: Request, res: Response) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const existingUser = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existingUser.length > 0) {
      return res.status(400).json({ error: "User already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [account] = await db
      .insert(accounts)
      .values({
        name: name ? `${name}'s Organization` : "My Organization",
        themeConfig: { primaryColor: "#2563eb", sidebarBg: "#0f172a" },
      })
      .returning();

    const [workspace] = await db
      .insert(workspaces)
      .values({
        accountId: account.id,
        name: "Default Workspace",
      })
      .returning();

    const [user] = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        name,
        role: "admin",
        accountId: account.id,
        accountRole: "owner",
      })
      .returning();

    await db.insert(userWorkspaces).values({
      userId: user.id,
      workspaceId: workspace.id,
      role: "admin",
    });

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        accountId: account.id,
      },
      JWT_SECRET,
      { expiresIn: "7d" },
    );

    res.status(201).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      account: { id: account.id, name: account.name },
      workspace: { id: workspace.id, name: workspace.name },
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ error: "Registration failed" });
  }
});

app.post("/api/auth/login", async (req: Request, res: Response) => {
  try {
    const { email, password, twoFactorCode } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // Check if 2FA is enabled
    if (user.twoFactorEnabled && user.twoFactorSecret) {
      if (!twoFactorCode) {
        // Return special response indicating 2FA is required
        return res.status(200).json({
          requiresTwoFactor: true,
          message: "Two-factor authentication code required",
        });
      }

      // Verify the 2FA code
      const isValidCode = authenticator.verify({
        token: twoFactorCode,
        secret: user.twoFactorSecret,
      });

      // Check backup codes if TOTP fails
      if (!isValidCode) {
        const backupCodes = user.twoFactorBackupCodes || [];
        const backupIndex = backupCodes.indexOf(twoFactorCode);

        if (backupIndex === -1) {
          return res
            .status(401)
            .json({ error: "Invalid two-factor authentication code" });
        }

        // Remove used backup code
        const updatedBackupCodes = backupCodes.filter(
          (_, i) => i !== backupIndex,
        );
        await db
          .update(users)
          .set({ twoFactorBackupCodes: updatedBackupCodes })
          .where(eq(users.id, user.id));
      }
    }

    const [account] = user.accountId
      ? await db
          .select()
          .from(accounts)
          .where(eq(accounts.id, user.accountId))
          .limit(1)
      : [null];

    const workspaceIds = await getUserWorkspaceIds(user.id);
    const userWorkspacesList =
      workspaceIds.length > 0
        ? await db
            .select()
            .from(workspaces)
            .where(inArray(workspaces.id, workspaceIds))
        : [];

    // Update last login
    await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, user.id));

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        accountId: user.accountId,
      },
      JWT_SECRET,
      { expiresIn: "7d" },
    );

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        twoFactorEnabled: user.twoFactorEnabled,
      },
      account,
      workspaces: userWorkspacesList,
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Login failed" });
  }
});

app.get(
  "/api/auth/me",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const [account] = user.accountId
        ? await db
            .select()
            .from(accounts)
            .where(eq(accounts.id, user.accountId))
            .limit(1)
        : [null];

      const workspaceIds = await getUserWorkspaceIds(user.id);
      const userWorkspacesList =
        workspaceIds.length > 0
          ? await db
              .select()
              .from(workspaces)
              .where(inArray(workspaces.id, workspaceIds))
          : [];

      res.json({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
        account,
        workspaces: userWorkspacesList,
      });
    } catch (error) {
      console.error("Auth check error:", error);
      res.status(500).json({ error: "Auth check failed" });
    }
  },
);

app.post(
  "/api/auth/change-password",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { currentPassword, newPassword } = req.body;

      if (!currentPassword || !newPassword) {
        return res
          .status(400)
          .json({ error: "Current password and new password are required" });
      }

      if (newPassword.length < 8) {
        return res
          .status(400)
          .json({ error: "New password must be at least 8 characters" });
      }

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!user || !user.passwordHash) {
        return res.status(404).json({ error: "User not found" });
      }

      const validPassword = await bcrypt.compare(
        currentPassword,
        user.passwordHash,
      );
      if (!validPassword) {
        return res.status(401).json({ error: "Current password is incorrect" });
      }

      const newPasswordHash = await bcrypt.hash(newPassword, 12);

      await db
        .update(users)
        .set({ passwordHash: newPasswordHash })
        .where(eq(users.id, req.user!.id));

      res.json({ message: "Password changed successfully" });
    } catch (error) {
      console.error("Change password error:", error);
      res.status(500).json({ error: "Failed to change password" });
    }
  },
);

app.post("/api/auth/forgot-password", async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    res.json({
      message:
        "If an account with that email exists, we have sent a password reset link.",
    });

    if (!user) {
      return;
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await db.insert(passwordResetTokens).values({
      userId: user.id,
      token,
      expiresAt,
    });

    console.log(
      `Password reset requested for ${email}. Token: ${token} (In production, this would be sent via email)`,
    );
  } catch (error) {
    console.error("Forgot password error:", error);
    res.status(500).json({ error: "Failed to process request" });
  }
});

app.post("/api/auth/reset-password", async (req: Request, res: Response) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res
        .status(400)
        .json({ error: "Token and new password are required" });
    }

    if (newPassword.length < 8) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters" });
    }

    const [resetToken] = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.token, token))
      .limit(1);

    if (!resetToken) {
      return res.status(400).json({ error: "Invalid or expired reset token" });
    }

    if (resetToken.usedAt) {
      return res
        .status(400)
        .json({ error: "This reset link has already been used" });
    }

    if (new Date() > resetToken.expiresAt) {
      return res.status(400).json({ error: "This reset link has expired" });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await db
      .update(users)
      .set({ passwordHash })
      .where(eq(users.id, resetToken.userId));

    await db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.userId, resetToken.userId));

    res.json({
      message:
        "Password has been reset successfully. You can now log in with your new password.",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    res.status(500).json({ error: "Failed to reset password" });
  }
});

app.get(
  "/api/auth/verify-reset-token/:token",
  async (req: Request, res: Response) => {
    try {
      const { token } = req.params;

      const [resetToken] = await db
        .select()
        .from(passwordResetTokens)
        .where(eq(passwordResetTokens.token, token))
        .limit(1);

      if (
        !resetToken ||
        resetToken.usedAt ||
        new Date() > resetToken.expiresAt
      ) {
        return res
          .status(400)
          .json({ valid: false, error: "Invalid or expired reset token" });
      }

      res.json({ valid: true });
    } catch (error) {
      console.error("Verify reset token error:", error);
      res.status(500).json({ valid: false, error: "Failed to verify token" });
    }
  },
);

// Two-Factor Authentication endpoints
app.get(
  "/api/auth/2fa/status",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const [user] = await db
        .select({
          twoFactorEnabled: users.twoFactorEnabled,
        })
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      res.json({ enabled: user.twoFactorEnabled || false });
    } catch (error) {
      console.error("2FA status error:", error);
      res.status(500).json({ error: "Failed to get 2FA status" });
    }
  },
);

app.post(
  "/api/auth/2fa/setup",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (user.twoFactorEnabled) {
        return res
          .status(400)
          .json({ error: "Two-factor authentication is already enabled" });
      }

      // Generate a new secret
      const secret = authenticator.generateSecret();

      // Store the secret temporarily (not enabled yet)
      await db
        .update(users)
        .set({ twoFactorSecret: secret })
        .where(eq(users.id, req.user!.id));

      // Generate the otpauth URL for QR code
      const otpauthUrl = authenticator.keyuri(user.email, "Lucidis", secret);

      // Generate QR code as data URL
      const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

      res.json({
        secret,
        qrCode: qrCodeDataUrl,
        message:
          "Scan the QR code with your authenticator app, then verify with a code",
      });
    } catch (error) {
      console.error("2FA setup error:", error);
      res
        .status(500)
        .json({ error: "Failed to setup two-factor authentication" });
    }
  },
);

app.post(
  "/api/auth/2fa/verify",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { code } = req.body;

      if (!code || code.length !== 6) {
        return res
          .status(400)
          .json({ error: "Please enter a valid 6-digit code" });
      }

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (!user.twoFactorSecret) {
        return res
          .status(400)
          .json({ error: "Two-factor authentication has not been set up" });
      }

      if (user.twoFactorEnabled) {
        return res
          .status(400)
          .json({ error: "Two-factor authentication is already enabled" });
      }

      // Verify the code
      const isValid = authenticator.verify({
        token: code,
        secret: user.twoFactorSecret,
      });

      if (!isValid) {
        return res
          .status(400)
          .json({ error: "Invalid verification code. Please try again." });
      }

      // Generate backup codes
      const backupCodes: string[] = [];
      for (let i = 0; i < 10; i++) {
        backupCodes.push(crypto.randomBytes(4).toString("hex").toUpperCase());
      }

      // Enable 2FA
      await db
        .update(users)
        .set({
          twoFactorEnabled: true,
          twoFactorBackupCodes: backupCodes,
        })
        .where(eq(users.id, req.user!.id));

      res.json({
        success: true,
        message: "Two-factor authentication has been enabled",
        backupCodes,
      });
    } catch (error) {
      console.error("2FA verify error:", error);
      res
        .status(500)
        .json({ error: "Failed to verify two-factor authentication" });
    }
  },
);

app.post(
  "/api/auth/2fa/disable",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { password, code } = req.body;

      if (!password) {
        return res
          .status(400)
          .json({ error: "Password is required to disable 2FA" });
      }

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);

      if (!user || !user.passwordHash) {
        return res.status(404).json({ error: "User not found" });
      }

      // Verify password
      const validPassword = await bcrypt.compare(password, user.passwordHash);
      if (!validPassword) {
        return res.status(401).json({ error: "Invalid password" });
      }

      if (!user.twoFactorEnabled) {
        return res
          .status(400)
          .json({ error: "Two-factor authentication is not enabled" });
      }

      // Verify 2FA code if provided (optional but recommended)
      if (code && user.twoFactorSecret) {
        const isValid = authenticator.verify({
          token: code,
          secret: user.twoFactorSecret,
        });
        if (!isValid) {
          // Check backup codes
          const backupCodes = user.twoFactorBackupCodes || [];
          if (!backupCodes.includes(code)) {
            return res.status(400).json({ error: "Invalid verification code" });
          }
        }
      }

      // Disable 2FA
      await db
        .update(users)
        .set({
          twoFactorEnabled: false,
          twoFactorSecret: null,
          twoFactorBackupCodes: null,
        })
        .where(eq(users.id, req.user!.id));

      res.json({
        success: true,
        message: "Two-factor authentication has been disabled",
      });
    } catch (error) {
      console.error("2FA disable error:", error);
      res
        .status(500)
        .json({ error: "Failed to disable two-factor authentication" });
    }
  },
);

app.get(
  "/api/auth/2fa/backup-codes",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const [user] = await db
        .select({
          twoFactorEnabled: users.twoFactorEnabled,
          twoFactorBackupCodes: users.twoFactorBackupCodes,
        })
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (!user.twoFactorEnabled) {
        return res
          .status(400)
          .json({ error: "Two-factor authentication is not enabled" });
      }

      res.json({
        backupCodes: user.twoFactorBackupCodes || [],
        remainingCount: (user.twoFactorBackupCodes || []).length,
      });
    } catch (error) {
      console.error("Get backup codes error:", error);
      res.status(500).json({ error: "Failed to get backup codes" });
    }
  },
);

app.post(
  "/api/auth/2fa/regenerate-backup-codes",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { password } = req.body;

      if (!password) {
        return res.status(400).json({ error: "Password is required" });
      }

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);

      if (!user || !user.passwordHash) {
        return res.status(404).json({ error: "User not found" });
      }

      const validPassword = await bcrypt.compare(password, user.passwordHash);
      if (!validPassword) {
        return res.status(401).json({ error: "Invalid password" });
      }

      if (!user.twoFactorEnabled) {
        return res
          .status(400)
          .json({ error: "Two-factor authentication is not enabled" });
      }

      // Generate new backup codes
      const backupCodes: string[] = [];
      for (let i = 0; i < 10; i++) {
        backupCodes.push(crypto.randomBytes(4).toString("hex").toUpperCase());
      }

      await db
        .update(users)
        .set({ twoFactorBackupCodes: backupCodes })
        .where(eq(users.id, req.user!.id));

      res.json({
        success: true,
        message: "Backup codes have been regenerated",
        backupCodes,
      });
    } catch (error) {
      console.error("Regenerate backup codes error:", error);
      res.status(500).json({ error: "Failed to regenerate backup codes" });
    }
  },
);

app.get(
  "/api/user/settings",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const [user] = await db
        .select({ settings: users.settings })
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);

      res.json(
        user?.settings || {
          timezone: "America/New_York",
          dateFormat: "MM/DD/YYYY",
          notifications: {
            emailNewMessages: true,
            dailyDigest: true,
            smsUrgent: false,
          },
        },
      );
    } catch (error) {
      console.error("Get user settings error:", error);
      res.status(500).json({ error: "Failed to fetch settings" });
    }
  },
);

app.patch(
  "/api/user/settings",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { timezone, dateFormat, notifications } = req.body;

      const allowedTimezones = [
        "America/New_York",
        "America/Chicago",
        "America/Denver",
        "America/Los_Angeles",
        "UTC",
      ];
      const allowedDateFormats = ["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"];

      if (timezone !== undefined && !allowedTimezones.includes(timezone)) {
        return res.status(400).json({ error: "Invalid timezone" });
      }

      if (
        dateFormat !== undefined &&
        !allowedDateFormats.includes(dateFormat)
      ) {
        return res.status(400).json({ error: "Invalid date format" });
      }

      if (notifications !== undefined) {
        if (typeof notifications !== "object" || notifications === null) {
          return res
            .status(400)
            .json({ error: "Invalid notifications format" });
        }
        const allowedNotificationKeys = [
          "emailNewMessages",
          "dailyDigest",
          "smsUrgent",
        ];
        for (const key of Object.keys(notifications)) {
          if (
            !allowedNotificationKeys.includes(key) ||
            typeof notifications[key] !== "boolean"
          ) {
            return res
              .status(400)
              .json({ error: "Invalid notification setting" });
          }
        }
      }

      const [user] = await db
        .select({ settings: users.settings })
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);

      const currentSettings = (user?.settings as Record<string, unknown>) || {};
      const updatedSettings = {
        ...currentSettings,
        ...(timezone !== undefined && { timezone }),
        ...(dateFormat !== undefined && { dateFormat }),
        ...(notifications !== undefined && {
          notifications: {
            ...((currentSettings.notifications as Record<string, boolean>) ||
              {}),
            ...notifications,
          },
        }),
      };

      await db
        .update(users)
        .set({ settings: updatedSettings })
        .where(eq(users.id, req.user!.id));

      res.json({
        message: "Settings updated successfully",
        settings: updatedSettings,
      });
    } catch (error) {
      console.error("Update user settings error:", error);
      res.status(500).json({ error: "Failed to update settings" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/contacts",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const result = await db
        .select()
        .from(contacts)
        .where(eq(contacts.workspaceId, workspaceId))
        .orderBy(desc(contacts.createdAt));
      res.json(result);
    } catch (error) {
      console.error("Get contacts error:", error);
      res.status(500).json({ error: "Failed to fetch contacts" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/contacts",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const [contact] = await db
        .insert(contacts)
        .values({
          ...req.body,
          workspaceId,
        })
        .returning();

      io.to(`workspace:${workspaceId}`).emit("contact_created", contact);

      res.status(201).json(contact);
    } catch (error) {
      console.error("Create contact error:", error);
      res.status(500).json({ error: "Failed to create contact" });
    }
  },
);

app.patch(
  "/api/contacts/:contactId",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { contactId } = req.params;
      const { name, email, phone, sentimentScore, customFields } = req.body;

      const [existingContact] = await db
        .select()
        .from(contacts)
        .where(eq(contacts.id, contactId))
        .limit(1);
      if (!existingContact) {
        return res.status(404).json({ error: "Contact not found" });
      }

      const hasAccess = await verifyWorkspaceAccess(
        req.user!.id,
        existingContact.workspaceId,
      );
      if (!hasAccess) {
        return res.status(403).json({ error: "Access denied" });
      }

      const safeUpdates: Record<string, unknown> = {};
      if (name !== undefined) safeUpdates.name = name;
      if (email !== undefined) safeUpdates.email = email;
      if (phone !== undefined) safeUpdates.phone = phone;
      if (sentimentScore !== undefined)
        safeUpdates.sentimentScore = sentimentScore;
      if (customFields !== undefined) safeUpdates.customFields = customFields;

      const [contact] = await db
        .update(contacts)
        .set(safeUpdates)
        .where(eq(contacts.id, contactId))
        .returning();

      io.to(`workspace:${existingContact.workspaceId}`).emit(
        "contact_updated",
        contact,
      );

      res.json(contact);
    } catch (error) {
      console.error("Update contact error:", error);
      res.status(500).json({ error: "Failed to update contact" });
    }
  },
);

app.delete(
  "/api/contacts/:contactId",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { contactId } = req.params;

      const [existingContact] = await db
        .select()
        .from(contacts)
        .where(eq(contacts.id, contactId))
        .limit(1);
      if (!existingContact) {
        return res.status(404).json({ error: "Contact not found" });
      }

      const hasAccess = await verifyWorkspaceAccess(
        req.user!.id,
        existingContact.workspaceId,
      );
      if (!hasAccess) {
        return res.status(403).json({ error: "Access denied" });
      }

      await db.delete(contacts).where(eq(contacts.id, contactId));

      io.to(`workspace:${existingContact.workspaceId}`).emit(
        "contact_deleted",
        { id: contactId },
      );

      res.json({ success: true });
    } catch (error) {
      console.error("Delete contact error:", error);
      res.status(500).json({ error: "Failed to delete contact" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/contacts/search",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const { q } = req.query;

      const allContacts = await db
        .select()
        .from(contacts)
        .where(eq(contacts.workspaceId, workspaceId));

      if (!q) {
        return res.json(allContacts);
      }

      const searchTerm = String(q).toLowerCase();
      const filtered = allContacts.filter(
        (c) =>
          c.name?.toLowerCase().includes(searchTerm) ||
          c.email?.toLowerCase().includes(searchTerm) ||
          c.phone?.includes(searchTerm),
      );

      res.json(filtered);
    } catch (error) {
      console.error("Search contacts error:", error);
      res.status(500).json({ error: "Failed to search contacts" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/conversations",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const { channel, status } = req.query;

      let query = db
        .select()
        .from(conversations)
        .where(eq(conversations.workspaceId, workspaceId));

      const result = await query.orderBy(desc(conversations.lastMessageAt));

      let filtered = result;
      if (channel && channel !== "all") {
        filtered = filtered.filter((c) => c.channel === channel);
      }
      if (status) {
        filtered = filtered.filter((c) => c.status === status);
      }

      res.json(filtered);
    } catch (error) {
      console.error("Get conversations error:", error);
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/conversations",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const { contactId, channel, subject } = req.body;

      const [conversation] = await db
        .insert(conversations)
        .values({
          workspaceId,
          contactId,
          channel: channel || "chat",
          subject: subject || "New Conversation",
          status: "open",
        })
        .returning();

      io.to(`workspace:${workspaceId}`).emit(
        "conversation_created",
        conversation,
      );

      res.status(201).json(conversation);
    } catch (error) {
      console.error("Create conversation error:", error);
      res.status(500).json({ error: "Failed to create conversation" });
    }
  },
);

app.patch(
  "/api/conversations/:conversationId",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { conversationId } = req.params;
      const { status, assignedUserId, subject } = req.body;

      const [conv] = await db
        .select()
        .from(conversations)
        .where(eq(conversations.id, conversationId))
        .limit(1);
      if (!conv) {
        return res.status(404).json({ error: "Conversation not found" });
      }

      const hasAccess = await verifyWorkspaceAccess(
        req.user!.id,
        conv.workspaceId,
      );
      if (!hasAccess) {
        return res.status(403).json({ error: "Access denied" });
      }

      const safeUpdates: Record<string, unknown> = {};
      if (status !== undefined) safeUpdates.status = status;
      if (assignedUserId !== undefined)
        safeUpdates.assignedUserId = assignedUserId;
      if (subject !== undefined) safeUpdates.subject = subject;

      const [updated] = await db
        .update(conversations)
        .set(safeUpdates)
        .where(eq(conversations.id, conversationId))
        .returning();

      io.to(`workspace:${conv.workspaceId}`).emit(
        "conversation_updated",
        updated,
      );

      res.json(updated);
    } catch (error) {
      console.error("Update conversation error:", error);
      res.status(500).json({ error: "Failed to update conversation" });
    }
  },
);

app.get(
  "/api/conversations/:conversationId/messages",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { conversationId } = req.params;

      const [conv] = await db
        .select()
        .from(conversations)
        .where(eq(conversations.id, conversationId))
        .limit(1);
      if (!conv) {
        return res.status(404).json({ error: "Conversation not found" });
      }

      const hasAccess = await verifyWorkspaceAccess(
        req.user!.id,
        conv.workspaceId,
      );
      if (!hasAccess) {
        return res.status(403).json({ error: "Access denied" });
      }

      const result = await db
        .select()
        .from(messages)
        .where(eq(messages.conversationId, conversationId))
        .orderBy(messages.createdAt);
      res.json(result);
    } catch (error) {
      console.error("Get messages error:", error);
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  },
);

app.post(
  "/api/conversations/:conversationId/messages",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { conversationId } = req.params;
      const { content, senderType } = req.body;

      const [conv] = await db
        .select()
        .from(conversations)
        .where(eq(conversations.id, conversationId))
        .limit(1);
      if (!conv) {
        return res.status(404).json({ error: "Conversation not found" });
      }

      const hasAccess = await verifyWorkspaceAccess(
        req.user!.id,
        conv.workspaceId,
      );
      if (!hasAccess) {
        return res.status(403).json({ error: "Access denied" });
      }

      const [message] = await db
        .insert(messages)
        .values({
          conversationId,
          content,
          senderType: senderType || "agent",
          senderId: req.user!.id,
        })
        .returning();

      await db
        .update(conversations)
        .set({ lastMessageAt: new Date() })
        .where(eq(conversations.id, conversationId));

      io.to(`workspace:${conv.workspaceId}`).emit("new_message", message);

      if (senderType === "contact" || senderType === "customer") {
        workflowExecutor
          .triggerByEvent(conv.workspaceId, "message_received", {
            conversationId: conv.id,
            contactId: conv.contactId,
            message: content,
            channel: conv.channel,
            messageId: message.id,
          })
          .catch((err) =>
            console.error("Message workflow trigger error:", err),
          );
      }

      res.status(201).json(message);
    } catch (error) {
      console.error("Send message error:", error);
      res.status(500).json({ error: "Failed to send message" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/tasks",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const result = await db
        .select()
        .from(tasks)
        .where(eq(tasks.workspaceId, workspaceId))
        .orderBy(desc(tasks.createdAt));
      res.json(result);
    } catch (error) {
      console.error("Get tasks error:", error);
      res.status(500).json({ error: "Failed to fetch tasks" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/tasks",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const [task] = await db
        .insert(tasks)
        .values({
          ...req.body,
          workspaceId,
        })
        .returning();
      res.status(201).json(task);
    } catch (error) {
      console.error("Create task error:", error);
      res.status(500).json({ error: "Failed to create task" });
    }
  },
);

app.patch(
  "/api/tasks/:taskId",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { taskId } = req.params;

      const [existingTask] = await db
        .select()
        .from(tasks)
        .where(eq(tasks.id, taskId))
        .limit(1);
      if (!existingTask) {
        return res.status(404).json({ error: "Task not found" });
      }

      const hasAccess = await verifyWorkspaceAccess(
        req.user!.id,
        existingTask.workspaceId,
      );
      if (!hasAccess) {
        return res.status(403).json({ error: "Access denied" });
      }

      const [task] = await db
        .update(tasks)
        .set(req.body)
        .where(eq(tasks.id, taskId))
        .returning();
      res.json(task);
    } catch (error) {
      console.error("Update task error:", error);
      res.status(500).json({ error: "Failed to update task" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/forms",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const result = await db
        .select()
        .from(forms)
        .where(eq(forms.workspaceId, workspaceId))
        .orderBy(desc(forms.createdAt));
      res.json(result);
    } catch (error) {
      console.error("Get forms error:", error);
      res.status(500).json({ error: "Failed to fetch forms" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/forms",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const {
        name,
        description,
        schema: formSchema,
        settings,
        status,
      } = req.body;

      const slug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") +
        "-" +
        Date.now().toString(36);

      const [form] = await db
        .insert(forms)
        .values({
          workspaceId,
          name,
          slug,
          description,
          schema: formSchema,
          settings,
          status: status || "draft",
        })
        .returning();
      res.status(201).json(form);
    } catch (error) {
      console.error("Create form error:", error);
      res.status(500).json({ error: "Failed to create form" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/forms/:formId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { formId } = req.params;
      const [form] = await db
        .select()
        .from(forms)
        .where(eq(forms.id, formId))
        .limit(1);
      if (!form) {
        return res.status(404).json({ error: "Form not found" });
      }
      res.json(form);
    } catch (error) {
      console.error("Get form error:", error);
      res.status(500).json({ error: "Failed to fetch form" });
    }
  },
);

app.patch(
  "/api/workspaces/:workspaceId/forms/:formId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { formId } = req.params;
      const {
        name,
        description,
        schema: formSchema,
        settings,
        status,
      } = req.body;

      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (formSchema !== undefined) updateData.schema = formSchema;
      if (settings !== undefined) updateData.settings = settings;
      if (status !== undefined) updateData.status = status;

      const [form] = await db
        .update(forms)
        .set(updateData)
        .where(eq(forms.id, formId))
        .returning();

      if (!form) {
        return res.status(404).json({ error: "Form not found" });
      }
      res.json(form);
    } catch (error) {
      console.error("Update form error:", error);
      res.status(500).json({ error: "Failed to update form" });
    }
  },
);

app.delete(
  "/api/workspaces/:workspaceId/forms/:formId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { formId } = req.params;

      await db
        .delete(formSubmissions)
        .where(eq(formSubmissions.formId, formId));

      const [form] = await db
        .delete(forms)
        .where(eq(forms.id, formId))
        .returning();
      if (!form) {
        return res.status(404).json({ error: "Form not found" });
      }
      res.json({ message: "Form deleted successfully" });
    } catch (error) {
      console.error("Delete form error:", error);
      res.status(500).json({ error: "Failed to delete form" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/forms/:formId/submissions",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { formId } = req.params;
      const result = await db
        .select({
          id: formSubmissions.id,
          formId: formSubmissions.formId,
          contactId: formSubmissions.contactId,
          data: formSubmissions.data,
          submittedAt: formSubmissions.submittedAt,
          contactName: contacts.name,
          contactEmail: contacts.email,
        })
        .from(formSubmissions)
        .leftJoin(contacts, eq(formSubmissions.contactId, contacts.id))
        .where(eq(formSubmissions.formId, formId))
        .orderBy(desc(formSubmissions.submittedAt));
      res.json(result);
    } catch (error) {
      console.error("Get form submissions error:", error);
      res.status(500).json({ error: "Failed to fetch submissions" });
    }
  },
);

app.get("/api/public/forms/:slug", async (req: Request, res: Response) => {
  try {
    const { slug } = req.params;
    const [form] = await db
      .select({
        id: forms.id,
        name: forms.name,
        description: forms.description,
        schema: forms.schema,
        settings: forms.settings,
        status: forms.status,
      })
      .from(forms)
      .where(eq(forms.slug, slug))
      .limit(1);

    if (!form) {
      return res.status(404).json({ error: "Form not found" });
    }

    if (form.status !== "published") {
      return res.status(404).json({ error: "Form is not published" });
    }

    res.json(form);
  } catch (error) {
    console.error("Get public form error:", error);
    res.status(500).json({ error: "Failed to fetch form" });
  }
});

app.post(
  "/api/public/forms/:slug/submit",
  async (req: Request, res: Response) => {
    try {
      const { slug } = req.params;
      const { data, contactInfo } = req.body;

      const [form] = await db
        .select()
        .from(forms)
        .where(eq(forms.slug, slug))
        .limit(1);

      if (!form) {
        return res.status(404).json({ error: "Form not found" });
      }

      if (form.status !== "published") {
        return res
          .status(400)
          .json({ error: "Form is not accepting submissions" });
      }

      let contactId = null;
      if (contactInfo && (contactInfo.email || contactInfo.phone)) {
        const [existingContact] = await db
          .select()
          .from(contacts)
          .where(
            contactInfo.email
              ? eq(contacts.email, contactInfo.email)
              : eq(contacts.phone, contactInfo.phone),
          )
          .limit(1);

        if (existingContact) {
          contactId = existingContact.id;
        } else {
          const [newContact] = await db
            .insert(contacts)
            .values({
              workspaceId: form.workspaceId,
              name: contactInfo.name || "Anonymous",
              email: contactInfo.email,
              phone: contactInfo.phone,
            })
            .returning();
          contactId = newContact.id;
        }
      }

      const [submission] = await db
        .insert(formSubmissions)
        .values({
          formId: form.id,
          contactId,
          data,
        })
        .returning();

      await db
        .update(forms)
        .set({ submissionCount: (form.submissionCount || 0) + 1 })
        .where(eq(forms.id, form.id));

      workflowExecutor
        .triggerByEvent(form.workspaceId, "form_submission", {
          formId: form.id,
          formName: form.name,
          submissionId: submission.id,
          contactId,
          data,
          contactInfo,
        })
        .catch((err) => console.error("Workflow trigger error:", err));

      const settings = form.settings as { successMessage?: string } | null;
      res.status(201).json({
        success: true,
        message: settings?.successMessage || "Thank you for your submission!",
      });
    } catch (error) {
      console.error("Submit form error:", error);
      res.status(500).json({ error: "Failed to submit form" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/workflows",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const result = await db
        .select()
        .from(workflows)
        .where(eq(workflows.workspaceId, workspaceId))
        .orderBy(desc(workflows.createdAt));
      res.json(result);
    } catch (error) {
      console.error("Get workflows error:", error);
      res.status(500).json({ error: "Failed to fetch workflows" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/workflows",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const [workflow] = await db
        .insert(workflows)
        .values({
          ...req.body,
          workspaceId,
        })
        .returning();
      res.status(201).json(workflow);
    } catch (error) {
      console.error("Create workflow error:", error);
      res.status(500).json({ error: "Failed to create workflow" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/workflows/:workflowId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, workflowId } = req.params;
      const [workflow] = await db
        .select()
        .from(workflows)
        .where(
          and(
            eq(workflows.id, workflowId),
            eq(workflows.workspaceId, workspaceId),
          ),
        );
      if (!workflow) {
        return res.status(404).json({ error: "Workflow not found" });
      }
      res.json(workflow);
    } catch (error) {
      console.error("Get workflow error:", error);
      res.status(500).json({ error: "Failed to fetch workflow" });
    }
  },
);

app.patch(
  "/api/workspaces/:workspaceId/workflows/:workflowId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, workflowId } = req.params;
      const [workflow] = await db
        .update(workflows)
        .set(req.body)
        .where(
          and(
            eq(workflows.id, workflowId),
            eq(workflows.workspaceId, workspaceId),
          ),
        )
        .returning();
      if (!workflow) {
        return res.status(404).json({ error: "Workflow not found" });
      }
      res.json(workflow);
    } catch (error) {
      console.error("Update workflow error:", error);
      res.status(500).json({ error: "Failed to update workflow" });
    }
  },
);

app.delete(
  "/api/workspaces/:workspaceId/workflows/:workflowId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, workflowId } = req.params;
      await db
        .delete(workflowRuns)
        .where(eq(workflowRuns.workflowId, workflowId));
      await db
        .delete(workflows)
        .where(
          and(
            eq(workflows.id, workflowId),
            eq(workflows.workspaceId, workspaceId),
          ),
        );
      res.json({ success: true });
    } catch (error) {
      console.error("Delete workflow error:", error);
      res.status(500).json({ error: "Failed to delete workflow" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/workflows/:workflowId/trigger",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, workflowId } = req.params;
      const { triggerData } = req.body;
      const result = await workflowExecutor.triggerWorkflow(
        workflowId,
        "manual",
        triggerData || {},
        workspaceId,
      );
      res.json(result);
    } catch (error) {
      console.error("Trigger workflow error:", error);
      res.status(500).json({ error: "Failed to trigger workflow" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/workflows/:workflowId/runs",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workflowId } = req.params;
      const limit = parseInt(req.query.limit as string) || 50;
      const runs = await workflowExecutor.getWorkflowRuns(workflowId, limit);
      res.json(runs);
    } catch (error) {
      console.error("Get workflow runs error:", error);
      res.status(500).json({ error: "Failed to fetch workflow runs" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/workflows/:workflowId/toggle",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, workflowId } = req.params;
      const { active } = req.body;
      const [workflow] = await db
        .update(workflows)
        .set({ status: active ? "active" : "inactive" })
        .where(
          and(
            eq(workflows.id, workflowId),
            eq(workflows.workspaceId, workspaceId),
          ),
        )
        .returning();
      res.json(workflow);
    } catch (error) {
      console.error("Toggle workflow error:", error);
      res.status(500).json({ error: "Failed to toggle workflow" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/knowledge-sources",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const result = await db
        .select()
        .from(knowledgeSources)
        .where(eq(knowledgeSources.workspaceId, workspaceId))
        .orderBy(desc(knowledgeSources.createdAt));
      res.json(result);
    } catch (error) {
      console.error("Get knowledge sources error:", error);
      res.status(500).json({ error: "Failed to fetch knowledge sources" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/knowledge-sources",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const [source] = await db
        .insert(knowledgeSources)
        .values({
          ...req.body,
          workspaceId,
          status: "indexing",
        })
        .returning();
      res.status(201).json(source);
    } catch (error) {
      console.error("Create knowledge source error:", error);
      res.status(500).json({ error: "Failed to create knowledge source" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/campaigns",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const result = await db
        .select()
        .from(campaigns)
        .where(eq(campaigns.workspaceId, workspaceId))
        .orderBy(desc(campaigns.createdAt));
      res.json(result);
    } catch (error) {
      console.error("Get campaigns error:", error);
      res.status(500).json({ error: "Failed to fetch campaigns" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/campaigns",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const {
        name,
        description,
        channel,
        subject,
        content,
        listId,
        scheduledAt,
      } = req.body;

      if (!name) {
        return res.status(400).json({ error: "Campaign name is required" });
      }

      let recipientCount = 0;
      if (listId) {
        const members = await db
          .select()
          .from(contactListMembers)
          .where(eq(contactListMembers.listId, listId));
        recipientCount = members.length;
      }

      const [campaign] = await db
        .insert(campaigns)
        .values({
          workspaceId,
          name,
          description,
          channel,
          subject,
          content,
          listId,
          recipientCount,
          scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
          status: "draft",
        })
        .returning();

      res.status(201).json(campaign);
    } catch (error) {
      console.error("Create campaign error:", error);
      res.status(500).json({ error: "Failed to create campaign" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/campaigns/:campaignId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { campaignId } = req.params;
      const [campaign] = await db
        .select()
        .from(campaigns)
        .where(eq(campaigns.id, campaignId))
        .limit(1);
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      res.json(campaign);
    } catch (error) {
      console.error("Get campaign error:", error);
      res.status(500).json({ error: "Failed to fetch campaign" });
    }
  },
);

app.patch(
  "/api/workspaces/:workspaceId/campaigns/:campaignId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { campaignId } = req.params;
      const {
        name,
        description,
        channel,
        subject,
        content,
        listId,
        scheduledAt,
        status,
      } = req.body;

      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (channel !== undefined) updateData.channel = channel;
      if (subject !== undefined) updateData.subject = subject;
      if (content !== undefined) updateData.content = content;
      if (status !== undefined) updateData.status = status;
      if (scheduledAt !== undefined)
        updateData.scheduledAt = scheduledAt ? new Date(scheduledAt) : null;

      if (listId !== undefined) {
        updateData.listId = listId;
        if (listId) {
          const members = await db
            .select()
            .from(contactListMembers)
            .where(eq(contactListMembers.listId, listId));
          updateData.recipientCount = members.length;
        } else {
          updateData.recipientCount = 0;
        }
      }

      const [campaign] = await db
        .update(campaigns)
        .set(updateData)
        .where(eq(campaigns.id, campaignId))
        .returning();

      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      res.json(campaign);
    } catch (error) {
      console.error("Update campaign error:", error);
      res.status(500).json({ error: "Failed to update campaign" });
    }
  },
);

app.delete(
  "/api/workspaces/:workspaceId/campaigns/:campaignId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { campaignId } = req.params;

      await db
        .delete(campaignResults)
        .where(eq(campaignResults.campaignId, campaignId));
      await db
        .delete(campaignSteps)
        .where(eq(campaignSteps.campaignId, campaignId));

      const [campaign] = await db
        .delete(campaigns)
        .where(eq(campaigns.id, campaignId))
        .returning();
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      res.json({ message: "Campaign deleted successfully" });
    } catch (error) {
      console.error("Delete campaign error:", error);
      res.status(500).json({ error: "Failed to delete campaign" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/campaigns/:campaignId/send",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { campaignId } = req.params;

      const [campaign] = await db
        .select()
        .from(campaigns)
        .where(eq(campaigns.id, campaignId))
        .limit(1);
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }

      if (!campaign.channel) {
        return res
          .status(400)
          .json({ error: "Campaign must have a channel selected" });
      }

      if (!campaign.listId) {
        return res
          .status(400)
          .json({ error: "Campaign must have a recipient list" });
      }

      if (!campaign.content) {
        return res.status(400).json({ error: "Campaign must have content" });
      }

      const members = await db
        .select({
          contactId: contactListMembers.contactId,
          email: contacts.email,
          phone: contacts.phone,
          name: contacts.name,
        })
        .from(contactListMembers)
        .innerJoin(contacts, eq(contactListMembers.contactId, contacts.id))
        .where(eq(contactListMembers.listId, campaign.listId));

      let sentCount = 0;

      for (const member of members) {
        try {
          await db.insert(campaignResults).values({
            campaignId: campaign.id,
            contactId: member.contactId,
            status: "sent",
            sentAt: new Date(),
          });
          sentCount++;
        } catch (err) {
          console.error(
            `Failed to record send for contact ${member.contactId}:`,
            err,
          );
        }
      }

      await db
        .update(campaigns)
        .set({
          status: "sent",
          sentAt: new Date(),
          sentCount,
          updatedAt: new Date(),
        })
        .where(eq(campaigns.id, campaignId));

      res.json({
        success: true,
        message: `Campaign sent to ${sentCount} recipients`,
        sentCount,
      });
    } catch (error) {
      console.error("Send campaign error:", error);
      res.status(500).json({ error: "Failed to send campaign" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/lists",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const result = await db
        .select()
        .from(contactLists)
        .where(eq(contactLists.workspaceId, workspaceId))
        .orderBy(desc(contactLists.createdAt));
      res.json(result);
    } catch (error) {
      console.error("Get lists error:", error);
      res.status(500).json({ error: "Failed to fetch lists" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/lists",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const { name, description } = req.body;

      if (!name) {
        return res.status(400).json({ error: "List name is required" });
      }

      const [list] = await db
        .insert(contactLists)
        .values({
          workspaceId,
          name,
          description,
        })
        .returning();

      res.status(201).json(list);
    } catch (error) {
      console.error("Create list error:", error);
      res.status(500).json({ error: "Failed to create list" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/lists/:listId/members",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { listId } = req.params;
      const result = await db
        .select({
          contactId: contactListMembers.contactId,
          addedAt: contactListMembers.addedAt,
          name: contacts.name,
          email: contacts.email,
          phone: contacts.phone,
        })
        .from(contactListMembers)
        .innerJoin(contacts, eq(contactListMembers.contactId, contacts.id))
        .where(eq(contactListMembers.listId, listId));
      res.json(result);
    } catch (error) {
      console.error("Get list members error:", error);
      res.status(500).json({ error: "Failed to fetch list members" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/lists/:listId/members",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { listId } = req.params;
      const { contactIds } = req.body;

      if (
        !contactIds ||
        !Array.isArray(contactIds) ||
        contactIds.length === 0
      ) {
        return res.status(400).json({ error: "Contact IDs are required" });
      }

      const values = contactIds.map((contactId: string) => ({
        listId,
        contactId,
      }));

      await db.insert(contactListMembers).values(values).onConflictDoNothing();

      res.json({ message: `Added ${contactIds.length} contacts to list` });
    } catch (error) {
      console.error("Add list members error:", error);
      res.status(500).json({ error: "Failed to add members to list" });
    }
  },
);

app.delete(
  "/api/workspaces/:workspaceId/lists/:listId/members/:contactId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { listId, contactId } = req.params;

      await db
        .delete(contactListMembers)
        .where(
          sql`${contactListMembers.listId} = ${listId} AND ${contactListMembers.contactId} = ${contactId}`,
        );

      res.json({ message: "Contact removed from list" });
    } catch (error) {
      console.error("Remove list member error:", error);
      res.status(500).json({ error: "Failed to remove member from list" });
    }
  },
);

app.get(
  "/api/voice/voices",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!ELEVENLABS_API_KEY) {
        return res.status(503).json({ error: "Voice features not configured" });
      }
      const voices = await elevenlabsService.listVoices();
      res.json(voices);
    } catch (error) {
      console.error("List voices error:", error);
      res.status(500).json({ error: "Failed to list voices" });
    }
  },
);

app.post(
  "/api/voice/tts",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!ELEVENLABS_API_KEY) {
        return res.status(503).json({ error: "Voice features not configured" });
      }
      const { text, voiceId, modelId, voiceSettings } = req.body;

      if (!text) {
        return res.status(400).json({ error: "Text is required" });
      }

      const audioBuffer = await elevenlabsService.textToSpeech({
        text,
        voiceId,
        modelId,
        voiceSettings,
      });

      res.set({
        "Content-Type": "audio/mpeg",
        "Content-Length": audioBuffer.length,
      });
      res.send(audioBuffer);
    } catch (error) {
      console.error("TTS error:", error);
      res.status(500).json({ error: "Text-to-speech failed" });
    }
  },
);

app.post(
  "/api/voice/stt",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!ELEVENLABS_API_KEY) {
        return res.status(503).json({ error: "Voice features not configured" });
      }

      const audioBuffer = req.body as Buffer;
      if (!audioBuffer || audioBuffer.length === 0) {
        return res.status(400).json({ error: "Audio data required" });
      }

      const result = await elevenlabsService.speechToText({ audioBuffer });
      res.json(result);
    } catch (error) {
      console.error("STT error:", error);
      res.status(500).json({ error: "Speech-to-text failed" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/avatar/replicas",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!TAVUS_API_KEY) {
        return res
          .status(503)
          .json({ error: "Avatar features not configured" });
      }
      const replicas = await tavusService.listReplicas();
      res.json(replicas);
    } catch (error) {
      console.error("List replicas error:", error);
      res.status(500).json({ error: "Failed to list avatar replicas" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/avatar/personas",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!TAVUS_API_KEY) {
        return res
          .status(503)
          .json({ error: "Avatar features not configured" });
      }
      const personas = await tavusService.listPersonas();
      res.json(personas);
    } catch (error) {
      console.error("List personas error:", error);
      res.status(500).json({ error: "Failed to list avatar personas" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/avatar/conversations",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!TAVUS_API_KEY) {
        return res
          .status(503)
          .json({ error: "Avatar features not configured" });
      }
      const { workspaceId } = req.params;
      const {
        replicaId,
        personaId,
        conversationName,
        customGreeting,
        context,
        maxDuration,
        enableRecording,
        testMode,
      } = req.body;

      if (!replicaId) {
        return res.status(400).json({ error: "replicaId is required" });
      }

      const conversation = await tavusService.createConversation({
        replicaId,
        personaId,
        conversationName: conversationName || `Workspace ${workspaceId} call`,
        customGreeting,
        context,
        maxDuration,
        enableRecording,
        testMode,
      });

      res.status(201).json(conversation);
    } catch (error) {
      console.error("Create avatar conversation error:", error);
      res.status(500).json({ error: "Failed to create avatar conversation" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/avatar/conversations",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!TAVUS_API_KEY) {
        return res
          .status(503)
          .json({ error: "Avatar features not configured" });
      }
      const conversations = await tavusService.listConversations();
      res.json(conversations);
    } catch (error) {
      console.error("List avatar conversations error:", error);
      res.status(500).json({ error: "Failed to list avatar conversations" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/avatar/conversations/:conversationId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!TAVUS_API_KEY) {
        return res
          .status(503)
          .json({ error: "Avatar features not configured" });
      }
      const { conversationId } = req.params;
      const conversation = await tavusService.getConversation(conversationId);
      res.json(conversation);
    } catch (error) {
      console.error("Get avatar conversation error:", error);
      res.status(500).json({ error: "Failed to get avatar conversation" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/avatar/conversations/:conversationId/end",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!TAVUS_API_KEY) {
        return res
          .status(503)
          .json({ error: "Avatar features not configured" });
      }
      const { conversationId } = req.params;
      await tavusService.endConversation(conversationId);
      res.json({ success: true });
    } catch (error) {
      console.error("End avatar conversation error:", error);
      res.status(500).json({ error: "Failed to end avatar conversation" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/knowledge",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const sources = await ragService.getKnowledgeSources(workspaceId);
      res.json(sources);
    } catch (error) {
      console.error("List knowledge sources error:", error);
      res.status(500).json({ error: "Failed to list knowledge sources" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/knowledge",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!OPENAI_API_KEY) {
        return res.status(503).json({ error: "AI features not configured" });
      }
      const { workspaceId } = req.params;
      const { name, type, content } = req.body;

      if (!name || !type || !content) {
        return res
          .status(400)
          .json({ error: "Name, type, and content are required" });
      }

      const result = await ragService.ingestDocument({
        id: "",
        name,
        type,
        content,
        workspaceId,
      });

      io.to(`workspace:${workspaceId}`).emit("knowledge:updated");
      res.status(201).json(result);
    } catch (error) {
      console.error("Ingest knowledge error:", error);
      res.status(500).json({ error: "Failed to ingest knowledge document" });
    }
  },
);

app.delete(
  "/api/workspaces/:workspaceId/knowledge/:sourceId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, sourceId } = req.params;
      await ragService.deleteKnowledgeSource(sourceId, workspaceId);
      io.to(`workspace:${workspaceId}`).emit("knowledge:updated");
      res.json({ success: true });
    } catch (error) {
      console.error("Delete knowledge source error:", error);
      res.status(500).json({ error: "Failed to delete knowledge source" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/knowledge/:sourceId/reindex",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!OPENAI_API_KEY) {
        return res.status(503).json({ error: "AI features not configured" });
      }
      const { workspaceId, sourceId } = req.params;
      const result = await ragService.reindexSource(sourceId, workspaceId);
      io.to(`workspace:${workspaceId}`).emit("knowledge:updated");
      res.json(result);
    } catch (error) {
      console.error("Reindex knowledge source error:", error);
      res.status(500).json({ error: "Failed to reindex knowledge source" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/knowledge/search",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!OPENAI_API_KEY) {
        return res.status(503).json({ error: "AI features not configured" });
      }
      const { workspaceId } = req.params;
      const { query, topK } = req.body;

      if (!query) {
        return res.status(400).json({ error: "Query is required" });
      }

      const results = await ragService.searchKnowledge(
        workspaceId,
        query,
        topK || 5,
      );
      res.json(results);
    } catch (error) {
      console.error("Search knowledge error:", error);
      res.status(500).json({ error: "Failed to search knowledge" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/knowledge/crawl-url",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!OPENAI_API_KEY) {
        return res.status(503).json({ error: "AI features not configured" });
      }
      const { workspaceId } = req.params;
      const { url, name, schedule } = req.body;

      if (!url) {
        return res.status(400).json({ error: "URL is required" });
      }

      try {
        new URL(url);
      } catch {
        return res.status(400).json({ error: "Invalid URL format" });
      }

      const result = await webScraperService.createSourceFromUrl(
        workspaceId,
        url,
        name,
        schedule || "none",
      );
      io.to(`workspace:${workspaceId}`).emit("knowledge:updated");
      res.status(201).json(result);
    } catch (error) {
      console.error("Crawl URL error:", error);
      res.status(500).json({ error: "Failed to crawl URL" });
    }
  },
);

app.patch(
  "/api/workspaces/:workspaceId/knowledge/:sourceId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, sourceId } = req.params;
      const { name, crawlSchedule } = req.body;

      const updates: Record<string, any> = { updatedAt: new Date() };
      if (name !== undefined) updates.name = name;
      if (crawlSchedule !== undefined) {
        await webScraperService.updateSourceSchedule(
          sourceId,
          workspaceId,
          crawlSchedule,
        );
      }

      if (Object.keys(updates).length > 1) {
        await db
          .update(knowledgeSources)
          .set(updates)
          .where(
            and(
              eq(knowledgeSources.id, sourceId),
              eq(knowledgeSources.workspaceId, workspaceId),
            ),
          );
      }

      io.to(`workspace:${workspaceId}`).emit("knowledge:updated");
      res.json({ success: true });
    } catch (error) {
      console.error("Update knowledge source error:", error);
      res.status(500).json({ error: "Failed to update knowledge source" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/knowledge/:sourceId/recrawl",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!OPENAI_API_KEY) {
        return res.status(503).json({ error: "AI features not configured" });
      }
      const { workspaceId, sourceId } = req.params;
      const result = await webScraperService.recrawlSource(
        sourceId,
        workspaceId,
      );
      io.to(`workspace:${workspaceId}`).emit("knowledge:updated");
      res.json(result);
    } catch (error: any) {
      console.error("Recrawl error:", error);
      res
        .status(500)
        .json({ error: error.message || "Failed to recrawl source" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/knowledge/:sourceId/crawl-jobs",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, sourceId } = req.params;
      const limit = parseInt(req.query.limit as string) || 10;
      const jobs = await webScraperService.getCrawlJobs(
        sourceId,
        workspaceId,
        limit,
      );
      res.json(jobs);
    } catch (error) {
      console.error("Get crawl jobs error:", error);
      res.status(500).json({ error: "Failed to get crawl jobs" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/knowledge/:sourceId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, sourceId } = req.params;
      const [source] = await db
        .select()
        .from(knowledgeSources)
        .where(
          and(
            eq(knowledgeSources.id, sourceId),
            eq(knowledgeSources.workspaceId, workspaceId),
          ),
        );

      if (!source) {
        return res.status(404).json({ error: "Knowledge source not found" });
      }
      res.json(source);
    } catch (error) {
      console.error("Get knowledge source error:", error);
      res.status(500).json({ error: "Failed to get knowledge source" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/ai/generate",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!OPENAI_API_KEY) {
        return res.status(503).json({ error: "AI features not configured" });
      }
      const { workspaceId } = req.params;
      const { query, conversationId } = req.body;

      if (!query) {
        return res.status(400).json({ error: "Query is required" });
      }

      const response = await ragService.generateRAGResponse(
        workspaceId,
        query,
        conversationId,
      );
      res.json(response);
    } catch (error) {
      console.error("Generate AI response error:", error);
      res.status(500).json({ error: "Failed to generate AI response" });
    }
  },
);

// ===== AGENT MANAGEMENT ENDPOINTS =====
import { agentOrchestrator } from "./services/agentOrchestrator";

app.get(
  "/api/workspaces/:workspaceId/agents",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const agents = await agentOrchestrator.listAgents(workspaceId);
      res.json(agents);
    } catch (error) {
      console.error("List agents error:", error);
      res.status(500).json({ error: "Failed to list agents" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/agents/:agentId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, agentId } = req.params;
      const agent = await agentOrchestrator.getAgent(agentId, workspaceId);
      if (!agent) {
        return res.status(404).json({ error: "Agent not found" });
      }
      res.json(agent);
    } catch (error) {
      console.error("Get agent error:", error);
      res.status(500).json({ error: "Failed to get agent" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/agents",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const {
        name,
        description,
        persona,
        instructions,
        departmentId,
        teamId,
        voiceConfig,
        avatarConfig,
        capabilities,
      } = req.body;

      if (!name) {
        return res.status(400).json({ error: "Agent name is required" });
      }

      const agent = await agentOrchestrator.createAgent(workspaceId, {
        name,
        description,
        persona,
        instructions,
        departmentId,
        teamId,
        voiceConfig,
        avatarConfig,
        capabilities,
      });

      res.status(201).json(agent);
    } catch (error) {
      console.error("Create agent error:", error);
      res.status(500).json({ error: "Failed to create agent" });
    }
  },
);

app.patch(
  "/api/workspaces/:workspaceId/agents/:agentId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, agentId } = req.params;
      await agentOrchestrator.updateAgent(agentId, workspaceId, req.body);
      res.json({ success: true });
    } catch (error) {
      console.error("Update agent error:", error);
      res.status(500).json({ error: "Failed to update agent" });
    }
  },
);

app.delete(
  "/api/workspaces/:workspaceId/agents/:agentId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, agentId } = req.params;
      await agentOrchestrator.deleteAgent(agentId, workspaceId);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete agent error:", error);
      res.status(500).json({ error: "Failed to delete agent" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/agents/:agentId/modalities/:modality/toggle",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { agentId, modality } = req.params;
      const { enabled } = req.body;
      await agentOrchestrator.toggleModality(agentId, modality, enabled);
      res.json({ success: true });
    } catch (error) {
      console.error("Toggle modality error:", error);
      res.status(500).json({ error: "Failed to toggle modality" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/agents/:agentId/channels/:channel/toggle",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { agentId, channel } = req.params;
      const { enabled } = req.body;
      await agentOrchestrator.toggleChannel(agentId, channel, enabled);
      res.json({ success: true });
    } catch (error) {
      console.error("Toggle channel error:", error);
      res.status(500).json({ error: "Failed to toggle channel" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/agents/:agentId/knowledge",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { agentId } = req.params;
      const { knowledgeSourceId, scope } = req.body;
      await agentOrchestrator.linkKnowledge(agentId, knowledgeSourceId, scope);
      res.json({ success: true });
    } catch (error) {
      console.error("Link knowledge error:", error);
      res.status(500).json({ error: "Failed to link knowledge" });
    }
  },
);

app.delete(
  "/api/workspaces/:workspaceId/agents/:agentId/knowledge/:knowledgeSourceId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { agentId, knowledgeSourceId } = req.params;
      await agentOrchestrator.unlinkKnowledge(agentId, knowledgeSourceId);
      res.json({ success: true });
    } catch (error) {
      console.error("Unlink knowledge error:", error);
      res.status(500).json({ error: "Failed to unlink knowledge" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/agents/:agentId/workflows",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { agentId } = req.params;
      const { workflowId, triggerType, condition } = req.body;
      await agentOrchestrator.linkWorkflow(
        agentId,
        workflowId,
        triggerType,
        condition,
      );
      res.json({ success: true });
    } catch (error) {
      console.error("Link workflow error:", error);
      res.status(500).json({ error: "Failed to link workflow" });
    }
  },
);

app.delete(
  "/api/workspaces/:workspaceId/agents/:agentId/workflows/:workflowId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { agentId, workflowId } = req.params;
      await agentOrchestrator.unlinkWorkflow(agentId, workflowId);
      res.json({ success: true });
    } catch (error) {
      console.error("Unlink workflow error:", error);
      res.status(500).json({ error: "Failed to unlink workflow" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/conversations/:conversationId/assign-agent",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { conversationId } = req.params;
      const { agentId } = req.body;
      await agentOrchestrator.assignAgentToConversation(
        conversationId,
        agentId,
      );
      res.json({ success: true });
    } catch (error) {
      console.error("Assign agent error:", error);
      res.status(500).json({ error: "Failed to assign agent" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/conversations/:conversationId/handoff",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { conversationId } = req.params;
      const { fromAgentId, toAgentId, reason, triggeredBy } = req.body;
      await agentOrchestrator.handoffConversation(
        conversationId,
        fromAgentId,
        toAgentId,
        reason,
        triggeredBy,
      );
      io.to(`workspace:${req.params.workspaceId}`).emit("agent:handoff", {
        conversationId,
        fromAgentId,
        toAgentId,
        reason,
      });
      res.json({ success: true });
    } catch (error) {
      console.error("Handoff error:", error);
      res.status(500).json({ error: "Failed to handoff conversation" });
    }
  },
);

app.get(
  "/api/providers/status",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const status = await agentOrchestrator.getAllProviderStatus();
      res.json(status);
    } catch (error) {
      console.error("Get provider status error:", error);
      res.status(500).json({ error: "Failed to get provider status" });
    }
  },
);

app.patch(
  "/api/workspaces/:workspaceId/agents/:agentId/voice-config",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, agentId } = req.params;
      await agentOrchestrator.updateVoiceConfig(agentId, workspaceId, req.body);
      res.json({ success: true });
    } catch (error) {
      console.error("Update voice config error:", error);
      res.status(500).json({ error: "Failed to update voice configuration" });
    }
  },
);

app.patch(
  "/api/workspaces/:workspaceId/agents/:agentId/avatar-config",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, agentId } = req.params;
      await agentOrchestrator.updateAvatarConfig(
        agentId,
        workspaceId,
        req.body,
      );
      res.json({ success: true });
    } catch (error) {
      console.error("Update avatar config error:", error);
      res.status(500).json({ error: "Failed to update avatar configuration" });
    }
  },
);

app.patch(
  "/api/workspaces/:workspaceId/agents/:agentId/channels/:channel",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { agentId, channel } = req.params;
      await agentOrchestrator.updateChannelConfig(agentId, channel, req.body);
      res.json({ success: true });
    } catch (error) {
      console.error("Update channel config error:", error);
      res.status(500).json({ error: "Failed to update channel configuration" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/agents/:agentId/defaults",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({
        voiceConfig: agentOrchestrator.getDefaultVoiceConfig(),
        avatarConfig: agentOrchestrator.getDefaultAvatarConfig(),
      });
    } catch (error) {
      console.error("Get defaults error:", error);
      res.status(500).json({ error: "Failed to get default configurations" });
    }
  },
);

app.get(
  "/api/workspaces/:workspaceId/knowledge/global",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const sources = await agentOrchestrator.getGlobalKnowledge(workspaceId);
      res.json(sources);
    } catch (error) {
      console.error("Get global knowledge error:", error);
      res.status(500).json({ error: "Failed to get global knowledge" });
    }
  },
);

app.post(
  "/api/workspaces/:workspaceId/knowledge/global",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const { knowledgeSourceId } = req.body;
      await agentOrchestrator.setGlobalKnowledge(
        workspaceId,
        knowledgeSourceId,
      );
      res.json({ success: true });
    } catch (error) {
      console.error("Set global knowledge error:", error);
      res.status(500).json({ error: "Failed to set global knowledge" });
    }
  },
);

app.delete(
  "/api/workspaces/:workspaceId/knowledge/global/:knowledgeSourceId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, knowledgeSourceId } = req.params;
      await agentOrchestrator.removeGlobalKnowledge(
        workspaceId,
        knowledgeSourceId,
      );
      res.json({ success: true });
    } catch (error) {
      console.error("Remove global knowledge error:", error);
      res.status(500).json({ error: "Failed to remove global knowledge" });
    }
  },
);

// ============================================
// ORGANIZATION MANAGEMENT API
// ============================================

// Helper to check account admin role
async function isAccountAdmin(
  userId: string,
  accountId: string,
): Promise<boolean> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return (
    user &&
    user.accountId === accountId &&
    (user.accountRole === "owner" || user.accountRole === "admin")
  );
}

// Helper to check workspace admin role
async function isWorkspaceAdmin(
  userId: string,
  workspaceId: string,
): Promise<boolean> {
  const [membership] = await db
    .select()
    .from(userWorkspaces)
    .where(
      and(
        eq(userWorkspaces.userId, userId),
        eq(userWorkspaces.workspaceId, workspaceId),
      ),
    )
    .limit(1);
  return (
    membership && (membership.role === "admin" || membership.role === "manager")
  );
}

// Log activity
async function logActivity(
  accountId: string,
  action: string,
  options: {
    workspaceId?: string;
    userId?: string;
    entityType?: string;
    entityId?: string;
    metadata?: any;
    ipAddress?: string;
  },
) {
  try {
    await db.insert(activityLog).values({
      accountId,
      action,
      workspaceId: options.workspaceId,
      userId: options.userId,
      entityType: options.entityType,
      entityId: options.entityId,
      metadata: options.metadata,
      ipAddress: options.ipAddress,
    });
  } catch (err) {
    console.error("Failed to log activity:", err);
  }
}

// --- Account Management ---

// Get current account details
app.get(
  "/api/account",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!user || !user.accountId) {
        return res.status(404).json({ error: "Account not found" });
      }

      const [account] = await db
        .select()
        .from(accounts)
        .where(eq(accounts.id, user.accountId))
        .limit(1);
      if (!account) {
        return res.status(404).json({ error: "Account not found" });
      }

      res.json(account);
    } catch (error) {
      console.error("Get account error:", error);
      res.status(500).json({ error: "Failed to get account" });
    }
  },
);

// Update account settings
app.patch(
  "/api/account",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!user || !user.accountId) {
        return res.status(404).json({ error: "Account not found" });
      }

      const isAdmin = await isAccountAdmin(req.user!.id, user.accountId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only account admins can update account settings" });
      }

      const { name, logo, domain, themeConfig, settings } = req.body;
      const updateData: any = { updatedAt: new Date() };
      if (name) updateData.name = name;
      if (logo !== undefined) updateData.logo = logo;
      if (domain !== undefined) updateData.domain = domain;
      if (themeConfig !== undefined) updateData.themeConfig = themeConfig;
      if (settings !== undefined) updateData.settings = settings;

      const [updated] = await db
        .update(accounts)
        .set(updateData)
        .where(eq(accounts.id, user.accountId))
        .returning();

      await logActivity(user.accountId, "account.updated", {
        userId: req.user!.id,
        entityType: "account",
        entityId: user.accountId,
        metadata: updateData,
      });

      res.json(updated);
    } catch (error) {
      console.error("Update account error:", error);
      res.status(500).json({ error: "Failed to update account" });
    }
  },
);

// Get all workspaces in account
app.get(
  "/api/account/workspaces",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!user || !user.accountId) {
        return res.status(404).json({ error: "Account not found" });
      }

      const accountWorkspaces = await db
        .select()
        .from(workspaces)
        .where(eq(workspaces.accountId, user.accountId))
        .orderBy(workspaces.name);

      res.json(accountWorkspaces);
    } catch (error) {
      console.error("Get account workspaces error:", error);
      res.status(500).json({ error: "Failed to get workspaces" });
    }
  },
);

// Create workspace in account
app.post(
  "/api/account/workspaces",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { name, description, icon, color } = req.body;

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!user || !user.accountId) {
        return res.status(404).json({ error: "Account not found" });
      }

      const isAdmin = await isAccountAdmin(req.user!.id, user.accountId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only account admins can create workspaces" });
      }

      if (!name) {
        return res.status(400).json({ error: "Name is required" });
      }

      const [workspace] = await db
        .insert(workspaces)
        .values({
          accountId: user.accountId,
          name,
          description,
          icon,
          color,
        })
        .returning();

      // Add the creator to the workspace as admin
      await db.insert(userWorkspaces).values({
        userId: req.user!.id,
        workspaceId: workspace.id,
        role: "admin",
      });

      await logActivity(user.accountId, "workspace.created", {
        userId: req.user!.id,
        entityType: "workspace",
        entityId: workspace.id,
        metadata: { name },
      });

      res.json(workspace);
    } catch (error) {
      console.error("Create workspace error:", error);
      res.status(500).json({ error: "Failed to create workspace" });
    }
  },
);

// Get all users in account
app.get(
  "/api/account/users",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!user || !user.accountId) {
        return res.status(404).json({ error: "Account not found" });
      }

      const accountUsers = await db
        .select({
          id: users.id,
          email: users.email,
          name: users.name,
          avatar: users.avatar,
          title: users.title,
          accountRole: users.accountRole,
          isActive: users.isActive,
          lastLoginAt: users.lastLoginAt,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.accountId, user.accountId))
        .orderBy(desc(users.createdAt));

      res.json(accountUsers);
    } catch (error) {
      console.error("Get account users error:", error);
      res.status(500).json({ error: "Failed to get users" });
    }
  },
);

// Update user role in account
app.patch(
  "/api/account/users/:userId",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { userId } = req.params;
      const { accountRole, isActive, title } = req.body;

      const [currentUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!currentUser || !currentUser.accountId) {
        return res.status(404).json({ error: "Account not found" });
      }

      const isAdmin = await isAccountAdmin(req.user!.id, currentUser.accountId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only account admins can update users" });
      }

      const [targetUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (!targetUser || targetUser.accountId !== currentUser.accountId) {
        return res.status(404).json({ error: "User not found" });
      }

      const updateData: any = { updatedAt: new Date() };
      if (accountRole !== undefined) updateData.accountRole = accountRole;
      if (isActive !== undefined) updateData.isActive = isActive;
      if (title !== undefined) updateData.title = title;

      const [updated] = await db
        .update(users)
        .set(updateData)
        .where(eq(users.id, userId))
        .returning();

      await logActivity(currentUser.accountId, "user.updated", {
        userId: req.user!.id,
        entityType: "user",
        entityId: userId,
        metadata: updateData,
      });

      res.json(updated);
    } catch (error) {
      console.error("Update user error:", error);
      res.status(500).json({ error: "Failed to update user" });
    }
  },
);

// Get user's organizational memberships (workspaces, departments, teams)
app.get(
  "/api/account/users/:userId/memberships",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { userId } = req.params;

      const [currentUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!currentUser || !currentUser.accountId) {
        return res.status(404).json({ error: "Account not found" });
      }

      const [targetUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (!targetUser || targetUser.accountId !== currentUser.accountId) {
        return res.status(404).json({ error: "User not found" });
      }

      // Get workspace memberships
      const workspaceMemberships = await db
        .select({
          workspaceId: userWorkspaces.workspaceId,
          role: userWorkspaces.role,
          workspace: {
            id: workspaces.id,
            name: workspaces.name,
          },
        })
        .from(userWorkspaces)
        .innerJoin(workspaces, eq(userWorkspaces.workspaceId, workspaces.id))
        .where(eq(userWorkspaces.userId, userId));

      // Get department memberships
      const departmentMemberships = await db
        .select({
          departmentId: userDepartments.departmentId,
          role: userDepartments.role,
          department: {
            id: departments.id,
            name: departments.name,
            workspaceId: departments.workspaceId,
          },
        })
        .from(userDepartments)
        .innerJoin(
          departments,
          eq(userDepartments.departmentId, departments.id),
        )
        .where(eq(userDepartments.userId, userId));

      // Get team memberships
      const teamMemberships = await db
        .select({
          teamId: userTeams.teamId,
          role: userTeams.role,
          team: {
            id: teams.id,
            name: teams.name,
            departmentId: teams.departmentId,
          },
        })
        .from(userTeams)
        .innerJoin(teams, eq(userTeams.teamId, teams.id))
        .where(eq(userTeams.userId, userId));

      res.json({
        workspaces: workspaceMemberships,
        departments: departmentMemberships,
        teams: teamMemberships,
      });
    } catch (error) {
      console.error("Get user memberships error:", error);
      res.status(500).json({ error: "Failed to get user memberships" });
    }
  },
);

// --- Workspace Management ---

// Get all workspaces in account
app.get(
  "/api/account/workspaces",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!user || !user.accountId) {
        return res.status(404).json({ error: "Account not found" });
      }

      const accountWorkspaces = await db
        .select()
        .from(workspaces)
        .where(eq(workspaces.accountId, user.accountId))
        .orderBy(desc(workspaces.createdAt));

      res.json(accountWorkspaces);
    } catch (error) {
      console.error("Get workspaces error:", error);
      res.status(500).json({ error: "Failed to get workspaces" });
    }
  },
);

// Create workspace
app.post(
  "/api/account/workspaces",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!user || !user.accountId) {
        return res.status(404).json({ error: "Account not found" });
      }

      const isAdmin = await isAccountAdmin(req.user!.id, user.accountId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only account admins can create workspaces" });
      }

      const { name, description, icon, color, settings } = req.body;
      if (!name) {
        return res.status(400).json({ error: "Name is required" });
      }

      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

      const [workspace] = await db
        .insert(workspaces)
        .values({
          accountId: user.accountId,
          name,
          slug,
          description,
          icon,
          color,
          settings,
        })
        .returning();

      // Add creator as workspace admin
      await db.insert(userWorkspaces).values({
        userId: req.user!.id,
        workspaceId: workspace.id,
        role: "admin",
      });

      await logActivity(user.accountId, "workspace.created", {
        userId: req.user!.id,
        workspaceId: workspace.id,
        entityType: "workspace",
        entityId: workspace.id,
        metadata: { name },
      });

      res.json(workspace);
    } catch (error) {
      console.error("Create workspace error:", error);
      res.status(500).json({ error: "Failed to create workspace" });
    }
  },
);

// Update workspace
app.patch(
  "/api/workspaces/:workspaceId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only workspace admins can update workspace" });
      }

      const { name, description, icon, color, settings, isActive } = req.body;
      const updateData: any = { updatedAt: new Date() };
      if (name) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (icon !== undefined) updateData.icon = icon;
      if (color !== undefined) updateData.color = color;
      if (settings !== undefined) updateData.settings = settings;
      if (isActive !== undefined) updateData.isActive = isActive;

      const [updated] = await db
        .update(workspaces)
        .set(updateData)
        .where(eq(workspaces.id, workspaceId))
        .returning();

      res.json(updated);
    } catch (error) {
      console.error("Update workspace error:", error);
      res.status(500).json({ error: "Failed to update workspace" });
    }
  },
);

// Get workspace members
app.get(
  "/api/workspaces/:workspaceId/members",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;

      const members = await db
        .select({
          userId: userWorkspaces.userId,
          role: userWorkspaces.role,
          createdAt: userWorkspaces.createdAt,
          user: {
            id: users.id,
            email: users.email,
            name: users.name,
            avatar: users.avatar,
            title: users.title,
          },
        })
        .from(userWorkspaces)
        .innerJoin(users, eq(userWorkspaces.userId, users.id))
        .where(eq(userWorkspaces.workspaceId, workspaceId));

      res.json(members);
    } catch (error) {
      console.error("Get workspace members error:", error);
      res.status(500).json({ error: "Failed to get members" });
    }
  },
);

// Add member to workspace
app.post(
  "/api/workspaces/:workspaceId/members",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const { userId, role = "member" } = req.body;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only workspace admins can add members" });
      }

      await db
        .insert(userWorkspaces)
        .values({
          userId,
          workspaceId,
          role,
        })
        .onConflictDoUpdate({
          target: [userWorkspaces.userId, userWorkspaces.workspaceId],
          set: { role },
        });

      res.json({ success: true });
    } catch (error) {
      console.error("Add workspace member error:", error);
      res.status(500).json({ error: "Failed to add member" });
    }
  },
);

// Update member role in workspace
app.patch(
  "/api/workspaces/:workspaceId/members/:userId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, userId } = req.params;
      const { role } = req.body;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only workspace admins can update member roles" });
      }

      await db
        .update(userWorkspaces)
        .set({ role })
        .where(
          and(
            eq(userWorkspaces.userId, userId),
            eq(userWorkspaces.workspaceId, workspaceId),
          ),
        );

      res.json({ success: true });
    } catch (error) {
      console.error("Update workspace member error:", error);
      res.status(500).json({ error: "Failed to update member" });
    }
  },
);

// Remove member from workspace
app.delete(
  "/api/workspaces/:workspaceId/members/:userId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, userId } = req.params;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only workspace admins can remove members" });
      }

      await db
        .delete(userWorkspaces)
        .where(
          and(
            eq(userWorkspaces.userId, userId),
            eq(userWorkspaces.workspaceId, workspaceId),
          ),
        );

      res.json({ success: true });
    } catch (error) {
      console.error("Remove workspace member error:", error);
      res.status(500).json({ error: "Failed to remove member" });
    }
  },
);

// --- Department Management ---

// Get all departments in workspace
app.get(
  "/api/workspaces/:workspaceId/departments",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;

      const depts = await db
        .select()
        .from(departments)
        .where(eq(departments.workspaceId, workspaceId))
        .orderBy(departments.name);

      res.json(depts);
    } catch (error) {
      console.error("Get departments error:", error);
      res.status(500).json({ error: "Failed to get departments" });
    }
  },
);

// Create department
app.post(
  "/api/workspaces/:workspaceId/departments",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;
      const { name, description, managerId, icon, color } = req.body;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only workspace admins can create departments" });
      }

      if (!name) {
        return res.status(400).json({ error: "Name is required" });
      }

      const [dept] = await db
        .insert(departments)
        .values({
          workspaceId,
          name,
          description,
          managerId,
          icon,
          color,
        })
        .returning();

      res.json(dept);
    } catch (error) {
      console.error("Create department error:", error);
      res.status(500).json({ error: "Failed to create department" });
    }
  },
);

// Update department
app.patch(
  "/api/workspaces/:workspaceId/departments/:departmentId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, departmentId } = req.params;
      const { name, description, managerId, icon, color, isActive } = req.body;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only workspace admins can update departments" });
      }

      const updateData: any = { updatedAt: new Date() };
      if (name) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (managerId !== undefined) updateData.managerId = managerId;
      if (icon !== undefined) updateData.icon = icon;
      if (color !== undefined) updateData.color = color;
      if (isActive !== undefined) updateData.isActive = isActive;

      const [updated] = await db
        .update(departments)
        .set(updateData)
        .where(
          and(
            eq(departments.id, departmentId),
            eq(departments.workspaceId, workspaceId),
          ),
        )
        .returning();

      res.json(updated);
    } catch (error) {
      console.error("Update department error:", error);
      res.status(500).json({ error: "Failed to update department" });
    }
  },
);

// Delete department
app.delete(
  "/api/workspaces/:workspaceId/departments/:departmentId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, departmentId } = req.params;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only workspace admins can delete departments" });
      }

      await db
        .delete(departments)
        .where(
          and(
            eq(departments.id, departmentId),
            eq(departments.workspaceId, workspaceId),
          ),
        );

      res.json({ success: true });
    } catch (error) {
      console.error("Delete department error:", error);
      res.status(500).json({ error: "Failed to delete department" });
    }
  },
);

// Get department members
app.get(
  "/api/workspaces/:workspaceId/departments/:departmentId/members",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { departmentId } = req.params;

      const members = await db
        .select({
          userId: userDepartments.userId,
          role: userDepartments.role,
          user: {
            id: users.id,
            email: users.email,
            name: users.name,
            avatar: users.avatar,
            title: users.title,
          },
        })
        .from(userDepartments)
        .innerJoin(users, eq(userDepartments.userId, users.id))
        .where(eq(userDepartments.departmentId, departmentId));

      res.json(members);
    } catch (error) {
      console.error("Get department members error:", error);
      res.status(500).json({ error: "Failed to get members" });
    }
  },
);

// Add member to department
app.post(
  "/api/workspaces/:workspaceId/departments/:departmentId/members",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, departmentId } = req.params;
      const { userId, role = "member" } = req.body;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only workspace admins can add department members" });
      }

      await db
        .insert(userDepartments)
        .values({
          userId,
          departmentId,
          role,
        })
        .onConflictDoUpdate({
          target: [userDepartments.userId, userDepartments.departmentId],
          set: { role },
        });

      res.json({ success: true });
    } catch (error) {
      console.error("Add department member error:", error);
      res.status(500).json({ error: "Failed to add member" });
    }
  },
);

// Remove member from department
app.delete(
  "/api/workspaces/:workspaceId/departments/:departmentId/members/:userId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, departmentId, userId } = req.params;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res.status(403).json({
          error: "Only workspace admins can remove department members",
        });
      }

      await db
        .delete(userDepartments)
        .where(
          and(
            eq(userDepartments.userId, userId),
            eq(userDepartments.departmentId, departmentId),
          ),
        );

      res.json({ success: true });
    } catch (error) {
      console.error("Remove department member error:", error);
      res.status(500).json({ error: "Failed to remove member" });
    }
  },
);

// --- Team Management ---

// Get all teams in department
app.get(
  "/api/workspaces/:workspaceId/departments/:departmentId/teams",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { departmentId } = req.params;

      const teamsList = await db
        .select()
        .from(teams)
        .where(eq(teams.departmentId, departmentId))
        .orderBy(teams.name);

      res.json(teamsList);
    } catch (error) {
      console.error("Get teams error:", error);
      res.status(500).json({ error: "Failed to get teams" });
    }
  },
);

// Create team
app.post(
  "/api/workspaces/:workspaceId/departments/:departmentId/teams",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, departmentId } = req.params;
      const { name, description, leadId, icon, color } = req.body;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only workspace admins can create teams" });
      }

      if (!name) {
        return res.status(400).json({ error: "Name is required" });
      }

      const [team] = await db
        .insert(teams)
        .values({
          departmentId,
          name,
          description,
          leadId,
          icon,
          color,
        })
        .returning();

      res.json(team);
    } catch (error) {
      console.error("Create team error:", error);
      res.status(500).json({ error: "Failed to create team" });
    }
  },
);

// Update team
app.patch(
  "/api/workspaces/:workspaceId/departments/:departmentId/teams/:teamId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, teamId } = req.params;
      const { name, description, leadId, icon, color, isActive } = req.body;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only workspace admins can update teams" });
      }

      const updateData: any = { updatedAt: new Date() };
      if (name) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (leadId !== undefined) updateData.leadId = leadId;
      if (icon !== undefined) updateData.icon = icon;
      if (color !== undefined) updateData.color = color;
      if (isActive !== undefined) updateData.isActive = isActive;

      const [updated] = await db
        .update(teams)
        .set(updateData)
        .where(eq(teams.id, teamId))
        .returning();

      res.json(updated);
    } catch (error) {
      console.error("Update team error:", error);
      res.status(500).json({ error: "Failed to update team" });
    }
  },
);

// Delete team
app.delete(
  "/api/workspaces/:workspaceId/departments/:departmentId/teams/:teamId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, teamId } = req.params;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only workspace admins can delete teams" });
      }

      await db.delete(teams).where(eq(teams.id, teamId));

      res.json({ success: true });
    } catch (error) {
      console.error("Delete team error:", error);
      res.status(500).json({ error: "Failed to delete team" });
    }
  },
);

// Get team members
app.get(
  "/api/workspaces/:workspaceId/departments/:departmentId/teams/:teamId/members",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { teamId } = req.params;

      const members = await db
        .select({
          userId: userTeams.userId,
          role: userTeams.role,
          user: {
            id: users.id,
            email: users.email,
            name: users.name,
            avatar: users.avatar,
            title: users.title,
          },
        })
        .from(userTeams)
        .innerJoin(users, eq(userTeams.userId, users.id))
        .where(eq(userTeams.teamId, teamId));

      res.json(members);
    } catch (error) {
      console.error("Get team members error:", error);
      res.status(500).json({ error: "Failed to get members" });
    }
  },
);

// Add member to team
app.post(
  "/api/workspaces/:workspaceId/departments/:departmentId/teams/:teamId/members",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, teamId } = req.params;
      const { userId, role = "member" } = req.body;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only workspace admins can add team members" });
      }

      await db
        .insert(userTeams)
        .values({
          userId,
          teamId,
          role,
        })
        .onConflictDoUpdate({
          target: [userTeams.userId, userTeams.teamId],
          set: { role },
        });

      res.json({ success: true });
    } catch (error) {
      console.error("Add team member error:", error);
      res.status(500).json({ error: "Failed to add member" });
    }
  },
);

// Remove member from team
app.delete(
  "/api/workspaces/:workspaceId/departments/:departmentId/teams/:teamId/members/:userId",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId, teamId, userId } = req.params;

      const isAdmin = await isWorkspaceAdmin(req.user!.id, workspaceId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only workspace admins can remove team members" });
      }

      await db
        .delete(userTeams)
        .where(and(eq(userTeams.userId, userId), eq(userTeams.teamId, teamId)));

      res.json({ success: true });
    } catch (error) {
      console.error("Remove team member error:", error);
      res.status(500).json({ error: "Failed to remove member" });
    }
  },
);

// --- Invitation Management ---

// Get pending invitations for account
app.get(
  "/api/account/invitations",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!user || !user.accountId) {
        return res.status(404).json({ error: "Account not found" });
      }

      const accountInvitations = await db
        .select()
        .from(invitations)
        .where(
          and(
            eq(invitations.accountId, user.accountId),
            eq(invitations.status, "pending"),
          ),
        )
        .orderBy(desc(invitations.createdAt));

      res.json(accountInvitations);
    } catch (error) {
      console.error("Get invitations error:", error);
      res.status(500).json({ error: "Failed to get invitations" });
    }
  },
);

// Create invitation
app.post(
  "/api/account/invitations",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { email, role, workspaceId, departmentId, teamId } = req.body;

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!user || !user.accountId) {
        return res.status(404).json({ error: "Account not found" });
      }

      const isAdmin = await isAccountAdmin(req.user!.id, user.accountId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only account admins can send invitations" });
      }

      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      // Check if user already exists
      const [existingUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      if (existingUser && existingUser.accountId === user.accountId) {
        return res
          .status(400)
          .json({ error: "User is already a member of this account" });
      }

      // Check for existing pending invitation
      const [existingInvite] = await db
        .select()
        .from(invitations)
        .where(
          and(
            eq(invitations.email, email),
            eq(invitations.accountId, user.accountId),
            eq(invitations.status, "pending"),
          ),
        )
        .limit(1);

      if (existingInvite) {
        return res
          .status(400)
          .json({ error: "Invitation already pending for this email" });
      }

      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      const [invitation] = await db
        .insert(invitations)
        .values({
          email,
          token,
          accountId: user.accountId,
          workspaceId,
          departmentId,
          teamId,
          role: role || "member",
          invitedById: req.user!.id,
          expiresAt,
        })
        .returning();

      await logActivity(user.accountId, "invitation.created", {
        userId: req.user!.id,
        entityType: "invitation",
        entityId: invitation.id,
        metadata: { email, role },
      });

      res.json(invitation);
    } catch (error) {
      console.error("Create invitation error:", error);
      res.status(500).json({ error: "Failed to create invitation" });
    }
  },
);

// Revoke invitation
app.delete(
  "/api/account/invitations/:invitationId",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { invitationId } = req.params;

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!user || !user.accountId) {
        return res.status(404).json({ error: "Account not found" });
      }

      const isAdmin = await isAccountAdmin(req.user!.id, user.accountId);
      if (!isAdmin) {
        return res
          .status(403)
          .json({ error: "Only account admins can revoke invitations" });
      }

      await db
        .update(invitations)
        .set({ status: "revoked" })
        .where(
          and(
            eq(invitations.id, invitationId),
            eq(invitations.accountId, user.accountId),
          ),
        );

      res.json({ success: true });
    } catch (error) {
      console.error("Revoke invitation error:", error);
      res.status(500).json({ error: "Failed to revoke invitation" });
    }
  },
);

// Accept invitation (public endpoint - no auth required, token is the auth)
app.post(
  "/api/invitations/:token/accept",
  async (req: Request, res: Response) => {
    try {
      const { token } = req.params;
      const { name, password } = req.body;

      const [invitation] = await db
        .select()
        .from(invitations)
        .where(eq(invitations.token, token))
        .limit(1);

      if (!invitation) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      if (invitation.status !== "pending") {
        return res.status(400).json({ error: "Invitation is no longer valid" });
      }

      if (new Date() > new Date(invitation.expiresAt)) {
        await db
          .update(invitations)
          .set({ status: "expired" })
          .where(eq(invitations.id, invitation.id));
        return res.status(400).json({ error: "Invitation has expired" });
      }

      // Check if user already exists
      let [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, invitation.email))
        .limit(1);

      if (user) {
        // Existing user - add to account
        await db
          .update(users)
          .set({
            accountId: invitation.accountId,
            accountRole: invitation.role || "member",
          })
          .where(eq(users.id, user.id));
      } else {
        // New user - create account
        if (!password) {
          return res
            .status(400)
            .json({ error: "Password is required for new users" });
        }

        const passwordHash = await bcrypt.hash(password, 12);
        [user] = await db
          .insert(users)
          .values({
            email: invitation.email,
            passwordHash,
            name: name || invitation.email.split("@")[0],
            accountId: invitation.accountId,
            accountRole: invitation.role || "member",
          })
          .returning();
      }

      // Add to workspace if specified
      if (invitation.workspaceId) {
        await db
          .insert(userWorkspaces)
          .values({
            userId: user.id,
            workspaceId: invitation.workspaceId,
            role: invitation.role || "member",
          })
          .onConflictDoNothing();
      }

      // Add to department if specified
      if (invitation.departmentId) {
        await db
          .insert(userDepartments)
          .values({
            userId: user.id,
            departmentId: invitation.departmentId,
            role: invitation.role || "member",
          })
          .onConflictDoNothing();
      }

      // Add to team if specified
      if (invitation.teamId) {
        await db
          .insert(userTeams)
          .values({
            userId: user.id,
            teamId: invitation.teamId,
            role: invitation.role || "member",
          })
          .onConflictDoNothing();
      }

      // Mark invitation as accepted
      await db
        .update(invitations)
        .set({
          status: "accepted",
          acceptedAt: new Date(),
        })
        .where(eq(invitations.id, invitation.id));

      await logActivity(invitation.accountId, "invitation.accepted", {
        userId: user.id,
        entityType: "invitation",
        entityId: invitation.id,
        metadata: { email: invitation.email },
      });

      // Generate token for auto-login
      const jwtToken = jwt.sign(
        {
          id: user.id,
          email: user.email,
          role: user.role,
          accountId: user.accountId,
        },
        JWT_SECRET!,
        { expiresIn: "7d" },
      );

      res.json({
        success: true,
        token: jwtToken,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          accountId: user.accountId,
        },
      });
    } catch (error) {
      console.error("Accept invitation error:", error);
      res.status(500).json({ error: "Failed to accept invitation" });
    }
  },
);

// Get invitation details (public endpoint for invitation page)
app.get("/api/invitations/:token", async (req: Request, res: Response) => {
  try {
    const { token } = req.params;

    const [invitation] = await db
      .select({
        id: invitations.id,
        email: invitations.email,
        role: invitations.role,
        status: invitations.status,
        expiresAt: invitations.expiresAt,
        accountName: accounts.name,
      })
      .from(invitations)
      .innerJoin(accounts, eq(invitations.accountId, accounts.id))
      .where(eq(invitations.token, token))
      .limit(1);

    if (!invitation) {
      return res.status(404).json({ error: "Invitation not found" });
    }

    res.json(invitation);
  } catch (error) {
    console.error("Get invitation error:", error);
    res.status(500).json({ error: "Failed to get invitation" });
  }
});

// --- Activity Log ---

// Get activity log for account
app.get(
  "/api/account/activity",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);
      if (!user || !user.accountId) {
        return res.status(404).json({ error: "Account not found" });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;

      const logs = await db
        .select({
          id: activityLog.id,
          action: activityLog.action,
          entityType: activityLog.entityType,
          entityId: activityLog.entityId,
          metadata: activityLog.metadata,
          createdAt: activityLog.createdAt,
          userName: users.name,
          userEmail: users.email,
        })
        .from(activityLog)
        .leftJoin(users, eq(activityLog.userId, users.id))
        .where(eq(activityLog.accountId, user.accountId))
        .orderBy(desc(activityLog.createdAt))
        .limit(limit)
        .offset(offset);

      res.json(logs);
    } catch (error) {
      console.error("Get activity log error:", error);
      res.status(500).json({ error: "Failed to get activity log" });
    }
  },
);

// --- Organization Hierarchy View ---

// Get full organization hierarchy
app.get(
  "/api/workspaces/:workspaceId/hierarchy",
  authenticateToken,
  requireWorkspaceAccess,
  async (req: AuthRequest, res: Response) => {
    try {
      const { workspaceId } = req.params;

      // Get workspace
      const [workspace] = await db
        .select()
        .from(workspaces)
        .where(eq(workspaces.id, workspaceId))
        .limit(1);
      if (!workspace) {
        return res.status(404).json({ error: "Workspace not found" });
      }

      // Get all departments
      const depts = await db
        .select()
        .from(departments)
        .where(eq(departments.workspaceId, workspaceId));

      // Get all teams for these departments
      const deptIds = depts.map((d) => d.id);
      const teamsList =
        deptIds.length > 0
          ? await db
              .select()
              .from(teams)
              .where(inArray(teams.departmentId, deptIds))
          : [];

      // Get workspace members
      const wsMembers = await db
        .select({
          userId: userWorkspaces.userId,
          role: userWorkspaces.role,
          userName: users.name,
          userEmail: users.email,
        })
        .from(userWorkspaces)
        .innerJoin(users, eq(userWorkspaces.userId, users.id))
        .where(eq(userWorkspaces.workspaceId, workspaceId));

      // Get department members
      const deptMembers =
        deptIds.length > 0
          ? await db
              .select({
                departmentId: userDepartments.departmentId,
                userId: userDepartments.userId,
                role: userDepartments.role,
                userName: users.name,
              })
              .from(userDepartments)
              .innerJoin(users, eq(userDepartments.userId, users.id))
              .where(inArray(userDepartments.departmentId, deptIds))
          : [];

      // Get team members
      const teamIds = teamsList.map((t) => t.id);
      const teamMembers =
        teamIds.length > 0
          ? await db
              .select({
                teamId: userTeams.teamId,
                userId: userTeams.userId,
                role: userTeams.role,
                userName: users.name,
              })
              .from(userTeams)
              .innerJoin(users, eq(userTeams.userId, users.id))
              .where(inArray(userTeams.teamId, teamIds))
          : [];

      // Build hierarchy
      const hierarchy = {
        workspace: {
          ...workspace,
          members: wsMembers,
        },
        departments: depts.map((dept) => ({
          ...dept,
          members: deptMembers.filter((m) => m.departmentId === dept.id),
          teams: teamsList
            .filter((t) => t.departmentId === dept.id)
            .map((team) => ({
              ...team,
              members: teamMembers.filter((m) => m.teamId === team.id),
            })),
        })),
      };

      res.json(hierarchy);
    } catch (error) {
      console.error("Get hierarchy error:", error);
      res.status(500).json({ error: "Failed to get hierarchy" });
    }
  },
);

// SPA fallback - MUST use named wildcard for Express 5
app.get("/*splat", (req, res) => {
  // Skip actual API routes
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "API endpoint not found" });
  }
  res.sendFile(path.join(distPath, "index.html"));
});

io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) {
    return next(new Error("Authentication required"));
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthUser;
    socket.data.user = decoded;
    next();
  } catch (err) {
    next(new Error("Invalid token"));
  }
});

io.on("connection", async (socket) => {
  console.log("Client connected:", socket.id, "User:", socket.data.user?.email);

  const workspaceIds = await getUserWorkspaceIds(socket.data.user.id);
  workspaceIds.forEach((wsId) => {
    socket.join(`workspace:${wsId}`);
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);

  if (OPENAI_API_KEY) {
    webScraperService.startCrawlScheduler(60000);
  }
});

export { app, io };
