import { IChannelAdapter, ChannelConfig, InboundMessage, OutboundMessage } from './types';
import { elevenlabsService } from '../elevenlabs';

export class VoiceChannelAdapter implements IChannelAdapter {
  readonly channel = 'voice' as const;
  readonly modality = 'voice' as const;
  
  private configured = false;
  private voiceId: string = '';
  private modelId: string = '';

  async initialize(config: ChannelConfig): Promise<void> {
    if (!config.enabled) {
      this.configured = false;
      return;
    }

    if (!elevenlabsService.isConfigured()) {
      console.warn('Voice channel: ElevenLabs not configured');
      this.configured = false;
      return;
    }

    this.voiceId = (config.settings?.voiceId as string) || elevenlabsService.getDefaultVoiceId();
    this.modelId = (config.settings?.modelId as string) || elevenlabsService.getDefaultModelId();
    this.configured = true;
  }

  async send(message: OutboundMessage): Promise<{ messageId: string; status: string }> {
    if (!this.configured) {
      throw new Error('Voice channel not configured');
    }

    const audioBuffer = await elevenlabsService.textToSpeech({
      voiceId: this.voiceId,
      text: message.content,
      modelId: this.modelId,
    });

    const audioBase64 = audioBuffer.toString('base64');

    return {
      messageId: `voice-${Date.now()}`,
      status: 'generated',
    };
  }

  async generateSpeech(text: string, voiceId?: string): Promise<Buffer> {
    if (!this.configured) {
      throw new Error('Voice channel not configured');
    }

    return elevenlabsService.textToSpeech({
      voiceId: voiceId || this.voiceId,
      text,
      modelId: this.modelId,
    });
  }

  async transcribe(audioBuffer: Buffer): Promise<string> {
    if (!this.configured) {
      throw new Error('Voice channel not configured');
    }

    const result = await elevenlabsService.speechToText({ audioBuffer });
    return result.text;
  }

  parseInbound(rawEvent: unknown): InboundMessage | null {
    const event = rawEvent as { audioBuffer?: Buffer; transcription?: string; from?: string };
    
    if (!event.transcription && !event.audioBuffer) {
      return null;
    }

    return {
      id: `voice-${Date.now()}`,
      channel: 'voice',
      modality: 'voice',
      from: event.from || 'unknown',
      content: event.transcription || '',
      mediaUrl: event.audioBuffer ? `data:audio/mp3;base64,${event.audioBuffer.toString('base64')}` : undefined,
      timestamp: new Date(),
    };
  }

  getWebhookPath(): string {
    return '/webhooks/voice/inbound';
  }

  isConfigured(): boolean {
    return this.configured;
  }

  async streamSpeech(text: string, onChunk: (chunk: Buffer) => void, voiceId?: string): Promise<void> {
    if (!this.configured) {
      throw new Error('Voice channel not configured');
    }

    await elevenlabsService.textToSpeechStream(text, voiceId || this.voiceId, onChunk);
  }
}

export const voiceAdapter = new VoiceChannelAdapter();
