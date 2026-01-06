import {
  IChannelAdapter,
  ChannelConfig,
  InboundMessage,
  OutboundMessage,
} from "./types";
import { tavusService } from "../tavus";

import dotenv from "dotenv";
dotenv.config();

export class AvatarChannelAdapter implements IChannelAdapter {
  readonly channel = "avatar" as const;
  readonly modality = "avatar" as const;

  private configured = false;
  private replicaId: string = "";
  private personaId: string = "";

  async initialize(config: ChannelConfig): Promise<void> {
    if (!config.enabled) {
      this.configured = false;
      return;
    }

    if (!tavusService.isConfigured()) {
      console.warn("Avatar channel: Tavus not configured");
      this.configured = false;
      return;
    }

    this.replicaId = (config.settings?.replicaId as string) || "";
    this.personaId = (config.settings?.personaId as string) || "";
    this.configured = true;
  }

  async send(
    message: OutboundMessage
  ): Promise<{ messageId: string; status: string }> {
    if (!this.configured) {
      throw new Error("Avatar channel not configured");
    }

    return {
      messageId: `avatar-${Date.now()}`,
      status: "queued",
    };
  }

  async createConversation(
    workspaceId: string,
    contactId?: string
  ): Promise<{ conversationId: string; conversationUrl: string }> {
    if (!this.configured) {
      throw new Error("Avatar channel not configured");
    }

    const result = await tavusService.createConversation({
      replicaId: this.replicaId,
      personaId: this.personaId,
      customGreeting: "Hello! How can I help you today?",
    });

    return {
      conversationId: result.conversation_id,
      conversationUrl: result.conversation_url,
    };
  }

  async endConversation(conversationId: string): Promise<void> {
    if (!this.configured) {
      throw new Error("Avatar channel not configured");
    }

    await tavusService.endConversation(conversationId);
  }

  async getConversationStatus(
    conversationId: string
  ): Promise<{ status: string; duration?: number }> {
    if (!this.configured) {
      throw new Error("Avatar channel not configured");
    }

    const conversation = await tavusService.getConversation(conversationId);
    return {
      status: conversation?.status || "unknown",
    };
  }

  parseInbound(rawEvent: unknown): InboundMessage | null {
    const event = rawEvent as {
      conversationId?: string;
      transcript?: string;
      speaker?: string;
      from?: string;
    };

    if (!event.transcript) {
      return null;
    }

    return {
      id: `avatar-${Date.now()}`,
      channel: "avatar",
      modality: "avatar",
      from: event.from || event.speaker || "unknown",
      content: event.transcript,
      metadata: {
        conversationId: event.conversationId,
        speaker: event.speaker,
      },
      timestamp: new Date(),
    };
  }

  getWebhookPath(): string {
    return "/webhooks/tavus/events";
  }

  isConfigured(): boolean {
    return this.configured;
  }

  setReplicaId(replicaId: string) {
    this.replicaId = replicaId;
  }

  setPersonaId(personaId: string) {
    this.personaId = personaId;
  }
}

export const avatarAdapter = new AvatarChannelAdapter();
