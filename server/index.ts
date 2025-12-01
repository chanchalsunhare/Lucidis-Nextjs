import express, { type Request, Response, NextFunction } from "express";
import cors from "cors";
import { createServer } from "http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { 
  accounts, workspaces, users, userWorkspaces, contacts, conversations, messages, tasks, forms, workflows, knowledgeSources, campaigns, contactLists,
} from "../shared/schema";
import { eq, desc, and, inArray } from "drizzle-orm";
import { elevenlabsService } from './services/elevenlabs';
import { tavusService } from './services/tavus';
import { ragService } from './services/rag';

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

if (!ELEVENLABS_API_KEY) {
  console.warn("WARNING: ELEVENLABS_API_KEY not configured - voice features will be disabled");
}

if (!TAVUS_API_KEY) {
  console.warn("WARNING: TAVUS_API_KEY not configured - avatar features will be disabled");
}

if (!OPENAI_API_KEY) {
  console.warn("WARNING: OPENAI_API_KEY not configured - RAG and AI features will be disabled");
}

const io = new Server(httpServer, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

app.use(cors());
app.use('/api/voice/stt', express.raw({ type: 'audio/webm', limit: '10mb' }));
app.use(express.json());

interface AuthUser {
  id: string;
  email: string;
  role: string;
  accountId: string;
}

interface AuthRequest extends Request {
  user?: AuthUser;
}

const authenticateToken = (req: AuthRequest, res: Response, next: NextFunction) => {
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

async function verifyWorkspaceAccess(userId: string, workspaceId: string): Promise<boolean> {
  const membership = await db.select()
    .from(userWorkspaces)
    .where(and(
      eq(userWorkspaces.userId, userId),
      eq(userWorkspaces.workspaceId, workspaceId)
    ))
    .limit(1);
  return membership.length > 0;
}

async function getUserWorkspaceIds(userId: string): Promise<string[]> {
  const memberships = await db.select({ workspaceId: userWorkspaces.workspaceId })
    .from(userWorkspaces)
    .where(eq(userWorkspaces.userId, userId));
  return memberships.map(m => m.workspaceId);
}

const requireWorkspaceAccess = async (req: AuthRequest, res: Response, next: NextFunction) => {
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
    
    const existingUser = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existingUser.length > 0) {
      return res.status(400).json({ error: "User already exists" });
    }
    
    const passwordHash = await bcrypt.hash(password, 12);
    
    const [account] = await db.insert(accounts).values({
      name: name ? `${name}'s Organization` : "My Organization",
      themeConfig: { primaryColor: "#2563eb", sidebarBg: "#0f172a" }
    }).returning();
    
    const [workspace] = await db.insert(workspaces).values({
      accountId: account.id,
      name: "Default Workspace"
    }).returning();
    
    const [user] = await db.insert(users).values({
      email,
      passwordHash,
      name,
      role: "account_admin",
      accountId: account.id,
    }).returning();
    
    await db.insert(userWorkspaces).values({
      userId: user.id,
      workspaceId: workspace.id,
      role: "admin"
    });
    
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, accountId: account.id },
      JWT_SECRET,
      { expiresIn: "7d" }
    );
    
    res.status(201).json({ 
      token, 
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      account: { id: account.id, name: account.name },
      workspace: { id: workspace.id, name: workspace.name }
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ error: "Registration failed" });
  }
});

app.post("/api/auth/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }
    
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    
    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    
    const [account] = user.accountId 
      ? await db.select().from(accounts).where(eq(accounts.id, user.accountId)).limit(1)
      : [null];
    
    const workspaceIds = await getUserWorkspaceIds(user.id);
    const userWorkspacesList = workspaceIds.length > 0
      ? await db.select().from(workspaces).where(inArray(workspaces.id, workspaceIds))
      : [];
    
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, accountId: user.accountId },
      JWT_SECRET,
      { expiresIn: "7d" }
    );
    
    res.json({ 
      token, 
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      account,
      workspaces: userWorkspacesList
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Login failed" });
  }
});

app.get("/api/auth/me", authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    
    const [account] = user.accountId 
      ? await db.select().from(accounts).where(eq(accounts.id, user.accountId)).limit(1)
      : [null];
    
    const workspaceIds = await getUserWorkspaceIds(user.id);
    const userWorkspacesList = workspaceIds.length > 0
      ? await db.select().from(workspaces).where(inArray(workspaces.id, workspaceIds))
      : [];
    
    res.json({ 
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      account,
      workspaces: userWorkspacesList
    });
  } catch (error) {
    console.error("Auth check error:", error);
    res.status(500).json({ error: "Auth check failed" });
  }
});

app.get("/api/workspaces/:workspaceId/contacts", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const result = await db.select().from(contacts).where(eq(contacts.workspaceId, workspaceId)).orderBy(desc(contacts.createdAt));
    res.json(result);
  } catch (error) {
    console.error("Get contacts error:", error);
    res.status(500).json({ error: "Failed to fetch contacts" });
  }
});

app.post("/api/workspaces/:workspaceId/contacts", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const [contact] = await db.insert(contacts).values({
      ...req.body,
      workspaceId
    }).returning();
    
    io.to(`workspace:${workspaceId}`).emit("contact_created", contact);
    
    res.status(201).json(contact);
  } catch (error) {
    console.error("Create contact error:", error);
    res.status(500).json({ error: "Failed to create contact" });
  }
});

app.patch("/api/contacts/:contactId", authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { contactId } = req.params;
    const { name, email, phone, sentimentScore, customFields } = req.body;
    
    const [existingContact] = await db.select().from(contacts).where(eq(contacts.id, contactId)).limit(1);
    if (!existingContact) {
      return res.status(404).json({ error: "Contact not found" });
    }
    
    const hasAccess = await verifyWorkspaceAccess(req.user!.id, existingContact.workspaceId);
    if (!hasAccess) {
      return res.status(403).json({ error: "Access denied" });
    }
    
    const safeUpdates: Record<string, unknown> = {};
    if (name !== undefined) safeUpdates.name = name;
    if (email !== undefined) safeUpdates.email = email;
    if (phone !== undefined) safeUpdates.phone = phone;
    if (sentimentScore !== undefined) safeUpdates.sentimentScore = sentimentScore;
    if (customFields !== undefined) safeUpdates.customFields = customFields;
    
    const [contact] = await db.update(contacts)
      .set(safeUpdates)
      .where(eq(contacts.id, contactId))
      .returning();
    
    io.to(`workspace:${existingContact.workspaceId}`).emit("contact_updated", contact);
    
    res.json(contact);
  } catch (error) {
    console.error("Update contact error:", error);
    res.status(500).json({ error: "Failed to update contact" });
  }
});

app.delete("/api/contacts/:contactId", authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { contactId } = req.params;
    
    const [existingContact] = await db.select().from(contacts).where(eq(contacts.id, contactId)).limit(1);
    if (!existingContact) {
      return res.status(404).json({ error: "Contact not found" });
    }
    
    const hasAccess = await verifyWorkspaceAccess(req.user!.id, existingContact.workspaceId);
    if (!hasAccess) {
      return res.status(403).json({ error: "Access denied" });
    }
    
    await db.delete(contacts).where(eq(contacts.id, contactId));
    
    io.to(`workspace:${existingContact.workspaceId}`).emit("contact_deleted", { id: contactId });
    
    res.json({ success: true });
  } catch (error) {
    console.error("Delete contact error:", error);
    res.status(500).json({ error: "Failed to delete contact" });
  }
});

app.get("/api/workspaces/:workspaceId/contacts/search", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const { q } = req.query;
    
    const allContacts = await db.select().from(contacts).where(eq(contacts.workspaceId, workspaceId));
    
    if (!q) {
      return res.json(allContacts);
    }
    
    const searchTerm = String(q).toLowerCase();
    const filtered = allContacts.filter(c => 
      c.name?.toLowerCase().includes(searchTerm) ||
      c.email?.toLowerCase().includes(searchTerm) ||
      c.phone?.includes(searchTerm)
    );
    
    res.json(filtered);
  } catch (error) {
    console.error("Search contacts error:", error);
    res.status(500).json({ error: "Failed to search contacts" });
  }
});

app.get("/api/workspaces/:workspaceId/conversations", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const { channel, status } = req.query;
    
    let query = db.select().from(conversations).where(eq(conversations.workspaceId, workspaceId));
    
    const result = await query.orderBy(desc(conversations.lastMessageAt));
    
    let filtered = result;
    if (channel && channel !== 'all') {
      filtered = filtered.filter(c => c.channel === channel);
    }
    if (status) {
      filtered = filtered.filter(c => c.status === status);
    }
    
    res.json(filtered);
  } catch (error) {
    console.error("Get conversations error:", error);
    res.status(500).json({ error: "Failed to fetch conversations" });
  }
});

app.post("/api/workspaces/:workspaceId/conversations", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const { contactId, channel, subject } = req.body;
    
    const [conversation] = await db.insert(conversations).values({
      workspaceId,
      contactId,
      channel: channel || "chat",
      subject: subject || "New Conversation",
      status: "open"
    }).returning();
    
    io.to(`workspace:${workspaceId}`).emit("conversation_created", conversation);
    
    res.status(201).json(conversation);
  } catch (error) {
    console.error("Create conversation error:", error);
    res.status(500).json({ error: "Failed to create conversation" });
  }
});

app.patch("/api/conversations/:conversationId", authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const { status, assignedUserId, subject } = req.body;
    
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1);
    if (!conv) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    
    const hasAccess = await verifyWorkspaceAccess(req.user!.id, conv.workspaceId);
    if (!hasAccess) {
      return res.status(403).json({ error: "Access denied" });
    }
    
    const safeUpdates: Record<string, unknown> = {};
    if (status !== undefined) safeUpdates.status = status;
    if (assignedUserId !== undefined) safeUpdates.assignedUserId = assignedUserId;
    if (subject !== undefined) safeUpdates.subject = subject;
    
    const [updated] = await db.update(conversations)
      .set(safeUpdates)
      .where(eq(conversations.id, conversationId))
      .returning();
    
    io.to(`workspace:${conv.workspaceId}`).emit("conversation_updated", updated);
    
    res.json(updated);
  } catch (error) {
    console.error("Update conversation error:", error);
    res.status(500).json({ error: "Failed to update conversation" });
  }
});

app.get("/api/conversations/:conversationId/messages", authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1);
    if (!conv) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    
    const hasAccess = await verifyWorkspaceAccess(req.user!.id, conv.workspaceId);
    if (!hasAccess) {
      return res.status(403).json({ error: "Access denied" });
    }
    
    const result = await db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(messages.createdAt);
    res.json(result);
  } catch (error) {
    console.error("Get messages error:", error);
    res.status(500).json({ error: "Failed to fetch messages" });
  }
});

app.post("/api/conversations/:conversationId/messages", authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const { content, senderType } = req.body;
    
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1);
    if (!conv) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    
    const hasAccess = await verifyWorkspaceAccess(req.user!.id, conv.workspaceId);
    if (!hasAccess) {
      return res.status(403).json({ error: "Access denied" });
    }
    
    const [message] = await db.insert(messages).values({
      conversationId,
      content,
      senderType: senderType || "agent",
      senderId: req.user!.id
    }).returning();
    
    await db.update(conversations)
      .set({ lastMessageAt: new Date() })
      .where(eq(conversations.id, conversationId));
    
    io.to(`workspace:${conv.workspaceId}`).emit("new_message", message);
    
    res.status(201).json(message);
  } catch (error) {
    console.error("Send message error:", error);
    res.status(500).json({ error: "Failed to send message" });
  }
});

app.get("/api/workspaces/:workspaceId/tasks", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const result = await db.select().from(tasks).where(eq(tasks.workspaceId, workspaceId)).orderBy(desc(tasks.createdAt));
    res.json(result);
  } catch (error) {
    console.error("Get tasks error:", error);
    res.status(500).json({ error: "Failed to fetch tasks" });
  }
});

app.post("/api/workspaces/:workspaceId/tasks", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const [task] = await db.insert(tasks).values({
      ...req.body,
      workspaceId
    }).returning();
    res.status(201).json(task);
  } catch (error) {
    console.error("Create task error:", error);
    res.status(500).json({ error: "Failed to create task" });
  }
});

app.patch("/api/tasks/:taskId", authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { taskId } = req.params;
    
    const [existingTask] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    if (!existingTask) {
      return res.status(404).json({ error: "Task not found" });
    }
    
    const hasAccess = await verifyWorkspaceAccess(req.user!.id, existingTask.workspaceId);
    if (!hasAccess) {
      return res.status(403).json({ error: "Access denied" });
    }
    
    const [task] = await db.update(tasks)
      .set(req.body)
      .where(eq(tasks.id, taskId))
      .returning();
    res.json(task);
  } catch (error) {
    console.error("Update task error:", error);
    res.status(500).json({ error: "Failed to update task" });
  }
});

app.get("/api/workspaces/:workspaceId/forms", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const result = await db.select().from(forms).where(eq(forms.workspaceId, workspaceId)).orderBy(desc(forms.createdAt));
    res.json(result);
  } catch (error) {
    console.error("Get forms error:", error);
    res.status(500).json({ error: "Failed to fetch forms" });
  }
});

app.post("/api/workspaces/:workspaceId/forms", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const [form] = await db.insert(forms).values({
      ...req.body,
      workspaceId
    }).returning();
    res.status(201).json(form);
  } catch (error) {
    console.error("Create form error:", error);
    res.status(500).json({ error: "Failed to create form" });
  }
});

app.get("/api/workspaces/:workspaceId/workflows", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const result = await db.select().from(workflows).where(eq(workflows.workspaceId, workspaceId)).orderBy(desc(workflows.createdAt));
    res.json(result);
  } catch (error) {
    console.error("Get workflows error:", error);
    res.status(500).json({ error: "Failed to fetch workflows" });
  }
});

app.post("/api/workspaces/:workspaceId/workflows", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const [workflow] = await db.insert(workflows).values({
      ...req.body,
      workspaceId
    }).returning();
    res.status(201).json(workflow);
  } catch (error) {
    console.error("Create workflow error:", error);
    res.status(500).json({ error: "Failed to create workflow" });
  }
});

app.get("/api/workspaces/:workspaceId/knowledge-sources", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const result = await db.select().from(knowledgeSources).where(eq(knowledgeSources.workspaceId, workspaceId)).orderBy(desc(knowledgeSources.createdAt));
    res.json(result);
  } catch (error) {
    console.error("Get knowledge sources error:", error);
    res.status(500).json({ error: "Failed to fetch knowledge sources" });
  }
});

app.post("/api/workspaces/:workspaceId/knowledge-sources", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const [source] = await db.insert(knowledgeSources).values({
      ...req.body,
      workspaceId,
      status: "indexing"
    }).returning();
    res.status(201).json(source);
  } catch (error) {
    console.error("Create knowledge source error:", error);
    res.status(500).json({ error: "Failed to create knowledge source" });
  }
});

app.get("/api/workspaces/:workspaceId/campaigns", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const result = await db.select().from(campaigns).where(eq(campaigns.workspaceId, workspaceId)).orderBy(desc(campaigns.createdAt));
    res.json(result);
  } catch (error) {
    console.error("Get campaigns error:", error);
    res.status(500).json({ error: "Failed to fetch campaigns" });
  }
});

app.get("/api/workspaces/:workspaceId/lists", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const result = await db.select().from(contactLists).where(eq(contactLists.workspaceId, workspaceId)).orderBy(desc(contactLists.createdAt));
    res.json(result);
  } catch (error) {
    console.error("Get lists error:", error);
    res.status(500).json({ error: "Failed to fetch lists" });
  }
});

app.get("/api/voice/voices", authenticateToken, async (req: AuthRequest, res: Response) => {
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
});

app.post("/api/voice/tts", authenticateToken, async (req: AuthRequest, res: Response) => {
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
      'Content-Type': 'audio/mpeg',
      'Content-Length': audioBuffer.length,
    });
    res.send(audioBuffer);
  } catch (error) {
    console.error("TTS error:", error);
    res.status(500).json({ error: "Text-to-speech failed" });
  }
});

app.post("/api/voice/stt", authenticateToken, async (req: AuthRequest, res: Response) => {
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
});

app.get("/api/workspaces/:workspaceId/avatar/replicas", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    if (!TAVUS_API_KEY) {
      return res.status(503).json({ error: "Avatar features not configured" });
    }
    const replicas = await tavusService.listReplicas();
    res.json(replicas);
  } catch (error) {
    console.error("List replicas error:", error);
    res.status(500).json({ error: "Failed to list avatar replicas" });
  }
});

app.get("/api/workspaces/:workspaceId/avatar/personas", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    if (!TAVUS_API_KEY) {
      return res.status(503).json({ error: "Avatar features not configured" });
    }
    const personas = await tavusService.listPersonas();
    res.json(personas);
  } catch (error) {
    console.error("List personas error:", error);
    res.status(500).json({ error: "Failed to list avatar personas" });
  }
});

app.post("/api/workspaces/:workspaceId/avatar/conversations", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    if (!TAVUS_API_KEY) {
      return res.status(503).json({ error: "Avatar features not configured" });
    }
    const { workspaceId } = req.params;
    const { replicaId, personaId, conversationName, customGreeting, context, maxDuration, enableRecording, testMode } = req.body;
    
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
});

app.get("/api/workspaces/:workspaceId/avatar/conversations", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    if (!TAVUS_API_KEY) {
      return res.status(503).json({ error: "Avatar features not configured" });
    }
    const conversations = await tavusService.listConversations();
    res.json(conversations);
  } catch (error) {
    console.error("List avatar conversations error:", error);
    res.status(500).json({ error: "Failed to list avatar conversations" });
  }
});

app.get("/api/workspaces/:workspaceId/avatar/conversations/:conversationId", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    if (!TAVUS_API_KEY) {
      return res.status(503).json({ error: "Avatar features not configured" });
    }
    const { conversationId } = req.params;
    const conversation = await tavusService.getConversation(conversationId);
    res.json(conversation);
  } catch (error) {
    console.error("Get avatar conversation error:", error);
    res.status(500).json({ error: "Failed to get avatar conversation" });
  }
});

app.post("/api/workspaces/:workspaceId/avatar/conversations/:conversationId/end", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    if (!TAVUS_API_KEY) {
      return res.status(503).json({ error: "Avatar features not configured" });
    }
    const { conversationId } = req.params;
    await tavusService.endConversation(conversationId);
    res.json({ success: true });
  } catch (error) {
    console.error("End avatar conversation error:", error);
    res.status(500).json({ error: "Failed to end avatar conversation" });
  }
});

app.get("/api/workspaces/:workspaceId/knowledge", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const sources = await ragService.getKnowledgeSources(workspaceId);
    res.json(sources);
  } catch (error) {
    console.error("List knowledge sources error:", error);
    res.status(500).json({ error: "Failed to list knowledge sources" });
  }
});

app.post("/api/workspaces/:workspaceId/knowledge", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    if (!OPENAI_API_KEY) {
      return res.status(503).json({ error: "AI features not configured" });
    }
    const { workspaceId } = req.params;
    const { name, type, content } = req.body;
    
    if (!name || !type || !content) {
      return res.status(400).json({ error: "Name, type, and content are required" });
    }
    
    const result = await ragService.ingestDocument({
      id: '',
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
});

app.delete("/api/workspaces/:workspaceId/knowledge/:sourceId", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, sourceId } = req.params;
    await ragService.deleteKnowledgeSource(sourceId, workspaceId);
    io.to(`workspace:${workspaceId}`).emit("knowledge:updated");
    res.json({ success: true });
  } catch (error) {
    console.error("Delete knowledge source error:", error);
    res.status(500).json({ error: "Failed to delete knowledge source" });
  }
});

app.post("/api/workspaces/:workspaceId/knowledge/:sourceId/reindex", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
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
});

app.post("/api/workspaces/:workspaceId/knowledge/search", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    if (!OPENAI_API_KEY) {
      return res.status(503).json({ error: "AI features not configured" });
    }
    const { workspaceId } = req.params;
    const { query, topK } = req.body;
    
    if (!query) {
      return res.status(400).json({ error: "Query is required" });
    }
    
    const results = await ragService.searchKnowledge(workspaceId, query, topK || 5);
    res.json(results);
  } catch (error) {
    console.error("Search knowledge error:", error);
    res.status(500).json({ error: "Failed to search knowledge" });
  }
});

app.post("/api/workspaces/:workspaceId/ai/generate", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    if (!OPENAI_API_KEY) {
      return res.status(503).json({ error: "AI features not configured" });
    }
    const { workspaceId } = req.params;
    const { query, conversationId } = req.body;
    
    if (!query) {
      return res.status(400).json({ error: "Query is required" });
    }
    
    const response = await ragService.generateRAGResponse(workspaceId, query, conversationId);
    res.json(response);
  } catch (error) {
    console.error("Generate AI response error:", error);
    res.status(500).json({ error: "Failed to generate AI response" });
  }
});

// ===== AGENT MANAGEMENT ENDPOINTS =====
import { agentOrchestrator } from './services/agentOrchestrator';

app.get("/api/workspaces/:workspaceId/agents", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const agents = await agentOrchestrator.listAgents(workspaceId);
    res.json(agents);
  } catch (error) {
    console.error("List agents error:", error);
    res.status(500).json({ error: "Failed to list agents" });
  }
});

app.get("/api/workspaces/:workspaceId/agents/:agentId", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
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
});

app.post("/api/workspaces/:workspaceId/agents", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const { name, description, persona, instructions, departmentId, teamId, voiceConfig, avatarConfig, capabilities } = req.body;
    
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
});

app.patch("/api/workspaces/:workspaceId/agents/:agentId", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, agentId } = req.params;
    await agentOrchestrator.updateAgent(agentId, workspaceId, req.body);
    res.json({ success: true });
  } catch (error) {
    console.error("Update agent error:", error);
    res.status(500).json({ error: "Failed to update agent" });
  }
});

app.delete("/api/workspaces/:workspaceId/agents/:agentId", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, agentId } = req.params;
    await agentOrchestrator.deleteAgent(agentId, workspaceId);
    res.json({ success: true });
  } catch (error) {
    console.error("Delete agent error:", error);
    res.status(500).json({ error: "Failed to delete agent" });
  }
});

app.post("/api/workspaces/:workspaceId/agents/:agentId/modalities/:modality/toggle", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { agentId, modality } = req.params;
    const { enabled } = req.body;
    await agentOrchestrator.toggleModality(agentId, modality, enabled);
    res.json({ success: true });
  } catch (error) {
    console.error("Toggle modality error:", error);
    res.status(500).json({ error: "Failed to toggle modality" });
  }
});

app.post("/api/workspaces/:workspaceId/agents/:agentId/channels/:channel/toggle", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { agentId, channel } = req.params;
    const { enabled } = req.body;
    await agentOrchestrator.toggleChannel(agentId, channel, enabled);
    res.json({ success: true });
  } catch (error) {
    console.error("Toggle channel error:", error);
    res.status(500).json({ error: "Failed to toggle channel" });
  }
});

app.post("/api/workspaces/:workspaceId/agents/:agentId/knowledge", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { agentId } = req.params;
    const { knowledgeSourceId, scope } = req.body;
    await agentOrchestrator.linkKnowledge(agentId, knowledgeSourceId, scope);
    res.json({ success: true });
  } catch (error) {
    console.error("Link knowledge error:", error);
    res.status(500).json({ error: "Failed to link knowledge" });
  }
});

app.delete("/api/workspaces/:workspaceId/agents/:agentId/knowledge/:knowledgeSourceId", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { agentId, knowledgeSourceId } = req.params;
    await agentOrchestrator.unlinkKnowledge(agentId, knowledgeSourceId);
    res.json({ success: true });
  } catch (error) {
    console.error("Unlink knowledge error:", error);
    res.status(500).json({ error: "Failed to unlink knowledge" });
  }
});

app.post("/api/workspaces/:workspaceId/agents/:agentId/workflows", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { agentId } = req.params;
    const { workflowId, triggerType, condition } = req.body;
    await agentOrchestrator.linkWorkflow(agentId, workflowId, triggerType, condition);
    res.json({ success: true });
  } catch (error) {
    console.error("Link workflow error:", error);
    res.status(500).json({ error: "Failed to link workflow" });
  }
});

app.delete("/api/workspaces/:workspaceId/agents/:agentId/workflows/:workflowId", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { agentId, workflowId } = req.params;
    await agentOrchestrator.unlinkWorkflow(agentId, workflowId);
    res.json({ success: true });
  } catch (error) {
    console.error("Unlink workflow error:", error);
    res.status(500).json({ error: "Failed to unlink workflow" });
  }
});

app.post("/api/workspaces/:workspaceId/conversations/:conversationId/assign-agent", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const { agentId } = req.body;
    await agentOrchestrator.assignAgentToConversation(conversationId, agentId);
    res.json({ success: true });
  } catch (error) {
    console.error("Assign agent error:", error);
    res.status(500).json({ error: "Failed to assign agent" });
  }
});

app.post("/api/workspaces/:workspaceId/conversations/:conversationId/handoff", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const { fromAgentId, toAgentId, reason, triggeredBy } = req.body;
    await agentOrchestrator.handoffConversation(conversationId, fromAgentId, toAgentId, reason, triggeredBy);
    io.to(`workspace:${req.params.workspaceId}`).emit("agent:handoff", { conversationId, fromAgentId, toAgentId, reason });
    res.json({ success: true });
  } catch (error) {
    console.error("Handoff error:", error);
    res.status(500).json({ error: "Failed to handoff conversation" });
  }
});

app.get("/api/workspaces/:workspaceId/knowledge/global", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const sources = await agentOrchestrator.getGlobalKnowledge(workspaceId);
    res.json(sources);
  } catch (error) {
    console.error("Get global knowledge error:", error);
    res.status(500).json({ error: "Failed to get global knowledge" });
  }
});

app.post("/api/workspaces/:workspaceId/knowledge/global", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const { knowledgeSourceId } = req.body;
    await agentOrchestrator.setGlobalKnowledge(workspaceId, knowledgeSourceId);
    res.json({ success: true });
  } catch (error) {
    console.error("Set global knowledge error:", error);
    res.status(500).json({ error: "Failed to set global knowledge" });
  }
});

app.delete("/api/workspaces/:workspaceId/knowledge/global/:knowledgeSourceId", authenticateToken, requireWorkspaceAccess, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, knowledgeSourceId } = req.params;
    await agentOrchestrator.removeGlobalKnowledge(workspaceId, knowledgeSourceId);
    res.json({ success: true });
  } catch (error) {
    console.error("Remove global knowledge error:", error);
    res.status(500).json({ error: "Failed to remove global knowledge" });
  }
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
  workspaceIds.forEach(wsId => {
    socket.join(`workspace:${wsId}`);
  });
  
  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

export { app, io };
