export type ChannelType = 'email' | 'sms' | 'whatsapp' | 'webchat' | 'voice' | 'avatar';
export type ModalityType = 'text' | 'voice' | 'avatar';

export interface InboundMessage {
  id: string;
  channel: ChannelType;
  modality: ModalityType;
  from: string;
  to?: string;
  content: string;
  mediaUrl?: string;
  metadata?: Record<string, unknown>;
  timestamp: Date;
}

export interface OutboundMessage {
  channel: ChannelType;
  modality: ModalityType;
  to: string;
  content: string;
  mediaUrl?: string;
  metadata?: Record<string, unknown>;
}

export interface ChannelConfig {
  enabled: boolean;
  credentials?: Record<string, string>;
  settings?: Record<string, unknown>;
}

export interface IChannelAdapter {
  readonly channel: ChannelType;
  readonly modality: ModalityType;
  
  initialize(config: ChannelConfig): Promise<void>;
  
  send(message: OutboundMessage): Promise<{ messageId: string; status: string }>;
  
  parseInbound(rawEvent: unknown): InboundMessage | null;
  
  getWebhookPath(): string;
  
  isConfigured(): boolean;
}

export interface ConversationEvent {
  type: 'message' | 'typing' | 'read' | 'delivered' | 'error';
  conversationId: string;
  channel: ChannelType;
  data: InboundMessage | { error: string } | null;
  timestamp: Date;
}

export interface AgentResponse {
  content: string;
  channel: ChannelType;
  modality: ModalityType;
  shouldHandoff?: boolean;
  handoffAgentId?: string;
  handoffReason?: string;
  workflowTriggers?: Array<{ workflowId: string; data: Record<string, unknown> }>;
  sources?: Array<{ sourceId: string; sourceName: string; excerpt: string }>;
  confidence?: number;
}
