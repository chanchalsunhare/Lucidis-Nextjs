const API_BASE = '/api';

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
}

class ApiClient {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('auth_token', token);
    } else {
      localStorage.removeItem('auth_token');
    }
  }

  getToken(): string | null {
    if (!this.token) {
      this.token = localStorage.getItem('auth_token');
    }
    return this.token;
  }

  async request<T>(endpoint: string, options: ApiOptions = {}): Promise<T> {
    const { method = 'GET', body } = options;
    
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    
    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(error.error || 'Request failed');
    }

    return response.json();
  }

  async login(email: string, password: string) {
    const result = await this.request<{ 
      token: string; 
      user: { id: string; email: string; name: string; role: string };
      account: { id: string; name: string } | null;
      workspaces: { id: string; name: string }[];
    }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    this.setToken(result.token);
    return result;
  }

  async register(email: string, password: string, name: string) {
    const result = await this.request<{ 
      token: string; 
      user: { id: string; email: string; name: string; role: string };
      account: { id: string; name: string };
      workspace: { id: string; name: string };
    }>('/auth/register', {
      method: 'POST',
      body: { email, password, name },
    });
    this.setToken(result.token);
    return result;
  }

  async getMe() {
    return this.request<{ 
      user: { id: string; email: string; name: string; role: string };
      account: { id: string; name: string } | null;
      workspaces: { id: string; name: string }[];
    }>('/auth/me');
  }

  logout() {
    this.setToken(null);
  }

  async getContacts(workspaceId: string) {
    return this.request<Contact[]>(`/workspaces/${workspaceId}/contacts`);
  }

  async createContact(workspaceId: string, data: { name: string; email?: string; phone?: string }) {
    return this.request<Contact>(`/workspaces/${workspaceId}/contacts`, {
      method: 'POST',
      body: data,
    });
  }

  async getConversations(workspaceId: string, filters?: { channel?: string; status?: string }) {
    let query = '';
    if (filters) {
      const params = new URLSearchParams();
      if (filters.channel) params.set('channel', filters.channel);
      if (filters.status) params.set('status', filters.status);
      query = params.toString() ? `?${params.toString()}` : '';
    }
    return this.request<Conversation[]>(`/workspaces/${workspaceId}/conversations${query}`);
  }

  async createConversation(workspaceId: string, data: { contactId?: string; channel?: string; subject?: string }) {
    return this.request<Conversation>(`/workspaces/${workspaceId}/conversations`, {
      method: 'POST',
      body: data,
    });
  }

  async updateConversation(conversationId: string, data: { status?: string; assignedUserId?: string }) {
    return this.request<Conversation>(`/conversations/${conversationId}`, {
      method: 'PATCH',
      body: data,
    });
  }

  async getMessages(conversationId: string) {
    return this.request<Message[]>(`/conversations/${conversationId}/messages`);
  }

  async updateContact(contactId: string, data: Partial<Omit<Contact, 'id' | 'createdAt' | 'workspaceId'>>) {
    return this.request<Contact>(`/contacts/${contactId}`, {
      method: 'PATCH',
      body: data,
    });
  }

  async deleteContact(contactId: string) {
    return this.request<{ success: boolean }>(`/contacts/${contactId}`, {
      method: 'DELETE',
    });
  }

  async searchContacts(workspaceId: string, query: string) {
    return this.request<Contact[]>(`/workspaces/${workspaceId}/contacts/search?q=${encodeURIComponent(query)}`);
  }

  async sendMessage(conversationId: string, content: string) {
    return this.request<Message>(`/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: { content, senderType: 'agent' },
    });
  }

  async getTasks(workspaceId: string) {
    return this.request<Task[]>(`/workspaces/${workspaceId}/tasks`);
  }

  async createTask(workspaceId: string, data: { title: string; description?: string; priority?: string; dueDate?: string }) {
    return this.request<Task>(`/workspaces/${workspaceId}/tasks`, {
      method: 'POST',
      body: data,
    });
  }

  async updateTask(taskId: string, data: { status?: string; title?: string }) {
    return this.request<Task>(`/tasks/${taskId}`, {
      method: 'PATCH',
      body: data,
    });
  }

  async getForms(workspaceId: string) {
    return this.request<Form[]>(`/workspaces/${workspaceId}/forms`);
  }

  async createForm(workspaceId: string, data: { name: string; schema?: unknown }) {
    return this.request<Form>(`/workspaces/${workspaceId}/forms`, {
      method: 'POST',
      body: data,
    });
  }

  async getWorkflows(workspaceId: string) {
    return this.request<Workflow[]>(`/workspaces/${workspaceId}/workflows`);
  }

  async createWorkflow(workspaceId: string, data: { name: string; definition?: unknown }) {
    return this.request<Workflow>(`/workspaces/${workspaceId}/workflows`, {
      method: 'POST',
      body: data,
    });
  }

  async getKnowledgeSources(workspaceId: string) {
    return this.request<KnowledgeSource[]>(`/workspaces/${workspaceId}/knowledge`);
  }

  async createKnowledgeSource(workspaceId: string, data: {
    name: string;
    type: 'document' | 'url' | 'faq' | 'policy';
    content: string;
  }) {
    return this.request<{ sourceId: string; chunkCount: number }>(`/workspaces/${workspaceId}/knowledge`, {
      method: 'POST',
      body: data,
    });
  }

  async deleteKnowledgeSource(workspaceId: string, sourceId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/knowledge/${sourceId}`, {
      method: 'DELETE',
    });
  }

  async reindexKnowledgeSource(workspaceId: string, sourceId: string) {
    return this.request<{ success: boolean; chunkCount: number }>(`/workspaces/${workspaceId}/knowledge/${sourceId}/reindex`, {
      method: 'POST',
    });
  }

  async searchKnowledge(workspaceId: string, query: string, topK?: number) {
    return this.request<SearchResult[]>(`/workspaces/${workspaceId}/knowledge/search`, {
      method: 'POST',
      body: { query, topK },
    });
  }

  async generateAIResponse(workspaceId: string, query: string, conversationId?: string) {
    return this.request<RAGResponse>(`/workspaces/${workspaceId}/ai/generate`, {
      method: 'POST',
      body: { query, conversationId },
    });
  }

  async getCampaigns(workspaceId: string) {
    return this.request<Campaign[]>(`/workspaces/${workspaceId}/campaigns`);
  }

  async getContactLists(workspaceId: string) {
    return this.request<ContactList[]>(`/workspaces/${workspaceId}/lists`);
  }

  async getVoices() {
    return this.request<Voice[]>('/voice/voices');
  }

  async textToSpeech(text: string, voiceId?: string): Promise<Blob> {
    const token = this.getToken();
    const response = await fetch(`${API_BASE}/voice/tts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ text, voiceId }),
    });

    if (!response.ok) {
      throw new Error('Text-to-speech failed');
    }

    return response.blob();
  }

  async speechToText(audioBlob: Blob): Promise<{ text: string }> {
    const token = this.getToken();
    const response = await fetch(`${API_BASE}/voice/stt`, {
      method: 'POST',
      headers: {
        'Content-Type': 'audio/webm',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      },
      body: audioBlob,
    });

    if (!response.ok) {
      throw new Error('Speech-to-text failed');
    }

    return response.json();
  }

  async getAvatarReplicas(workspaceId: string) {
    return this.request<AvatarReplica[]>(`/workspaces/${workspaceId}/avatar/replicas`);
  }

  async getAvatarPersonas(workspaceId: string) {
    return this.request<AvatarPersona[]>(`/workspaces/${workspaceId}/avatar/personas`);
  }

  async createAvatarConversation(workspaceId: string, data: {
    replicaId: string;
    personaId?: string;
    conversationName?: string;
    customGreeting?: string;
    context?: string;
    maxDuration?: number;
    enableRecording?: boolean;
    testMode?: boolean;
  }) {
    return this.request<AvatarConversation>(`/workspaces/${workspaceId}/avatar/conversations`, {
      method: 'POST',
      body: data,
    });
  }

  async getAvatarConversations(workspaceId: string) {
    return this.request<AvatarConversation[]>(`/workspaces/${workspaceId}/avatar/conversations`);
  }

  async getAvatarConversation(workspaceId: string, conversationId: string) {
    return this.request<AvatarConversation>(`/workspaces/${workspaceId}/avatar/conversations/${conversationId}`);
  }

  async endAvatarConversation(workspaceId: string, conversationId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/avatar/conversations/${conversationId}/end`, {
      method: 'POST',
    });
  }

  async getAgents(workspaceId: string) {
    return this.request<Agent[]>(`/workspaces/${workspaceId}/agents`);
  }

  async getAgent(workspaceId: string, agentId: string) {
    return this.request<Agent>(`/workspaces/${workspaceId}/agents/${agentId}`);
  }

  async createAgent(workspaceId: string, data: {
    name: string;
    description?: string;
    persona?: string;
    instructions?: string;
    departmentId?: string;
    teamId?: string;
    voiceConfig?: Record<string, unknown>;
    avatarConfig?: Record<string, unknown>;
    capabilities?: Record<string, unknown>;
  }) {
    return this.request<Agent>(`/workspaces/${workspaceId}/agents`, {
      method: 'POST',
      body: data,
    });
  }

  async updateAgent(workspaceId: string, agentId: string, data: Partial<{
    name: string;
    description: string;
    persona: string;
    instructions: string;
    status: string;
    voiceConfig: Record<string, unknown>;
    avatarConfig: Record<string, unknown>;
    capabilities: Record<string, unknown>;
  }>) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/agents/${agentId}`, {
      method: 'PATCH',
      body: data,
    });
  }

  async deleteAgent(workspaceId: string, agentId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/agents/${agentId}`, {
      method: 'DELETE',
    });
  }

  async toggleAgentModality(workspaceId: string, agentId: string, modality: string, enabled: boolean) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/agents/${agentId}/modalities/${modality}/toggle`, {
      method: 'POST',
      body: { enabled },
    });
  }

  async toggleAgentChannel(workspaceId: string, agentId: string, channel: string, enabled: boolean) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/agents/${agentId}/channels/${channel}/toggle`, {
      method: 'POST',
      body: { enabled },
    });
  }

  async linkAgentKnowledge(workspaceId: string, agentId: string, knowledgeSourceId: string, scope: string = 'agent') {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/agents/${agentId}/knowledge`, {
      method: 'POST',
      body: { knowledgeSourceId, scope },
    });
  }

  async unlinkAgentKnowledge(workspaceId: string, agentId: string, knowledgeSourceId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/agents/${agentId}/knowledge/${knowledgeSourceId}`, {
      method: 'DELETE',
    });
  }

  async linkAgentWorkflow(workspaceId: string, agentId: string, workflowId: string, triggerType: string, condition?: Record<string, unknown>) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/agents/${agentId}/workflows`, {
      method: 'POST',
      body: { workflowId, triggerType, condition },
    });
  }

  async unlinkAgentWorkflow(workspaceId: string, agentId: string, workflowId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/agents/${agentId}/workflows/${workflowId}`, {
      method: 'DELETE',
    });
  }

  async getGlobalKnowledge(workspaceId: string) {
    return this.request<GlobalKnowledgeSource[]>(`/workspaces/${workspaceId}/knowledge/global`);
  }

  async setGlobalKnowledge(workspaceId: string, knowledgeSourceId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/knowledge/global`, {
      method: 'POST',
      body: { knowledgeSourceId },
    });
  }

  async removeGlobalKnowledge(workspaceId: string, knowledgeSourceId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/knowledge/global/${knowledgeSourceId}`, {
      method: 'DELETE',
    });
  }

  async assignAgentToConversation(workspaceId: string, conversationId: string, agentId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/conversations/${conversationId}/assign-agent`, {
      method: 'POST',
      body: { agentId },
    });
  }

  async handoffConversation(workspaceId: string, conversationId: string, fromAgentId: string, toAgentId: string, reason?: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/conversations/${conversationId}/handoff`, {
      method: 'POST',
      body: { fromAgentId, toAgentId, reason, triggeredBy: 'manual' },
    });
  }
}

export interface SearchResult {
  chunkId: string;
  sourceId: string;
  sourceName: string;
  content: string;
  similarity: number;
}

export interface RAGResponse {
  answer: string;
  sources: Array<{
    sourceId: string;
    sourceName: string;
    excerpt: string;
  }>;
  confidence: number;
}

export interface AvatarReplica {
  replica_id: string;
  replica_name: string;
  thumbnail_video_url?: string;
  training_progress?: string;
  status: string;
  created_at: string;
}

export interface AvatarPersona {
  persona_id: string;
  persona_name: string;
  system_prompt?: string;
  created_at: string;
}

export interface AvatarConversation {
  conversation_id: string;
  conversation_name?: string;
  status: string;
  conversation_url: string;
  replica_id: string;
  persona_id?: string;
  created_at: string;
}

export interface Contact {
  id: string;
  workspaceId: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  sentimentScore: number | null;
  customFields: Record<string, unknown> | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  contactId: string;
  workspaceId: string;
  status: string;
  subject: string | null;
  channel: string | null;
  unreadCount: number;
  assignedUserId: string | null;
  lastMessageAt: string | null;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderType: string | null;
  senderId: string | null;
  content: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface Task {
  id: string;
  workspaceId: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  assigneeId: string | null;
  linkedConversationId: string | null;
  createdAt: string;
}

export interface Form {
  id: string;
  workspaceId: string;
  name: string;
  status: string;
  schema: unknown;
  settings: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface Workflow {
  id: string;
  workspaceId: string;
  name: string;
  status: string;
  description: string | null;
  definition: unknown;
  triggerConfig: unknown;
  lastRun: string | null;
  createdAt: string;
}

export interface KnowledgeSource {
  id: string;
  workspaceId: string;
  type: string;
  name: string;
  detail: string | null;
  status: string;
  lastIndexed: string | null;
  createdAt: string;
}

export interface Campaign {
  id: string;
  workspaceId: string;
  name: string;
  status: string;
  audience: unknown;
  channel: string | null;
  createdAt: string;
}

export interface ContactList {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  createdAt: string;
}

export interface Voice {
  voice_id: string;
  name: string;
  category: string;
  description?: string;
  preview_url?: string;
  labels?: Record<string, string>;
}

export interface Agent {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  persona: string | null;
  instructions: string | null;
  departmentId: string | null;
  teamId: string | null;
  voiceConfig: Record<string, unknown> | null;
  avatarConfig: Record<string, unknown> | null;
  capabilities: Record<string, unknown> | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  modalities?: AgentModality[];
  channels?: AgentChannel[];
  knowledgeLinks?: AgentKnowledgeLink[];
  workflowTriggers?: AgentWorkflowTrigger[];
}

export interface AgentModality {
  id: string;
  agentId: string;
  modality: string;
  enabled: boolean;
  config: Record<string, unknown> | null;
}

export interface AgentChannel {
  id: string;
  agentId: string;
  channel: string;
  enabled: boolean;
  config: Record<string, unknown> | null;
}

export interface AgentKnowledgeLink {
  id: string;
  agentId: string;
  knowledgeSourceId: string;
  scope: string;
}

export interface AgentWorkflowTrigger {
  id: string;
  agentId: string;
  workflowId: string;
  triggerType: string;
  condition: Record<string, unknown> | null;
}

export interface GlobalKnowledgeSource {
  id: string;
  workspaceId: string;
  knowledgeSourceId: string;
  createdAt: string;
}

export const api = new ApiClient();
