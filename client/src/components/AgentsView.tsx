import React, { useState, useMemo } from 'react';
import {
  Bot,
  Plus,
  Settings,
  Trash2,
  X,
  Check,
  MessageSquare,
  Phone,
  Mail,
  Video,
  Globe,
  Loader2,
  BookOpen,
  Zap,
  ChevronRight,
  Type,
  Mic,
  User
} from 'lucide-react';
import { useAgents, useKnowledgeSources, useWorkflows } from '../hooks/useWorkspaceData';
import { Agent, KnowledgeSource } from '../lib/api';

const MODALITIES = [
  { id: 'text', label: 'Text', icon: Type, description: 'Chat and messaging' },
  { id: 'voice', label: 'Voice', icon: Mic, description: 'Voice calls via ElevenLabs' },
  { id: 'avatar', label: 'Avatar', icon: Video, description: 'Video avatar via Tavus' },
];

const CHANNELS = [
  { id: 'email', label: 'Email', icon: Mail, description: 'SendGrid' },
  { id: 'sms', label: 'SMS', icon: Phone, description: 'Twilio' },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare, description: 'Twilio' },
  { id: 'webchat', label: 'Web Chat', icon: Globe, description: 'Built-in widget' },
  { id: 'voice', label: 'Voice', icon: Phone, description: 'ElevenLabs' },
  { id: 'avatar', label: 'Avatar', icon: Video, description: 'Tavus' },
];

interface AgentCardProps {
  agent: Agent;
  onConfigure: () => void;
  onDelete: () => void;
}

const AgentCard = ({ agent, onConfigure, onDelete }: AgentCardProps) => {
  const enabledModalities = agent.modalities?.filter(m => m.enabled) || [];
  const enabledChannels = agent.channels?.filter(c => c.enabled) || [];
  
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-lg transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">{agent.name}</h3>
            <p className="text-sm text-gray-500">{agent.description || 'No description'}</p>
          </div>
        </div>
        <div className={`px-2 py-1 rounded-full text-xs font-medium ${
          agent.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
        }`}>
          {agent.status}
        </div>
      </div>
      
      <div className="space-y-3 mb-4">
        <div>
          <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Modalities</label>
          <div className="flex gap-2 mt-1">
            {MODALITIES.map(mod => {
              const isEnabled = enabledModalities.some(m => m.modality === mod.id);
              return (
                <div
                  key={mod.id}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs ${
                    isEnabled ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  <mod.icon className="w-3 h-3" />
                  {mod.label}
                </div>
              );
            })}
          </div>
        </div>
        
        <div>
          <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Channels</label>
          <div className="flex flex-wrap gap-2 mt-1">
            {enabledChannels.length > 0 ? enabledChannels.map(ch => {
              const channelInfo = CHANNELS.find(c => c.id === ch.channel);
              if (!channelInfo) return null;
              return (
                <div
                  key={ch.id}
                  className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs bg-green-100 text-green-700"
                >
                  <channelInfo.icon className="w-3 h-3" />
                  {channelInfo.label}
                </div>
              );
            }) : (
              <span className="text-xs text-gray-400">No channels enabled</span>
            )}
          </div>
        </div>
        
        {agent.knowledgeLinks && agent.knowledgeLinks.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <BookOpen className="w-3 h-3" />
            {agent.knowledgeLinks.length} knowledge source{agent.knowledgeLinks.length > 1 ? 's' : ''} linked
          </div>
        )}
      </div>
      
      <div className="flex gap-2 pt-4 border-t border-gray-100">
        <button
          onClick={onConfigure}
          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors text-sm font-medium"
        >
          <Settings className="w-4 h-4" />
          Configure
        </button>
        <button
          onClick={onDelete}
          className="px-3 py-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

interface CreateAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: { name: string; description?: string; persona?: string; instructions?: string }) => Promise<void>;
}

const CreateAgentModal = ({ isOpen, onClose, onCreate }: CreateAgentModalProps) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [persona, setPersona] = useState('');
  const [instructions, setInstructions] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Agent name is required');
      return;
    }
    setIsCreating(true);
    setError(null);
    try {
      await onCreate({ name, description, persona, instructions });
      setName('');
      setDescription('');
      setPersona('');
      setInstructions('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create agent');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-bold text-gray-900">Create New Agent</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm">{error}</div>
          )}
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="e.g., Customer Support Agent"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="Brief description of the agent's role"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Persona</label>
            <textarea
              value={persona}
              onChange={e => setPersona(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none h-20 resize-none"
              placeholder="Describe the agent's personality and communication style..."
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Instructions</label>
            <textarea
              value={instructions}
              onChange={e => setInstructions(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none h-24 resize-none"
              placeholder="Specific instructions for how the agent should behave..."
            />
          </div>
          
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50"
            >
              {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Create Agent
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ConfigureAgentModalProps {
  agent: Agent;
  isOpen: boolean;
  onClose: () => void;
  onToggleModality: (modality: string, enabled: boolean) => Promise<void>;
  onToggleChannel: (channel: string, enabled: boolean) => Promise<void>;
  onLinkKnowledge: (knowledgeSourceId: string) => Promise<void>;
  onUnlinkKnowledge: (knowledgeSourceId: string) => Promise<void>;
  onUpdate: (data: { name?: string; description?: string; persona?: string; instructions?: string; status?: string }) => Promise<void>;
  knowledgeSources: KnowledgeSource[];
}

const ConfigureAgentModal = ({
  agent,
  isOpen,
  onClose,
  onToggleModality,
  onToggleChannel,
  onLinkKnowledge,
  onUnlinkKnowledge,
  onUpdate,
  knowledgeSources,
}: ConfigureAgentModalProps) => {
  const [activeTab, setActiveTab] = useState<'general' | 'modalities' | 'channels' | 'knowledge'>('general');
  const [name, setName] = useState(agent.name);
  const [description, setDescription] = useState(agent.description || '');
  const [persona, setPersona] = useState(agent.persona || '');
  const [instructions, setInstructions] = useState(agent.instructions || '');
  const [status, setStatus] = useState(agent.status);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const enabledModalities = agent.modalities?.filter(m => m.enabled).map(m => m.modality) || [];
  const enabledChannels = agent.channels?.filter(c => c.enabled).map(c => c.channel) || [];
  const linkedKnowledgeIds = agent.knowledgeLinks?.map(k => k.knowledgeSourceId) || [];

  const handleSaveGeneral = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await onUpdate({ name, description, persona, instructions, status });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update agent');
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleModality = async (modality: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const isEnabled = enabledModalities.includes(modality);
      await onToggleModality(modality, !isEnabled);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle modality');
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleChannel = async (channel: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const isEnabled = enabledChannels.includes(channel);
      await onToggleChannel(channel, !isEnabled);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle channel');
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleKnowledge = async (sourceId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const isLinked = linkedKnowledgeIds.includes(sourceId);
      if (isLinked) {
        await onUnlinkKnowledge(sourceId);
      } else {
        await onLinkKnowledge(sourceId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update knowledge link');
    } finally {
      setIsLoading(false);
    }
  };

  const tabs = [
    { id: 'general', label: 'General', icon: User },
    { id: 'modalities', label: 'Modalities', icon: Zap },
    { id: 'channels', label: 'Channels', icon: Globe },
    { id: 'knowledge', label: 'Knowledge', icon: BookOpen },
  ];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl mx-4 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">{agent.name}</h2>
              <p className="text-sm text-gray-500">Configure agent settings</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        
        <div className="flex border-b shrink-0">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex items-center gap-2 px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
        
        <div className="p-6 overflow-y-auto flex-1">
          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-lg text-sm">{error}</div>
          )}
          
          {activeTab === 'general' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Persona</label>
                <textarea
                  value={persona}
                  onChange={e => setPersona(e.target.value)}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none h-24 resize-none"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Instructions</label>
                <textarea
                  value={instructions}
                  onChange={e => setInstructions(e.target.value)}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none h-32 resize-none"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value)}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              
              <button
                onClick={handleSaveGeneral}
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Save Changes
              </button>
            </div>
          )}
          
          {activeTab === 'modalities' && (
            <div className="space-y-4">
              <p className="text-sm text-gray-500 mb-4">
                Enable or disable communication modalities for this agent.
              </p>
              {MODALITIES.map(mod => {
                const isEnabled = enabledModalities.includes(mod.id);
                return (
                  <div
                    key={mod.id}
                    className="flex items-center justify-between p-4 bg-gray-50 rounded-xl"
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                        isEnabled ? 'bg-blue-100 text-blue-600' : 'bg-gray-200 text-gray-400'
                      }`}>
                        <mod.icon className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">{mod.label}</h4>
                        <p className="text-sm text-gray-500">{mod.description}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggleModality(mod.id)}
                      disabled={isLoading}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        isEnabled ? 'bg-blue-600' : 'bg-gray-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          isEnabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          
          {activeTab === 'channels' && (
            <div className="space-y-4">
              <p className="text-sm text-gray-500 mb-4">
                Configure which communication channels this agent can use.
              </p>
              <div className="grid grid-cols-2 gap-4">
                {CHANNELS.map(ch => {
                  const isEnabled = enabledChannels.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      onClick={() => handleToggleChannel(ch.id)}
                      disabled={isLoading}
                      className={`flex items-center gap-3 p-4 rounded-xl border-2 transition-all ${
                        isEnabled
                          ? 'border-green-500 bg-green-50'
                          : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        isEnabled ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'
                      }`}>
                        <ch.icon className="w-5 h-5" />
                      </div>
                      <div className="text-left">
                        <h4 className="font-medium text-gray-900">{ch.label}</h4>
                        <p className="text-xs text-gray-500">{ch.description}</p>
                      </div>
                      {isEnabled && (
                        <Check className="w-5 h-5 text-green-600 ml-auto" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          
          {activeTab === 'knowledge' && (
            <div className="space-y-4">
              <p className="text-sm text-gray-500 mb-4">
                Link knowledge sources to this agent. The agent will use this knowledge to answer questions.
              </p>
              {knowledgeSources.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <BookOpen className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>No knowledge sources available</p>
                  <p className="text-sm">Add knowledge sources in the Knowledge section first.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {knowledgeSources.map(source => {
                    const isLinked = linkedKnowledgeIds.includes(source.id);
                    return (
                      <div
                        key={source.id}
                        className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all ${
                          isLinked ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                            isLinked ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-400'
                          }`}>
                            <BookOpen className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="font-medium text-gray-900">{source.name}</h4>
                            <p className="text-xs text-gray-500">{source.type} - {source.status}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleToggleKnowledge(source.id)}
                          disabled={isLoading}
                          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                            isLinked
                              ? 'bg-blue-600 text-white hover:bg-blue-700'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          {isLinked ? 'Linked' : 'Link'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const AgentsView = () => {
  const { agents, isLoading, error, create, update, remove, toggleModality, toggleChannel, linkKnowledge, unlinkKnowledge, refresh } = useAgents();
  const { sources: knowledgeSources } = useKnowledgeSources();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [configureAgent, setConfigureAgent] = useState<Agent | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const handleCreate = async (data: { name: string; description?: string; persona?: string; instructions?: string }) => {
    const result = await create(data);
    if (result.error) throw new Error(result.error);
  };

  const handleDelete = async (agentId: string) => {
    const result = await remove(agentId);
    if (result.error) {
      console.error(result.error);
    }
    setDeleteConfirm(null);
  };

  const handleToggleModality = async (modality: string, enabled: boolean) => {
    if (!configureAgent) return;
    await toggleModality(configureAgent.id, modality, enabled);
    await refresh();
    const updatedAgent = agents.find(a => a.id === configureAgent.id);
    if (updatedAgent) setConfigureAgent(updatedAgent);
  };

  const handleToggleChannel = async (channel: string, enabled: boolean) => {
    if (!configureAgent) return;
    await toggleChannel(configureAgent.id, channel, enabled);
    await refresh();
    const updatedAgent = agents.find(a => a.id === configureAgent.id);
    if (updatedAgent) setConfigureAgent(updatedAgent);
  };

  const handleLinkKnowledge = async (knowledgeSourceId: string) => {
    if (!configureAgent) return;
    await linkKnowledge(configureAgent.id, knowledgeSourceId);
    await refresh();
    const updatedAgent = agents.find(a => a.id === configureAgent.id);
    if (updatedAgent) setConfigureAgent(updatedAgent);
  };

  const handleUnlinkKnowledge = async (knowledgeSourceId: string) => {
    if (!configureAgent) return;
    await unlinkKnowledge(configureAgent.id, knowledgeSourceId);
    await refresh();
    const updatedAgent = agents.find(a => a.id === configureAgent.id);
    if (updatedAgent) setConfigureAgent(updatedAgent);
  };

  const handleUpdate = async (data: { name?: string; description?: string; persona?: string; instructions?: string; status?: string }) => {
    if (!configureAgent) return;
    await update(configureAgent.id, data);
    await refresh();
    const updatedAgent = agents.find(a => a.id === configureAgent.id);
    if (updatedAgent) setConfigureAgent(updatedAgent);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="p-8 bg-gray-50 h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">AI Agents</h2>
            <p className="text-gray-500">Configure multi-modal AI agents for citizen engagement</p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            <Plus className="w-5 h-5" />
            Create Agent
          </button>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 text-red-600 rounded-lg">{error}</div>
        )}

        {agents.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-gray-300">
            <Bot className="w-16 h-16 mx-auto text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No agents yet</h3>
            <p className="text-gray-500 mb-6">Create your first AI agent to start engaging with citizens</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              <Plus className="w-5 h-5" />
              Create Agent
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {agents.map(agent => (
              <AgentCard
                key={agent.id}
                agent={agent}
                onConfigure={() => setConfigureAgent(agent)}
                onDelete={() => setDeleteConfirm(agent.id)}
              />
            ))}
          </div>
        )}

        <CreateAgentModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreate}
        />

        {configureAgent && (
          <ConfigureAgentModal
            agent={configureAgent}
            isOpen={true}
            onClose={() => setConfigureAgent(null)}
            onToggleModality={handleToggleModality}
            onToggleChannel={handleToggleChannel}
            onLinkKnowledge={handleLinkKnowledge}
            onUnlinkKnowledge={handleUnlinkKnowledge}
            onUpdate={handleUpdate}
            knowledgeSources={knowledgeSources}
          />
        )}

        {deleteConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-2xl p-6 max-w-sm mx-4">
              <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Agent?</h3>
              <p className="text-gray-500 mb-6">This action cannot be undone. All agent configurations will be permanently removed.</p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDelete(deleteConfirm)}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
