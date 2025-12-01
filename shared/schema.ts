import { pgTable, uuid, varchar, text, timestamp, jsonb, integer, boolean, real, primaryKey, vector, index } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const accounts = pgTable("accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  themeConfig: jsonb("theme_config").$type<{ primaryColor: string; sidebarBg: string }>(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const workspaces = pgTable("workspaces", {
  id: uuid("id").primaryKey().defaultRandom(),
  accountId: uuid("account_id").references(() => accounts.id).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const departments = pgTable("departments", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const teams = pgTable("teams", {
  id: uuid("id").primaryKey().defaultRandom(),
  departmentId: uuid("department_id").references(() => departments.id).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).unique().notNull(),
  passwordHash: varchar("password_hash", { length: 255 }),
  name: varchar("name", { length: 255 }),
  role: varchar("role", { length: 50 }).default("agent"),
  accountId: uuid("account_id").references(() => accounts.id),
  teamId: uuid("team_id").references(() => teams.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const userWorkspaces = pgTable("user_workspaces", {
  userId: uuid("user_id").references(() => users.id).notNull(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  role: varchar("role", { length: 50 }).default("member"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.userId, table.workspaceId] }),
}));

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
  status: varchar("status", { length: 50 }).default("draft"),
  schema: jsonb("schema"),
  settings: jsonb("settings"),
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
  status: varchar("status", { length: 50 }).default("running"),
  startedAt: timestamp("started_at").defaultNow(),
  completedAt: timestamp("completed_at"),
  result: jsonb("result"),
  error: text("error"),
});

export const knowledgeSources = pgTable("knowledge_sources", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  type: varchar("type", { length: 50 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  detail: text("detail"),
  status: varchar("status", { length: 50 }).default("pending"),
  lastIndexed: timestamp("last_indexed"),
  createdAt: timestamp("created_at").defaultNow(),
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

export const campaigns = pgTable("campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  status: varchar("status", { length: 50 }).default("draft"),
  audience: jsonb("audience"),
  channel: varchar("channel", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow(),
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

export const accountsRelations = relations(accounts, ({ many }) => ({
  workspaces: many(workspaces),
  users: many(users),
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
}));

export const departmentsRelations = relations(departments, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [departments.workspaceId], references: [workspaces.id] }),
  teams: many(teams),
}));

export const teamsRelations = relations(teams, ({ one, many }) => ({
  department: one(departments, { fields: [teams.departmentId], references: [departments.id] }),
  users: many(users),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  account: one(accounts, { fields: [users.accountId], references: [accounts.id] }),
  team: one(teams, { fields: [users.teamId], references: [teams.id] }),
  userWorkspaces: many(userWorkspaces),
}));

export const userWorkspacesRelations = relations(userWorkspaces, ({ one }) => ({
  user: one(users, { fields: [userWorkspaces.userId], references: [users.id] }),
  workspace: one(workspaces, { fields: [userWorkspaces.workspaceId], references: [workspaces.id] }),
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
export type Campaign = typeof campaigns.$inferSelect;
export type InsertCampaign = typeof campaigns.$inferInsert;
export type ContactList = typeof contactLists.$inferSelect;
export type InsertContactList = typeof contactLists.$inferInsert;
export type ChannelCredential = typeof channelCredentials.$inferSelect;
export type InsertChannelCredential = typeof channelCredentials.$inferInsert;
