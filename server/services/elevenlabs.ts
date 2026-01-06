import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';

export interface VoiceSettings {
  stability: number;
  similarity_boost: number;
  speed?: number;
}

export interface TTSOptions {
  voiceId: string;
  text: string;
  modelId?: string;
  voiceSettings?: VoiceSettings;
  outputFormat?: string;
  languageCode?: string;
}

export interface STTOptions {
  audioBuffer: Buffer;
  languageCode?: string;
}

export interface Voice {
  voiceId: string;
  name: string;
  category: string;
  description?: string;
  previewUrl?: string;
  labels?: Record<string, string>;
}

export interface ConversationalAIConfig {
  agentId?: string;
  voiceId?: string;
  firstMessage?: string;
  systemPrompt?: string;
  languageCode?: string;
}

const ELEVENLABS_API_URL = 'https://api.elevenlabs.io/v1';

class ElevenLabsService {
  private client: ElevenLabsClient | null = null;
  private apiKey: string | null = null;
  private defaultVoiceId = 'EXAVITQu4vr4xnSDxMaL'; // Sarah - default voice
  private defaultModelId = 'eleven_flash_v2_5'; // Fast model for real-time

  private getClient(): ElevenLabsClient {
    const key = this.getApiKey();
    if (!key) {
      throw new Error('ElevenLabs API key not configured');
    }
    
    if (!this.client || this.apiKey !== key) {
      this.apiKey = key;
      this.client = new ElevenLabsClient({ apiKey: key });
    }
    
    return this.client;
  }

  private getHeaders(): Record<string, string> {
    const key = this.getApiKey();
    if (!key) {
      throw new Error('ElevenLabs API key not configured');
    }
    return {
      'xi-api-key': key,
      'Content-Type': 'application/json',
    };
  }

  setApiKey(key: string) {
    this.apiKey = key;
    this.client = null;
  }

  getApiKey(): string | null {
    return this.apiKey || process.env.ELEVENLABS_API_KEY || null;
  }

  isConfigured(): boolean {
    return !!this.getApiKey();
  }

  async listVoices(): Promise<Voice[]> {
    const response = await fetch(`${ELEVENLABS_API_URL}/voices`, {
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to list voices: ${error}`);
    }

    const data = await response.json();
    return (data.voices || []).map((v: any) => ({
      voiceId: v.voice_id,
      name: v.name,
      category: v.category || 'custom',
      description: v.description,
      previewUrl: v.preview_url,
      labels: v.labels,
    }));
  }

  async getVoice(voiceId: string): Promise<Voice | null> {
    try {
      const response = await fetch(`${ELEVENLABS_API_URL}/voices/${voiceId}`, {
        headers: this.getHeaders(),
      });

      if (!response.ok) return null;

      const voice = await response.json();
      return {
        voiceId: voice.voice_id,
        name: voice.name,
        category: voice.category || 'custom',
        description: voice.description,
        previewUrl: voice.preview_url,
        labels: voice.labels,
      };
    } catch {
      return null;
    }
  }

  async textToSpeech(options: TTSOptions): Promise<Buffer> {
    const {
      voiceId = this.defaultVoiceId,
      text,
      modelId = this.defaultModelId,
      voiceSettings = { stability: 0.5, similarity_boost: 0.75 },
      outputFormat = 'mp3_44100_128',
    } = options;

    const response = await fetch(
      `${ELEVENLABS_API_URL}/text-to-speech/${voiceId}?output_format=${outputFormat}`,
      {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          text,
          model_id: modelId,
          voice_settings: voiceSettings,
        }),
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`TTS failed: ${error}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  async textToSpeechStream(
    text: string,
    voiceId: string = this.defaultVoiceId,
    onChunk: (chunk: Buffer) => void
  ): Promise<void> {
    const response = await fetch(
      `${ELEVENLABS_API_URL}/text-to-speech/${voiceId}/stream`,
      {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          text,
          model_id: this.defaultModelId,
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
          },
        }),
      }
    );

    if (!response.ok) {
      throw new Error('TTS stream failed');
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      onChunk(Buffer.from(value));
    }
  }

  async speechToText(options: STTOptions): Promise<{ text: string; language?: string }> {
    const { audioBuffer, languageCode } = options;

    const key = this.getApiKey();
    if (!key) {
      throw new Error('ElevenLabs API key not configured');
    }

    const boundary = '----FormBoundary' + Math.random().toString(36).substring(2);
    
    let body = '';
    body += `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="audio"; filename="audio.webm"\r\n`;
    body += `Content-Type: audio/webm\r\n\r\n`;
    
    const bodyBuffer = Buffer.concat([
      Buffer.from(body, 'utf-8'),
      audioBuffer,
      Buffer.from(`\r\n--${boundary}--\r\n`, 'utf-8')
    ]);

    const response = await fetch(`${ELEVENLABS_API_URL}/speech-to-text`, {
      method: 'POST',
      headers: {
        'xi-api-key': key,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
      },
      body: bodyBuffer,
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`STT failed: ${error}`);
    }

    const result = await response.json();
    return {
      text: result.text || '',
      language: result.detected_language,
    };
  }

  async getModels(): Promise<Array<{ modelId: string; name: string; description?: string }>> {
    const response = await fetch(`${ELEVENLABS_API_URL}/models`, {
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      throw new Error('Failed to list models');
    }

    const models = await response.json();
    return models.map((m: any) => ({
      modelId: m.model_id,
      name: m.name,
      description: m.description,
    }));
  }

  async createVoice(name: string, files: Buffer[], description?: string): Promise<Voice> {
    const key = this.getApiKey();
    if (!key) {
      throw new Error('ElevenLabs API key not configured');
    }

    const formData = new FormData();
    formData.append('name', name);
    if (description) formData.append('description', description);
    
    files.forEach((file, index) => {
      const blob = new Blob([file], { type: 'audio/mpeg' });
      formData.append('files', blob, `voice_sample_${index}.mp3`);
    });

    const response = await fetch(`${ELEVENLABS_API_URL}/voices/add`, {
      method: 'POST',
      headers: {
        'xi-api-key': key,
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to create voice: ${error}`);
    }

    const voice = await response.json();
    return {
      voiceId: voice.voice_id,
      name: voice.name || name,
      category: 'cloned',
      description,
    };
  }

  async deleteVoice(voiceId: string): Promise<boolean> {
    try {
      const response = await fetch(`${ELEVENLABS_API_URL}/voices/${voiceId}`, {
        method: 'DELETE',
        headers: this.getHeaders(),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  getDefaultVoiceId(): string {
    return this.defaultVoiceId;
  }

  getDefaultModelId(): string {
    return this.defaultModelId;
  }

  setDefaultVoice(voiceId: string) {
    this.defaultVoiceId = voiceId;
  }

  setDefaultModel(modelId: string) {
    this.defaultModelId = modelId;
  }
}

export const elevenlabsService = new ElevenLabsService();
