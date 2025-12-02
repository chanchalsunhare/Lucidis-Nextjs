import { useState, useEffect, useCallback } from 'react';
import { api, Contact, Conversation, Task, Form, Workflow, Message, Agent, KnowledgeSource, GlobalKnowledgeSource } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export function useContacts() {
  const { currentWorkspace, isAuthenticated } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!currentWorkspace || !isAuthenticated) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.getContacts(currentWorkspace.id);
      setContacts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contacts');
    } finally {
      setIsLoading(false);
    }
  }, [currentWorkspace, isAuthenticated]);

  useEffect(() => {
    if (currentWorkspace && isAuthenticated) {
      refresh();
    }
  }, [refresh, currentWorkspace, isAuthenticated]);

  const create = async (data: { name: string; email?: string; phone?: string }): Promise<{ contact?: Contact; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      const contact = await api.createContact(currentWorkspace.id, data);
      setContacts(prev => [contact, ...prev]);
      return { contact };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to create contact';
      return { error: errorMsg };
    }
  };

  return { contacts, isLoading, error, refresh, create };
}

export function useConversations() {
  const { currentWorkspace, isAuthenticated } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!currentWorkspace || !isAuthenticated) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.getConversations(currentWorkspace.id);
      setConversations(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversations');
    } finally {
      setIsLoading(false);
    }
  }, [currentWorkspace, isAuthenticated]);

  useEffect(() => {
    if (currentWorkspace && isAuthenticated) {
      refresh();
    }
  }, [refresh, currentWorkspace, isAuthenticated]);

  return { conversations, isLoading, error, refresh };
}

export function useMessages(conversationId: string | null) {
  const { isAuthenticated } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!conversationId || !isAuthenticated) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.getMessages(conversationId);
      setMessages(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load messages');
    } finally {
      setIsLoading(false);
    }
  }, [conversationId, isAuthenticated]);

  useEffect(() => {
    if (conversationId && isAuthenticated) {
      refresh();
    } else {
      setMessages([]);
    }
  }, [refresh, conversationId, isAuthenticated]);

  const send = async (content: string): Promise<{ message?: Message; error?: string }> => {
    if (!conversationId) return { error: 'No conversation selected' };
    setSendError(null);
    try {
      const message = await api.sendMessage(conversationId, content);
      setMessages(prev => [...prev, message]);
      return { message };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to send message';
      setSendError(errorMsg);
      return { error: errorMsg };
    }
  };

  return { messages, isLoading, error, sendError, refresh, send };
}

export function useTasks() {
  const { currentWorkspace, isAuthenticated } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!currentWorkspace || !isAuthenticated) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.getTasks(currentWorkspace.id);
      setTasks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tasks');
    } finally {
      setIsLoading(false);
    }
  }, [currentWorkspace, isAuthenticated]);

  useEffect(() => {
    if (currentWorkspace && isAuthenticated) {
      refresh();
    }
  }, [refresh, currentWorkspace, isAuthenticated]);

  const create = async (data: { title: string; description?: string; priority?: string }): Promise<{ task?: Task; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      const task = await api.createTask(currentWorkspace.id, data);
      setTasks(prev => [task, ...prev]);
      return { task };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to create task';
      return { error: errorMsg };
    }
  };

  const update = async (taskId: string, data: { status?: string; title?: string }): Promise<{ task?: Task; error?: string }> => {
    try {
      const task = await api.updateTask(taskId, data);
      setTasks(prev => prev.map(t => t.id === taskId ? task : t));
      return { task };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to update task';
      return { error: errorMsg };
    }
  };

  return { tasks, isLoading, error, refresh, create, update };
}

export function useForms() {
  const { currentWorkspace, isAuthenticated } = useAuth();
  const [forms, setForms] = useState<Form[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!currentWorkspace || !isAuthenticated) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.getForms(currentWorkspace.id);
      setForms(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load forms');
    } finally {
      setIsLoading(false);
    }
  }, [currentWorkspace, isAuthenticated]);

  useEffect(() => {
    if (currentWorkspace && isAuthenticated) {
      refresh();
    }
  }, [refresh, currentWorkspace, isAuthenticated]);

  const create = async (data: { name: string; schema?: unknown }): Promise<{ form?: Form; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      const form = await api.createForm(currentWorkspace.id, data);
      setForms(prev => [form, ...prev]);
      return { form };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to create form';
      return { error: errorMsg };
    }
  };

  return { forms, isLoading, error, refresh, create };
}

export function useWorkflows() {
  const { currentWorkspace, isAuthenticated } = useAuth();
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!currentWorkspace || !isAuthenticated) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.getWorkflows(currentWorkspace.id);
      setWorkflows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workflows');
    } finally {
      setIsLoading(false);
    }
  }, [currentWorkspace, isAuthenticated]);

  useEffect(() => {
    if (currentWorkspace && isAuthenticated) {
      refresh();
    }
  }, [refresh, currentWorkspace, isAuthenticated]);

  const create = async (data: { name: string; definition?: unknown }): Promise<{ workflow?: Workflow; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      const workflow = await api.createWorkflow(currentWorkspace.id, data);
      setWorkflows(prev => [workflow, ...prev]);
      return { workflow };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to create workflow';
      return { error: errorMsg };
    }
  };

  return { workflows, isLoading, error, refresh, create };
}

export function useAgents() {
  const { currentWorkspace, isAuthenticated } = useAuth();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!currentWorkspace || !isAuthenticated) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.getAgents(currentWorkspace.id);
      setAgents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load agents');
    } finally {
      setIsLoading(false);
    }
  }, [currentWorkspace, isAuthenticated]);

  useEffect(() => {
    if (currentWorkspace && isAuthenticated) {
      refresh();
    }
  }, [refresh, currentWorkspace, isAuthenticated]);

  const create = async (data: {
    name: string;
    description?: string;
    persona?: string;
    instructions?: string;
  }): Promise<{ agent?: Agent; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      const agent = await api.createAgent(currentWorkspace.id, data);
      setAgents(prev => [agent, ...prev]);
      return { agent };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to create agent';
      return { error: errorMsg };
    }
  };

  const update = async (agentId: string, data: Partial<{
    name: string;
    description: string;
    persona: string;
    instructions: string;
    status: string;
  }>): Promise<{ success?: boolean; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      await api.updateAgent(currentWorkspace.id, agentId, data);
      await refresh();
      return { success: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to update agent';
      return { error: errorMsg };
    }
  };

  const remove = async (agentId: string): Promise<{ success?: boolean; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      await api.deleteAgent(currentWorkspace.id, agentId);
      setAgents(prev => prev.filter(a => a.id !== agentId));
      return { success: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to delete agent';
      return { error: errorMsg };
    }
  };

  const toggleModality = async (agentId: string, modality: string, enabled: boolean): Promise<{ success?: boolean; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      await api.toggleAgentModality(currentWorkspace.id, agentId, modality, enabled);
      await refresh();
      return { success: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to toggle modality';
      return { error: errorMsg };
    }
  };

  const toggleChannel = async (agentId: string, channel: string, enabled: boolean): Promise<{ success?: boolean; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      await api.toggleAgentChannel(currentWorkspace.id, agentId, channel, enabled);
      await refresh();
      return { success: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to toggle channel';
      return { error: errorMsg };
    }
  };

  const linkKnowledge = async (agentId: string, knowledgeSourceId: string): Promise<{ success?: boolean; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      await api.linkAgentKnowledge(currentWorkspace.id, agentId, knowledgeSourceId);
      await refresh();
      return { success: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to link knowledge';
      return { error: errorMsg };
    }
  };

  const unlinkKnowledge = async (agentId: string, knowledgeSourceId: string): Promise<{ success?: boolean; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      await api.unlinkAgentKnowledge(currentWorkspace.id, agentId, knowledgeSourceId);
      await refresh();
      return { success: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to unlink knowledge';
      return { error: errorMsg };
    }
  };

  const updateVoiceConfig = async (agentId: string, config: Record<string, unknown>): Promise<{ success?: boolean; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      await api.updateAgentVoiceConfig(currentWorkspace.id, agentId, config);
      await refresh();
      return { success: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to update voice config';
      return { error: errorMsg };
    }
  };

  const updateAvatarConfig = async (agentId: string, config: Record<string, unknown>): Promise<{ success?: boolean; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      await api.updateAgentAvatarConfig(currentWorkspace.id, agentId, config);
      await refresh();
      return { success: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to update avatar config';
      return { error: errorMsg };
    }
  };

  const updateChannelConfig = async (agentId: string, channel: string, config: Record<string, unknown>): Promise<{ success?: boolean; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      await api.updateAgentChannelConfig(currentWorkspace.id, agentId, channel, config);
      await refresh();
      return { success: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to update channel config';
      return { error: errorMsg };
    }
  };

  return { 
    agents, 
    isLoading, 
    error, 
    refresh, 
    create, 
    update, 
    remove, 
    toggleModality, 
    toggleChannel,
    linkKnowledge,
    unlinkKnowledge,
    updateVoiceConfig,
    updateAvatarConfig,
    updateChannelConfig,
    workspaceId: currentWorkspace?.id
  };
}

export function useKnowledgeSources() {
  const { currentWorkspace, isAuthenticated } = useAuth();
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [globalSources, setGlobalSources] = useState<GlobalKnowledgeSource[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!currentWorkspace || !isAuthenticated) return;
    setIsLoading(true);
    setError(null);
    try {
      const [sourcesData, globalData] = await Promise.all([
        api.getKnowledgeSources(currentWorkspace.id),
        api.getGlobalKnowledge(currentWorkspace.id)
      ]);
      setSources(sourcesData);
      setGlobalSources(globalData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load knowledge sources');
    } finally {
      setIsLoading(false);
    }
  }, [currentWorkspace, isAuthenticated]);

  useEffect(() => {
    if (currentWorkspace && isAuthenticated) {
      refresh();
    }
  }, [refresh, currentWorkspace, isAuthenticated]);

  const setGlobal = async (knowledgeSourceId: string): Promise<{ success?: boolean; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      await api.setGlobalKnowledge(currentWorkspace.id, knowledgeSourceId);
      await refresh();
      return { success: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to set global knowledge';
      return { error: errorMsg };
    }
  };

  const removeGlobal = async (knowledgeSourceId: string): Promise<{ success?: boolean; error?: string }> => {
    if (!currentWorkspace) return { error: 'No workspace selected' };
    try {
      await api.removeGlobalKnowledge(currentWorkspace.id, knowledgeSourceId);
      await refresh();
      return { success: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to remove global knowledge';
      return { error: errorMsg };
    }
  };

  return { sources, globalSources, isLoading, error, refresh, setGlobal, removeGlobal };
}
