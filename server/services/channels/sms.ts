import twilio from 'twilio';
import { IChannelAdapter, ChannelConfig, InboundMessage, OutboundMessage } from './types';

export class SMSChannelAdapter implements IChannelAdapter {
  readonly channel = 'sms' as const;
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
    const phoneNumber = config.credentials?.phoneNumber || process.env.TWILIO_PHONE_NUMBER;

    if (!accountSid || !authToken || !phoneNumber) {
      console.warn('SMS channel: Missing Twilio credentials');
      this.configured = false;
      return;
    }

    this.client = twilio(accountSid, authToken);
    this.fromNumber = phoneNumber;
    this.configured = true;
  }

  async send(message: OutboundMessage): Promise<{ messageId: string; status: string }> {
    if (!this.client || !this.configured) {
      throw new Error('SMS channel not configured');
    }

    const result = await this.client.messages.create({
      body: message.content,
      from: this.fromNumber,
      to: message.to,
      ...(message.mediaUrl ? { mediaUrl: [message.mediaUrl] } : {}),
    });

    return {
      messageId: result.sid,
      status: result.status,
    };
  }

  parseInbound(rawEvent: unknown): InboundMessage | null {
    const event = rawEvent as Record<string, string>;
    
    if (!event.From || !event.Body) {
      return null;
    }

    return {
      id: event.MessageSid || `sms-${Date.now()}`,
      channel: 'sms',
      modality: 'text',
      from: event.From,
      to: event.To,
      content: event.Body,
      mediaUrl: event.MediaUrl0,
      metadata: {
        numMedia: event.NumMedia,
        accountSid: event.AccountSid,
      },
      timestamp: new Date(),
    };
  }

  getWebhookPath(): string {
    return '/webhooks/twilio/sms';
  }

  isConfigured(): boolean {
    return this.configured;
  }
}

export const smsAdapter = new SMSChannelAdapter();
