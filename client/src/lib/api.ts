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

  async login(email: string, password: string, twoFactorCode?: string) {
    const result = await this.request<{ 
      token?: string; 
      user?: { id: string; email: string; name: string; role: string; twoFactorEnabled?: boolean };
      account?: { id: string; name: string } | null;
      workspaces?: { id: string; name: string }[];
      requiresTwoFactor?: boolean;
      message?: string;
    }>('/auth/login', {
      method: 'POST',
      body: { email, password, twoFactorCode },
    });
    
    if (result.requiresTwoFactor) {
      return result;
    }
    
    if (result.token) {
      this.setToken(result.token);
    }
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

  async changePassword(currentPassword: string, newPassword: string) {
    return this.request<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    });
  }

  async forgotPassword(email: string) {
    return this.request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    });
  }

  async resetPassword(token: string, newPassword: string) {
    return this.request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword },
    });
  }

  async verifyResetToken(token: string) {
    return this.request<{ valid: boolean }>(`/auth/verify-reset-token/${token}`);
  }

  // Two-Factor Authentication
  async get2FAStatus() {
    return this.request<{ enabled: boolean }>('/auth/2fa/status');
  }

  async setup2FA() {
    return this.request<{ secret: string; qrCode: string; message: string }>('/auth/2fa/setup', {
      method: 'POST',
    });
  }

  async verify2FA(code: string) {
    return this.request<{ success: boolean; message: string; backupCodes: string[] }>('/auth/2fa/verify', {
      method: 'POST',
      body: { code },
    });
  }

  async disable2FA(password: string, code?: string) {
    return this.request<{ success: boolean; message: string }>('/auth/2fa/disable', {
      method: 'POST',
      body: { password, code },
    });
  }

  async getBackupCodes() {
    return this.request<{ backupCodes: string[]; remainingCount: number }>('/auth/2fa/backup-codes');
  }

  async regenerateBackupCodes(password: string) {
    return this.request<{ success: boolean; message: string; backupCodes: string[] }>('/auth/2fa/regenerate-backup-codes', {
      method: 'POST',
      body: { password },
    });
  }

  async getUserSettings() {
    return this.request<{
      timezone?: string;
      dateFormat?: string;
      notifications?: {
        emailNewMessages?: boolean;
        dailyDigest?: boolean;
        smsUrgent?: boolean;
      };
    }>('/user/settings');
  }

  async updateUserSettings(settings: {
    timezone?: string;
    dateFormat?: string;
    notifications?: {
      emailNewMessages?: boolean;
      dailyDigest?: boolean;
      smsUrgent?: boolean;
    };
  }) {
    return this.request<{ message: string; settings: unknown }>('/user/settings', {
      method: 'PATCH',
      body: settings,
    });
  }

  async getForms(workspaceId: string) {
    return this.request<Form[]>(`/workspaces/${workspaceId}/forms`);
  }

  async getForm(workspaceId: string, formId: string) {
    return this.request<Form>(`/workspaces/${workspaceId}/forms/${formId}`);
  }

  async createForm(workspaceId: string, data: {
    name: string;
    description?: string;
    schema?: FormSchema;
    settings?: FormSettings;
    status?: string;
  }) {
    return this.request<Form>(`/workspaces/${workspaceId}/forms`, {
      method: 'POST',
      body: data,
    });
  }

  async updateForm(workspaceId: string, formId: string, data: {
    name?: string;
    description?: string;
    schema?: FormSchema;
    settings?: FormSettings;
    status?: string;
  }) {
    return this.request<Form>(`/workspaces/${workspaceId}/forms/${formId}`, {
      method: 'PATCH',
      body: data,
    });
  }

  async deleteForm(workspaceId: string, formId: string) {
    return this.request<{ message: string }>(`/workspaces/${workspaceId}/forms/${formId}`, {
      method: 'DELETE',
    });
  }

  async getFormSubmissions(workspaceId: string, formId: string) {
    return this.request<FormSubmission[]>(`/workspaces/${workspaceId}/forms/${formId}/submissions`);
  }

  async getPublicForm(slug: string) {
    return this.request<Form>(`/public/forms/${slug}`);
  }

  async submitPublicForm(slug: string, data: { data: Record<string, unknown>; contactInfo?: { name?: string; email?: string; phone?: string } }) {
    return this.request<{ success: boolean; message: string }>(`/public/forms/${slug}/submit`, {
      method: 'POST',
      body: data,
    });
  }

  async getCampaigns(workspaceId: string) {
    return this.request<Campaign[]>(`/workspaces/${workspaceId}/campaigns`);
  }

  async getCampaign(workspaceId: string, campaignId: string) {
    return this.request<Campaign>(`/workspaces/${workspaceId}/campaigns/${campaignId}`);
  }

  async createCampaign(workspaceId: string, data: {
    name: string;
    description?: string;
    channel?: string;
    subject?: string;
    content?: string;
    listId?: string;
    scheduledAt?: string;
  }) {
    return this.request<Campaign>(`/workspaces/${workspaceId}/campaigns`, {
      method: 'POST',
      body: data,
    });
  }

  async updateCampaign(workspaceId: string, campaignId: string, data: {
    name?: string;
    description?: string;
    channel?: string;
    subject?: string;
    content?: string;
    listId?: string;
    scheduledAt?: string;
    status?: string;
  }) {
    return this.request<Campaign>(`/workspaces/${workspaceId}/campaigns/${campaignId}`, {
      method: 'PATCH',
      body: data,
    });
  }

  async deleteCampaign(workspaceId: string, campaignId: string) {
    return this.request<{ message: string }>(`/workspaces/${workspaceId}/campaigns/${campaignId}`, {
      method: 'DELETE',
    });
  }

  async sendCampaign(workspaceId: string, campaignId: string) {
    return this.request<{ success: boolean; message: string; sentCount: number }>(`/workspaces/${workspaceId}/campaigns/${campaignId}/send`, {
      method: 'POST',
    });
  }

  async getLists(workspaceId: string) {
    return this.request<ContactList[]>(`/workspaces/${workspaceId}/lists`);
  }

  async createList(workspaceId: string, data: { name: string; description?: string }) {
    return this.request<ContactList>(`/workspaces/${workspaceId}/lists`, {
      method: 'POST',
      body: data,
    });
  }

  async getListMembers(workspaceId: string, listId: string) {
    return this.request<ListMember[]>(`/workspaces/${workspaceId}/lists/${listId}/members`);
  }

  async addListMembers(workspaceId: string, listId: string, contactIds: string[]) {
    return this.request<{ message: string }>(`/workspaces/${workspaceId}/lists/${listId}/members`, {
      method: 'POST',
      body: { contactIds },
    });
  }

  async removeListMember(workspaceId: string, listId: string, contactId: string) {
    return this.request<{ message: string }>(`/workspaces/${workspaceId}/lists/${listId}/members/${contactId}`, {
      method: 'DELETE',
    });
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

  async getWorkflows(workspaceId: string) {
    return this.request<Workflow[]>(`/workspaces/${workspaceId}/workflows`);
  }

  async createWorkflow(workspaceId: string, data: { name: string; definition?: unknown }) {
    return this.request<Workflow>(`/workspaces/${workspaceId}/workflows`, {
      method: 'POST',
      body: data,
    });
  }

  async getWorkflow(workspaceId: string, workflowId: string) {
    return this.request<Workflow>(`/workspaces/${workspaceId}/workflows/${workflowId}`);
  }

  async updateWorkflow(workspaceId: string, workflowId: string, data: { 
    name?: string; 
    definition?: unknown;
    triggerConfig?: unknown;
    status?: string;
    description?: string;
  }) {
    return this.request<Workflow>(`/workspaces/${workspaceId}/workflows/${workflowId}`, {
      method: 'PATCH',
      body: data,
    });
  }

  async deleteWorkflow(workspaceId: string, workflowId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/workflows/${workflowId}`, {
      method: 'DELETE',
    });
  }

  async triggerWorkflow(workspaceId: string, workflowId: string, context?: Record<string, unknown>) {
    return this.request<{ runId: string; status: string }>(`/workspaces/${workspaceId}/workflows/${workflowId}/trigger`, {
      method: 'POST',
      body: { context },
    });
  }

  async getWorkflowRuns(workspaceId: string, workflowId: string) {
    return this.request<WorkflowRun[]>(`/workspaces/${workspaceId}/workflows/${workflowId}/runs`);
  }

  async toggleWorkflow(workspaceId: string, workflowId: string) {
    return this.request<Workflow>(`/workspaces/${workspaceId}/workflows/${workflowId}/toggle`, {
      method: 'POST',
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

  async getKnowledgeSource(workspaceId: string, sourceId: string) {
    return this.request<KnowledgeSource>(`/workspaces/${workspaceId}/knowledge/${sourceId}`);
  }

  async crawlUrl(workspaceId: string, data: { url: string; name?: string; schedule?: string }) {
    return this.request<{ sourceId: string; jobId: string }>(`/workspaces/${workspaceId}/knowledge/crawl-url`, {
      method: 'POST',
      body: data,
    });
  }

  async updateKnowledgeSource(workspaceId: string, sourceId: string, data: { name?: string; crawlSchedule?: string }) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/knowledge/${sourceId}`, {
      method: 'PATCH',
      body: data,
    });
  }

  async recrawlSource(workspaceId: string, sourceId: string) {
    return this.request<{ jobId: string }>(`/workspaces/${workspaceId}/knowledge/${sourceId}/recrawl`, {
      method: 'POST',
    });
  }

  async getCrawlJobs(workspaceId: string, sourceId: string, limit?: number) {
    const params = limit ? `?limit=${limit}` : '';
    return this.request<CrawlJob[]>(`/workspaces/${workspaceId}/knowledge/${sourceId}/crawl-jobs${params}`);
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

  async updateAgentVoiceConfig(workspaceId: string, agentId: string, config: Record<string, unknown>) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/agents/${agentId}/voice-config`, {
      method: 'PATCH',
      body: config,
    });
  }

  async updateAgentAvatarConfig(workspaceId: string, agentId: string, config: Record<string, unknown>) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/agents/${agentId}/avatar-config`, {
      method: 'PATCH',
      body: config,
    });
  }

  async updateAgentChannelConfig(workspaceId: string, agentId: string, channel: string, config: Record<string, unknown>) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/agents/${agentId}/channels/${channel}`, {
      method: 'PATCH',
      body: config,
    });
  }

  async getProviderStatus() {
    return this.request<Array<{ name: string; status: string; message?: string }>>('/providers/status');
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

  // Organization Management APIs
  
  async getAccount() {
    return this.request<Account>('/account');
  }

  async updateAccount(data: Partial<Account>) {
    return this.request<Account>('/account', {
      method: 'PATCH',
      body: data,
    });
  }

  async getAccountUsers() {
    return this.request<AccountUser[]>('/account/users');
  }

  async updateAccountUser(userId: string, data: { accountRole?: string; isActive?: boolean; title?: string }) {
    return this.request<AccountUser>(`/account/users/${userId}`, {
      method: 'PATCH',
      body: data,
    });
  }

  async getUserMemberships(userId: string) {
    return this.request<UserMemberships>(`/account/users/${userId}/memberships`);
  }

  async getAccountWorkspaces() {
    return this.request<Workspace[]>('/account/workspaces');
  }

  async createWorkspace(data: { name: string; description?: string; icon?: string; color?: string }) {
    return this.request<Workspace>('/account/workspaces', {
      method: 'POST',
      body: data,
    });
  }

  async updateWorkspace(workspaceId: string, data: Partial<Workspace>) {
    return this.request<Workspace>(`/workspaces/${workspaceId}`, {
      method: 'PATCH',
      body: data,
    });
  }

  async getWorkspaceMembers(workspaceId: string) {
    return this.request<WorkspaceMember[]>(`/workspaces/${workspaceId}/members`);
  }

  async addWorkspaceMember(workspaceId: string, userId: string, role: string = 'member') {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/members`, {
      method: 'POST',
      body: { userId, role },
    });
  }

  async updateWorkspaceMember(workspaceId: string, userId: string, role: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/members/${userId}`, {
      method: 'PATCH',
      body: { role },
    });
  }

  async removeWorkspaceMember(workspaceId: string, userId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/members/${userId}`, {
      method: 'DELETE',
    });
  }

  async getDepartments(workspaceId: string) {
    return this.request<Department[]>(`/workspaces/${workspaceId}/departments`);
  }

  async createDepartment(workspaceId: string, data: { name: string; description?: string; managerId?: string; icon?: string; color?: string }) {
    return this.request<Department>(`/workspaces/${workspaceId}/departments`, {
      method: 'POST',
      body: data,
    });
  }

  async updateDepartment(workspaceId: string, departmentId: string, data: Partial<Department>) {
    return this.request<Department>(`/workspaces/${workspaceId}/departments/${departmentId}`, {
      method: 'PATCH',
      body: data,
    });
  }

  async deleteDepartment(workspaceId: string, departmentId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/departments/${departmentId}`, {
      method: 'DELETE',
    });
  }

  async getDepartmentMembers(workspaceId: string, departmentId: string) {
    return this.request<DepartmentMember[]>(`/workspaces/${workspaceId}/departments/${departmentId}/members`);
  }

  async addDepartmentMember(workspaceId: string, departmentId: string, userId: string, role: string = 'member') {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/departments/${departmentId}/members`, {
      method: 'POST',
      body: { userId, role },
    });
  }

  async removeDepartmentMember(workspaceId: string, departmentId: string, userId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/departments/${departmentId}/members/${userId}`, {
      method: 'DELETE',
    });
  }

  async getTeams(workspaceId: string, departmentId: string) {
    return this.request<Team[]>(`/workspaces/${workspaceId}/departments/${departmentId}/teams`);
  }

  async createTeam(workspaceId: string, departmentId: string, data: { name: string; description?: string; leadId?: string; icon?: string; color?: string }) {
    return this.request<Team>(`/workspaces/${workspaceId}/departments/${departmentId}/teams`, {
      method: 'POST',
      body: data,
    });
  }

  async updateTeam(workspaceId: string, departmentId: string, teamId: string, data: Partial<Team>) {
    return this.request<Team>(`/workspaces/${workspaceId}/departments/${departmentId}/teams/${teamId}`, {
      method: 'PATCH',
      body: data,
    });
  }

  async deleteTeam(workspaceId: string, departmentId: string, teamId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/departments/${departmentId}/teams/${teamId}`, {
      method: 'DELETE',
    });
  }

  async getTeamMembers(workspaceId: string, departmentId: string, teamId: string) {
    return this.request<TeamMember[]>(`/workspaces/${workspaceId}/departments/${departmentId}/teams/${teamId}/members`);
  }

  async addTeamMember(workspaceId: string, departmentId: string, teamId: string, userId: string, role: string = 'member') {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/departments/${departmentId}/teams/${teamId}/members`, {
      method: 'POST',
      body: { userId, role },
    });
  }

  async removeTeamMember(workspaceId: string, departmentId: string, teamId: string, userId: string) {
    return this.request<{ success: boolean }>(`/workspaces/${workspaceId}/departments/${departmentId}/teams/${teamId}/members/${userId}`, {
      method: 'DELETE',
    });
  }

  async getInvitations() {
    return this.request<Invitation[]>('/account/invitations');
  }

  async createInvitation(data: { email: string; role?: string; workspaceId?: string; departmentId?: string; teamId?: string }) {
    return this.request<Invitation>('/account/invitations', {
      method: 'POST',
      body: data,
    });
  }

  async revokeInvitation(invitationId: string) {
    return this.request<{ success: boolean }>(`/account/invitations/${invitationId}`, {
      method: 'DELETE',
    });
  }

  async getInvitationDetails(token: string) {
    return this.request<InvitationDetails>(`/invitations/${token}`);
  }

  async acceptInvitation(token: string, data: { name?: string; password?: string }) {
    return this.request<{ success: boolean; token: string; user: { id: string; email: string; name: string } }>(`/invitations/${token}/accept`, {
      method: 'POST',
      body: data,
    });
  }

  async getActivityLog(limit?: number, offset?: number) {
    const params = new URLSearchParams();
    if (limit) params.set('limit', String(limit));
    if (offset) params.set('offset', String(offset));
    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<ActivityLogEntry[]>(`/account/activity${query}`);
  }

  async getWorkspaceHierarchy(workspaceId: string) {
    return this.request<WorkspaceHierarchy>(`/workspaces/${workspaceId}/hierarchy`);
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

export interface FormField {
  id: string;
  type: 'text' | 'email' | 'phone' | 'textarea' | 'select' | 'radio' | 'checkbox' | 'date' | 'file';
  label: string;
  required?: boolean;
  placeholder?: string;
  options?: string[];
}

export interface FormSchema {
  fields: FormField[];
}

export interface FormSettings {
  submitButtonText?: string;
  successMessage?: string;
  notifyEmail?: string;
  redirectUrl?: string;
  requireContact?: boolean;
}

export interface Form {
  id: string;
  workspaceId: string;
  name: string;
  slug: string | null;
  description: string | null;
  status: string;
  schema: FormSchema | null;
  settings: FormSettings | null;
  submissionCount: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface FormSubmission {
  id: string;
  formId: string;
  contactId: string | null;
  data: Record<string, unknown> | null;
  submittedAt: string;
  contactName?: string | null;
  contactEmail?: string | null;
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

export interface WorkflowRun {
  id: string;
  workflowId: string;
  workspaceId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  triggerType: string;
  triggerData: unknown;
  results: unknown;
  startedAt: string;
  completedAt: string | null;
  error: string | null;
}

export interface KnowledgeSource {
  id: string;
  workspaceId: string;
  type: string;
  name: string;
  detail: string | null;
  fullContent: string | null;
  sourceUrl: string | null;
  status: string;
  crawlStatus: string | null;
  crawlSchedule: string | null;
  lastIndexed: string | null;
  lastCrawledAt: string | null;
  nextCrawlAt: string | null;
  crawlError: string | null;
  chunkCount: number | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface CrawlJob {
  id: string;
  sourceId: string;
  workspaceId: string;
  jobType: string;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  pagesProcessed: number | null;
  chunksCreated: number | null;
  error: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface Campaign {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  status: string;
  channel: string | null;
  subject: string | null;
  content: string | null;
  listId: string | null;
  recipientCount: number | null;
  sentCount: number | null;
  scheduledAt: string | null;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListMember {
  contactId: string;
  addedAt: string;
  name: string | null;
  email: string | null;
  phone: string | null;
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

export interface Account {
  id: string;
  name: string;
  slug?: string;
  logo?: string;
  domain?: string;
  themeConfig?: {
    primaryColor: string;
    sidebarBg: string;
    logoUrl?: string;
    faviconUrl?: string;
  };
  subscriptionStatus?: string;
  subscriptionPlan?: string;
  subscriptionExpiresAt?: string;
  settings?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface AccountUser {
  id: string;
  email: string;
  name: string | null;
  avatar: string | null;
  title: string | null;
  accountRole: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface Workspace {
  id: string;
  accountId: string;
  name: string;
  slug?: string;
  description?: string;
  icon?: string;
  color?: string;
  settings?: Record<string, unknown>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  userId: string;
  role: string;
  createdAt: string;
  user: {
    id: string;
    email: string;
    name: string | null;
    avatar: string | null;
    title: string | null;
  };
}

export interface Department {
  id: string;
  workspaceId: string;
  name: string;
  description?: string;
  managerId?: string;
  icon?: string;
  color?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentMember {
  userId: string;
  role: string;
  user: {
    id: string;
    email: string;
    name: string | null;
    avatar: string | null;
    title: string | null;
  };
}

export interface Team {
  id: string;
  departmentId: string;
  name: string;
  description?: string;
  leadId?: string;
  icon?: string;
  color?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeamMember {
  userId: string;
  role: string;
  user: {
    id: string;
    email: string;
    name: string | null;
    avatar: string | null;
    title: string | null;
  };
}

export interface Invitation {
  id: string;
  email: string;
  token: string;
  accountId: string;
  workspaceId?: string;
  departmentId?: string;
  teamId?: string;
  role: string;
  status: string;
  invitedById: string;
  expiresAt: string;
  acceptedAt?: string;
  createdAt: string;
}

export interface InvitationDetails {
  id: string;
  email: string;
  role: string;
  status: string;
  expiresAt: string;
  accountName: string;
}

export interface ActivityLogEntry {
  id: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  userName: string | null;
  userEmail: string | null;
}

export interface WorkspaceHierarchy {
  workspace: Workspace & { members: Array<{ userId: string; role: string; userName: string; userEmail: string }> };
  departments: Array<Department & {
    members: Array<{ departmentId: string; userId: string; role: string; userName: string }>;
    teams: Array<Team & {
      members: Array<{ teamId: string; userId: string; role: string; userName: string }>;
    }>;
  }>;
}

export interface UserMemberships {
  workspaces: Array<{
    workspaceId: string;
    role: string;
    workspace: { id: string; name: string };
  }>;
  departments: Array<{
    departmentId: string;
    role: string;
    department: { id: string; name: string; workspaceId: string };
  }>;
  teams: Array<{
    teamId: string;
    role: string;
    team: { id: string; name: string; departmentId: string };
  }>;
}

export const api = new ApiClient();
