import { pgTable, uuid, varchar, text, timestamp, jsonb, integer, boolean, real, primaryKey, vector, index } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Account-level roles
export type AccountRole = 'owner' | 'admin' | 'member';
// Workspace-level roles
export type WorkspaceRole = 'admin' | 'manager' | 'member' | 'viewer';
// Department-level roles
export type DepartmentRole = 'manager' | 'member';
// Team-level roles
export type TeamRole = 'lead' | 'member';

// Subscription status
export type SubscriptionStatus = 'trial' | 'active' | 'past_due' | 'canceled' | 'suspended';

// Invitation status
export type InvitationStatus = 'pending' | 'accepted' | 'expired' | 'revoked';

export const accounts = pgTable("accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 100 }).unique(),
  logo: varchar("logo", { length: 500 }),
  domain: varchar("domain", { length: 255 }),
  themeConfig: jsonb("theme_config").$type<{ 
    primaryColor: string; 
    sidebarBg: string;
    logoUrl?: string;
    faviconUrl?: string;
  }>(),
  subscriptionStatus: varchar("subscription_status", { length: 50 }).default("trial"),
  subscriptionPlan: varchar("subscription_plan", { length: 50 }).default("starter"),
  subscriptionExpiresAt: timestamp("subscription_expires_at"),
  stripeCustomerId: varchar("stripe_customer_id", { length: 255 }),
  stripeSubscriptionId: varchar("stripe_subscription_id", { length: 255 }),
  settings: jsonb("settings").$type<{
    timezone?: string;
    dateFormat?: string;
    language?: string;
    maxWorkspaces?: number;
    maxUsersPerWorkspace?: number;
    features?: string[];
  }>(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const workspaces = pgTable("workspaces", {
  id: uuid("id").primaryKey().defaultRandom(),
  accountId: uuid("account_id").references(() => accounts.id).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 100 }),
  description: text("description"),
  icon: varchar("icon", { length: 50 }),
  color: varchar("color", { length: 20 }),
  settings: jsonb("settings").$type<{
    timezone?: string;
    businessHours?: { start: string; end: string; days: number[] };
    autoAssign?: boolean;
    defaultAgentId?: string;
  }>(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const departments = pgTable("departments", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  managerId: uuid("manager_id"),
  icon: varchar("icon", { length: 50 }),
  color: varchar("color", { length: 20 }),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const teams = pgTable("teams", {
  id: uuid("id").primaryKey().defaultRandom(),
  departmentId: uuid("department_id").references(() => departments.id).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  leadId: uuid("lead_id"),
  icon: varchar("icon", { length: 50 }),
  color: varchar("color", { length: 20 }),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).unique().notNull(),
  passwordHash: varchar("password_hash", { length: 255 }),
  name: varchar("name", { length: 255 }),
  avatar: varchar("avatar", { length: 500 }),
  phone: varchar("phone", { length: 50 }),
  title: varchar("title", { length: 100 }),
  role: varchar("role", { length: 50 }).default("member"),
  accountId: uuid("account_id").references(() => accounts.id),
  accountRole: varchar("account_role", { length: 50 }).default("member"),
  teamId: uuid("team_id").references(() => teams.id),
  teamRole: varchar("team_role", { length: 50 }).default("member"),
  settings: jsonb("settings").$type<{
    timezone?: string;
    dateFormat?: string;
    notifications?: {
      emailNewMessages?: boolean;
      dailyDigest?: boolean;
      smsUrgent?: boolean;
    };
  }>(),
  twoFactorSecret: varchar("two_factor_secret", { length: 255 }),
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  twoFactorBackupCodes: jsonb("two_factor_backup_codes").$type<string[]>(),
  isActive: boolean("is_active").default(true),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  token: varchar("token", { length: 255 }).unique().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("password_reset_tokens_token_idx").on(table.token),
  index("password_reset_tokens_user_idx").on(table.userId),
]);

export const userWorkspaces = pgTable("user_workspaces", {
  userId: uuid("user_id").references(() => users.id).notNull(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  role: varchar("role", { length: 50 }).default("member"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.userId, table.workspaceId] }),
}));

export const userDepartments = pgTable("user_departments", {
  userId: uuid("user_id").references(() => users.id).notNull(),
  departmentId: uuid("department_id").references(() => departments.id).notNull(),
  role: varchar("role", { length: 50 }).default("member"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.userId, table.departmentId] }),
}));

export const userTeams = pgTable("user_teams", {
  userId: uuid("user_id").references(() => users.id).notNull(),
  teamId: uuid("team_id").references(() => teams.id).notNull(),
  role: varchar("role", { length: 50 }).default("member"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.userId, table.teamId] }),
}));

export const invitations = pgTable("invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull(),
  token: varchar("token", { length: 255 }).unique().notNull(),
  accountId: uuid("account_id").references(() => accounts.id).notNull(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id),
  departmentId: uuid("department_id").references(() => departments.id),
  teamId: uuid("team_id").references(() => teams.id),
  role: varchar("role", { length: 50 }).default("member"),
  status: varchar("status", { length: 50 }).default("pending"),
  invitedById: uuid("invited_by_id").references(() => users.id),
  expiresAt: timestamp("expires_at").notNull(),
  acceptedAt: timestamp("accepted_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("invitations_email_idx").on(table.email),
  index("invitations_token_idx").on(table.token),
  index("invitations_account_idx").on(table.accountId),
]);

export const activityLog = pgTable("activity_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  accountId: uuid("account_id").references(() => accounts.id).notNull(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id),
  userId: uuid("user_id").references(() => users.id),
  action: varchar("action", { length: 100 }).notNull(),
  entityType: varchar("entity_type", { length: 50 }),
  entityId: uuid("entity_id"),
  metadata: jsonb("metadata"),
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("activity_log_account_idx").on(table.accountId),
  index("activity_log_workspace_idx").on(table.workspaceId),
  index("activity_log_user_idx").on(table.userId),
  index("activity_log_created_idx").on(table.createdAt),
]);

export const contacts = pgTable("contacts", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 50 }),
  sentimentScore: real("sentiment_score"),
  customFields: jsonb("custom_fields"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const contactTags = pgTable("contact_tags", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  color: varchar("color", { length: 20 }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const contactTagAssignments = pgTable("contact_tag_assignments", {
  contactId: uuid("contact_id").references(() => contacts.id).notNull(),
  tagId: uuid("tag_id").references(() => contactTags.id).notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.contactId, table.tagId] }),
}));

export const conversations = pgTable("conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  contactId: uuid("contact_id").references(() => contacts.id).notNull(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  status: varchar("status", { length: 50 }).default("open"),
  subject: varchar("subject", { length: 500 }),
  channel: varchar("channel", { length: 50 }),
  unreadCount: integer("unread_count").default(0),
  assignedUserId: uuid("assigned_user_id").references(() => users.id),
  lastMessageAt: timestamp("last_message_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id").references(() => conversations.id).notNull(),
  senderType: varchar("sender_type", { length: 50 }),
  senderId: uuid("sender_id"),
  content: text("content"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const tasks = pgTable("tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  title: varchar("title", { length: 500 }).notNull(),
  description: text("description"),
  status: varchar("status", { length: 50 }).default("todo"),
  priority: varchar("priority", { length: 50 }).default("medium"),
  dueDate: timestamp("due_date"),
  assigneeId: uuid("assignee_id").references(() => users.id),
  linkedConversationId: uuid("linked_conversation_id").references(() => conversations.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const forms = pgTable("forms", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 100 }).unique(),
  description: text("description"),
  status: varchar("status", { length: 50 }).default("draft"),
  schema: jsonb("schema").$type<{
    fields: Array<{
      id: string;
      type: 'text' | 'email' | 'phone' | 'textarea' | 'select' | 'radio' | 'checkbox' | 'date' | 'file';
      label: string;
      required?: boolean;
      placeholder?: string;
      options?: string[];
    }>;
  }>(),
  settings: jsonb("settings").$type<{
    submitButtonText?: string;
    successMessage?: string;
    notifyEmail?: string;
    redirectUrl?: string;
    requireContact?: boolean;
  }>(),
  submissionCount: integer("submission_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const formSubmissions = pgTable("form_submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  formId: uuid("form_id").references(() => forms.id).notNull(),
  contactId: uuid("contact_id").references(() => contacts.id),
  data: jsonb("data"),
  submittedAt: timestamp("submitted_at").defaultNow(),
});

export const workflows = pgTable("workflows", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  status: varchar("status", { length: 50 }).default("inactive"),
  description: text("description"),
  definition: jsonb("definition"),
  triggerConfig: jsonb("trigger_config"),
  lastRun: timestamp("last_run"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const workflowRuns = pgTable("workflow_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  workflowId: uuid("workflow_id").references(() => workflows.id).notNull(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  status: varchar("status", { length: 50 }).default("running"),
  startedAt: timestamp("started_at").defaultNow(),
  completedAt: timestamp("completed_at"),
  result: jsonb("result"),
  error: text("error"),
  triggerType: varchar("trigger_type", { length: 50 }),
  triggerData: jsonb("trigger_data"),
}, (table) => [
  index("workflow_runs_workspace_idx").on(table.workspaceId),
  index("workflow_runs_workflow_idx").on(table.workflowId),
]);

export const knowledgeSources = pgTable("knowledge_sources", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  type: varchar("type", { length: 50 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  detail: text("detail"),
  fullContent: text("full_content"),
  sourceUrl: varchar("source_url", { length: 2000 }),
  status: varchar("status", { length: 50 }).default("pending"),
  crawlStatus: varchar("crawl_status", { length: 50 }),
  crawlSchedule: varchar("crawl_schedule", { length: 50 }).default("none"),
  lastIndexed: timestamp("last_indexed"),
  lastCrawledAt: timestamp("last_crawled_at"),
  nextCrawlAt: timestamp("next_crawl_at"),
  crawlError: text("crawl_error"),
  chunkCount: integer("chunk_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const knowledgeChunks = pgTable("knowledge_chunks", {
  id: uuid("id").primaryKey().defaultRandom(),
  sourceId: uuid("source_id").references(() => knowledgeSources.id).notNull(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  content: text("content").notNull(),
  embedding: vector("embedding", { dimensions: 1536 }),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("knowledge_chunks_embedding_idx").using("hnsw", table.embedding.op("vector_cosine_ops")),
  index("knowledge_chunks_workspace_idx").on(table.workspaceId),
]);

export const crawlJobs = pgTable("crawl_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  sourceId: uuid("source_id").references(() => knowledgeSources.id).notNull(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  jobType: varchar("job_type", { length: 50 }).notNull(),
  status: varchar("status", { length: 50 }).default("pending"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  pagesProcessed: integer("pages_processed").default(0),
  chunksCreated: integer("chunks_created").default(0),
  error: text("error"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("crawl_jobs_source_idx").on(table.sourceId),
  index("crawl_jobs_workspace_idx").on(table.workspaceId),
]);

export const campaigns = pgTable("campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  status: varchar("status", { length: 50 }).default("draft"),
  channel: varchar("channel", { length: 50 }),
  subject: varchar("subject", { length: 500 }),
  content: text("content"),
  listId: uuid("list_id").references(() => contactLists.id),
  recipientCount: integer("recipient_count").default(0),
  sentCount: integer("sent_count").default(0),
  scheduledAt: timestamp("scheduled_at"),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const campaignSteps = pgTable("campaign_steps", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id").references(() => campaigns.id).notNull(),
  stepOrder: integer("step_order").notNull(),
  channel: varchar("channel", { length: 50 }).notNull(),
  templateId: uuid("template_id"),
  delaySeconds: integer("delay_seconds").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const campaignResults = pgTable("campaign_results", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id").references(() => campaigns.id).notNull(),
  contactId: uuid("contact_id").references(() => contacts.id).notNull(),
  stepId: uuid("step_id").references(() => campaignSteps.id),
  status: varchar("status", { length: 50 }),
  sentAt: timestamp("sent_at"),
  openedAt: timestamp("opened_at"),
  clickedAt: timestamp("clicked_at"),
});

export const contactLists = pgTable("contact_lists", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const contactListMembers = pgTable("contact_list_members", {
  listId: uuid("list_id").references(() => contactLists.id).notNull(),
  contactId: uuid("contact_id").references(() => contacts.id).notNull(),
  addedAt: timestamp("added_at").defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.listId, table.contactId] }),
}));

export const channelCredentials = pgTable("channel_credentials", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  channel: varchar("channel", { length: 50 }).notNull(),
  provider: varchar("provider", { length: 100 }).notNull(),
  credentials: jsonb("credentials"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const webhookEndpoints = pgTable("webhook_endpoints", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  url: varchar("url", { length: 500 }).notNull(),
  secret: varchar("secret", { length: 255 }),
  events: text("events").array(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// AI Agents - Multi-modal assistants that handle conversations
export const agents = pgTable("agents", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  departmentId: uuid("department_id").references(() => departments.id),
  teamId: uuid("team_id").references(() => teams.id),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  persona: text("persona"), // System prompt / personality
  instructions: text("instructions"), // Specific behavioral instructions
  capabilities: jsonb("capabilities").$type<{
    canTransfer: boolean;
    canTriggerWorkflows: boolean;
    canAccessKnowledge: boolean;
    maxConcurrentConversations: number;
  }>(),
  voiceConfig: jsonb("voice_config").$type<{
    voiceId: string;
    modelId: string;
    stability: number;
    similarityBoost: number;
    speed: number;
    outputFormat: 'mp3_44100_128' | 'mp3_22050_32' | 'pcm_16000' | 'pcm_24000';
    languageCode: string;
    streamingEnabled: boolean;
    sttEnabled: boolean;
    sttLanguage: string;
  }>(),
  avatarConfig: jsonb("avatar_config").$type<{
    replicaId: string;
    personaId: string;
    customGreeting: string;
    conversationContext: string;
    enableRecording: boolean;
    maxDuration: number;
    callbackUrl: string;
    testMode: boolean;
  }>(),
  status: varchar("status", { length: 50 }).default("active"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("agents_workspace_idx").on(table.workspaceId),
  index("agents_department_idx").on(table.departmentId),
  index("agents_team_idx").on(table.teamId),
]);

// Agent Modalities - Enable/disable channels per agent
export const agentModalities = pgTable("agent_modalities", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentId: uuid("agent_id").references(() => agents.id).notNull(),
  modality: varchar("modality", { length: 50 }).notNull(), // 'text', 'voice', 'avatar'
  enabled: boolean("enabled").default(true),
  config: jsonb("config").$type<{
    priority?: number;
    fallbackModality?: string;
    providerConfigOverride?: Record<string, unknown>;
  }>(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("agent_modalities_agent_idx").on(table.agentId),
]);

// Agent Channels - Specific channel configurations
export const agentChannels = pgTable("agent_channels", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentId: uuid("agent_id").references(() => agents.id).notNull(),
  channel: varchar("channel", { length: 50 }).notNull(), // 'email', 'sms', 'whatsapp', 'webchat', 'voice', 'avatar'
  enabled: boolean("enabled").default(true),
  config: jsonb("config").$type<{
    greeting?: string;
    farewell?: string;
    maxResponseLength?: number;
    responseDelay?: number;
    senderId?: string;
    fromName?: string;
    signature?: string;
    templateId?: string;
    complianceFooter?: string;
    autoReply?: boolean;
    businessHoursOnly?: boolean;
  }>(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("agent_channels_agent_idx").on(table.agentId),
]);

// Agent Knowledge Links - Connect agents to knowledge bases
export const agentKnowledgeLinks = pgTable("agent_knowledge_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentId: uuid("agent_id").references(() => agents.id).notNull(),
  knowledgeSourceId: uuid("knowledge_source_id").references(() => knowledgeSources.id).notNull(),
  scope: varchar("scope", { length: 50 }).default("agent"), // 'global', 'agent'
  priority: integer("priority").default(0), // Higher priority sources are searched first
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("agent_knowledge_links_agent_idx").on(table.agentId),
]);

// Agent Workflow Triggers - Define when agents trigger workflows
export const agentWorkflowTriggers = pgTable("agent_workflow_triggers", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentId: uuid("agent_id").references(() => agents.id).notNull(),
  workflowId: uuid("workflow_id").references(() => workflows.id).notNull(),
  triggerType: varchar("trigger_type", { length: 50 }).notNull(), // 'intent', 'keyword', 'sentiment', 'manual'
  condition: jsonb("condition").$type<{
    keywords?: string[];
    intents?: string[];
    sentimentThreshold?: number;
  }>(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("agent_workflow_triggers_agent_idx").on(table.agentId),
]);

// Agent Assignments - Track which agent owns each conversation
export const agentAssignments = pgTable("agent_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id").references(() => conversations.id).notNull(),
  agentId: uuid("agent_id").references(() => agents.id).notNull(),
  status: varchar("status", { length: 50 }).default("active"), // 'active', 'pending_handoff', 'completed', 'escalated'
  handedOffFromAgentId: uuid("handed_off_from_agent_id").references(() => agents.id),
  handoffReason: text("handoff_reason"),
  contextSnapshot: jsonb("context_snapshot"), // Store conversation context at handoff
  assignedAt: timestamp("assigned_at").defaultNow(),
  completedAt: timestamp("completed_at"),
}, (table) => [
  index("agent_assignments_conversation_idx").on(table.conversationId),
  index("agent_assignments_agent_idx").on(table.agentId),
  index("agent_assignments_status_idx").on(table.status),
]);

// Agent Handoff Log - Audit trail for agent transfers
export const agentHandoffLog = pgTable("agent_handoff_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id").references(() => conversations.id).notNull(),
  fromAgentId: uuid("from_agent_id").references(() => agents.id),
  toAgentId: uuid("to_agent_id").references(() => agents.id).notNull(),
  reason: text("reason"),
  triggeredBy: varchar("triggered_by", { length: 50 }), // 'auto', 'manual', 'escalation'
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("agent_handoff_log_conversation_idx").on(table.conversationId),
]);

// Global Knowledge Sources - Mark knowledge as global for all agents
export const globalKnowledgeSources = pgTable("global_knowledge_sources", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  knowledgeSourceId: uuid("knowledge_source_id").references(() => knowledgeSources.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("global_knowledge_workspace_idx").on(table.workspaceId),
]);

export const accountsRelations = relations(accounts, ({ many }) => ({
  workspaces: many(workspaces),
  users: many(users),
  invitations: many(invitations),
  activityLogs: many(activityLog),
}));

export const workspacesRelations = relations(workspaces, ({ one, many }) => ({
  account: one(accounts, { fields: [workspaces.accountId], references: [accounts.id] }),
  departments: many(departments),
  contacts: many(contacts),
  conversations: many(conversations),
  tasks: many(tasks),
  forms: many(forms),
  workflows: many(workflows),
  userWorkspaces: many(userWorkspaces),
  channelCredentials: many(channelCredentials),
  invitations: many(invitations),
  activityLogs: many(activityLog),
}));

export const departmentsRelations = relations(departments, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [departments.workspaceId], references: [workspaces.id] }),
  teams: many(teams),
  userDepartments: many(userDepartments),
  invitations: many(invitations),
}));

export const teamsRelations = relations(teams, ({ one, many }) => ({
  department: one(departments, { fields: [teams.departmentId], references: [departments.id] }),
  users: many(users),
  userTeams: many(userTeams),
  invitations: many(invitations),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  account: one(accounts, { fields: [users.accountId], references: [accounts.id] }),
  team: one(teams, { fields: [users.teamId], references: [teams.id] }),
  userWorkspaces: many(userWorkspaces),
  userDepartments: many(userDepartments),
  userTeams: many(userTeams),
  invitationsSent: many(invitations),
  activityLogs: many(activityLog),
}));

export const userWorkspacesRelations = relations(userWorkspaces, ({ one }) => ({
  user: one(users, { fields: [userWorkspaces.userId], references: [users.id] }),
  workspace: one(workspaces, { fields: [userWorkspaces.workspaceId], references: [workspaces.id] }),
}));

export const userDepartmentsRelations = relations(userDepartments, ({ one }) => ({
  user: one(users, { fields: [userDepartments.userId], references: [users.id] }),
  department: one(departments, { fields: [userDepartments.departmentId], references: [departments.id] }),
}));

export const userTeamsRelations = relations(userTeams, ({ one }) => ({
  user: one(users, { fields: [userTeams.userId], references: [users.id] }),
  team: one(teams, { fields: [userTeams.teamId], references: [teams.id] }),
}));

export const invitationsRelations = relations(invitations, ({ one }) => ({
  account: one(accounts, { fields: [invitations.accountId], references: [accounts.id] }),
  workspace: one(workspaces, { fields: [invitations.workspaceId], references: [workspaces.id] }),
  department: one(departments, { fields: [invitations.departmentId], references: [departments.id] }),
  team: one(teams, { fields: [invitations.teamId], references: [teams.id] }),
  invitedBy: one(users, { fields: [invitations.invitedById], references: [users.id] }),
}));

export const activityLogRelations = relations(activityLog, ({ one }) => ({
  account: one(accounts, { fields: [activityLog.accountId], references: [accounts.id] }),
  workspace: one(workspaces, { fields: [activityLog.workspaceId], references: [workspaces.id] }),
  user: one(users, { fields: [activityLog.userId], references: [users.id] }),
}));

export const contactsRelations = relations(contacts, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [contacts.workspaceId], references: [workspaces.id] }),
  conversations: many(conversations),
  tagAssignments: many(contactTagAssignments),
  listMembers: many(contactListMembers),
}));

export const contactTagsRelations = relations(contactTags, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [contactTags.workspaceId], references: [workspaces.id] }),
  assignments: many(contactTagAssignments),
}));

export const contactTagAssignmentsRelations = relations(contactTagAssignments, ({ one }) => ({
  contact: one(contacts, { fields: [contactTagAssignments.contactId], references: [contacts.id] }),
  tag: one(contactTags, { fields: [contactTagAssignments.tagId], references: [contactTags.id] }),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  contact: one(contacts, { fields: [conversations.contactId], references: [contacts.id] }),
  workspace: one(workspaces, { fields: [conversations.workspaceId], references: [workspaces.id] }),
  assignedUser: one(users, { fields: [conversations.assignedUserId], references: [users.id] }),
  messages: many(messages),
  tasks: many(tasks),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, { fields: [messages.conversationId], references: [conversations.id] }),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  workspace: one(workspaces, { fields: [tasks.workspaceId], references: [workspaces.id] }),
  assignee: one(users, { fields: [tasks.assigneeId], references: [users.id] }),
  linkedConversation: one(conversations, { fields: [tasks.linkedConversationId], references: [conversations.id] }),
}));

export const formsRelations = relations(forms, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [forms.workspaceId], references: [workspaces.id] }),
  submissions: many(formSubmissions),
}));

export const formSubmissionsRelations = relations(formSubmissions, ({ one }) => ({
  form: one(forms, { fields: [formSubmissions.formId], references: [forms.id] }),
  contact: one(contacts, { fields: [formSubmissions.contactId], references: [contacts.id] }),
}));

export const workflowsRelations = relations(workflows, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [workflows.workspaceId], references: [workspaces.id] }),
  runs: many(workflowRuns),
}));

export const workflowRunsRelations = relations(workflowRuns, ({ one }) => ({
  workflow: one(workflows, { fields: [workflowRuns.workflowId], references: [workflows.id] }),
}));

export const knowledgeSourcesRelations = relations(knowledgeSources, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [knowledgeSources.workspaceId], references: [workspaces.id] }),
  chunks: many(knowledgeChunks),
}));

export const knowledgeChunksRelations = relations(knowledgeChunks, ({ one }) => ({
  source: one(knowledgeSources, { fields: [knowledgeChunks.sourceId], references: [knowledgeSources.id] }),
}));

export const crawlJobsRelations = relations(crawlJobs, ({ one }) => ({
  source: one(knowledgeSources, { fields: [crawlJobs.sourceId], references: [knowledgeSources.id] }),
  workspace: one(workspaces, { fields: [crawlJobs.workspaceId], references: [workspaces.id] }),
}));

export const campaignsRelations = relations(campaigns, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [campaigns.workspaceId], references: [workspaces.id] }),
  steps: many(campaignSteps),
  results: many(campaignResults),
}));

export const campaignStepsRelations = relations(campaignSteps, ({ one }) => ({
  campaign: one(campaigns, { fields: [campaignSteps.campaignId], references: [campaigns.id] }),
}));

export const campaignResultsRelations = relations(campaignResults, ({ one }) => ({
  campaign: one(campaigns, { fields: [campaignResults.campaignId], references: [campaigns.id] }),
  contact: one(contacts, { fields: [campaignResults.contactId], references: [contacts.id] }),
  step: one(campaignSteps, { fields: [campaignResults.stepId], references: [campaignSteps.id] }),
}));

export const contactListsRelations = relations(contactLists, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [contactLists.workspaceId], references: [workspaces.id] }),
  members: many(contactListMembers),
}));

export const contactListMembersRelations = relations(contactListMembers, ({ one }) => ({
  list: one(contactLists, { fields: [contactListMembers.listId], references: [contactLists.id] }),
  contact: one(contacts, { fields: [contactListMembers.contactId], references: [contacts.id] }),
}));

export const channelCredentialsRelations = relations(channelCredentials, ({ one }) => ({
  workspace: one(workspaces, { fields: [channelCredentials.workspaceId], references: [workspaces.id] }),
}));

export const agentsRelations = relations(agents, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [agents.workspaceId], references: [workspaces.id] }),
  department: one(departments, { fields: [agents.departmentId], references: [departments.id] }),
  team: one(teams, { fields: [agents.teamId], references: [teams.id] }),
  modalities: many(agentModalities),
  channels: many(agentChannels),
  knowledgeLinks: many(agentKnowledgeLinks),
  workflowTriggers: many(agentWorkflowTriggers),
  assignments: many(agentAssignments),
}));

export const agentModalitiesRelations = relations(agentModalities, ({ one }) => ({
  agent: one(agents, { fields: [agentModalities.agentId], references: [agents.id] }),
}));

export const agentChannelsRelations = relations(agentChannels, ({ one }) => ({
  agent: one(agents, { fields: [agentChannels.agentId], references: [agents.id] }),
}));

export const agentKnowledgeLinksRelations = relations(agentKnowledgeLinks, ({ one }) => ({
  agent: one(agents, { fields: [agentKnowledgeLinks.agentId], references: [agents.id] }),
  knowledgeSource: one(knowledgeSources, { fields: [agentKnowledgeLinks.knowledgeSourceId], references: [knowledgeSources.id] }),
}));

export const agentWorkflowTriggersRelations = relations(agentWorkflowTriggers, ({ one }) => ({
  agent: one(agents, { fields: [agentWorkflowTriggers.agentId], references: [agents.id] }),
  workflow: one(workflows, { fields: [agentWorkflowTriggers.workflowId], references: [workflows.id] }),
}));

export const agentAssignmentsRelations = relations(agentAssignments, ({ one }) => ({
  conversation: one(conversations, { fields: [agentAssignments.conversationId], references: [conversations.id] }),
  agent: one(agents, { fields: [agentAssignments.agentId], references: [agents.id] }),
  handedOffFromAgent: one(agents, { fields: [agentAssignments.handedOffFromAgentId], references: [agents.id] }),
}));

export const agentHandoffLogRelations = relations(agentHandoffLog, ({ one }) => ({
  conversation: one(conversations, { fields: [agentHandoffLog.conversationId], references: [conversations.id] }),
  fromAgent: one(agents, { fields: [agentHandoffLog.fromAgentId], references: [agents.id] }),
  toAgent: one(agents, { fields: [agentHandoffLog.toAgentId], references: [agents.id] }),
}));

export const globalKnowledgeSourcesRelations = relations(globalKnowledgeSources, ({ one }) => ({
  workspace: one(workspaces, { fields: [globalKnowledgeSources.workspaceId], references: [workspaces.id] }),
  knowledgeSource: one(knowledgeSources, { fields: [globalKnowledgeSources.knowledgeSourceId], references: [knowledgeSources.id] }),
}));

export type Account = typeof accounts.$inferSelect;
export type InsertAccount = typeof accounts.$inferInsert;
export type Workspace = typeof workspaces.$inferSelect;
export type InsertWorkspace = typeof workspaces.$inferInsert;
export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type UserWorkspace = typeof userWorkspaces.$inferSelect;
export type InsertUserWorkspace = typeof userWorkspaces.$inferInsert;
export type Contact = typeof contacts.$inferSelect;
export type InsertContact = typeof contacts.$inferInsert;
export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = typeof conversations.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = typeof messages.$inferInsert;
export type Task = typeof tasks.$inferSelect;
export type InsertTask = typeof tasks.$inferInsert;
export type Form = typeof forms.$inferSelect;
export type InsertForm = typeof forms.$inferInsert;
export type Workflow = typeof workflows.$inferSelect;
export type InsertWorkflow = typeof workflows.$inferInsert;
export type WorkflowRun = typeof workflowRuns.$inferSelect;
export type InsertWorkflowRun = typeof workflowRuns.$inferInsert;
export type KnowledgeSource = typeof knowledgeSources.$inferSelect;
export type InsertKnowledgeSource = typeof knowledgeSources.$inferInsert;
export type KnowledgeChunk = typeof knowledgeChunks.$inferSelect;
export type InsertKnowledgeChunk = typeof knowledgeChunks.$inferInsert;
export type CrawlJob = typeof crawlJobs.$inferSelect;
export type InsertCrawlJob = typeof crawlJobs.$inferInsert;
export type Campaign = typeof campaigns.$inferSelect;
export type InsertCampaign = typeof campaigns.$inferInsert;
export type ContactList = typeof contactLists.$inferSelect;
export type InsertContactList = typeof contactLists.$inferInsert;
export type ChannelCredential = typeof channelCredentials.$inferSelect;
export type InsertChannelCredential = typeof channelCredentials.$inferInsert;
export type Agent = typeof agents.$inferSelect;
export type InsertAgent = typeof agents.$inferInsert;
export type AgentModality = typeof agentModalities.$inferSelect;
export type InsertAgentModality = typeof agentModalities.$inferInsert;
export type AgentChannel = typeof agentChannels.$inferSelect;
export type InsertAgentChannel = typeof agentChannels.$inferInsert;
export type AgentKnowledgeLink = typeof agentKnowledgeLinks.$inferSelect;
export type InsertAgentKnowledgeLink = typeof agentKnowledgeLinks.$inferInsert;
export type AgentWorkflowTrigger = typeof agentWorkflowTriggers.$inferSelect;
export type InsertAgentWorkflowTrigger = typeof agentWorkflowTriggers.$inferInsert;
export type AgentAssignment = typeof agentAssignments.$inferSelect;
export type InsertAgentAssignment = typeof agentAssignments.$inferInsert;
export type AgentHandoffLog = typeof agentHandoffLog.$inferSelect;
export type InsertAgentHandoffLog = typeof agentHandoffLog.$inferInsert;
export type GlobalKnowledgeSource = typeof globalKnowledgeSources.$inferSelect;
export type InsertGlobalKnowledgeSource = typeof globalKnowledgeSources.$inferInsert;
