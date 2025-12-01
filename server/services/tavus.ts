const TAVUS_API_URL = 'https://tavusapi.com/v2';

export interface TavusConversation {
  conversation_id: string;
  conversation_name?: string;
  status: string;
  conversation_url: string;
  replica_id: string;
  persona_id?: string;
  created_at: string;
}

export interface TavusReplica {
  replica_id: string;
  replica_name: string;
  thumbnail_video_url?: string;
  training_progress?: string;
  status: string;
  created_at: string;
}

export interface TavusPersona {
  persona_id: string;
  persona_name: string;
  system_prompt?: string;
  created_at: string;
}

export interface CreateConversationOptions {
  replicaId: string;
  personaId?: string;
  conversationName?: string;
  customGreeting?: string;
  context?: string;
  maxDuration?: number;
  enableRecording?: boolean;
  callbackUrl?: string;
  testMode?: boolean;
}

class TavusService {
  private apiKey: string | null = null;

  setApiKey(key: string) {
    this.apiKey = key;
  }

  getApiKey(): string | null {
    return this.apiKey || process.env.TAVUS_API_KEY || null;
  }

  isConfigured(): boolean {
    return !!this.getApiKey();
  }

  private getHeaders(): Record<string, string> {
    const key = this.getApiKey();
    if (!key) {
      throw new Error('Tavus API key not configured');
    }
    return {
      'x-api-key': key,
      'Content-Type': 'application/json',
    };
  }

  async listReplicas(): Promise<TavusReplica[]> {
    const response = await fetch(`${TAVUS_API_URL}/replicas`, {
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to list replicas: ${error}`);
    }

    const data = await response.json();
    return data.data || [];
  }

  async getReplica(replicaId: string): Promise<TavusReplica> {
    const response = await fetch(`${TAVUS_API_URL}/replicas/${replicaId}`, {
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get replica: ${error}`);
    }

    return response.json();
  }

  async listPersonas(): Promise<TavusPersona[]> {
    const response = await fetch(`${TAVUS_API_URL}/personas`, {
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to list personas: ${error}`);
    }

    const data = await response.json();
    return data.data || [];
  }

  async createConversation(options: CreateConversationOptions): Promise<TavusConversation> {
    const {
      replicaId,
      personaId,
      conversationName,
      customGreeting,
      context,
      maxDuration = 600,
      enableRecording = false,
      callbackUrl,
      testMode = false,
    } = options;

    const body: Record<string, unknown> = {
      replica_id: replicaId,
      test_mode: testMode,
      properties: {
        max_duration: maxDuration,
        enable_recording: enableRecording,
      },
    };

    if (personaId) body.persona_id = personaId;
    if (conversationName) body.conversation_name = conversationName;
    if (customGreeting) body.custom_greeting = customGreeting;
    if (context) body.conversational_context = context;
    if (callbackUrl) body.callback_url = callbackUrl;

    const response = await fetch(`${TAVUS_API_URL}/conversations`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to create conversation: ${error}`);
    }

    return response.json();
  }

  async getConversation(conversationId: string): Promise<TavusConversation> {
    const response = await fetch(`${TAVUS_API_URL}/conversations/${conversationId}`, {
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get conversation: ${error}`);
    }

    return response.json();
  }

  async listConversations(): Promise<TavusConversation[]> {
    const response = await fetch(`${TAVUS_API_URL}/conversations`, {
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to list conversations: ${error}`);
    }

    const data = await response.json();
    return data.data || [];
  }

  async endConversation(conversationId: string): Promise<void> {
    const response = await fetch(`${TAVUS_API_URL}/conversations/${conversationId}/end`, {
      method: 'POST',
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to end conversation: ${error}`);
    }
  }

  async deleteConversation(conversationId: string): Promise<void> {
    const response = await fetch(`${TAVUS_API_URL}/conversations/${conversationId}`, {
      method: 'DELETE',
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to delete conversation: ${error}`);
    }
  }
}

export const tavusService = new TavusService();
