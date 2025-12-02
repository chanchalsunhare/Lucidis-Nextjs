import { db } from '../db';
import { workflows, workflowRuns, contacts, conversations, messages, contactListMembers } from '../../shared/schema';
import { eq, and } from 'drizzle-orm';

export type TriggerType = 
  | 'form_submission'
  | 'message_received'
  | 'scheduled'
  | 'manual'
  | 'keyword'
  | 'intent'
  | 'contact_created'
  | 'contact_updated';

export type StepType = 
  | 'send_email'
  | 'send_sms'
  | 'send_whatsapp'
  | 'create_task'
  | 'update_contact'
  | 'add_to_list'
  | 'remove_from_list'
  | 'webhook'
  | 'ai_response'
  | 'delay'
  | 'condition'
  | 'assign_agent'
  | 'handoff'
  | 'sentiment_analysis'
  | 'create_conversation'
  | 'add_tag'
  | 'remove_tag'
  | 'notify_user';

export interface WorkflowStep {
  id: string;
  type: StepType;
  name: string;
  config: Record<string, unknown>;
  nextStepId?: string;
  onSuccessStepId?: string;
  onFailureStepId?: string;
}

export interface WorkflowDefinition {
  steps: WorkflowStep[];
  entryStepId: string;
  variables?: Record<string, unknown>;
}

export interface TriggerConfig {
  type: TriggerType;
  formId?: string;
  keywords?: string[];
  intents?: string[];
  schedule?: {
    cronExpression?: string;
    interval?: number;
    timezone?: string;
  };
  conditions?: Array<{
    field: string;
    operator: 'equals' | 'contains' | 'greater_than' | 'less_than' | 'exists';
    value: unknown;
  }>;
}

export interface WorkflowContext {
  workflowId: string;
  runId: string;
  workspaceId: string;
  trigger: {
    type: TriggerType;
    data: Record<string, unknown>;
  };
  variables: Record<string, unknown>;
  contact?: {
    id: string;
    email?: string;
    phone?: string;
    name?: string;
    metadata?: Record<string, unknown>;
  };
  conversation?: {
    id: string;
    channel?: string;
  };
  stepResults: Record<string, unknown>;
}

class WorkflowExecutor {
  async triggerWorkflow(
    workflowId: string,
    triggerType: TriggerType,
    triggerData: Record<string, unknown>,
    workspaceId: string
  ): Promise<{ runId: string; success: boolean; error?: string }> {
    const [workflow] = await db.select()
      .from(workflows)
      .where(and(
        eq(workflows.id, workflowId),
        eq(workflows.workspaceId, workspaceId)
      ));

    if (!workflow) {
      return { runId: '', success: false, error: 'Workflow not found' };
    }

    if (workflow.status !== 'active') {
      return { runId: '', success: false, error: 'Workflow is not active' };
    }

    const definition = workflow.definition as WorkflowDefinition;
    if (!definition || !definition.steps || !definition.entryStepId) {
      return { runId: '', success: false, error: 'Workflow has no valid definition' };
    }

    const [run] = await db.insert(workflowRuns).values({
      workflowId,
      workspaceId,
      status: 'running',
      triggerType,
      triggerData: triggerData,
    }).returning();

    const context: WorkflowContext = {
      workflowId,
      runId: run.id,
      workspaceId,
      trigger: {
        type: triggerType,
        data: triggerData,
      },
      variables: definition.variables || {},
      stepResults: {},
    };

    if (triggerData.contactId) {
      const [contact] = await db.select()
        .from(contacts)
        .where(eq(contacts.id, triggerData.contactId as string));
      
      if (contact) {
        context.contact = {
          id: contact.id,
          email: contact.email || undefined,
          phone: contact.phone || undefined,
          name: contact.name || undefined,
          metadata: contact.customFields as Record<string, unknown> || {},
        };
      }
    }

    if (triggerData.conversationId) {
      const [conv] = await db.select()
        .from(conversations)
        .where(eq(conversations.id, triggerData.conversationId as string));
      
      if (conv) {
        context.conversation = {
          id: conv.id,
          channel: conv.channel || undefined,
        };
      }
    }

    try {
      await this.executeWorkflow(definition, context);
      
      await db.update(workflowRuns)
        .set({
          status: 'completed',
          completedAt: new Date(),
          result: { stepResults: context.stepResults },
        })
        .where(eq(workflowRuns.id, run.id));

      await db.update(workflows)
        .set({ lastRun: new Date() })
        .where(eq(workflows.id, workflowId));

      return { runId: run.id, success: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      await db.update(workflowRuns)
        .set({
          status: 'failed',
          completedAt: new Date(),
          error: errorMessage,
          result: { stepResults: context.stepResults },
        })
        .where(eq(workflowRuns.id, run.id));

      console.error(`Workflow ${workflowId} failed:`, error);
      return { runId: run.id, success: false, error: errorMessage };
    }
  }

  private async executeWorkflow(definition: WorkflowDefinition, context: WorkflowContext): Promise<void> {
    const stepsMap = new Map(definition.steps.map(s => [s.id, s]));
    let currentStepId: string | undefined = definition.entryStepId;
    const maxSteps = 100;
    let stepCount = 0;

    while (currentStepId && stepCount < maxSteps) {
      const step = stepsMap.get(currentStepId);
      if (!step) break;

      stepCount++;
      console.log(`Executing step ${step.name} (${step.type})`);

      try {
        const result = await this.executeStep(step, context);
        context.stepResults[step.id] = result;

        if (step.type === 'condition') {
          currentStepId = result.conditionMet ? step.onSuccessStepId : step.onFailureStepId;
        } else {
          currentStepId = step.nextStepId;
        }
      } catch (error) {
        context.stepResults[step.id] = { 
          error: error instanceof Error ? error.message : 'Step failed',
          success: false 
        };
        
        if (step.onFailureStepId) {
          currentStepId = step.onFailureStepId;
        } else {
          throw error;
        }
      }
    }

    if (stepCount >= maxSteps) {
      throw new Error('Workflow exceeded maximum step limit');
    }
  }

  private async executeStep(step: WorkflowStep, context: WorkflowContext): Promise<Record<string, unknown>> {
    const config = this.interpolateConfig(step.config, context);

    switch (step.type) {
      case 'send_email':
        return await this.executeSendEmail(config, context);
      
      case 'send_sms':
        return await this.executeSendSMS(config, context);
      
      case 'send_whatsapp':
        return await this.executeSendWhatsApp(config, context);
      
      case 'create_task':
        return await this.executeCreateTask(config, context);
      
      case 'update_contact':
        return await this.executeUpdateContact(config, context);
      
      case 'delay':
        return await this.executeDelay(config);
      
      case 'condition':
        return await this.executeCondition(config, context);
      
      case 'webhook':
        return await this.executeWebhook(config, context);
      
      case 'ai_response':
        return await this.executeAIResponse(config, context);
      
      case 'assign_agent':
        return await this.executeAssignAgent(config, context);
      
      case 'add_tag':
        return await this.executeAddTag(config, context);
      
      case 'remove_tag':
        return await this.executeRemoveTag(config, context);
      
      case 'notify_user':
        return await this.executeNotifyUser(config, context);
      
      case 'add_to_list':
        return await this.executeAddToList(config, context);
      
      case 'remove_from_list':
        return await this.executeRemoveFromList(config, context);
      
      case 'create_conversation':
        return await this.executeCreateConversation(config, context);
      
      case 'handoff':
        return await this.executeHandoff(config, context);
      
      case 'sentiment_analysis':
        return await this.executeSentimentAnalysis(config, context);
      
      default:
        return { success: true, message: `Step type ${step.type} not implemented` };
    }
  }

  private interpolateConfig(config: Record<string, unknown>, context: WorkflowContext): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    
    for (const [key, value] of Object.entries(config)) {
      if (typeof value === 'string') {
        result[key] = this.interpolateString(value, context);
      } else if (typeof value === 'object' && value !== null) {
        result[key] = this.interpolateConfig(value as Record<string, unknown>, context);
      } else {
        result[key] = value;
      }
    }
    
    return result;
  }

  private interpolateString(template: string, context: WorkflowContext): string {
    return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
      const value = this.getNestedValue(context, path.trim());
      return value !== undefined ? String(value) : match;
    });
  }

  private getNestedValue(obj: unknown, path: string): unknown {
    const parts = path.split('.');
    let current: unknown = obj;
    
    for (const part of parts) {
      if (current === null || current === undefined) return undefined;
      if (typeof current !== 'object') return undefined;
      current = (current as Record<string, unknown>)[part];
    }
    
    return current;
  }

  private async executeSendEmail(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    const to = config.to as string || context.contact?.email;
    const subject = config.subject as string;
    const body = config.body as string;
    const fromEmail = config.fromEmail as string || process.env.SENDGRID_FROM_EMAIL;

    if (!to) {
      return { success: false, error: 'No recipient email address' };
    }

    try {
      const sgMail = await import('@sendgrid/mail');
      if (process.env.SENDGRID_API_KEY) {
        sgMail.default.setApiKey(process.env.SENDGRID_API_KEY);
        await sgMail.default.send({
          to,
          from: fromEmail || 'noreply@lucidis.ai',
          subject: subject || 'Message from Lucidis',
          html: body || '',
        });
        return { success: true, to, subject };
      }
      return { success: false, error: 'SendGrid not configured' };
    } catch (error) {
      console.error('Send email error:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Failed to send email' };
    }
  }

  private async executeSendSMS(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    const to = config.to as string || context.contact?.phone;
    const body = config.body as string;

    if (!to) {
      return { success: false, error: 'No recipient phone number' };
    }

    try {
      const Twilio = (await import('twilio')).default;
      if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
        const client = Twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
        const message = await client.messages.create({
          to,
          from: process.env.TWILIO_PHONE_NUMBER,
          body: body || '',
        });
        return { success: true, sid: message.sid, to };
      }
      return { success: false, error: 'Twilio not configured' };
    } catch (error) {
      console.error('Send SMS error:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Failed to send SMS' };
    }
  }

  private async executeSendWhatsApp(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    const to = config.to as string || context.contact?.phone;
    const body = config.body as string;

    if (!to) {
      return { success: false, error: 'No recipient phone number' };
    }

    try {
      const Twilio = (await import('twilio')).default;
      if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
        const client = Twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
        const message = await client.messages.create({
          to: `whatsapp:${to}`,
          from: `whatsapp:${process.env.TWILIO_WHATSAPP_NUMBER}`,
          body: body || '',
        });
        return { success: true, sid: message.sid, to };
      }
      return { success: false, error: 'Twilio WhatsApp not configured' };
    } catch (error) {
      console.error('Send WhatsApp error:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Failed to send WhatsApp' };
    }
  }

  private async executeCreateTask(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    const { tasks } = await import('../../shared/schema');
    
    const [task] = await db.insert(tasks).values({
      workspaceId: context.workspaceId,
      title: config.title as string || 'Workflow Task',
      description: config.description as string,
      priority: (config.priority as string) || 'medium',
      status: 'todo',
      dueDate: config.dueDate ? new Date(config.dueDate as string) : undefined,
      assigneeId: config.assigneeId as string,
      linkedConversationId: context.conversation?.id,
    }).returning();

    return { success: true, taskId: task.id };
  }

  private async executeUpdateContact(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    if (!context.contact?.id) {
      return { success: false, error: 'No contact in context' };
    }

    const updates: Record<string, unknown> = {};
    
    if (config.name) updates.name = config.name;
    if (config.email) updates.email = config.email;
    if (config.phone) updates.phone = config.phone;
    if (config.customFields) {
      updates.customFields = {
        ...context.contact.metadata,
        ...(config.customFields as Record<string, unknown>),
      };
    }

    await db.update(contacts)
      .set(updates)
      .where(eq(contacts.id, context.contact.id));

    return { success: true, contactId: context.contact.id, updates };
  }

  private async executeDelay(config: Record<string, unknown>): Promise<Record<string, unknown>> {
    const seconds = config.seconds as number || 0;
    const minutes = config.minutes as number || 0;
    const hours = config.hours as number || 0;
    
    const totalMs = (seconds + minutes * 60 + hours * 3600) * 1000;
    const maxDelay = 60000;
    
    if (totalMs > 0) {
      await new Promise(resolve => setTimeout(resolve, Math.min(totalMs, maxDelay)));
    }
    
    return { success: true, delayMs: Math.min(totalMs, maxDelay) };
  }

  private async executeCondition(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    const field = config.field as string;
    const operator = config.operator as string;
    const value = config.value;
    
    const actualValue = this.getNestedValue(context, field);
    let conditionMet = false;

    switch (operator) {
      case 'equals':
        conditionMet = actualValue === value;
        break;
      case 'not_equals':
        conditionMet = actualValue !== value;
        break;
      case 'contains':
        conditionMet = typeof actualValue === 'string' && actualValue.includes(String(value));
        break;
      case 'greater_than':
        conditionMet = Number(actualValue) > Number(value);
        break;
      case 'less_than':
        conditionMet = Number(actualValue) < Number(value);
        break;
      case 'exists':
        conditionMet = actualValue !== undefined && actualValue !== null;
        break;
      case 'not_exists':
        conditionMet = actualValue === undefined || actualValue === null;
        break;
      default:
        conditionMet = false;
    }

    return { success: true, conditionMet, field, operator, value, actualValue };
  }

  private async executeWebhook(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    const url = config.url as string;
    const method = (config.method as string || 'POST').toUpperCase();
    const headers = config.headers as Record<string, string> || {};
    const body = config.body || {
      trigger: context.trigger,
      contact: context.contact,
      variables: context.variables,
    };

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: method !== 'GET' ? JSON.stringify(body) : undefined,
      });

      const responseData = await response.json().catch(() => ({}));
      
      return { 
        success: response.ok, 
        status: response.status,
        data: responseData,
      };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Webhook failed' };
    }
  }

  private async executeAIResponse(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    const prompt = config.prompt as string;
    const saveToVariable = config.saveToVariable as string;

    try {
      const { ragService } = await import('./rag');
      const response = await ragService.generateRAGResponse(
        context.workspaceId,
        prompt,
        context.conversation?.id
      );

      if (saveToVariable) {
        context.variables[saveToVariable] = response.answer;
      }

      return { success: true, response: response.answer, confidence: response.confidence };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'AI response failed' };
    }
  }

  private async executeAssignAgent(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    if (!context.conversation?.id) {
      return { success: false, error: 'No conversation in context' };
    }

    const agentId = config.agentId as string;
    
    try {
      const { agentOrchestrator } = await import('./agentOrchestrator');
      await agentOrchestrator.assignAgentToConversation(context.conversation.id, agentId);
      return { success: true, agentId, conversationId: context.conversation.id };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to assign agent' };
    }
  }

  private async executeAddTag(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    if (!context.contact?.id) {
      return { success: false, error: 'No contact in context' };
    }

    const tagName = config.tag as string;
    const { contactTags, contactTagAssignments } = await import('../../shared/schema');
    
    let [existingTag] = await db.select().from(contactTags)
      .where(and(
        eq(contactTags.workspaceId, context.workspaceId),
        eq(contactTags.name, tagName)
      ));
    
    if (!existingTag) {
      [existingTag] = await db.insert(contactTags).values({
        workspaceId: context.workspaceId,
        name: tagName,
      }).returning();
    }
    
    try {
      await db.insert(contactTagAssignments).values({
        contactId: context.contact.id,
        tagId: existingTag.id,
      }).onConflictDoNothing();
    } catch (e) {
    }

    return { success: true, tag: tagName, contactId: context.contact.id };
  }

  private async executeRemoveTag(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    if (!context.contact?.id) {
      return { success: false, error: 'No contact in context' };
    }

    const tagName = config.tag as string;
    const { contactTags, contactTagAssignments } = await import('../../shared/schema');
    
    const [existingTag] = await db.select().from(contactTags)
      .where(and(
        eq(contactTags.workspaceId, context.workspaceId),
        eq(contactTags.name, tagName)
      ));
    
    if (existingTag) {
      await db.delete(contactTagAssignments).where(and(
        eq(contactTagAssignments.contactId, context.contact.id),
        eq(contactTagAssignments.tagId, existingTag.id)
      ));
    }

    return { success: true, tag: tagName, contactId: context.contact.id };
  }

  private async executeNotifyUser(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    const userId = config.userId as string;
    const message = config.message as string;
    const type = config.type as string || 'info';

    console.log(`[Notification] User ${userId}: ${message} (${type})`);

    return { success: true, userId, message, type };
  }

  private async executeAddToList(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    if (!context.contact?.id) {
      return { success: false, error: 'No contact in context' };
    }

    const listId = config.listId as string;

    await db.insert(contactListMembers).values({
      listId,
      contactId: context.contact.id,
    }).onConflictDoNothing();

    return { success: true, listId, contactId: context.contact.id };
  }

  private async executeRemoveFromList(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    if (!context.contact?.id) {
      return { success: false, error: 'No contact in context' };
    }

    const listId = config.listId as string;

    await db.delete(contactListMembers).where(and(
      eq(contactListMembers.listId, listId),
      eq(contactListMembers.contactId, context.contact.id)
    ));

    return { success: true, listId, contactId: context.contact.id };
  }

  private async executeCreateConversation(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    if (!context.contact?.id) {
      return { success: false, error: 'No contact in context' };
    }

    const channel = config.channel as string || 'webchat';
    const subject = config.subject as string;

    const [conversation] = await db.insert(conversations).values({
      workspaceId: context.workspaceId,
      contactId: context.contact.id,
      channel,
      subject,
      status: 'open',
    }).returning();

    context.conversation = {
      id: conversation.id,
      channel,
    };

    return { success: true, conversationId: conversation.id };
  }

  private async executeHandoff(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    const toAgentId = config.toAgentId as string;
    const reason = config.reason as string || 'Workflow handoff';
    
    if (!toAgentId) {
      return { success: false, error: 'No target agent specified for handoff' };
    }

    if (!context.conversation?.id) {
      return { success: false, error: 'No conversation in context for handoff' };
    }

    try {
      await db.insert(messages).values({
        conversationId: context.conversation.id,
        senderType: 'system',
        content: `Conversation handed off to agent. Reason: ${reason}`,
        metadata: {
          type: 'handoff',
          toAgentId,
          reason,
          fromWorkflow: context.workflowId,
        }
      });

      context.variables.assignedAgentId = toAgentId;

      return { 
        success: true, 
        message: `Handed off to agent ${toAgentId}`,
        handoffDetails: { toAgentId, reason }
      };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  private async executeSentimentAnalysis(config: Record<string, unknown>, context: WorkflowContext): Promise<Record<string, unknown>> {
    const text = config.text as string || '';
    const saveToVariable = config.saveToVariable as string || 'sentiment';
    
    const interpolatedText = this.interpolateString(text, context);
    
    if (!interpolatedText) {
      return { success: false, error: 'No text provided for sentiment analysis' };
    }

    try {
      let sentiment = 'neutral';
      let score = 0;

      if (process.env.OPENAI_API_KEY) {
        const OpenAI = require('openai');
        const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
        
        const response = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: 'Analyze the sentiment of the following text. Respond with a JSON object containing "sentiment" (positive, negative, or neutral) and "score" (a number from -1 to 1 where -1 is very negative and 1 is very positive). Only respond with the JSON object, no other text.'
            },
            {
              role: 'user',
              content: interpolatedText
            }
          ],
          temperature: 0,
        });

        const result = JSON.parse(response.choices[0].message.content || '{"sentiment":"neutral","score":0}');
        sentiment = result.sentiment || 'neutral';
        score = result.score || 0;
      } else {
        const lowerText = interpolatedText.toLowerCase();
        const positiveWords = ['great', 'thanks', 'thank', 'good', 'excellent', 'happy', 'love', 'wonderful', 'appreciate'];
        const negativeWords = ['bad', 'terrible', 'awful', 'hate', 'angry', 'frustrated', 'disappointed', 'worst', 'problem', 'issue', 'complaint'];
        
        const positiveCount = positiveWords.filter(w => lowerText.includes(w)).length;
        const negativeCount = negativeWords.filter(w => lowerText.includes(w)).length;
        
        if (positiveCount > negativeCount) {
          sentiment = 'positive';
          score = Math.min(positiveCount * 0.2, 1);
        } else if (negativeCount > positiveCount) {
          sentiment = 'negative';
          score = Math.max(negativeCount * -0.2, -1);
        }
      }

      context.variables[saveToVariable] = { 
        result: sentiment, 
        score,
        analyzedText: interpolatedText.substring(0, 100) 
      };

      return { 
        success: true, 
        sentiment,
        score,
        savedTo: saveToVariable
      };
    } catch (error: any) {
      context.variables[saveToVariable] = { result: 'neutral', score: 0, error: error.message };
      return { success: true, sentiment: 'neutral', score: 0, fallback: true };
    }
  }

  async getWorkflowsByTrigger(
    workspaceId: string, 
    triggerType: TriggerType,
    additionalFilters?: Record<string, unknown>
  ): Promise<Array<{ id: string; name: string; triggerConfig: TriggerConfig }>> {
    const allWorkflows = await db.select()
      .from(workflows)
      .where(and(
        eq(workflows.workspaceId, workspaceId),
        eq(workflows.status, 'active')
      ));

    return allWorkflows
      .filter(w => {
        const config = w.triggerConfig as TriggerConfig;
        if (!config || config.type !== triggerType) return false;

        if (triggerType === 'form_submission' && additionalFilters?.formId) {
          return config.formId === additionalFilters.formId;
        }

        if (triggerType === 'keyword' && additionalFilters?.message && config.keywords) {
          const message = (additionalFilters.message as string).toLowerCase();
          return config.keywords.some(kw => message.includes(kw.toLowerCase()));
        }

        return true;
      })
      .map(w => ({
        id: w.id,
        name: w.name,
        triggerConfig: w.triggerConfig as TriggerConfig,
      }));
  }

  async triggerByEvent(
    workspaceId: string,
    triggerType: TriggerType,
    eventData: Record<string, unknown>
  ): Promise<Array<{ workflowId: string; runId: string; success: boolean; error?: string }>> {
    const matchingWorkflows = await this.getWorkflowsByTrigger(workspaceId, triggerType, eventData);
    const results: Array<{ workflowId: string; runId: string; success: boolean; error?: string }> = [];

    for (const workflow of matchingWorkflows) {
      const result = await this.triggerWorkflow(workflow.id, triggerType, eventData, workspaceId);
      results.push({ workflowId: workflow.id, ...result });
    }

    return results;
  }

  async getWorkflowRuns(workflowId: string, limit: number = 50): Promise<Array<{
    id: string;
    status: string | null;
    startedAt: Date | null;
    completedAt: Date | null;
    error: string | null;
    result: unknown;
  }>> {
    const { desc } = await import('drizzle-orm');
    
    return db.select({
      id: workflowRuns.id,
      status: workflowRuns.status,
      startedAt: workflowRuns.startedAt,
      completedAt: workflowRuns.completedAt,
      error: workflowRuns.error,
      result: workflowRuns.result,
    })
      .from(workflowRuns)
      .where(eq(workflowRuns.workflowId, workflowId))
      .orderBy(desc(workflowRuns.startedAt))
      .limit(limit);
  }
}

export const workflowExecutor = new WorkflowExecutor();
