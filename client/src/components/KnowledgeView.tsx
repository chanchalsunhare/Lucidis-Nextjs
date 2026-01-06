import React, { useState, useEffect, useCallback } from 'react';
import { 
  Book, Plus, Trash2, RefreshCw, FileText, Link, HelpCircle, FileCheck, 
  Loader2, AlertCircle, CheckCircle, Globe, Clock, Calendar, ChevronRight,
  ExternalLink, Settings, History, X, Edit2, RotateCcw
} from 'lucide-react';
import { api, KnowledgeSource, CrawlJob } from '../lib/api';

interface KnowledgeViewProps {
  workspaceId: string | null;
}

type SourceType = 'all' | 'url' | 'document' | 'faq' | 'policy';
type ModalType = 'add' | 'url' | 'detail' | 'history' | null;

const SCHEDULE_OPTIONS = [
  { value: 'none', label: 'No auto-refresh' },
  { value: 'hourly', label: 'Every hour' },
  { value: 'daily', label: 'Every day' },
  { value: 'weekly', label: 'Every week' },
  { value: 'monthly', label: 'Every month' },
];

export function KnowledgeView({ workspaceId }: KnowledgeViewProps) {
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalType>(null);
  const [processing, setProcessing] = useState<string | null>(null);
  const [activeType, setActiveType] = useState<SourceType>('all');
  const [selectedSource, setSelectedSource] = useState<KnowledgeSource | null>(null);
  const [crawlJobs, setCrawlJobs] = useState<CrawlJob[]>([]);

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

  useEffect(() => {
    const interval = setInterval(() => {
      if (sources.some(s => s.crawlStatus === 'crawling' || s.status === 'processing')) {
        loadSources();
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [sources, loadSources]);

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

  const handleRecrawl = async (sourceId: string) => {
    if (!workspaceId) return;
    
    try {
      setProcessing(sourceId);
      await api.recrawlSource(workspaceId, sourceId);
      await loadSources();
    } catch (err) {
      console.error('Failed to recrawl source:', err);
      setError('Failed to recrawl source');
    } finally {
      setProcessing(null);
    }
  };

  const handleViewHistory = async (source: KnowledgeSource) => {
    if (!workspaceId) return;
    
    try {
      setSelectedSource(source);
      const jobs = await api.getCrawlJobs(workspaceId, source.id, 20);
      setCrawlJobs(jobs);
      setModal('history');
    } catch (err) {
      console.error('Failed to load crawl history:', err);
    }
  };

  const handleUpdateSchedule = async (sourceId: string, schedule: string) => {
    if (!workspaceId) return;
    
    try {
      await api.updateKnowledgeSource(workspaceId, sourceId, { crawlSchedule: schedule });
      await loadSources();
    } catch (err) {
      console.error('Failed to update schedule:', err);
    }
  };

  const filteredSources = sources.filter(s => 
    activeType === 'all' || s.type === activeType
  );

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'document': return <FileText className="w-5 h-5" />;
      case 'url': return <Globe className="w-5 h-5" />;
      case 'faq': return <HelpCircle className="w-5 h-5" />;
      case 'policy': return <FileCheck className="w-5 h-5" />;
      default: return <Book className="w-5 h-5" />;
    }
  };

  const getStatusBadge = (source: KnowledgeSource) => {
    if (source.crawlStatus === 'crawling' || source.status === 'processing') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-600 text-xs font-medium">
          <Loader2 className="w-3 h-3 animate-spin" />
          Processing
        </span>
      );
    }
    if (source.crawlStatus === 'failed' || source.status === 'failed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-600 text-xs font-medium">
          <AlertCircle className="w-3 h-3" />
          Failed
        </span>
      );
    }
    if (source.status === 'indexed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-50 text-green-600 text-xs font-medium">
          <CheckCircle className="w-3 h-3" />
          Indexed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-medium">
        {source.status || 'Pending'}
      </span>
    );
  };

  const typeCounts = {
    all: sources.length,
    url: sources.filter(s => s.type === 'url').length,
    document: sources.filter(s => s.type === 'document').length,
    faq: sources.filter(s => s.type === 'faq').length,
    policy: sources.filter(s => s.type === 'policy').length,
  };

  if (!workspaceId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-50 text-gray-500">
        Please select a workspace
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-gray-50 overflow-hidden">
      <div className="bg-white border-b px-8 py-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Knowledge Base</h1>
            <p className="text-sm text-gray-500 mt-1">
              Manage your AI knowledge sources for intelligent responses
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setModal('url')}
              className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-700 font-medium transition-colors"
            >
              <Globe className="w-4 h-4" />
              Add Website
            </button>
            <button
              onClick={() => setModal('add')}
              className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Content
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          {(['all', 'url', 'document', 'faq', 'policy'] as SourceType[]).map((type) => (
            <button
              key={type}
              onClick={() => setActiveType(type)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeType === type
                  ? 'bg-blue-50 text-blue-600'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {type === 'all' ? 'All Sources' : type === 'url' ? 'Websites' : type.charAt(0).toUpperCase() + type.slice(1) + 's'}
              <span className={`ml-2 px-1.5 py-0.5 rounded text-xs ${
                activeType === type ? 'bg-blue-100' : 'bg-gray-200'
              }`}>
                {typeCounts[type]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mx-8 mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex-1 overflow-auto p-8">
        {loading && sources.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
          </div>
        ) : filteredSources.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
            <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
              <Book className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {activeType === 'all' ? 'No knowledge sources yet' : `No ${activeType} sources`}
            </h3>
            <p className="text-gray-500 mb-6 max-w-md mx-auto">
              Add documents, websites, FAQs, or policies to train your AI assistant with accurate information.
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => setModal('url')}
                className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-700 font-medium"
              >
                <Globe className="w-4 h-4" />
                Add Website
              </button>
              <button
                onClick={() => setModal('add')}
                className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium"
              >
                <Plus className="w-4 h-4" />
                Add Content
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredSources.map((source) => (
              <div
                key={source.id}
                className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4 flex-1">
                    <div className={`p-3 rounded-lg ${
                      source.type === 'url' ? 'bg-purple-50 text-purple-600' :
                      source.type === 'document' ? 'bg-blue-50 text-blue-600' :
                      source.type === 'faq' ? 'bg-amber-50 text-amber-600' :
                      'bg-green-50 text-green-600'
                    }`}>
                      {getTypeIcon(source.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="font-semibold text-gray-900 truncate">{source.name}</h3>
                        {getStatusBadge(source)}
                      </div>
                      
                      {source.sourceUrl && (
                        <a 
                          href={source.sourceUrl} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-sm text-blue-600 hover:underline flex items-center gap-1 mb-2"
                        >
                          {source.sourceUrl.length > 60 ? source.sourceUrl.slice(0, 60) + '...' : source.sourceUrl}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      
                      {source.detail && !source.sourceUrl && (
                        <p className="text-sm text-gray-500 line-clamp-2 mb-2">
                          {source.detail.slice(0, 150)}...
                        </p>
                      )}
                      
                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        {source.chunkCount !== null && source.chunkCount > 0 && (
                          <span className="flex items-center gap-1">
                            <FileText className="w-3.5 h-3.5" />
                            {source.chunkCount} chunks
                          </span>
                        )}
                        {source.lastIndexed && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            Indexed {new Date(source.lastIndexed).toLocaleDateString()}
                          </span>
                        )}
                        {source.crawlSchedule && source.crawlSchedule !== 'none' && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {SCHEDULE_OPTIONS.find(o => o.value === source.crawlSchedule)?.label}
                          </span>
                        )}
                      </div>

                      {source.crawlError && (
                        <div className="mt-2 p-2 bg-red-50 rounded text-xs text-red-600">
                          Error: {source.crawlError}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 ml-4">
                    {source.type === 'url' && (
                      <>
                        <button
                          onClick={() => handleViewHistory(source)}
                          className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500 hover:text-gray-700"
                          title="View crawl history"
                        >
                          <History className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleRecrawl(source.id)}
                          disabled={processing === source.id || source.crawlStatus === 'crawling'}
                          className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500 hover:text-gray-700 disabled:opacity-50"
                          title="Recrawl now"
                        >
                          {processing === source.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <RotateCcw className="w-4 h-4" />
                          )}
                        </button>
                        <div className="relative group">
                          <button
                            className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500 hover:text-gray-700"
                            title="Schedule settings"
                          >
                            <Settings className="w-4 h-4" />
                          </button>
                          <div className="absolute right-0 mt-1 w-48 bg-white border border-gray-200 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
                            <div className="p-2">
                              <p className="text-xs font-medium text-gray-500 mb-2 px-2">Auto-refresh Schedule</p>
                              {SCHEDULE_OPTIONS.map((opt) => (
                                <button
                                  key={opt.value}
                                  onClick={() => handleUpdateSchedule(source.id, opt.value)}
                                  className={`w-full text-left px-2 py-1.5 text-sm rounded hover:bg-gray-100 ${
                                    source.crawlSchedule === opt.value ? 'bg-blue-50 text-blue-600' : 'text-gray-700'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                    {source.type !== 'url' && (
                      <button
                        onClick={() => handleReindex(source.id)}
                        disabled={processing === source.id}
                        className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500 hover:text-gray-700 disabled:opacity-50"
                        title="Reindex"
                      >
                        {processing === source.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RefreshCw className="w-4 h-4" />
                        )}
                      </button>
                    )}
                    <button
                      onClick={() => { setSelectedSource(source); setModal('detail'); }}
                      className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500 hover:text-gray-700"
                      title="View details"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(source.id)}
                      disabled={processing === source.id}
                      className="p-2 hover:bg-red-50 rounded-lg transition-colors text-gray-500 hover:text-red-600 disabled:opacity-50"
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

      {modal === 'add' && (
        <AddContentModal
          workspaceId={workspaceId}
          onClose={() => setModal(null)}
          onSuccess={() => { setModal(null); loadSources(); }}
        />
      )}

      {modal === 'url' && (
        <AddUrlModal
          workspaceId={workspaceId}
          onClose={() => setModal(null)}
          onSuccess={() => { setModal(null); loadSources(); }}
        />
      )}

      {modal === 'detail' && selectedSource && (
        <SourceDetailModal
          source={selectedSource}
          onClose={() => { setModal(null); setSelectedSource(null); }}
        />
      )}

      {modal === 'history' && selectedSource && (
        <CrawlHistoryModal
          source={selectedSource}
          jobs={crawlJobs}
          onClose={() => { setModal(null); setSelectedSource(null); setCrawlJobs([]); }}
        />
      )}
    </div>
  );
}

function AddContentModal({ workspaceId, onClose, onSuccess }: { workspaceId: string; onClose: () => void; onSuccess: () => void }) {
  const [name, setName] = useState('');
  const [type, setType] = useState<'document' | 'faq' | 'policy'>('document');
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
      setError('Failed to create knowledge source. Make sure AI features are configured.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-lg shadow-xl">
        <div className="p-5 border-b flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Add Knowledge Content</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Permit Application Guide"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Type</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'document', label: 'Document', icon: FileText },
                { value: 'faq', label: 'FAQ', icon: HelpCircle },
                { value: 'policy', label: 'Policy', icon: FileCheck },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setType(opt.value as typeof type)}
                  className={`p-3 border rounded-lg flex flex-col items-center gap-1.5 transition-colors ${
                    type === opt.value
                      ? 'border-blue-500 bg-blue-50 text-blue-600'
                      : 'border-gray-200 hover:bg-gray-50 text-gray-600'
                  }`}
                >
                  <opt.icon className="w-5 h-5" />
                  <span className="text-sm font-medium">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Content</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste your document content here..."
              rows={8}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none"
            />
            <p className="mt-1.5 text-xs text-gray-500">
              Content will be automatically chunked and indexed for AI search
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Processing...
                </>
              ) : (
                'Add Content'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AddUrlModal({ workspaceId, onClose, onSuccess }: { workspaceId: string; onClose: () => void; onSuccess: () => void }) {
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [schedule, setSchedule] = useState('none');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      setError('Please enter a URL');
      return;
    }

    try {
      new URL(url);
    } catch {
      setError('Please enter a valid URL');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await api.crawlUrl(workspaceId, { url, name: name || undefined, schedule });
      onSuccess();
    } catch (err) {
      setError('Failed to crawl URL. Make sure AI features are configured.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-lg shadow-xl">
        <div className="p-5 border-b flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-50 rounded-lg">
              <Globe className="w-5 h-5 text-purple-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">Add Website</h3>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Website URL</label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/page"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
            <p className="mt-1.5 text-xs text-gray-500">
              We'll crawl this page and extract its content for AI training
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Name (optional)</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Leave blank to use page title"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Auto-refresh Schedule</label>
            <select
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              {SCHEDULE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-gray-500">
              Automatically recrawl this page to keep content up-to-date
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Crawling...
                </>
              ) : (
                <>
                  <Globe className="w-4 h-4" />
                  Add Website
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SourceDetailModal({ source, onClose }: { source: KnowledgeSource; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl shadow-xl max-h-[80vh] flex flex-col">
        <div className="p-5 border-b flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">{source.name}</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-auto flex-1">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500 mb-1">Type</p>
                <p className="font-medium text-gray-900 capitalize">{source.type}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 mb-1">Status</p>
                <p className="font-medium text-gray-900 capitalize">{source.status}</p>
              </div>
              {source.chunkCount !== null && (
                <div>
                  <p className="text-sm text-gray-500 mb-1">Chunks</p>
                  <p className="font-medium text-gray-900">{source.chunkCount}</p>
                </div>
              )}
              {source.lastIndexed && (
                <div>
                  <p className="text-sm text-gray-500 mb-1">Last Indexed</p>
                  <p className="font-medium text-gray-900">{new Date(source.lastIndexed).toLocaleString()}</p>
                </div>
              )}
              {source.sourceUrl && (
                <div className="col-span-2">
                  <p className="text-sm text-gray-500 mb-1">Source URL</p>
                  <a href={source.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline break-all">
                    {source.sourceUrl}
                  </a>
                </div>
              )}
              {source.crawlSchedule && source.crawlSchedule !== 'none' && (
                <div>
                  <p className="text-sm text-gray-500 mb-1">Auto-refresh</p>
                  <p className="font-medium text-gray-900">
                    {SCHEDULE_OPTIONS.find(o => o.value === source.crawlSchedule)?.label}
                  </p>
                </div>
              )}
              {source.nextCrawlAt && (
                <div>
                  <p className="text-sm text-gray-500 mb-1">Next Crawl</p>
                  <p className="font-medium text-gray-900">{new Date(source.nextCrawlAt).toLocaleString()}</p>
                </div>
              )}
            </div>

            {source.detail && (
              <div>
                <p className="text-sm text-gray-500 mb-2">Content Preview</p>
                <div className="p-4 bg-gray-50 rounded-lg text-sm text-gray-700 max-h-64 overflow-auto whitespace-pre-wrap">
                  {source.detail}
                </div>
              </div>
            )}

            {source.crawlError && (
              <div>
                <p className="text-sm text-gray-500 mb-2">Last Error</p>
                <div className="p-4 bg-red-50 rounded-lg text-sm text-red-700">
                  {source.crawlError}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="p-5 border-t">
          <button
            onClick={onClose}
            className="w-full px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function CrawlHistoryModal({ source, jobs, onClose }: { source: KnowledgeSource; jobs: CrawlJob[]; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl shadow-xl max-h-[80vh] flex flex-col">
        <div className="p-5 border-b flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Crawl History</h3>
            <p className="text-sm text-gray-500">{source.name}</p>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-5">
          {jobs.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <History className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No crawl history yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {jobs.map((job) => (
                <div key={job.id} className="p-4 border border-gray-200 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                      job.status === 'completed' ? 'bg-green-50 text-green-600' :
                      job.status === 'failed' ? 'bg-red-50 text-red-600' :
                      job.status === 'processing' ? 'bg-blue-50 text-blue-600' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      {job.status === 'completed' && <CheckCircle className="w-3 h-3" />}
                      {job.status === 'failed' && <AlertCircle className="w-3 h-3" />}
                      {job.status === 'processing' && <Loader2 className="w-3 h-3 animate-spin" />}
                      {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
                    </span>
                    <span className="text-xs text-gray-500">
                      {job.createdAt && new Date(job.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-gray-600">
                    <span>Type: {job.jobType}</span>
                    {job.chunksCreated !== null && job.chunksCreated > 0 && (
                      <span>{job.chunksCreated} chunks created</span>
                    )}
                    {job.completedAt && job.startedAt && (
                      <span>
                        Duration: {Math.round((new Date(job.completedAt).getTime() - new Date(job.startedAt).getTime()) / 1000)}s
                      </span>
                    )}
                  </div>
                  {job.error && (
                    <p className="mt-2 text-sm text-red-600">{job.error}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-5 border-t">
          <button
            onClick={onClose}
            className="w-full px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
