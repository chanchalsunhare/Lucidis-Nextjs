import { useState, useCallback } from 'react';
import { api, AvatarReplica, AvatarPersona, AvatarConversation } from '../lib/api';

export function useAvatar(workspaceId: string | null) {
  const [replicas, setReplicas] = useState<AvatarReplica[]>([]);
  const [personas, setPersonas] = useState<AvatarPersona[]>([]);
  const [activeConversation, setActiveConversation] = useState<AvatarConversation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReplicas = useCallback(async () => {
    if (!workspaceId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await api.getAvatarReplicas(workspaceId);
      setReplicas(data);
    } catch (err) {
      console.error('Failed to load replicas:', err);
      setError('Failed to load avatar replicas');
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  const loadPersonas = useCallback(async () => {
    if (!workspaceId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await api.getAvatarPersonas(workspaceId);
      setPersonas(data);
    } catch (err) {
      console.error('Failed to load personas:', err);
      setError('Failed to load avatar personas');
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  const startConversation = useCallback(async (options: {
    replicaId: string;
    personaId?: string;
    conversationName?: string;
    customGreeting?: string;
    context?: string;
    maxDuration?: number;
    enableRecording?: boolean;
    testMode?: boolean;
  }) => {
    if (!workspaceId) throw new Error('No workspace selected');
    try {
      setLoading(true);
      setError(null);
      const conversation = await api.createAvatarConversation(workspaceId, options);
      setActiveConversation(conversation);
      return conversation;
    } catch (err) {
      console.error('Failed to start conversation:', err);
      setError('Failed to start avatar conversation');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  const endConversation = useCallback(async () => {
    if (!activeConversation || !workspaceId) return;
    
    try {
      setLoading(true);
      setError(null);
      await api.endAvatarConversation(workspaceId, activeConversation.conversation_id);
      setActiveConversation(null);
    } catch (err) {
      console.error('Failed to end conversation:', err);
      setError('Failed to end avatar conversation');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [activeConversation, workspaceId]);

  const refreshConversation = useCallback(async () => {
    if (!activeConversation || !workspaceId) return;
    
    try {
      const conversation = await api.getAvatarConversation(workspaceId, activeConversation.conversation_id);
      setActiveConversation(conversation);
      return conversation;
    } catch (err) {
      console.error('Failed to refresh conversation:', err);
    }
  }, [activeConversation, workspaceId]);

  return {
    replicas,
    personas,
    activeConversation,
    loading,
    error,
    loadReplicas,
    loadPersonas,
    startConversation,
    endConversation,
    refreshConversation,
    clearError: () => setError(null),
  };
}
