import { WebSocket } from 'ws';
import { Readable } from 'stream';

const ELEVENLABS_API_URL = 'https://api.elevenlabs.io/v1';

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
  voice_id: string;
  name: string;
  category: string;
  description?: string;
  preview_url?: string;
  labels?: Record<string, string>;
}

class ElevenLabsService {
  private apiKey: string | null = null;
  private defaultVoiceId = 'EXAVITQu4vr4xnSDxMaL'; // Sarah - default voice
  private defaultModelId = 'eleven_flash_v2_5'; // Fast model for real-time

  setApiKey(key: string) {
    this.apiKey = key;
  }

  getApiKey(): string | null {
    return this.apiKey || process.env.ELEVENLABS_API_KEY || null;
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

  async listVoices(): Promise<Voice[]> {
    const response = await fetch(`${ELEVENLABS_API_URL}/voices`, {
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to list voices: ${error}`);
    }

    const data = await response.json();
    return data.voices || [];
  }

  async textToSpeech(options: TTSOptions): Promise<Buffer> {
    const {
      voiceId = this.defaultVoiceId,
      text,
      modelId = this.defaultModelId,
      voiceSettings = { stability: 0.5, similarity_boost: 0.75 },
      outputFormat = 'mp3_44100_128',
      languageCode,
    } = options;

    const body: Record<string, unknown> = {
      text,
      model_id: modelId,
      voice_settings: voiceSettings,
    };

    if (languageCode) {
      body.language_code = languageCode;
    }

    const response = await fetch(
      `${ELEVENLABS_API_URL}/text-to-speech/${voiceId}?output_format=${outputFormat}`,
      {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(body),
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`TTS failed: ${error}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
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
    
    const audioBase64 = audioBuffer.toString('base64');
    const audioString = Buffer.from(audioBase64, 'base64').toString('binary');
    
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

    return response.json();
  }

  createStreamingConnection(voiceId: string = this.defaultVoiceId): WebSocket {
    const key = this.getApiKey();
    if (!key) {
      throw new Error('ElevenLabs API key not configured');
    }

    const ws = new WebSocket(
      `wss://api.elevenlabs.io/v1/text-to-speech/${voiceId}/stream-input?model_id=${this.defaultModelId}&output_format=mp3_44100_128`,
      {
        headers: {
          'xi-api-key': key,
        },
      }
    );

    return ws;
  }

  async streamTextToSpeech(
    text: string,
    voiceId: string = this.defaultVoiceId,
    onChunk: (chunk: Buffer) => void
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = this.createStreamingConnection(voiceId);
      let resolved = false;

      ws.on('open', () => {
        ws.send(
          JSON.stringify({
            text: ' ',
            voice_settings: {
              stability: 0.5,
              similarity_boost: 0.75,
            },
            generation_config: {
              flush: false,
            },
          })
        );

        ws.send(
          JSON.stringify({
            text: text,
            flush: true,
          })
        );

        ws.send(JSON.stringify({ text: '' }));
      });

      ws.on('message', (data: Buffer) => {
        try {
          const message = JSON.parse(data.toString());
          if (message.audio) {
            const audioChunk = Buffer.from(message.audio, 'base64');
            onChunk(audioChunk);
          }
          if (message.isFinal) {
            resolved = true;
            ws.close();
            resolve();
          }
        } catch (e) {
          onChunk(data);
        }
      });

      ws.on('error', (error) => {
        if (!resolved) {
          reject(error);
        }
      });

      ws.on('close', () => {
        if (!resolved) {
          resolve();
        }
      });
    });
  }
}

export const elevenlabsService = new ElevenLabsService();
