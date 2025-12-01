import sgMail from '@sendgrid/mail';
import { IChannelAdapter, ChannelConfig, InboundMessage, OutboundMessage } from './types';

export class EmailChannelAdapter implements IChannelAdapter {
  readonly channel = 'email' as const;
  readonly modality = 'text' as const;
  
  private fromEmail: string = '';
  private fromName: string = 'Lucidis';
  private configured = false;

  async initialize(config: ChannelConfig): Promise<void> {
    if (!config.enabled) {
      this.configured = false;
      return;
    }

    const apiKey = config.credentials?.apiKey || process.env.SENDGRID_API_KEY;
    const fromEmail = config.credentials?.fromEmail || process.env.SENDGRID_FROM_EMAIL;
    const fromName = config.settings?.fromName as string || 'Lucidis';

    if (!apiKey || !fromEmail) {
      console.warn('Email channel: Missing SendGrid credentials');
      this.configured = false;
      return;
    }

    sgMail.setApiKey(apiKey);
    this.fromEmail = fromEmail;
    this.fromName = fromName;
    this.configured = true;
  }

  async send(message: OutboundMessage): Promise<{ messageId: string; status: string }> {
    if (!this.configured) {
      throw new Error('Email channel not configured');
    }

    const subject = (message.metadata?.subject as string) || 'Message from Lucidis';
    const html = message.metadata?.html as string;

    const msg = {
      to: message.to,
      from: {
        email: this.fromEmail,
        name: this.fromName,
      },
      subject,
      text: message.content,
      ...(html ? { html } : {}),
    };

    const [response] = await sgMail.send(msg);

    return {
      messageId: response.headers['x-message-id'] || `email-${Date.now()}`,
      status: response.statusCode === 202 ? 'sent' : 'failed',
    };
  }

  parseInbound(rawEvent: unknown): InboundMessage | null {
    const event = rawEvent as Record<string, unknown>;
    
    if (!event.from || !event.text) {
      return null;
    }

    const fromEmail = typeof event.from === 'string' 
      ? event.from 
      : (event.from as { email?: string })?.email || '';

    return {
      id: (event.messageId as string) || `email-${Date.now()}`,
      channel: 'email',
      modality: 'text',
      from: fromEmail,
      to: event.to as string,
      content: event.text as string,
      metadata: {
        subject: event.subject,
        html: event.html,
        attachments: event.attachments,
      },
      timestamp: new Date(),
    };
  }

  getWebhookPath(): string {
    return '/webhooks/sendgrid/inbound';
  }

  isConfigured(): boolean {
    return this.configured;
  }
}

export const emailAdapter = new EmailChannelAdapter();
