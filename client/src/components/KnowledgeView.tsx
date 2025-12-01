import React, { useState, useEffect, useCallback } from 'react';
import { Book, Plus, Trash2, RefreshCw, Search, FileText, Link, HelpCircle, FileCheck, Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { api, KnowledgeSource } from '../lib/api';

interface KnowledgeViewProps {
  workspaceId: string | null;
}

export function KnowledgeView({ workspaceId }: KnowledgeViewProps) {
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);

  const loadSources = useCallback(async () => {
    if (!workspaceId) return;
    
    try {
      setLoading(true);
      setError(null);
      const data = await api.getKnowledgeSources(workspaceId);
      setSources(data);
    } catch (err) {
      console.error('Failed to load knowledge sources:', err);
      setError('Failed to load knowledge sources');
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  const handleDelete = async (sourceId: string) => {
    if (!workspaceId || !confirm('Are you sure you want to delete this knowledge source?')) return;
    
    try {
      setProcessing(sourceId);
      await api.deleteKnowledgeSource(workspaceId, sourceId);
      await loadSources();
    } catch (err) {
      console.error('Failed to delete source:', err);
      setError('Failed to delete knowledge source');
    } finally {
      setProcessing(null);
    }
  };

  const handleReindex = async (sourceId: string) => {
    if (!workspaceId) return;
    
    try {
      setProcessing(sourceId);
      await api.reindexKnowledgeSource(workspaceId, sourceId);
      await loadSources();
    } catch (err) {
      console.error('Failed to reindex source:', err);
      setError('Failed to reindex knowledge source');
    } finally {
      setProcessing(null);
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'document': return <FileText className="w-4 h-4" />;
      case 'url': return <Link className="w-4 h-4" />;
      case 'faq': return <HelpCircle className="w-4 h-4" />;
      case 'policy': return <FileCheck className="w-4 h-4" />;
      default: return <Book className="w-4 h-4" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'indexed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 text-xs">
            <CheckCircle className="w-3 h-3" />
            Indexed
          </span>
        );
      case 'processing':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 text-xs">
            <Loader2 className="w-3 h-3 animate-spin" />
            Processing
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 text-xs">
            <AlertCircle className="w-3 h-3" />
            Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-500/10 text-gray-400 text-xs">
            {status}
          </span>
        );
    }
  };

  if (!workspaceId) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-400">
        Please select a workspace
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#1a1a2e]">
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Book className="w-5 h-5 text-purple-400" />
            <h2 className="text-lg font-semibold text-white">Knowledge Base</h2>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-500 hover:bg-purple-600 text-white text-sm rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Source
          </button>
        </div>
        <p className="mt-1 text-sm text-gray-400">
          Add documents, FAQs, and policies to train the AI assistant
        </p>
      </div>

      {error && (
        <div className="mx-4 mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">Dismiss</button>
        </div>
      )}

      <div className="flex-1 overflow-auto p-4">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
          </div>
        ) : sources.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <Book className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p className="font-medium">No knowledge sources yet</p>
            <p className="text-sm mt-1">Add documents, FAQs, or policies to get started</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sources.map((source) => (
              <div
                key={source.id}
                className="p-4 bg-[#252540] rounded-lg border border-gray-700/50"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-purple-500/10 rounded-lg text-purple-400">
                      {getTypeIcon(source.type)}
                    </div>
                    <div>
                      <h3 className="font-medium text-white">{source.name}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-gray-500 capitalize">{source.type}</span>
                        {getStatusBadge(source.status || 'pending')}
                      </div>
                      {source.detail && (
                        <p className="mt-2 text-sm text-gray-400 line-clamp-2">
                          {source.detail.slice(0, 150)}...
                        </p>
                      )}
                      {source.lastIndexed && (
                        <p className="mt-1 text-xs text-gray-500">
                          Last indexed: {new Date(source.lastIndexed).toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleReindex(source.id)}
                      disabled={processing === source.id}
                      className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors text-gray-400 hover:text-white disabled:opacity-50"
                      title="Reindex"
                    >
                      {processing === source.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      onClick={() => handleDelete(source.id)}
                      disabled={processing === source.id}
                      className="p-2 hover:bg-red-500/10 rounded-lg transition-colors text-gray-400 hover:text-red-400 disabled:opacity-50"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showAddModal && (
        <AddKnowledgeModal
          workspaceId={workspaceId}
          onClose={() => setShowAddModal(false)}
          onSuccess={() => {
            setShowAddModal(false);
            loadSources();
          }}
        />
      )}
    </div>
  );
}

interface AddKnowledgeModalProps {
  workspaceId: string;
  onClose: () => void;
  onSuccess: () => void;
}

function AddKnowledgeModal({ workspaceId, onClose, onSuccess }: AddKnowledgeModalProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<'document' | 'url' | 'faq' | 'policy'>('document');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name.trim() || !content.trim()) {
      setError('Please fill in all fields');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await api.createKnowledgeSource(workspaceId, { name, type, content });
      onSuccess();
    } catch (err) {
      console.error('Failed to create knowledge source:', err);
      setError('Failed to create knowledge source. Make sure AI features are configured.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-[#1a1a2e] rounded-xl border border-gray-700 w-full max-w-lg mx-4 shadow-xl">
        <div className="p-4 border-b border-gray-700 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">Add Knowledge Source</h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-700/50 rounded-lg transition-colors text-gray-400"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Permit Application Guide"
              className="w-full px-3 py-2 bg-[#252540] border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Type
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as typeof type)}
              className="w-full px-3 py-2 bg-[#252540] border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
            >
              <option value="document">Document</option>
              <option value="faq">FAQ</option>
              <option value="policy">Policy</option>
              <option value="url">URL Content</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Content
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste the document content, FAQ entries, or policy text here..."
              rows={8}
              className="w-full px-3 py-2 bg-[#252540] border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 resize-none"
            />
            <p className="mt-1 text-xs text-gray-500">
              The content will be chunked and indexed for AI search
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-700 text-gray-300 rounded-lg hover:bg-gray-700/50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Processing...
                </>
              ) : (
                'Add Source'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
