import { db } from '../db';
import { 
  agents, agentModalities, agentChannels, agentKnowledgeLinks, 
  agentWorkflowTriggers, agentAssignments, agentHandoffLog,
  globalKnowledgeSources, knowledgeSources, conversations, messages,
  contacts, workflows
} from '../../shared/schema';
import { eq, and, desc, inArray } from 'drizzle-orm';
import { ragService } from './rag';
import { getChannelAdapter, ChannelType, ModalityType, InboundMessage, OutboundMessage, AgentResponse } from './channels';
import { elevenlabsService } from './elevenlabs';
import { tavusService } from './tavus';

export interface AgentConfig {
  id: string;
  workspaceId: string;
  name: string;
  persona: string | null;
  instructions: string | null;
  voiceConfig: {
    voiceId: string;
    modelId: string;
    stability: number;
    similarityBoost: number;
  } | null;
  avatarConfig: {
    replicaId: string;
    personaId: string;
  } | null;
  capabilities: {
    canTransfer: boolean;
    canTriggerWorkflows: boolean;
    canAccessKnowledge: boolean;
    maxConcurrentConversations: number;
  } | null;
  modalities: Array<{ modality: string; enabled: boolean; config: unknown }>;
  channels: Array<{ channel: string; enabled: boolean; config: unknown }>;
  knowledgeSources: Array<{ sourceId: string; sourceName: string; scope: string }>;
  workflowTriggers: Array<{ workflowId: string; triggerType: string; condition: unknown }>;
}

class AgentOrchestrator {
  async getAgent(agentId: string, workspaceId: string): Promise<AgentConfig | null> {
    const [agent] = await db.select()
      .from(agents)
      .where(and(
        eq(agents.id, agentId),
        eq(agents.workspaceId, workspaceId)
      ));

    if (!agent) return null;

    const [modalities, channels, knowledgeLinks, workflowTriggers] = await Promise.all([
      db.select().from(agentModalities).where(eq(agentModalities.agentId, agentId)),
      db.select().from(agentChannels).where(eq(agentChannels.agentId, agentId)),
      db.select({
        sourceId: agentKnowledgeLinks.knowledgeSourceId,
        sourceName: knowledgeSources.name,
        scope: agentKnowledgeLinks.scope,
      })
        .from(agentKnowledgeLinks)
        .leftJoin(knowledgeSources, eq(agentKnowledgeLinks.knowledgeSourceId, knowledgeSources.id))
        .where(eq(agentKnowledgeLinks.agentId, agentId)),
      db.select().from(agentWorkflowTriggers).where(eq(agentWorkflowTriggers.agentId, agentId)),
    ]);

    return {
      id: agent.id,
      workspaceId: agent.workspaceId,
      name: agent.name,
      persona: agent.persona,
      instructions: agent.instructions,
      voiceConfig: agent.voiceConfig as AgentConfig['voiceConfig'],
      avatarConfig: agent.avatarConfig as AgentConfig['avatarConfig'],
      capabilities: agent.capabilities as AgentConfig['capabilities'],
      modalities: modalities.map(m => ({
        modality: m.modality,
        enabled: m.enabled ?? true,
        config: m.config,
      })),
      channels: channels.map(c => ({
        channel: c.channel,
        enabled: c.enabled ?? true,
        config: c.config,
      })),
      knowledgeSources: knowledgeLinks.map(k => ({
        sourceId: k.sourceId,
        sourceName: k.sourceName || 'Unknown',
        scope: k.scope || 'agent',
      })),
      workflowTriggers: workflowTriggers.map(t => ({
        workflowId: t.workflowId,
        triggerType: t.triggerType,
        condition: t.condition,
      })),
    };
  }

  async listAgents(workspaceId: string): Promise<Array<{
    id: string;
    name: string;
    description: string | null;
    status: string | null;
    departmentId: string | null;
    teamId: string | null;
  }>> {
    return db.select({
      id: agents.id,
      name: agents.name,
      description: agents.description,
      status: agents.status,
      departmentId: agents.departmentId,
      teamId: agents.teamId,
    })
      .from(agents)
      .where(eq(agents.workspaceId, workspaceId))
      .orderBy(desc(agents.createdAt));
  }

  async createAgent(workspaceId: string, data: {
    name: string;
    description?: string;
    persona?: string;
    instructions?: string;
    departmentId?: string;
    teamId?: string;
    voiceConfig?: AgentConfig['voiceConfig'];
    avatarConfig?: AgentConfig['avatarConfig'];
    capabilities?: AgentConfig['capabilities'];
  }): Promise<{ id: string }> {
    const [agent] = await db.insert(agents).values({
      workspaceId,
      name: data.name,
      description: data.description,
      persona: data.persona,
      instructions: data.instructions,
      departmentId: data.departmentId,
      teamId: data.teamId,
      voiceConfig: data.voiceConfig,
      avatarConfig: data.avatarConfig,
      capabilities: data.capabilities || {
        canTransfer: true,
        canTriggerWorkflows: true,
        canAccessKnowledge: true,
        maxConcurrentConversations: 10,
      },
      status: 'active',
    }).returning({ id: agents.id });

    await Promise.all([
      db.insert(agentModalities).values([
        { agentId: agent.id, modality: 'text', enabled: true },
        { agentId: agent.id, modality: 'voice', enabled: true },
        { agentId: agent.id, modality: 'avatar', enabled: true },
      ]),
      db.insert(agentChannels).values([
        { agentId: agent.id, channel: 'email', enabled: true },
        { agentId: agent.id, channel: 'sms', enabled: true },
        { agentId: agent.id, channel: 'whatsapp', enabled: true },
        { agentId: agent.id, channel: 'webchat', enabled: true },
        { agentId: agent.id, channel: 'voice', enabled: true },
        { agentId: agent.id, channel: 'avatar', enabled: true },
      ]),
    ]);

    return { id: agent.id };
  }

  async updateAgent(agentId: string, workspaceId: string, data: Partial<{
    name: string;
    description: string;
    persona: string;
    instructions: string;
    departmentId: string;
    teamId: string;
    voiceConfig: AgentConfig['voiceConfig'];
    avatarConfig: AgentConfig['avatarConfig'];
    capabilities: AgentConfig['capabilities'];
    status: string;
  }>): Promise<void> {
    await db.update(agents)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(and(
        eq(agents.id, agentId),
        eq(agents.workspaceId, workspaceId)
      ));
  }

  async deleteAgent(agentId: string, workspaceId: string): Promise<void> {
    const [agent] = await db.select()
      .from(agents)
      .where(and(
        eq(agents.id, agentId),
        eq(agents.workspaceId, workspaceId)
      ));

    if (!agent) throw new Error('Agent not found');

    await Promise.all([
      db.delete(agentModalities).where(eq(agentModalities.agentId, agentId)),
      db.delete(agentChannels).where(eq(agentChannels.agentId, agentId)),
      db.delete(agentKnowledgeLinks).where(eq(agentKnowledgeLinks.agentId, agentId)),
      db.delete(agentWorkflowTriggers).where(eq(agentWorkflowTriggers.agentId, agentId)),
    ]);

    await db.delete(agents).where(eq(agents.id, agentId));
  }

  async toggleModality(agentId: string, modality: string, enabled: boolean): Promise<void> {
    await db.update(agentModalities)
      .set({ enabled })
      .where(and(
        eq(agentModalities.agentId, agentId),
        eq(agentModalities.modality, modality)
      ));
  }

  async toggleChannel(agentId: string, channel: string, enabled: boolean): Promise<void> {
    await db.update(agentChannels)
      .set({ enabled })
      .where(and(
        eq(agentChannels.agentId, agentId),
        eq(agentChannels.channel, channel)
      ));
  }

  async linkKnowledge(agentId: string, knowledgeSourceId: string, scope: 'global' | 'agent' = 'agent'): Promise<void> {
    await db.insert(agentKnowledgeLinks).values({
      agentId,
      knowledgeSourceId,
      scope,
    });
  }

  async unlinkKnowledge(agentId: string, knowledgeSourceId: string): Promise<void> {
    await db.delete(agentKnowledgeLinks).where(and(
      eq(agentKnowledgeLinks.agentId, agentId),
      eq(agentKnowledgeLinks.knowledgeSourceId, knowledgeSourceId)
    ));
  }

  async linkWorkflow(agentId: string, workflowId: string, triggerType: string, condition?: unknown): Promise<void> {
    await db.insert(agentWorkflowTriggers).values({
      agentId,
      workflowId,
      triggerType,
      condition: condition as any,
    });
  }

  async unlinkWorkflow(agentId: string, workflowId: string): Promise<void> {
    await db.delete(agentWorkflowTriggers).where(and(
      eq(agentWorkflowTriggers.agentId, agentId),
      eq(agentWorkflowTriggers.workflowId, workflowId)
    ));
  }

  async getAgentKnowledge(agentId: string, workspaceId: string): Promise<string[]> {
    const globalSources = await db.select({ sourceId: globalKnowledgeSources.knowledgeSourceId })
      .from(globalKnowledgeSources)
      .where(eq(globalKnowledgeSources.workspaceId, workspaceId));

    const agentSources = await db.select({ sourceId: agentKnowledgeLinks.knowledgeSourceId })
      .from(agentKnowledgeLinks)
      .where(eq(agentKnowledgeLinks.agentId, agentId));

    const sourceIds = new Set([
      ...globalSources.map(s => s.sourceId),
      ...agentSources.map(s => s.sourceId),
    ]);

    return Array.from(sourceIds);
  }

  async assignAgentToConversation(conversationId: string, agentId: string): Promise<void> {
    const existing = await db.select()
      .from(agentAssignments)
      .where(and(
        eq(agentAssignments.conversationId, conversationId),
        eq(agentAssignments.status, 'active')
      ));

    if (existing.length > 0) {
      await db.update(agentAssignments)
        .set({ status: 'completed', completedAt: new Date() })
        .where(and(
          eq(agentAssignments.conversationId, conversationId),
          eq(agentAssignments.status, 'active')
        ));
    }

    await db.insert(agentAssignments).values({
      conversationId,
      agentId,
      status: 'active',
      handedOffFromAgentId: existing[0]?.agentId,
    });
  }

  async handoffConversation(
    conversationId: string,
    fromAgentId: string,
    toAgentId: string,
    reason: string,
    triggeredBy: 'auto' | 'manual' | 'escalation' = 'manual'
  ): Promise<void> {
    await db.update(agentAssignments)
      .set({ 
        status: 'completed',
        completedAt: new Date(),
        handoffReason: reason,
      })
      .where(and(
        eq(agentAssignments.conversationId, conversationId),
        eq(agentAssignments.agentId, fromAgentId),
        eq(agentAssignments.status, 'active')
      ));

    await db.insert(agentAssignments).values({
      conversationId,
      agentId: toAgentId,
      status: 'active',
      handedOffFromAgentId: fromAgentId,
      handoffReason: reason,
    });

    await db.insert(agentHandoffLog).values({
      conversationId,
      fromAgentId,
      toAgentId,
      reason,
      triggeredBy,
    });
  }

  async getConversationAgent(conversationId: string): Promise<string | null> {
    const [assignment] = await db.select()
      .from(agentAssignments)
      .where(and(
        eq(agentAssignments.conversationId, conversationId),
        eq(agentAssignments.status, 'active')
      ));

    return assignment?.agentId || null;
  }

  async processMessage(
    workspaceId: string,
    conversationId: string,
    message: InboundMessage
  ): Promise<AgentResponse> {
    const agentId = await this.getConversationAgent(conversationId);
    
    if (!agentId) {
      return {
        content: 'No agent is currently assigned to this conversation.',
        channel: message.channel,
        modality: message.modality,
      };
    }

    const agent = await this.getAgent(agentId, workspaceId);
    if (!agent) {
      return {
        content: 'The assigned agent is no longer available.',
        channel: message.channel,
        modality: message.modality,
      };
    }

    const channelConfig = agent.channels.find(c => c.channel === message.channel);
    if (!channelConfig?.enabled) {
      return {
        content: 'This agent is not available on this channel.',
        channel: message.channel,
        modality: message.modality,
      };
    }

    const systemPrompt = this.buildSystemPrompt(agent);
    
    const response = await ragService.generateRAGResponse(
      workspaceId,
      message.content,
      conversationId,
    );

    const workflowTriggers = await this.checkWorkflowTriggers(agent, message.content);

    return {
      content: response.answer,
      channel: message.channel,
      modality: message.modality,
      sources: response.sources,
      confidence: response.confidence,
      workflowTriggers,
    };
  }

  private buildSystemPrompt(agent: AgentConfig): string {
    let prompt = agent.persona || 'You are a helpful AI assistant.';
    
    if (agent.instructions) {
      prompt += `\n\nInstructions:\n${agent.instructions}`;
    }

    if (agent.capabilities?.canTransfer) {
      prompt += '\n\nYou can transfer this conversation to another agent if needed by indicating [TRANSFER TO: agent_name] in your response.';
    }

    return prompt;
  }

  private async checkWorkflowTriggers(
    agent: AgentConfig,
    messageContent: string
  ): Promise<Array<{ workflowId: string; data: Record<string, unknown> }>> {
    const triggers: Array<{ workflowId: string; data: Record<string, unknown> }> = [];

    for (const trigger of agent.workflowTriggers) {
      const condition = trigger.condition as { keywords?: string[]; intents?: string[] } | null;
      
      if (trigger.triggerType === 'keyword' && condition?.keywords) {
        const lowerContent = messageContent.toLowerCase();
        const matched = condition.keywords.some(kw => lowerContent.includes(kw.toLowerCase()));
        
        if (matched) {
          triggers.push({
            workflowId: trigger.workflowId,
            data: { matchedKeyword: condition.keywords.find(kw => lowerContent.includes(kw.toLowerCase())) },
          });
        }
      }
    }

    return triggers;
  }

  async setGlobalKnowledge(workspaceId: string, knowledgeSourceId: string): Promise<void> {
    const existing = await db.select()
      .from(globalKnowledgeSources)
      .where(and(
        eq(globalKnowledgeSources.workspaceId, workspaceId),
        eq(globalKnowledgeSources.knowledgeSourceId, knowledgeSourceId)
      ));

    if (existing.length === 0) {
      await db.insert(globalKnowledgeSources).values({
        workspaceId,
        knowledgeSourceId,
      });
    }
  }

  async removeGlobalKnowledge(workspaceId: string, knowledgeSourceId: string): Promise<void> {
    await db.delete(globalKnowledgeSources).where(and(
      eq(globalKnowledgeSources.workspaceId, workspaceId),
      eq(globalKnowledgeSources.knowledgeSourceId, knowledgeSourceId)
    ));
  }

  async getGlobalKnowledge(workspaceId: string): Promise<Array<{ sourceId: string; sourceName: string }>> {
    const sources = await db.select({
      sourceId: globalKnowledgeSources.knowledgeSourceId,
      sourceName: knowledgeSources.name,
    })
      .from(globalKnowledgeSources)
      .leftJoin(knowledgeSources, eq(globalKnowledgeSources.knowledgeSourceId, knowledgeSources.id))
      .where(eq(globalKnowledgeSources.workspaceId, workspaceId));

    return sources.map(s => ({
      sourceId: s.sourceId,
      sourceName: s.sourceName || 'Unknown',
    }));
  }
}

export const agentOrchestrator = new AgentOrchestrator();
