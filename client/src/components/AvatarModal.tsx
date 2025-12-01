import React, { useEffect, useState } from 'react';
import { X, User, Video, Loader2, AlertCircle, Play, StopCircle, RefreshCw } from 'lucide-react';
import { useAvatar } from '../hooks/useAvatar';

interface AvatarModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId: string | null;
  contextInfo?: string;
}

export function AvatarModal({ isOpen, onClose, workspaceId, contextInfo }: AvatarModalProps) {
  const {
    replicas,
    personas,
    activeConversation,
    loading,
    error,
    loadReplicas,
    loadPersonas,
    startConversation,
    endConversation,
    clearError,
  } = useAvatar(workspaceId);

  const [selectedReplicaId, setSelectedReplicaId] = useState<string>('');
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>('');
  const [customGreeting, setCustomGreeting] = useState('Hello! How can I help you today?');
  const [testMode, setTestMode] = useState(true);

  useEffect(() => {
    if (isOpen) {
      loadReplicas();
      loadPersonas();
    }
  }, [isOpen, loadReplicas, loadPersonas]);

  useEffect(() => {
    if (replicas.length > 0 && !selectedReplicaId) {
      const completedReplica = replicas.find(r => r.status === 'completed');
      if (completedReplica) {
        setSelectedReplicaId(completedReplica.replica_id);
      }
    }
  }, [replicas, selectedReplicaId]);

  useEffect(() => {
    if (personas.length > 0 && !selectedPersonaId) {
      setSelectedPersonaId(personas[0].persona_id);
    }
  }, [personas, selectedPersonaId]);

  const handleStartConversation = async () => {
    if (!selectedReplicaId) return;
    
    await startConversation({
      replicaId: selectedReplicaId,
      personaId: selectedPersonaId || undefined,
      customGreeting,
      context: contextInfo,
      testMode,
      maxDuration: 600,
    });
  };

  const handleEndConversation = async () => {
    await endConversation();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div className="flex items-center gap-3">
            <Video className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-semibold">AI Avatar Conversation</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
              <p className="text-red-700">{error}</p>
              <button
                onClick={clearError}
                className="ml-auto text-red-500 hover:text-red-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {!activeConversation ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Avatar
                  </label>
                  {loading && replicas.length === 0 ? (
                    <div className="flex items-center gap-2 text-gray-500">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading avatars...
                    </div>
                  ) : replicas.length === 0 ? (
                    <p className="text-gray-500 text-sm">
                      No avatars available. Create one in the Tavus dashboard.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {replicas.map((replica) => (
                        <button
                          key={replica.replica_id}
                          onClick={() => setSelectedReplicaId(replica.replica_id)}
                          className={`w-full p-3 rounded-lg border flex items-center gap-3 transition-colors ${
                            selectedReplicaId === replica.replica_id
                              ? 'border-blue-500 bg-blue-50'
                              : 'border-gray-200 hover:border-gray-300'
                          } ${replica.status !== 'completed' ? 'opacity-50' : ''}`}
                          disabled={replica.status !== 'completed'}
                        >
                          {replica.thumbnail_video_url ? (
                            <img
                              src={replica.thumbnail_video_url}
                              alt={replica.replica_name}
                              className="w-10 h-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                              <User className="w-5 h-5 text-gray-500" />
                            </div>
                          )}
                          <div className="text-left">
                            <div className="font-medium">{replica.replica_name}</div>
                            <div className="text-xs text-gray-500 capitalize">
                              {replica.status}
                              {replica.training_progress && replica.status !== 'completed'
                                ? ` - ${replica.training_progress}`
                                : ''}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Persona (Optional)
                  </label>
                  {loading && personas.length === 0 ? (
                    <div className="flex items-center gap-2 text-gray-500">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading personas...
                    </div>
                  ) : personas.length === 0 ? (
                    <p className="text-gray-500 text-sm">
                      No personas available. Create one in the Tavus dashboard.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      <button
                        onClick={() => setSelectedPersonaId('')}
                        className={`w-full p-3 rounded-lg border flex items-center gap-3 transition-colors ${
                          !selectedPersonaId
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
                          <User className="w-5 h-5 text-gray-400" />
                        </div>
                        <div className="text-left">
                          <div className="font-medium">Default</div>
                          <div className="text-xs text-gray-500">No custom persona</div>
                        </div>
                      </button>
                      {personas.map((persona) => (
                        <button
                          key={persona.persona_id}
                          onClick={() => setSelectedPersonaId(persona.persona_id)}
                          className={`w-full p-3 rounded-lg border flex items-center gap-3 transition-colors ${
                            selectedPersonaId === persona.persona_id
                              ? 'border-blue-500 bg-blue-50'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center">
                            <User className="w-5 h-5 text-purple-500" />
                          </div>
                          <div className="text-left">
                            <div className="font-medium">{persona.persona_name}</div>
                            <div className="text-xs text-gray-500 truncate max-w-48">
                              {persona.system_prompt || 'Custom persona'}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Custom Greeting
                </label>
                <input
                  type="text"
                  value={customGreeting}
                  onChange={(e) => setCustomGreeting(e.target.value)}
                  placeholder="Hello! How can I help you today?"
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="testMode"
                  checked={testMode}
                  onChange={(e) => setTestMode(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="testMode" className="text-sm text-gray-700">
                  Test mode (free, for development only)
                </label>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleStartConversation}
                  disabled={!selectedReplicaId || loading}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  Start Conversation
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="aspect-video bg-gray-900 rounded-lg overflow-hidden">
                <iframe
                  src={activeConversation.conversation_url}
                  className="w-full h-full"
                  allow="camera; microphone; autoplay; display-capture"
                  title="AI Avatar Conversation"
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="text-sm text-gray-500">
                  Status: <span className="capitalize font-medium">{activeConversation.status}</span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => window.open(activeConversation.conversation_url, '_blank')}
                    className="px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors flex items-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Open in New Tab
                  </button>
                  <button
                    onClick={handleEndConversation}
                    disabled={loading}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center gap-2"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <StopCircle className="w-4 h-4" />
                    )}
                    End Conversation
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
