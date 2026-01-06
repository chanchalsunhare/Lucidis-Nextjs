import twilio from 'twilio';
import { IChannelAdapter, ChannelConfig, InboundMessage, OutboundMessage } from './types';

export class WhatsAppChannelAdapter implements IChannelAdapter {
  readonly channel = 'whatsapp' as const;
  readonly modality = 'text' as const;
  
  private client: twilio.Twilio | null = null;
  private fromNumber: string = '';
  private configured = false;

  async initialize(config: ChannelConfig): Promise<void> {
    if (!config.enabled) {
      this.configured = false;
      return;
    }

    const accountSid = config.credentials?.accountSid || process.env.TWILIO_ACCOUNT_SID;
    const authToken = config.credentials?.authToken || process.env.TWILIO_AUTH_TOKEN;
    const whatsappNumber = config.credentials?.whatsappNumber || process.env.TWILIO_WHATSAPP_NUMBER;

    if (!accountSid || !authToken || !whatsappNumber) {
      console.warn('WhatsApp channel: Missing Twilio credentials');
      this.configured = false;
      return;
    }

    this.client = twilio(accountSid, authToken);
    this.fromNumber = whatsappNumber.startsWith('whatsapp:') ? whatsappNumber : `whatsapp:${whatsappNumber}`;
    this.configured = true;
  }

  async send(message: OutboundMessage): Promise<{ messageId: string; status: string }> {
    if (!this.client || !this.configured) {
      throw new Error('WhatsApp channel not configured');
    }

    const toNumber = message.to.startsWith('whatsapp:') ? message.to : `whatsapp:${message.to}`;

    const result = await this.client.messages.create({
      body: message.content,
      from: this.fromNumber,
      to: toNumber,
      ...(message.mediaUrl ? { mediaUrl: [message.mediaUrl] } : {}),
    });

    return {
      messageId: result.sid,
      status: result.status,
    };
  }

  parseInbound(rawEvent: unknown): InboundMessage | null {
    const event = rawEvent as Record<string, string>;
    
    if (!event.From?.startsWith('whatsapp:') || !event.Body) {
      return null;
    }

    return {
      id: event.MessageSid || `whatsapp-${Date.now()}`,
      channel: 'whatsapp',
      modality: 'text',
      from: event.From.replace('whatsapp:', ''),
      to: event.To?.replace('whatsapp:', ''),
      content: event.Body,
      mediaUrl: event.MediaUrl0,
      metadata: {
        numMedia: event.NumMedia,
        profileName: event.ProfileName,
      },
      timestamp: new Date(),
    };
  }

  getWebhookPath(): string {
    return '/webhooks/twilio/whatsapp';
  }

  isConfigured(): boolean {
    return this.configured;
  }
}

export const whatsappAdapter = new WhatsAppChannelAdapter();
