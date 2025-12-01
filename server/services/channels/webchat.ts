import { IChannelAdapter, ChannelConfig, InboundMessage, OutboundMessage } from './types';

export class WebChatChannelAdapter implements IChannelAdapter {
  readonly channel = 'webchat' as const;
  readonly modality = 'text' as const;
  
  private configured = false;
  private widgetConfig: Record<string, unknown> = {};

  async initialize(config: ChannelConfig): Promise<void> {
    if (!config.enabled) {
      this.configured = false;
      return;
    }

    this.widgetConfig = config.settings || {};
    this.configured = true;
  }

  async send(message: OutboundMessage): Promise<{ messageId: string; status: string }> {
    if (!this.configured) {
      throw new Error('WebChat channel not configured');
    }

    return {
      messageId: `webchat-${Date.now()}`,
      status: 'sent',
    };
  }

  parseInbound(rawEvent: unknown): InboundMessage | null {
    const event = rawEvent as { 
      sessionId?: string;
      message?: string; 
      userId?: string;
      metadata?: Record<string, unknown>;
    };
    
    if (!event.message) {
      return null;
    }

    return {
      id: `webchat-${Date.now()}`,
      channel: 'webchat',
      modality: 'text',
      from: event.userId || event.sessionId || 'anonymous',
      content: event.message,
      metadata: event.metadata,
      timestamp: new Date(),
    };
  }

  getWebhookPath(): string {
    return '/api/webchat/message';
  }

  isConfigured(): boolean {
    return this.configured;
  }

  getWidgetConfig(): Record<string, unknown> {
    return this.widgetConfig;
  }
}

export const webchatAdapter = new WebChatChannelAdapter();
