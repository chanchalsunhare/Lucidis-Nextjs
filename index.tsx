import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { createRoot } from "react-dom/client";
import ReactFlow, { 
  MiniMap, 
  Controls, 
  Background, 
  useNodesState, 
  useEdgesState, 
  addEdge,
  Connection,
  Edge,
  Node,
  ReactFlowProvider
} from 'reactflow';
import {
  MessageSquare,
  Users,
  CheckSquare,
  Settings,
  Search,
  Plus,
  MoreVertical,
  Phone,
  Mail,
  Send,
  Bot,
  Sparkles,
  ChevronDown,
  Archive,
  Clock,
  Megaphone,
  Book,
  Globe,
  FileText,
  Trash2,
  Play,
  Pause,
  LayoutDashboard,
  AlertCircle,
  ArrowRight,
  Filter,
  Activity,
  TrendingUp,
  BarChart3,
  Zap,
  Map as MapIcon,
  MapPin,
  Navigation,
  List as ListIcon,
  X,
  Check,
  Building,
  Briefcase,
  User,
  ChevronRight,
  UserPlus,
  FolderPlus,
  Network,
  ClipboardList,
  CreditCard,
  PenTool,
  Upload,
  Calendar,
  Eye,
  Save,
  Type,
  Workflow as WorkflowIcon, 
  GitBranch,
  Webhook,
  Receipt,
  Download,
  LogOut,
  Loader2,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Radio,
  Video,
  BookOpen
} from "lucide-react";
import { AuthProvider, useAuth } from './client/src/context/AuthContext';
import { useContacts, useConversations, useTasks, useForms, useWorkflows, useMessages } from './client/src/hooks/useWorkspaceData';
import { LoginPage } from './client/src/pages/LoginPage';
import { useVoice } from './client/src/hooks/useVoice';
import { AvatarModal } from './client/src/components/AvatarModal';
import { KnowledgeView } from './client/src/components/KnowledgeView';
import { AgentsView } from './client/src/components/AgentsView';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<{children?: React.ReactNode}, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };
  static getDerivedStateFromError(error: Error): ErrorBoundaryState { return { hasError: true, error }; }
  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) { console.error("App Error:", error, errorInfo); }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center h-screen bg-red-50 text-red-900 p-8">
          <div className="max-w-lg">
            <h1 className="text-2xl font-bold mb-4 flex items-center gap-2"><AlertCircle className="w-8 h-8" /> Application Error</h1>
            <p className="mb-4">Something went wrong while rendering the application.</p>
            <pre className="bg-white p-4 rounded border border-red-200 text-xs overflow-auto font-mono shadow-sm">{this.state.error?.message || 'Unknown error'}</pre>
            <button onClick={() => window.location.reload()} className="mt-4 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors">Reload Application</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const Avatar = ({ name }: { name: string }) => (
  <div className="flex items-center justify-center rounded-full bg-gray-200 text-gray-600 font-medium w-8 h-8 text-xs">
    {name?.substring(0, 2).toUpperCase() || '??'}
  </div>
);

const Badge = ({ children, variant = "default" }: { children?: React.ReactNode; variant?: string }) => {
  const map: Record<string, string> = { success: 'bg-green-100 text-green-800', danger: 'bg-red-100 text-red-800', neutral: 'bg-gray-100 text-gray-600', default: 'bg-blue-50 text-blue-800', warning: 'bg-yellow-100 text-yellow-800' };
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${map[variant] || map.default}`}>{children}</span>;
};

const LoadingSpinner = () => (
  <div className="flex items-center justify-center h-full">
    <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
  </div>
);

const EmptyState = ({ icon: Icon, title, description, action, onAction }: { icon: any; title: string; description: string; action?: string; onAction?: () => void }) => (
  <div className="flex flex-col items-center justify-center h-64 text-center">
    <Icon className="w-12 h-12 text-gray-300 mb-4" />
    <h3 className="text-lg font-medium text-gray-900 mb-1">{title}</h3>
    <p className="text-sm text-gray-500 mb-4">{description}</p>
    {action && onAction && <button onClick={onAction} className="bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2"><Plus className="w-4 h-4" /> {action}</button>}
  </div>
);

const SidebarDropdown = ({ label, items, activeId, onSelect, onAdd, addLabel }: any) => {
  const [isOpen, setIsOpen] = useState(false);
  const activeItem = items.find((i:any) => i.id === activeId);
  return (
    <div className="px-4 mb-4 relative">
      <label className="text-[10px] font-bold text-gray-400 uppercase mb-1 block tracking-wider">{label}</label>
      <button onClick={() => setIsOpen(!isOpen)} className="w-full flex justify-between items-center bg-white/5 p-2 rounded hover:bg-white/10 text-left border border-white/10 transition-colors">
        <div className="flex items-center gap-2 truncate">
          {label === 'ACCOUNT' ? <div className="w-2 h-2 rounded-full bg-green-400"></div> : <Network className="w-3 h-3 text-gray-400" />}
          <span className="truncate text-sm font-medium">{activeItem?.name || 'Select'}</span>
        </div>
        <ChevronDown className="w-4 h-4 text-gray-400" />
      </button>
      {isOpen && (
        <div className="absolute top-full left-0 w-full bg-gray-800 border border-gray-700 rounded-lg mt-1 z-50 shadow-xl overflow-hidden">
          {items.map((i:any) => (
            <button key={i.id} onClick={() => {onSelect(i); setIsOpen(false);}} className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-700 text-gray-200 transition-colors border-l-2 border-transparent hover:border-blue-500">{i.name}</button>
          ))}
          {onAdd && <button onClick={() => {onAdd(); setIsOpen(false);}} className="block w-full text-left px-3 py-2 text-xs text-blue-400 hover:bg-gray-700 border-t border-gray-700 font-medium flex items-center gap-2"><Plus className="w-3 h-3" /> {addLabel}</button>}
        </div>
      )}
    </div>
  );
};

const DashboardView = () => {
  const [viewMode, setViewMode] = useState<'analytics' | 'map'>('analytics');
  const { conversations } = useConversations();
  const openCount = conversations.filter(c => c.status === 'open').length;
  
  return (
    <div className="flex-1 bg-gray-50 p-8 overflow-y-auto h-full">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Command Center</h2>
            <p className="text-gray-500">Real-time operational overview.</p>
          </div>
          <div className="bg-white p-1 rounded-lg border border-gray-200 flex">
            <button onClick={() => setViewMode('analytics')} className={`px-3 py-1.5 text-sm font-medium rounded-md flex items-center gap-2 ${viewMode === 'analytics' ? 'bg-blue-50 text-blue-700' : 'text-gray-500'}`}><BarChart3 className="w-4 h-4" /> Analytics</button>
            <button onClick={() => setViewMode('map')} className={`px-3 py-1.5 text-sm font-medium rounded-md flex items-center gap-2 ${viewMode === 'map' ? 'bg-blue-50 text-blue-700' : 'text-gray-500'}`}><MapIcon className="w-4 h-4" /> Map</button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between mb-4"><div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><AlertCircle className="w-5 h-5" /></div><span className="text-green-600 text-xs font-bold flex items-center gap-1"><TrendingUp className="w-3 h-3" /> +12%</span></div>
            <h3 className="text-3xl font-bold text-gray-900">{openCount}</h3>
            <p className="text-sm text-gray-500">Active Issues</p>
          </div>
          <div className="bg-white p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between mb-4"><div className="p-2 bg-purple-50 text-purple-600 rounded-lg"><Activity className="w-5 h-5" /></div><span className="text-gray-400 text-xs">Target: 85%</span></div>
            <h3 className="text-3xl font-bold text-gray-900">92%</h3>
            <p className="text-sm text-gray-500">Citizen Satisfaction</p>
          </div>
          <div className="bg-white p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between mb-4"><div className="p-2 bg-orange-50 text-orange-600 rounded-lg"><Zap className="w-5 h-5" /></div><span className="text-green-600 text-xs font-bold">-5m</span></div>
            <h3 className="text-3xl font-bold text-gray-900">1h 42m</h3>
            <p className="text-sm text-gray-500">Avg Resolution Time</p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border shadow-sm h-64 flex items-center justify-center text-gray-400 bg-slate-50/50 border-dashed">
          <BarChart3 className="w-12 h-12 opacity-20 mb-2" />
          <p>Traffic Analysis Chart Placeholder</p>
        </div>
      </div>
    </div>
  );
};

interface VoiceControlsProps {
  onTranscript: (text: string) => void;
  onSpeak: (text: string) => void;
  isSpeaking: boolean;
  stopSpeaking: () => void;
}

const VoiceControls = ({ onTranscript, onSpeak, isSpeaking, stopSpeaking }: VoiceControlsProps) => {
  const { 
    isRecording, 
    isProcessing, 
    error,
    startRecording, 
    stopRecording,
    voices,
    selectedVoiceId,
    setSelectedVoiceId
  } = useVoice({ onTranscript });

  const [showVoices, setShowVoices] = useState(false);

  return (
    <div className="flex items-center gap-2">
      {error && <span className="text-xs text-red-500">{error}</span>}
      
      <div className="relative">
        <button 
          onClick={() => setShowVoices(!showVoices)}
          className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
          title="Select voice"
        >
          <Radio className="w-4 h-4" />
        </button>
        {showVoices && (
          <div className="absolute bottom-10 left-0 bg-white border rounded-lg shadow-lg py-2 max-h-48 overflow-y-auto w-48 z-50">
            {voices.slice(0, 10).map(v => (
              <button
                key={v.voice_id}
                onClick={() => { setSelectedVoiceId(v.voice_id); setShowVoices(false); }}
                className={`w-full text-left px-3 py-1.5 text-sm hover:bg-gray-100 ${selectedVoiceId === v.voice_id ? 'bg-blue-50 text-blue-600' : ''}`}
              >
                {v.name}
              </button>
            ))}
          </div>
        )}
      </div>
      
      <button
        onClick={isRecording ? stopRecording : startRecording}
        disabled={isProcessing}
        className={`p-2 rounded-lg transition-colors ${
          isRecording 
            ? 'bg-red-500 text-white animate-pulse' 
            : isProcessing 
              ? 'bg-gray-200 text-gray-400' 
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
        }`}
        title={isRecording ? 'Stop recording' : 'Start voice input'}
      >
        {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
      </button>
      
      {isSpeaking && (
        <button
          onClick={stopSpeaking}
          className="p-2 bg-blue-100 text-blue-600 rounded-lg"
          title="Stop speaking"
        >
          <VolumeX className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

const InboxView = () => {
  const { conversations, isLoading: convLoading } = useConversations();
  const { contacts } = useContacts();
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const { messages, send, sendError, isLoading: msgLoading } = useMessages(selectedConvId);
  const [text, setText] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const { currentWorkspace } = useAuth();
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  
  const handleVoiceTranscript = useCallback((transcript: string) => {
    setText(prev => prev ? `${prev} ${transcript}` : transcript);
  }, []);
  
  const { speak, isSpeaking, stopSpeaking } = useVoice({ onTranscript: handleVoiceTranscript });

  const activeConv = conversations.find(c => c.id === selectedConvId);
  const contactsMap = useMemo(() => Object.fromEntries(contacts.map(c => [c.id, c])), [contacts]);
  const activeContact = activeConv ? contactsMap[activeConv.contactId] : null;

  const handleSend = async () => {
    if (!text.trim()) return;
    setLocalError(null);
    const result = await send(text);
    if (result.error) {
      setLocalError(result.error);
    } else {
      setText("");
    }
  };

  const handlePlayMessage = (content: string | null) => {
    if (content) {
      speak(content);
    }
  };

  if (convLoading) return <LoadingSpinner />;

  const displayError = localError || sendError;

  return (
    <div className="flex h-full bg-white">
      <div className="w-80 border-r flex flex-col">
        <div className="p-4 border-b bg-gray-50">
          <h3 className="font-bold text-gray-800">Inbox</h3>
          <p className="text-xs text-gray-500">{currentWorkspace?.name}</p>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 ? (
            <EmptyState icon={MessageSquare} title="No conversations" description="Conversations will appear here" />
          ) : conversations.map(c => (
            <div key={c.id} onClick={() => setSelectedConvId(c.id)} className={`p-4 border-b cursor-pointer hover:bg-gray-50 transition-colors ${selectedConvId === c.id ? 'bg-blue-50 border-l-4 border-l-blue-500' : 'border-l-4 border-l-transparent'}`}>
              <div className="font-medium text-sm text-gray-900">{contactsMap[c.contactId]?.name || 'Unknown Contact'}</div>
              <div className="text-xs text-gray-500 truncate">{c.subject || 'No subject'}</div>
            </div>
          ))}
        </div>
      </div>
      {activeConv ? (
        <div className="flex-1 flex flex-col">
          <div className="h-14 border-b flex items-center justify-between px-6">
            <span className="font-bold text-gray-900">{contactsMap[activeConv.contactId]?.name || 'Unknown'}</span>
            <div className="flex gap-2 text-gray-400">
              <button onClick={() => setShowAvatarModal(true)} title="Start AI Avatar call" className="p-1 hover:text-blue-600 transition-colors">
                <Video className="w-4 h-4" />
              </button>
              <Phone className="w-4 h-4 cursor-pointer hover:text-gray-600" />
              <Archive className="w-4 h-4 cursor-pointer hover:text-gray-600" />
            </div>
          </div>
          <div className="flex-1 p-6 bg-gray-50 overflow-y-auto space-y-4">
            {msgLoading ? <LoadingSpinner /> : messages.map(m => (
              <div key={m.id} className={`flex ${m.senderType === 'agent' ? 'justify-end' : 'justify-start'}`}>
                <div className={`group max-w-[75%] p-3 rounded-lg shadow-sm text-sm ${m.senderType === 'agent' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white border rounded-bl-none'}`}>
                  {m.content}
                  <button 
                    onClick={() => handlePlayMessage(m.content)}
                    className={`ml-2 opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center ${m.senderType === 'agent' ? 'text-blue-200 hover:text-white' : 'text-gray-400 hover:text-gray-600'}`}
                    title="Play message"
                  >
                    <Volume2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="p-4 border-t bg-white">
            {displayError && <div className="mb-2 p-2 bg-red-50 text-red-600 text-sm rounded">{displayError}</div>}
            <div className="flex gap-2 items-center">
              <input className="flex-1 border rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Reply..." value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSend()} />
              <VoiceControls onTranscript={handleVoiceTranscript} onSpeak={speak} isSpeaking={isSpeaking} stopSpeaking={stopSpeaking} />
              <button onClick={handleSend} className="bg-blue-600 text-white p-2 rounded-lg hover:bg-blue-700"><Send className="w-4 h-4" /></button>
            </div>
          </div>
        </div>
      ) : <div className="flex-1 flex items-center justify-center text-gray-400">Select a conversation</div>}
      
      <AvatarModal 
        isOpen={showAvatarModal} 
        onClose={() => setShowAvatarModal(false)} 
        workspaceId={currentWorkspace?.id || null}
        contextInfo={activeContact ? `Conversation with ${activeContact.name || 'contact'}. Subject: ${activeConv?.subject || 'General inquiry'}` : undefined}
      />
    </div>
  );
};

const TasksView = () => {
  const { tasks, isLoading, create, update } = useTasks();
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!newTitle.trim()) return;
    setError(null);
    const result = await create({ title: newTitle, priority: 'medium' });
    if (result.error) {
      setError(result.error);
    } else {
      setNewTitle('');
      setShowAdd(false);
    }
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="p-8 bg-gray-50 h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between mb-8">
          <h2 className="text-2xl font-bold text-gray-900">Tasks</h2>
          <button onClick={() => setShowAdd(true)} className="bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2"><Plus className="w-4 h-4" /> New Task</button>
        </div>
        
        {showAdd && (
          <div className="mb-6 p-4 bg-white rounded-lg border shadow-sm">
            {error && <div className="mb-2 p-2 bg-red-50 text-red-600 text-sm rounded">{error}</div>}
            <input className="w-full border rounded px-3 py-2 mb-2" placeholder="Task title..." value={newTitle} onChange={e => setNewTitle(e.target.value)} autoFocus />
            <div className="flex gap-2">
              <button onClick={handleCreate} className="bg-blue-600 text-white px-4 py-2 rounded text-sm">Create</button>
              <button onClick={() => setShowAdd(false)} className="bg-gray-100 text-gray-600 px-4 py-2 rounded text-sm">Cancel</button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-6">
          {['todo', 'in_progress', 'done'].map(status => (
            <div key={status} className="bg-gray-100/50 p-4 rounded-xl border border-gray-200/50">
              <h3 className="font-bold text-xs uppercase text-gray-500 mb-4 tracking-wider">{status.replace('_', ' ')}</h3>
              <div className="space-y-3">
                {tasks.filter(t => t.status === status).map(t => (
                  <div key={t.id} className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer">
                    <div className="flex justify-between mb-2"><Badge variant={t.priority === 'high' ? 'danger' : 'default'}>{t.priority}</Badge></div>
                    <div className="font-medium text-gray-900 text-sm">{t.title}</div>
                    {t.dueDate && <div className="text-xs text-gray-500 mt-1 flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(t.dueDate).toLocaleDateString()}</div>}
                  </div>
                ))}
                {tasks.filter(t => t.status === status).length === 0 && <p className="text-sm text-gray-400 text-center py-4">No tasks</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const ContactsView = () => {
  const { contacts, isLoading, create } = useContacts();
  const [showAdd, setShowAdd] = useState(false);
  const [newContact, setNewContact] = useState({ name: '', email: '', phone: '' });
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!newContact.name.trim()) return;
    setError(null);
    const result = await create(newContact);
    if (result.error) {
      setError(result.error);
    } else {
      setNewContact({ name: '', email: '', phone: '' });
      setShowAdd(false);
    }
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="p-8 bg-white h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Contacts</h2>
          <button onClick={() => setShowAdd(true)} className="bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2"><Plus className="w-4 h-4" /> Add Contact</button>
        </div>

        {showAdd && (
          <div className="mb-6 p-4 bg-gray-50 rounded-lg border">
            {error && <div className="mb-4 p-2 bg-red-50 text-red-600 text-sm rounded">{error}</div>}
            <div className="grid grid-cols-3 gap-4 mb-4">
              <input className="border rounded px-3 py-2" placeholder="Name" value={newContact.name} onChange={e => setNewContact({ ...newContact, name: e.target.value })} />
              <input className="border rounded px-3 py-2" placeholder="Email" value={newContact.email} onChange={e => setNewContact({ ...newContact, email: e.target.value })} />
              <input className="border rounded px-3 py-2" placeholder="Phone" value={newContact.phone} onChange={e => setNewContact({ ...newContact, phone: e.target.value })} />
            </div>
            <div className="flex gap-2">
              <button onClick={handleCreate} className="bg-blue-600 text-white px-4 py-2 rounded text-sm">Add</button>
              <button onClick={() => setShowAdd(false)} className="bg-gray-100 text-gray-600 px-4 py-2 rounded text-sm">Cancel</button>
            </div>
          </div>
        )}

        {contacts.length === 0 ? (
          <EmptyState icon={Users} title="No contacts yet" description="Add your first contact to get started" action="Add Contact" onAction={() => setShowAdd(true)} />
        ) : (
          <div className="border rounded-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 border-b text-gray-500"><tr><th className="px-6 py-3">Name</th><th className="px-6 py-3">Email</th><th className="px-6 py-3">Phone</th></tr></thead>
              <tbody className="divide-y">
                {contacts.map(c => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium">{c.name || '-'}</td>
                    <td className="px-6 py-4 text-gray-500">{c.email || '-'}</td>
                    <td className="px-6 py-4 text-gray-500">{c.phone || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const FormsView = () => {
  const { forms, isLoading, create } = useForms();
  const [view, setView] = useState<'list' | 'builder'>('list');
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    setError(null);
    const result = await create({ name: 'Untitled Form', schema: { fields: [] } });
    if (result.error) {
      setError(result.error);
    }
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="flex h-full bg-gray-50">
      {view === 'list' ? (
        <div className="flex-1 p-8 overflow-y-auto">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Forms</h2>
            <button onClick={handleCreate} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2"><Plus className="w-4 h-4" /> New Form</button>
          </div>
          {error && <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded border border-red-200">{error}</div>}
          {forms.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No forms yet" description="Create your first form to collect data" action="Create Form" onAction={handleCreate} />
          ) : (
            <div className="grid grid-cols-3 gap-6">
              {forms.map(f => (
                <div key={f.id} className="bg-white p-6 rounded-xl border shadow-sm hover:shadow-md cursor-pointer transition-shadow" onClick={() => setView('builder')}>
                  <div className="flex justify-between mb-4"><div className="p-2 bg-blue-50 rounded text-blue-600"><ClipboardList className="w-5 h-5" /></div><Badge variant="success">{f.status}</Badge></div>
                  <h3 className="font-bold text-lg text-gray-900">{f.name}</h3>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col flex-1">
          <div className="h-14 border-b bg-white flex items-center justify-between px-6">
            <div className="flex items-center gap-4">
              <button onClick={() => setView('list')} className="hover:bg-gray-100 p-1 rounded"><ArrowRight className="w-5 h-5 rotate-180 text-gray-500" /></button>
              <span className="font-bold text-lg">Form Builder</span>
            </div>
            <button className="bg-blue-600 text-white px-4 py-1.5 rounded text-sm">Save</button>
          </div>
          <div className="flex-1 flex bg-gray-100">
            <div className="w-64 bg-white border-r p-4 space-y-2">
              <h3 className="text-xs font-bold text-gray-400 uppercase mb-3">Toolbox</h3>
              {['Text Input', 'Paragraph', 'Dropdown', 'Checkbox', 'File Upload', 'Signature', 'Payment'].map(t => (
                <div key={t} className="p-3 border rounded hover:border-blue-500 hover:bg-blue-50 cursor-move bg-white text-sm flex items-center gap-2 text-gray-700 shadow-sm">
                  <div className="w-1 h-4 bg-gray-200 rounded-full"></div> {t}
                </div>
              ))}
            </div>
            <div className="flex-1 p-8 overflow-y-auto flex justify-center">
              <div className="w-full max-w-2xl bg-white min-h-[600px] shadow-sm border rounded-xl p-8 flex flex-col items-center justify-center text-gray-400 border-dashed border-2 border-gray-300">
                <Plus className="w-12 h-12 mb-2 opacity-20" />
                <p>Drag fields here to build your form</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const WorkflowsView = () => {
  const { workflows, isLoading, create } = useWorkflows();
  const [view, setView] = useState<'list' | 'builder'>('list');
  const [activeWf, setActiveWf] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const onConnect = useCallback((params: Connection) => setEdges((eds) => addEdge(params, eds)), [setEdges]);

  useEffect(() => {
    if(activeWf?.definition) {
      setNodes(activeWf.definition.nodes || []);
      setEdges(activeWf.definition.edges || []);
    }
  }, [activeWf, setNodes, setEdges]);

  const handleCreate = async () => {
    setError(null);
    const result = await create({ name: 'New Workflow', definition: { nodes: [{id:'1', type:'input', data:{label:'Trigger'}, position:{x:250,y:5}}], edges: [] } });
    if (result.error) {
      setError(result.error);
    } else if (result.workflow) {
      setActiveWf(result.workflow);
      setView('builder');
    }
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="flex h-full bg-gray-50">
      {view === 'list' ? (
        <div className="flex-1 p-8 overflow-y-auto">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Workflows</h2>
            <button onClick={handleCreate} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2"><Plus className="w-4 h-4" /> New Workflow</button>
          </div>
          {error && <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded border border-red-200">{error}</div>}
          {workflows.length === 0 ? (
            <EmptyState icon={WorkflowIcon} title="No workflows yet" description="Create automated workflows to streamline operations" action="Create Workflow" onAction={handleCreate} />
          ) : (
            <div className="grid grid-cols-2 gap-6">
              {workflows.map(wf => (
                <div key={wf.id} className="bg-white p-6 rounded-xl shadow-sm border cursor-pointer hover:shadow-md transition-shadow" onClick={() => { setActiveWf(wf); setView('builder'); }}>
                  <div className="flex justify-between mb-2">
                    <WorkflowIcon className="w-6 h-6 text-purple-500" />
                    <Badge variant={wf.status === 'active' ? 'success' : 'neutral'}>{wf.status}</Badge>
                  </div>
                  <h3 className="font-bold text-lg">{wf.name}</h3>
                  <p className="text-sm text-gray-500">{wf.description || 'No description'}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col flex-1 h-full">
          <div className="h-14 border-b bg-white flex items-center justify-between px-6 z-10">
            <div className="flex items-center gap-4">
              <button onClick={() => setView('list')}><ArrowRight className="w-5 h-5 rotate-180" /></button>
              <span className="font-bold text-lg">{activeWf?.name}</span>
            </div>
            <button className="bg-blue-600 text-white px-3 py-1 rounded text-sm">Save</button>
          </div>
          <div className="flex-1 h-full w-full relative">
            <ReactFlowProvider>
              <ReactFlow nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect} fitView>
                <Background />
                <Controls />
                <MiniMap />
              </ReactFlow>
            </ReactFlowProvider>
          </div>
        </div>
      )}
    </div>
  );
};

const ListsView = () => <div className="p-8"><h2 className="text-2xl font-bold mb-4">Lists</h2><EmptyState icon={ListIcon} title="No lists yet" description="Create lists to segment your contacts" /></div>;
const CampaignsView = () => <div className="p-8"><h2 className="text-2xl font-bold mb-4">Campaigns</h2><EmptyState icon={Megaphone} title="No campaigns yet" description="Create campaigns to engage with citizens" /></div>;
const OrganizationView = () => <div className="p-8"><h2 className="text-2xl font-bold mb-4">Organization</h2><EmptyState icon={Building} title="Organization structure" description="Manage departments, teams, and users" /></div>;
const SettingsView = () => (
  <div className="flex-1 bg-gray-50 p-8 overflow-y-auto h-full">
    <div className="max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Settings</h2>
      <div className="bg-white rounded-xl border shadow-sm p-6">
        <h3 className="font-bold mb-4">General Settings</h3>
        <p className="text-gray-500">Configure your workspace settings here.</p>
      </div>
    </div>
  </div>
);

const MainApp = () => {
  const { user, account, workspaces, currentWorkspace, logout, setCurrentWorkspace } = useAuth();
  const [currentView, setCurrentView] = useState("dashboard");

  const NAV_ITEMS = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'inbox', label: 'Inbox', icon: MessageSquare },
    { id: 'agents', label: 'AI Agents', icon: Bot },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare },
    { id: 'contacts', label: 'Contacts', icon: Users },
    { id: 'lists', label: 'Lists', icon: ListIcon },
    { id: 'forms', label: 'Forms', icon: ClipboardList }, 
    { id: 'workflows', label: 'Workflows', icon: WorkflowIcon }, 
    { id: 'knowledge', label: 'Knowledge', icon: BookOpen },
    { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
    { id: 'organization', label: 'Organization', icon: Building },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="flex h-full w-full">
      <div className="w-64 bg-slate-900 text-white flex flex-col flex-shrink-0">
        <div className="p-6 flex items-center gap-3 font-bold text-xl tracking-tight"><Zap className="text-blue-500" /> Lucidis</div>
        <SidebarDropdown label="ACCOUNT" items={account ? [account] : []} activeId={account?.id} onSelect={() => {}} />
        <SidebarDropdown label="WORKSPACE" items={workspaces} activeId={currentWorkspace?.id} onSelect={(ws: any) => setCurrentWorkspace(ws)} />
        <nav className="flex-1 px-2 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(item => (
            <button key={item.id} onClick={() => setCurrentView(item.id)} className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm rounded-lg transition-colors ${currentView === item.id ? 'bg-white/10 text-white font-medium' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}>
              <item.icon className="w-5 h-5" /> {item.label}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-white/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar name={user?.name || user?.email || 'U'} />
              <div>
                <div className="text-sm font-medium truncate max-w-[120px]">{user?.name || user?.email}</div>
                <div className="text-xs text-gray-400">Online</div>
              </div>
            </div>
            <button onClick={logout} className="p-1 hover:bg-white/10 rounded" title="Logout">
              <LogOut className="w-4 h-4 text-gray-400" />
            </button>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-hidden bg-gray-50 relative">
        {currentView === 'dashboard' && <DashboardView />}
        {currentView === 'inbox' && <InboxView />}
        {currentView === 'agents' && <AgentsView />}
        {currentView === 'tasks' && <TasksView />}
        {currentView === 'contacts' && <ContactsView />}
        {currentView === 'lists' && <ListsView />}
        {currentView === 'forms' && <FormsView />}
        {currentView === 'workflows' && <WorkflowsView />}
        {currentView === 'knowledge' && <KnowledgeView workspaceId={currentWorkspace?.id || null} />}
        {currentView === 'campaigns' && <CampaignsView />}
        {currentView === 'organization' && <OrganizationView />}
        {currentView === 'settings' && <SettingsView />}
      </div>
    </div>
  );
};

const App = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-900">
        <Loader2 className="w-10 h-10 animate-spin text-blue-500" />
      </div>
    );
  }

  return isAuthenticated ? <MainApp /> : <LoginPage />;
};

const container = document.getElementById("root");
if (container) {
  const root = createRoot(container);
  root.render(
    <ErrorBoundary>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ErrorBoundary>
  );
}
