import "./client/src/index.css";
import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";
import { createRoot } from "react-dom/client";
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
  BookOpen,
  Shield,
  Lock,
  Key,
} from "lucide-react";
import { AuthProvider, useAuth } from "./client/src/context/AuthContext";
import {
  useContacts,
  useConversations,
  useTasks,
  useForms,
  useWorkflows,
  useMessages,
} from "./client/src/hooks/useWorkspaceData";
import { WorkflowBuilder } from "./client/src/components/WorkflowBuilder";
import { LoginPage } from "./client/src/pages/LoginPage";
import { useVoice } from "./client/src/hooks/useVoice";
import { AvatarModal } from "./client/src/components/AvatarModal";
import { KnowledgeView } from "./client/src/components/KnowledgeView";
import { AgentsView } from "./client/src/components/AgentsView";
import { OrganizationView } from "./client/src/components/OrganizationView";

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<
  { children?: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, error: null };
  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("App Error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center h-screen bg-red-50 text-red-900 p-8">
          <div className="max-w-lg">
            <h1 className="text-2xl font-bold mb-4 flex items-center gap-2">
              <AlertCircle className="w-8 h-8" /> Application Error
            </h1>
            <p className="mb-4">
              Something went wrong while rendering the application.
            </p>
            <pre className="bg-white p-4 rounded border border-red-200 text-xs overflow-auto font-mono shadow-sm">
              {this.state.error?.message || "Unknown error"}
            </pre>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const Avatar = ({ name }: { name: string }) => (
  <div className="flex items-center justify-center rounded-full bg-gray-200 text-gray-600 font-medium w-8 h-8 text-xs">
    {name?.substring(0, 2).toUpperCase() || "??"}
  </div>
);

const Badge = ({
  children,
  variant = "default",
}: {
  children?: React.ReactNode;
  variant?: string;
}) => {
  const map: Record<string, string> = {
    success: "bg-green-100 text-green-800",
    danger: "bg-red-100 text-red-800",
    neutral: "bg-gray-100 text-gray-600",
    default: "bg-blue-50 text-blue-800",
    warning: "bg-yellow-100 text-yellow-800",
  };
  return (
    <span
      className={`px-2 py-0.5 rounded text-xs font-medium ${
        map[variant] || map.default
      }`}
    >
      {children}
    </span>
  );
};

const LoadingSpinner = () => (
  <div className="flex items-center justify-center h-full">
    <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
  </div>
);

const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
  onAction,
}: {
  icon: any;
  title: string;
  description: string;
  action?: string;
  onAction?: () => void;
}) => (
  <div className="flex flex-col items-center justify-center h-64 text-center">
    <Icon className="w-12 h-12 text-gray-300 mb-4" />
    <h3 className="text-lg font-medium text-gray-900 mb-1">{title}</h3>
    <p className="text-sm text-gray-500 mb-4">{description}</p>
    {action && onAction && (
      <button
        onClick={onAction}
        className="bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2"
      >
        <Plus className="w-4 h-4" /> {action}
      </button>
    )}
  </div>
);

const SidebarDropdown = ({
  label,
  items,
  activeId,
  onSelect,
  onAdd,
  addLabel,
}: any) => {
  const [isOpen, setIsOpen] = useState(false);
  const activeItem = items.find((i: any) => i.id === activeId);
  return (
    <div className="px-4 mb-4 relative">
      <label className="text-[10px] font-bold text-gray-400 uppercase mb-1 block tracking-wider">
        {label}
      </label>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex justify-between items-center bg-white/5 p-2 rounded hover:bg-white/10 text-left border border-white/10 transition-colors"
      >
        <div className="flex items-center gap-2 truncate">
          {label === "ACCOUNT" ? (
            <div className="w-2 h-2 rounded-full bg-green-400"></div>
          ) : (
            <Network className="w-3 h-3 text-gray-400" />
          )}
          <span className="truncate text-sm font-medium">
            {activeItem?.name || "Select"}
          </span>
        </div>
        <ChevronDown className="w-4 h-4 text-gray-400" />
      </button>
      {isOpen && (
        <div className="absolute top-full left-0 w-full bg-gray-800 border border-gray-700 rounded-lg mt-1 z-50 shadow-xl overflow-hidden">
          {items.map((i: any) => (
            <button
              key={i.id}
              onClick={() => {
                onSelect(i);
                setIsOpen(false);
              }}
              className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-700 text-gray-200 transition-colors border-l-2 border-transparent hover:border-blue-500"
            >
              {i.name}
            </button>
          ))}
          {onAdd && (
            <button
              onClick={() => {
                onAdd();
                setIsOpen(false);
              }}
              className="block w-full text-left px-3 py-2 text-xs text-blue-400 hover:bg-gray-700 border-t border-gray-700 font-medium flex items-center gap-2"
            >
              <Plus className="w-3 h-3" /> {addLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

const SidebarNavGroup = ({
  label,
  icon: Icon,
  items,
  currentView,
  onSelect,
  defaultOpen = false,
}: {
  label: string;
  icon: any;
  items: Array<{ id: string; label: string; icon: any }>;
  currentView: string;
  onSelect: (id: string) => void;
  defaultOpen?: boolean;
}) => {
  const isActive = items.some((item) => item.id === currentView);
  const [isOpen, setIsOpen] = useState(defaultOpen || isActive);

  return (
    <div className="mb-1">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between px-4 py-2.5 text-sm rounded-lg transition-colors ${
          isActive
            ? "bg-white/10 text-white font-medium"
            : "text-gray-400 hover:text-white hover:bg-white/5"
        }`}
      >
        <div className="flex items-center gap-3">
          <Icon className="w-5 h-5" />
          {label}
        </div>
        <ChevronRight
          className={`w-4 h-4 transition-transform ${
            isOpen ? "rotate-90" : ""
          }`}
        />
      </button>
      {isOpen && (
        <div className="ml-4 mt-1 space-y-0.5 border-l border-white/10 pl-3">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => onSelect(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg transition-colors ${
                currentView === item.id
                  ? "bg-white/10 text-white font-medium"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const DashboardView = () => {
  const [viewMode, setViewMode] = useState<"analytics" | "map">("analytics");
  const { conversations } = useConversations();
  const openCount = conversations.filter((c) => c.status === "open").length;

  return (
    <div className="flex-1 bg-gray-50 p-8 overflow-y-auto h-full">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Command Center</h2>
            <p className="text-gray-500">Real-time operational overview.</p>
          </div>
          <div className="bg-white p-1 rounded-lg border border-gray-200 flex">
            <button
              onClick={() => setViewMode("analytics")}
              className={`px-3 py-1.5 text-sm font-medium rounded-md flex items-center gap-2 ${
                viewMode === "analytics"
                  ? "bg-blue-50 text-blue-700"
                  : "text-gray-500"
              }`}
            >
              <BarChart3 className="w-4 h-4" /> Analytics
            </button>
            <button
              onClick={() => setViewMode("map")}
              className={`px-3 py-1.5 text-sm font-medium rounded-md flex items-center gap-2 ${
                viewMode === "map"
                  ? "bg-blue-50 text-blue-700"
                  : "text-gray-500"
              }`}
            >
              <MapIcon className="w-4 h-4" /> Map
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between mb-4">
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                <AlertCircle className="w-5 h-5" />
              </div>
              <span className="text-green-600 text-xs font-bold flex items-center gap-1">
                <TrendingUp className="w-3 h-3" /> +12%
              </span>
            </div>
            <h3 className="text-3xl font-bold text-gray-900">{openCount}</h3>
            <p className="text-sm text-gray-500">Active Issues</p>
          </div>
          <div className="bg-white p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between mb-4">
              <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                <Activity className="w-5 h-5" />
              </div>
              <span className="text-gray-400 text-xs">Target: 85%</span>
            </div>
            <h3 className="text-3xl font-bold text-gray-900">92%</h3>
            <p className="text-sm text-gray-500">Citizen Satisfaction</p>
          </div>
          <div className="bg-white p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between mb-4">
              <div className="p-2 bg-orange-50 text-orange-600 rounded-lg">
                <Zap className="w-5 h-5" />
              </div>
              <span className="text-green-600 text-xs font-bold">-5m</span>
            </div>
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

const VoiceControls = ({
  onTranscript,
  onSpeak,
  isSpeaking,
  stopSpeaking,
}: VoiceControlsProps) => {
  const {
    isRecording,
    isProcessing,
    error,
    startRecording,
    stopRecording,
    voices,
    selectedVoiceId,
    setSelectedVoiceId,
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
            {voices.slice(0, 10).map((v) => (
              <button
                key={v.voice_id}
                onClick={() => {
                  setSelectedVoiceId(v.voice_id);
                  setShowVoices(false);
                }}
                className={`w-full text-left px-3 py-1.5 text-sm hover:bg-gray-100 ${
                  selectedVoiceId === v.voice_id
                    ? "bg-blue-50 text-blue-600"
                    : ""
                }`}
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
            ? "bg-red-500 text-white animate-pulse"
            : isProcessing
            ? "bg-gray-200 text-gray-400"
            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
        }`}
        title={isRecording ? "Stop recording" : "Start voice input"}
      >
        {isProcessing ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : isRecording ? (
          <MicOff className="w-4 h-4" />
        ) : (
          <Mic className="w-4 h-4" />
        )}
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
  const {
    messages,
    send,
    sendError,
    isLoading: msgLoading,
  } = useMessages(selectedConvId);
  const [text, setText] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const { currentWorkspace } = useAuth();
  const [showAvatarModal, setShowAvatarModal] = useState(false);

  const handleVoiceTranscript = useCallback((transcript: string) => {
    setText((prev) => (prev ? `${prev} ${transcript}` : transcript));
  }, []);

  const { speak, isSpeaking, stopSpeaking } = useVoice({
    onTranscript: handleVoiceTranscript,
  });

  const activeConv = conversations.find((c) => c.id === selectedConvId);
  const contactsMap = useMemo(
    () => Object.fromEntries(contacts.map((c) => [c.id, c])),
    [contacts]
  );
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
            <EmptyState
              icon={MessageSquare}
              title="No conversations"
              description="Conversations will appear here"
            />
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                onClick={() => setSelectedConvId(c.id)}
                className={`p-4 border-b cursor-pointer hover:bg-gray-50 transition-colors ${
                  selectedConvId === c.id
                    ? "bg-blue-50 border-l-4 border-l-blue-500"
                    : "border-l-4 border-l-transparent"
                }`}
              >
                <div className="font-medium text-sm text-gray-900">
                  {contactsMap[c.contactId]?.name || "Unknown Contact"}
                </div>
                <div className="text-xs text-gray-500 truncate">
                  {c.subject || "No subject"}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      {activeConv ? (
        <div className="flex-1 flex flex-col">
          <div className="h-14 border-b flex items-center justify-between px-6">
            <span className="font-bold text-gray-900">
              {contactsMap[activeConv.contactId]?.name || "Unknown"}
            </span>
            <div className="flex gap-2 text-gray-400">
              <button
                onClick={() => setShowAvatarModal(true)}
                title="Start AI Avatar call"
                className="p-1 hover:text-blue-600 transition-colors"
              >
                <Video className="w-4 h-4" />
              </button>
              <Phone className="w-4 h-4 cursor-pointer hover:text-gray-600" />
              <Archive className="w-4 h-4 cursor-pointer hover:text-gray-600" />
            </div>
          </div>
          <div className="flex-1 p-6 bg-gray-50 overflow-y-auto space-y-4">
            {msgLoading ? (
              <LoadingSpinner />
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${
                    m.senderType === "agent" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`group max-w-[75%] p-3 rounded-lg shadow-sm text-sm ${
                      m.senderType === "agent"
                        ? "bg-blue-600 text-white rounded-br-none"
                        : "bg-white border rounded-bl-none"
                    }`}
                  >
                    {m.content}
                    <button
                      onClick={() => handlePlayMessage(m.content)}
                      className={`ml-2 opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center ${
                        m.senderType === "agent"
                          ? "text-blue-200 hover:text-white"
                          : "text-gray-400 hover:text-gray-600"
                      }`}
                      title="Play message"
                    >
                      <Volume2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="p-4 border-t bg-white">
            {displayError && (
              <div className="mb-2 p-2 bg-red-50 text-red-600 text-sm rounded">
                {displayError}
              </div>
            )}
            <div className="flex gap-2 items-center">
              <input
                className="flex-1 border rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="Reply..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
              />
              <VoiceControls
                onTranscript={handleVoiceTranscript}
                onSpeak={speak}
                isSpeaking={isSpeaking}
                stopSpeaking={stopSpeaking}
              />
              <button
                onClick={handleSend}
                className="bg-blue-600 text-white p-2 rounded-lg hover:bg-blue-700"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-gray-400">
          Select a conversation
        </div>
      )}

      <AvatarModal
        isOpen={showAvatarModal}
        onClose={() => setShowAvatarModal(false)}
        workspaceId={currentWorkspace?.id || null}
        contextInfo={
          activeContact
            ? `Conversation with ${activeContact.name || "contact"}. Subject: ${
                activeConv?.subject || "General inquiry"
              }`
            : undefined
        }
      />
    </div>
  );
};

const TasksView = () => {
  const { tasks, isLoading, create, update } = useTasks();
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!newTitle.trim()) return;
    setError(null);
    const result = await create({ title: newTitle, priority: "medium" });
    if (result.error) {
      setError(result.error);
    } else {
      setNewTitle("");
      setShowAdd(false);
    }
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="p-8 bg-gray-50 h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between mb-8">
          <h2 className="text-2xl font-bold text-gray-900">Tasks</h2>
          <button
            onClick={() => setShowAdd(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> New Task
          </button>
        </div>

        {showAdd && (
          <div className="mb-6 p-4 bg-white rounded-lg border shadow-sm">
            {error && (
              <div className="mb-2 p-2 bg-red-50 text-red-600 text-sm rounded">
                {error}
              </div>
            )}
            <input
              className="w-full border rounded px-3 py-2 mb-2"
              placeholder="Task title..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={handleCreate}
                className="bg-blue-600 text-white px-4 py-2 rounded text-sm"
              >
                Create
              </button>
              <button
                onClick={() => setShowAdd(false)}
                className="bg-gray-100 text-gray-600 px-4 py-2 rounded text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-6">
          {["todo", "in_progress", "done"].map((status) => (
            <div
              key={status}
              className="bg-gray-100/50 p-4 rounded-xl border border-gray-200/50"
            >
              <h3 className="font-bold text-xs uppercase text-gray-500 mb-4 tracking-wider">
                {status.replace("_", " ")}
              </h3>
              <div className="space-y-3">
                {tasks
                  .filter((t) => t.status === status)
                  .map((t) => (
                    <div
                      key={t.id}
                      className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
                    >
                      <div className="flex justify-between mb-2">
                        <Badge
                          variant={t.priority === "high" ? "danger" : "default"}
                        >
                          {t.priority}
                        </Badge>
                      </div>
                      <div className="font-medium text-gray-900 text-sm">
                        {t.title}
                      </div>
                      {t.dueDate && (
                        <div className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                          <Clock className="w-3 h-3" />{" "}
                          {new Date(t.dueDate).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  ))}
                {tasks.filter((t) => t.status === status).length === 0 && (
                  <p className="text-sm text-gray-400 text-center py-4">
                    No tasks
                  </p>
                )}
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
  const [newContact, setNewContact] = useState({
    name: "",
    email: "",
    phone: "",
  });
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!newContact.name.trim()) return;
    setError(null);
    const result = await create(newContact);
    if (result.error) {
      setError(result.error);
    } else {
      setNewContact({ name: "", email: "", phone: "" });
      setShowAdd(false);
    }
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="p-8 bg-white h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Contacts</h2>
          <button
            onClick={() => setShowAdd(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Add Contact
          </button>
        </div>

        {showAdd && (
          <div className="mb-6 p-4 bg-gray-50 rounded-lg border">
            {error && (
              <div className="mb-4 p-2 bg-red-50 text-red-600 text-sm rounded">
                {error}
              </div>
            )}
            <div className="grid grid-cols-3 gap-4 mb-4">
              <input
                className="border rounded px-3 py-2"
                placeholder="Name"
                value={newContact.name}
                onChange={(e) =>
                  setNewContact({ ...newContact, name: e.target.value })
                }
              />
              <input
                className="border rounded px-3 py-2"
                placeholder="Email"
                value={newContact.email}
                onChange={(e) =>
                  setNewContact({ ...newContact, email: e.target.value })
                }
              />
              <input
                className="border rounded px-3 py-2"
                placeholder="Phone"
                value={newContact.phone}
                onChange={(e) =>
                  setNewContact({ ...newContact, phone: e.target.value })
                }
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleCreate}
                className="bg-blue-600 text-white px-4 py-2 rounded text-sm"
              >
                Add
              </button>
              <button
                onClick={() => setShowAdd(false)}
                className="bg-gray-100 text-gray-600 px-4 py-2 rounded text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {contacts.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No contacts yet"
            description="Add your first contact to get started"
            action="Add Contact"
            onAction={() => setShowAdd(true)}
          />
        ) : (
          <div className="border rounded-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 border-b text-gray-500">
                <tr>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Email</th>
                  <th className="px-6 py-3">Phone</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {contacts.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium">{c.name || "-"}</td>
                    <td className="px-6 py-4 text-gray-500">
                      {c.email || "-"}
                    </td>
                    <td className="px-6 py-4 text-gray-500">
                      {c.phone || "-"}
                    </td>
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
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const [forms, setForms] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [view, setView] = useState<"list" | "builder" | "submissions">("list");
  const [activeForm, setActiveForm] = useState<any>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newFormName, setNewFormName] = useState("");
  const [newFormDesc, setNewFormDesc] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const loadForms = async () => {
      if (!workspaceId) return;
      try {
        const { api } = await import("./client/src/lib/api");
        const data = await api.getForms(workspaceId);
        setForms(data);
      } catch (err) {
        console.error("Failed to load forms:", err);
      } finally {
        setIsLoading(false);
      }
    };
    loadForms();
  }, [workspaceId]);

  const handleCreate = async () => {
    if (!workspaceId || !newFormName.trim()) return;
    setError(null);
    try {
      const { api } = await import("./client/src/lib/api");
      const form = await api.createForm(workspaceId, {
        name: newFormName.trim(),
        description: newFormDesc.trim(),
        schema: { fields: [] },
        status: "draft",
      });
      setForms([form, ...forms]);
      setShowCreateModal(false);
      setNewFormName("");
      setNewFormDesc("");
      setActiveForm(form);
      setView("builder");
    } catch (err: any) {
      setError(err.message || "Failed to create form");
    }
  };

  const handleSaveForm = async () => {
    if (!workspaceId || !activeForm) return;
    setIsSaving(true);
    try {
      const { api } = await import("./client/src/lib/api");
      const updated = await api.updateForm(workspaceId, activeForm.id, {
        name: activeForm.name,
        description: activeForm.description,
        schema: activeForm.schema,
        settings: activeForm.settings,
        status: activeForm.status,
      });
      setForms(forms.map((f) => (f.id === updated.id ? updated : f)));
      setActiveForm(updated);
    } catch (err: any) {
      setError(err.message || "Failed to save form");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteForm = async (formId: string) => {
    if (!workspaceId || !confirm("Are you sure you want to delete this form?"))
      return;
    try {
      const { api } = await import("./client/src/lib/api");
      await api.deleteForm(workspaceId, formId);
      setForms(forms.filter((f) => f.id !== formId));
      if (activeForm?.id === formId) {
        setActiveForm(null);
        setView("list");
      }
    } catch (err: any) {
      setError(err.message || "Failed to delete form");
    }
  };

  const loadSubmissions = async (formId: string) => {
    if (!workspaceId) return;
    try {
      const { api } = await import("./client/src/lib/api");
      const data = await api.getFormSubmissions(workspaceId, formId);
      setSubmissions(data);
    } catch (err) {
      console.error("Failed to load submissions:", err);
    }
  };

  const addField = (type: string) => {
    if (!activeForm) return;
    const newField = {
      id: `field_${Date.now()}`,
      type,
      label: `${type.charAt(0).toUpperCase() + type.slice(1)} Field`,
      required: false,
      placeholder: "",
      options:
        type === "select" || type === "radio"
          ? ["Option 1", "Option 2"]
          : undefined,
    };
    setActiveForm({
      ...activeForm,
      schema: {
        ...activeForm.schema,
        fields: [...(activeForm.schema?.fields || []), newField],
      },
    });
  };

  const updateField = (fieldId: string, updates: any) => {
    if (!activeForm) return;
    setActiveForm({
      ...activeForm,
      schema: {
        ...activeForm.schema,
        fields:
          activeForm.schema?.fields?.map((f: any) =>
            f.id === fieldId ? { ...f, ...updates } : f
          ) || [],
      },
    });
  };

  const removeField = (fieldId: string) => {
    if (!activeForm) return;
    setActiveForm({
      ...activeForm,
      schema: {
        ...activeForm.schema,
        fields:
          activeForm.schema?.fields?.filter((f: any) => f.id !== fieldId) || [],
      },
    });
  };

  if (isLoading) return <LoadingSpinner />;

  const publicUrl = activeForm?.slug
    ? `${window.location.origin}/forms/${activeForm.slug}`
    : null;

  return (
    <div className="flex h-full bg-gray-50">
      {view === "list" && (
        <div className="flex-1 p-8 overflow-y-auto">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Forms</h2>
            <button
              onClick={() => setShowCreateModal(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> New Form
            </button>
          </div>
          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-200">
              {error}
            </div>
          )}
          {forms.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No forms yet"
              description="Create your first form to collect data from citizens"
              action="Create Form"
              onAction={() => setShowCreateModal(true)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {forms.map((f) => (
                <div
                  key={f.id}
                  className="bg-white p-6 rounded-xl border shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex justify-between mb-4">
                    <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                      <ClipboardList className="w-5 h-5" />
                    </div>
                    <Badge
                      variant={f.status === "published" ? "success" : "neutral"}
                    >
                      {f.status}
                    </Badge>
                  </div>
                  <h3 className="font-bold text-lg text-gray-900 mb-1">
                    {f.name}
                  </h3>
                  <p className="text-sm text-gray-500 mb-4">
                    {f.description || "No description"}
                  </p>
                  <div className="text-xs text-gray-400 mb-4">
                    {f.submissionCount || 0} submissions
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setActiveForm(f);
                        setView("builder");
                      }}
                      className="flex-1 px-3 py-2 text-sm border rounded-lg hover:bg-gray-50"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => {
                        setActiveForm(f);
                        loadSubmissions(f.id);
                        setView("submissions");
                      }}
                      className="flex-1 px-3 py-2 text-sm border rounded-lg hover:bg-gray-50"
                    >
                      Submissions
                    </button>
                    <button
                      onClick={() => handleDeleteForm(f.id)}
                      className="px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {view === "builder" && activeForm && (
        <div className="flex flex-col flex-1">
          <div className="h-14 border-b bg-white flex items-center justify-between px-6 shrink-0">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setView("list")}
                className="hover:bg-gray-100 p-2 rounded-lg"
              >
                <ArrowRight className="w-5 h-5 rotate-180 text-gray-500" />
              </button>
              <input
                type="text"
                value={activeForm.name}
                onChange={(e) =>
                  setActiveForm({ ...activeForm, name: e.target.value })
                }
                className="font-bold text-lg border-0 focus:ring-0 bg-transparent"
              />
            </div>
            <div className="flex items-center gap-3">
              <select
                value={activeForm.status}
                onChange={(e) =>
                  setActiveForm({ ...activeForm, status: e.target.value })
                }
                className="text-sm border rounded-lg px-3 py-1.5"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
              <button
                onClick={handleSaveForm}
                disabled={isSaving}
                className="bg-blue-600 text-white px-4 py-1.5 rounded-lg text-sm flex items-center gap-2 disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Save
              </button>
            </div>
          </div>

          {publicUrl && activeForm.status === "published" && (
            <div className="bg-green-50 px-6 py-2 text-sm flex items-center gap-2 border-b shrink-0">
              <ExternalLink className="w-4 h-4 text-green-600" />
              <span className="text-green-700">Public URL:</span>
              <code className="bg-white px-2 py-0.5 rounded text-xs">
                {publicUrl}
              </code>
              <button
                onClick={() => navigator.clipboard.writeText(publicUrl)}
                className="text-blue-600 hover:underline text-xs"
              >
                Copy
              </button>
            </div>
          )}

          <div className="flex-1 flex overflow-hidden">
            <div className="w-64 bg-white border-r p-4 space-y-2 overflow-y-auto shrink-0">
              <h3 className="text-xs font-bold text-gray-400 uppercase mb-3">
                Add Fields
              </h3>
              {[
                { type: "text", label: "Text Input" },
                { type: "email", label: "Email" },
                { type: "phone", label: "Phone" },
                { type: "textarea", label: "Text Area" },
                { type: "select", label: "Dropdown" },
                { type: "radio", label: "Radio Buttons" },
                { type: "checkbox", label: "Checkbox" },
                { type: "date", label: "Date" },
              ].map((t) => (
                <button
                  key={t.type}
                  onClick={() => addField(t.type)}
                  className="w-full p-3 border rounded-lg hover:border-blue-500 hover:bg-blue-50 bg-white text-sm flex items-center gap-2 text-gray-700 text-left"
                >
                  <Plus className="w-4 h-4 text-gray-400" /> {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 p-8 overflow-y-auto">
              <div className="w-full max-w-2xl mx-auto bg-white shadow-sm border rounded-xl p-8">
                <div className="mb-6">
                  <input
                    type="text"
                    value={activeForm.description || ""}
                    onChange={(e) =>
                      setActiveForm({
                        ...activeForm,
                        description: e.target.value,
                      })
                    }
                    placeholder="Form description..."
                    className="w-full text-gray-500 border-0 focus:ring-0 bg-transparent"
                  />
                </div>

                {!activeForm.schema?.fields ||
                activeForm.schema.fields.length === 0 ? (
                  <div className="py-16 text-center text-gray-400 border-2 border-dashed rounded-xl">
                    <Plus className="w-12 h-12 mx-auto mb-2 opacity-20" />
                    <p>Click field types on the left to add them</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {activeForm.schema.fields.map((field: any, idx: number) => (
                      <div
                        key={field.id}
                        className="border rounded-lg p-4 hover:border-blue-300 group"
                      >
                        <div className="flex justify-between items-start mb-3">
                          <input
                            type="text"
                            value={field.label}
                            onChange={(e) =>
                              updateField(field.id, { label: e.target.value })
                            }
                            className="font-medium border-0 focus:ring-0 bg-transparent p-0"
                          />
                          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <label className="flex items-center gap-1 text-xs text-gray-500">
                              <input
                                type="checkbox"
                                checked={field.required}
                                onChange={(e) =>
                                  updateField(field.id, {
                                    required: e.target.checked,
                                  })
                                }
                                className="w-3 h-3"
                              />
                              Required
                            </label>
                            <button
                              onClick={() => removeField(field.id)}
                              className="text-red-500 hover:bg-red-50 p-1 rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {field.type === "text" && (
                          <input
                            type="text"
                            placeholder={field.placeholder || "Text input"}
                            className="w-full border rounded-lg px-3 py-2 bg-gray-50"
                            disabled
                          />
                        )}
                        {field.type === "email" && (
                          <input
                            type="email"
                            placeholder="email@example.com"
                            className="w-full border rounded-lg px-3 py-2 bg-gray-50"
                            disabled
                          />
                        )}
                        {field.type === "phone" && (
                          <input
                            type="tel"
                            placeholder="(555) 123-4567"
                            className="w-full border rounded-lg px-3 py-2 bg-gray-50"
                            disabled
                          />
                        )}
                        {field.type === "textarea" && (
                          <textarea
                            placeholder="Long text..."
                            className="w-full border rounded-lg px-3 py-2 bg-gray-50 h-20"
                            disabled
                          />
                        )}
                        {field.type === "date" && (
                          <input
                            type="date"
                            className="w-full border rounded-lg px-3 py-2 bg-gray-50"
                            disabled
                          />
                        )}
                        {field.type === "checkbox" && (
                          <label className="flex items-center gap-2 text-gray-500">
                            <input
                              type="checkbox"
                              disabled
                              className="w-4 h-4"
                            />{" "}
                            Check this option
                          </label>
                        )}
                        {(field.type === "select" ||
                          field.type === "radio") && (
                          <div className="space-y-2">
                            {field.options?.map((opt: string, i: number) => (
                              <div key={i} className="flex items-center gap-2">
                                {field.type === "radio" ? (
                                  <input
                                    type="radio"
                                    disabled
                                    className="w-4 h-4"
                                  />
                                ) : null}
                                <input
                                  type="text"
                                  value={opt}
                                  onChange={(e) => {
                                    const newOpts = [...(field.options || [])];
                                    newOpts[i] = e.target.value;
                                    updateField(field.id, { options: newOpts });
                                  }}
                                  className="flex-1 border rounded px-2 py-1 text-sm"
                                />
                                <button
                                  onClick={() => {
                                    const newOpts =
                                      field.options?.filter(
                                        (_: any, idx: number) => idx !== i
                                      ) || [];
                                    updateField(field.id, { options: newOpts });
                                  }}
                                  className="text-gray-400 hover:text-red-500"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ))}
                            <button
                              onClick={() =>
                                updateField(field.id, {
                                  options: [
                                    ...(field.options || []),
                                    `Option ${
                                      (field.options?.length || 0) + 1
                                    }`,
                                  ],
                                })
                              }
                              className="text-blue-600 text-sm hover:underline"
                            >
                              + Add option
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-8 pt-6 border-t">
                  <h4 className="font-medium mb-4">Form Settings</h4>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">
                        Submit Button Text
                      </label>
                      <input
                        type="text"
                        value={
                          activeForm.settings?.submitButtonText || "Submit"
                        }
                        onChange={(e) =>
                          setActiveForm({
                            ...activeForm,
                            settings: {
                              ...activeForm.settings,
                              submitButtonText: e.target.value,
                            },
                          })
                        }
                        className="w-full border rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">
                        Success Message
                      </label>
                      <input
                        type="text"
                        value={
                          activeForm.settings?.successMessage ||
                          "Thank you for your submission!"
                        }
                        onChange={(e) =>
                          setActiveForm({
                            ...activeForm,
                            settings: {
                              ...activeForm.settings,
                              successMessage: e.target.value,
                            },
                          })
                        }
                        className="w-full border rounded-lg px-3 py-2"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {view === "submissions" && activeForm && (
        <div className="flex-1 flex flex-col">
          <div className="h-14 border-b bg-white flex items-center justify-between px-6 shrink-0">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setView("list")}
                className="hover:bg-gray-100 p-2 rounded-lg"
              >
                <ArrowRight className="w-5 h-5 rotate-180 text-gray-500" />
              </button>
              <span className="font-bold text-lg">
                {activeForm.name} - Submissions
              </span>
            </div>
            <span className="text-sm text-gray-500">
              {submissions.length} submissions
            </span>
          </div>

          <div className="flex-1 p-8 overflow-y-auto">
            {submissions.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No submissions yet"
                description="Share your form to start collecting responses"
              />
            ) : (
              <div className="bg-white rounded-xl border overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-6 py-3 text-gray-500">Submitted</th>
                      <th className="px-6 py-3 text-gray-500">Contact</th>
                      <th className="px-6 py-3 text-gray-500">Response Data</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {submissions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 text-gray-500">
                          {new Date(sub.submittedAt).toLocaleString()}
                        </td>
                        <td className="px-6 py-4">
                          <div className="font-medium">
                            {sub.contactName || "Anonymous"}
                          </div>
                          <div className="text-gray-500 text-xs">
                            {sub.contactEmail || "-"}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <pre className="text-xs bg-gray-50 p-2 rounded max-w-md overflow-x-auto">
                            {JSON.stringify(sub.data, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">
            <h3 className="text-lg font-bold mb-4">Create New Form</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Form Name
                </label>
                <input
                  type="text"
                  value={newFormName}
                  onChange={(e) => setNewFormName(e.target.value)}
                  placeholder="e.g., Contact Request Form"
                  className="w-full border rounded-lg px-3 py-2"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description (optional)
                </label>
                <textarea
                  value={newFormDesc}
                  onChange={(e) => setNewFormDesc(e.target.value)}
                  placeholder="Describe your form..."
                  className="w-full border rounded-lg px-3 py-2 h-20"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setNewFormName("");
                  setNewFormDesc("");
                }}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={!newFormName.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                Create Form
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const WorkflowsView = () => {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const { workflows, isLoading, create, refresh } = useWorkflows();
  const [view, setView] = useState<"list" | "builder">("list");
  const [activeWf, setActiveWf] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [agents, setAgents] = useState<any[]>([]);
  const [contactLists, setContactLists] = useState<any[]>([]);
  const [forms, setForms] = useState<any[]>([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(
    null
  );
  const [workflowRuns, setWorkflowRuns] = useState<any[]>([]);
  const [showRuns, setShowRuns] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      if (!workspaceId) return;
      try {
        const { api } = await import("./client/src/lib/api");
        const [agentsData, listsData, formsData] = await Promise.all([
          api.getAgents(workspaceId),
          api.getLists(workspaceId),
          api.getForms(workspaceId),
        ]);
        setAgents(agentsData);
        setContactLists(listsData);
        setForms(formsData);
      } catch (err) {
        console.error("Failed to load data for workflow builder:", err);
      }
    };
    loadData();
  }, [workspaceId]);

  const handleCreate = async () => {
    setError(null);
    const initialDef = {
      steps: [],
      entryStepId: null,
      variables: {},
    };
    const result = await create({
      name: "New Workflow",
      definition: initialDef,
    });
    if (result.error) {
      setError(result.error);
    } else if (result.workflow) {
      setActiveWf(result.workflow);
      setView("builder");
    }
  };

  const handleDelete = async (workflowId: string) => {
    if (!workspaceId) return;
    try {
      const { api } = await import("./client/src/lib/api");
      await api.deleteWorkflow(workspaceId, workflowId);
      refresh();
      setShowDeleteConfirm(null);
    } catch (err) {
      console.error("Failed to delete workflow:", err);
    }
  };

  const handleToggle = async (wf: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!workspaceId) return;
    try {
      const { api } = await import("./client/src/lib/api");
      await api.toggleWorkflow(workspaceId, wf.id);
      refresh();
    } catch (err) {
      console.error("Failed to toggle workflow:", err);
    }
  };

  const handleTrigger = async (wf: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!workspaceId) return;
    try {
      const { api } = await import("./client/src/lib/api");
      await api.triggerWorkflow(workspaceId, wf.id);
      refresh();
    } catch (err) {
      console.error("Failed to trigger workflow:", err);
    }
  };

  const handleViewRuns = async (wf: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!workspaceId) return;
    try {
      const { api } = await import("./client/src/lib/api");
      const runs = await api.getWorkflowRuns(workspaceId, wf.id);
      setWorkflowRuns(runs);
      setActiveWf(wf);
      setShowRuns(true);
    } catch (err) {
      console.error("Failed to get workflow runs:", err);
    }
  };

  const handleSave = async (updatedWorkflow: any) => {
    setActiveWf(updatedWorkflow);
    refresh();
  };

  if (isLoading) return <LoadingSpinner />;

  if (view === "builder" && activeWf && workspaceId) {
    return (
      <WorkflowBuilder
        workspaceId={workspaceId}
        workflow={activeWf}
        onBack={() => {
          setView("list");
          setActiveWf(null);
          refresh();
        }}
        onSave={handleSave}
        agents={agents}
        contactLists={contactLists}
        forms={forms}
      />
    );
  }

  return (
    <div className="flex h-full bg-gray-50">
      <div className="flex-1 p-8 overflow-y-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Workflows</h2>
            <p className="text-sm text-gray-500 mt-1">
              Automate processes with visual workflow builder
            </p>
          </div>
          <button
            onClick={handleCreate}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> New Workflow
          </button>
        </div>
        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded border border-red-200">
            {error}
          </div>
        )}
        {workflows.length === 0 ? (
          <EmptyState
            icon={WorkflowIcon}
            title="No workflows yet"
            description="Create automated workflows to streamline operations"
            action="Create Workflow"
            onAction={handleCreate}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {workflows.map((wf) => (
              <div
                key={wf.id}
                className="bg-white p-6 rounded-xl shadow-sm border cursor-pointer hover:shadow-md transition-shadow group"
                onClick={() => {
                  setActiveWf(wf);
                  setView("builder");
                }}
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="p-2 bg-purple-50 rounded-lg">
                    <WorkflowIcon className="w-5 h-5 text-purple-500" />
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={wf.status === "active" ? "success" : "neutral"}
                    >
                      {wf.status}
                    </Badge>
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowDeleteConfirm(wf.id);
                        }}
                        className="p-1 hover:bg-gray-100 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <MoreVertical className="w-4 h-4 text-gray-400" />
                      </button>
                    </div>
                  </div>
                </div>
                <h3 className="font-bold text-lg mb-1">{wf.name}</h3>
                <p className="text-sm text-gray-500 mb-4">
                  {wf.description || "No description"}
                </p>
                <div className="flex items-center gap-2 pt-3 border-t">
                  <button
                    onClick={(e) => handleToggle(wf, e)}
                    className={`flex-1 py-1.5 rounded text-xs font-medium ${
                      wf.status === "active"
                        ? "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        : "bg-green-50 text-green-600 hover:bg-green-100"
                    }`}
                  >
                    {wf.status === "active" ? "Deactivate" : "Activate"}
                  </button>
                  <button
                    onClick={(e) => handleTrigger(wf, e)}
                    className="flex-1 py-1.5 rounded text-xs font-medium bg-blue-50 text-blue-600 hover:bg-blue-100"
                  >
                    Run Now
                  </button>
                  <button
                    onClick={(e) => handleViewRuns(wf, e)}
                    className="flex-1 py-1.5 rounded text-xs font-medium bg-purple-50 text-purple-600 hover:bg-purple-100"
                  >
                    History
                  </button>
                </div>
                {wf.lastRun && (
                  <div className="mt-2 text-xs text-gray-400">
                    Last run: {new Date(wf.lastRun).toLocaleString()}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-sm shadow-xl">
            <h3 className="text-lg font-bold mb-2">Delete Workflow?</h3>
            <p className="text-sm text-gray-500 mb-6">
              This action cannot be undone. All workflow history will be
              deleted.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(showDeleteConfirm)}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {showRuns && activeWf && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[80vh] shadow-xl flex flex-col">
            <div className="p-4 border-b flex items-center justify-between">
              <h3 className="text-lg font-bold">
                Run History: {activeWf.name}
              </h3>
              <button
                onClick={() => {
                  setShowRuns(false);
                  setWorkflowRuns([]);
                }}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {workflowRuns.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No runs yet
                </div>
              ) : (
                <div className="space-y-3">
                  {workflowRuns.map((run) => (
                    <div key={run.id} className="p-4 border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <Badge
                          variant={
                            run.status === "completed"
                              ? "success"
                              : run.status === "failed"
                              ? "error"
                              : "neutral"
                          }
                        >
                          {run.status}
                        </Badge>
                        <span className="text-xs text-gray-400">
                          {new Date(run.startedAt).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-sm">
                        <span className="text-gray-500">Trigger:</span>{" "}
                        {run.triggerType}
                      </div>
                      {run.error && (
                        <div className="mt-2 p-2 bg-red-50 text-red-600 text-xs rounded">
                          {run.error}
                        </div>
                      )}
                      {run.completedAt && (
                        <div className="mt-2 text-xs text-gray-400">
                          Completed:{" "}
                          {new Date(run.completedAt).toLocaleString()}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const ListsView = () => {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const [lists, setLists] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");

  useEffect(() => {
    const load = async () => {
      if (!workspaceId) return;
      try {
        const { api } = await import("./client/src/lib/api");
        const data = await api.getLists(workspaceId);
        setLists(data);
      } catch (err) {
        console.error("Failed to load lists:", err);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [workspaceId]);

  const handleCreate = async () => {
    if (!workspaceId || !newName.trim()) return;
    try {
      const { api } = await import("./client/src/lib/api");
      const list = await api.createList(workspaceId, {
        name: newName.trim(),
        description: newDesc.trim(),
      });
      setLists([list, ...lists]);
      setShowCreate(false);
      setNewName("");
      setNewDesc("");
    } catch (err) {
      console.error("Failed to create list:", err);
    }
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="p-8 bg-gray-50 min-h-full">
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-2xl font-bold text-gray-900">Contact Lists</h2>
        <button
          onClick={() => setShowCreate(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> New List
        </button>
      </div>
      {lists.length === 0 ? (
        <EmptyState
          icon={ListIcon}
          title="No lists yet"
          description="Create lists to segment your contacts for campaigns"
          action="Create List"
          onAction={() => setShowCreate(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {lists.map((l) => (
            <div
              key={l.id}
              className="bg-white p-6 rounded-xl border shadow-sm"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-purple-50 rounded-lg text-purple-600">
                  <ListIcon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-lg">{l.name}</h3>
              </div>
              <p className="text-sm text-gray-500">
                {l.description || "No description"}
              </p>
            </div>
          ))}
        </div>
      )}
      {showCreate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">
            <h3 className="text-lg font-bold mb-4">Create Contact List</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  List Name
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Newsletter Subscribers"
                  className="w-full border rounded-lg px-3 py-2"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Describe this list..."
                  className="w-full border rounded-lg px-3 py-2 h-20"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowCreate(false);
                  setNewName("");
                  setNewDesc("");
                }}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={!newName.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                Create List
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const CampaignsView = () => {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [lists, setLists] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [view, setView] = useState<"list" | "editor">("list");
  const [activeCampaign, setActiveCampaign] = useState<any>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendResult, setSendResult] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!workspaceId) return;
      try {
        const { api } = await import("./client/src/lib/api");
        const [campaignsData, listsData] = await Promise.all([
          api.getCampaigns(workspaceId),
          api.getLists(workspaceId),
        ]);
        setCampaigns(campaignsData);
        setLists(listsData);
      } catch (err) {
        console.error("Failed to load:", err);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [workspaceId]);

  const handleCreate = async () => {
    if (!workspaceId || !newName.trim()) return;
    try {
      const { api } = await import("./client/src/lib/api");
      const campaign = await api.createCampaign(workspaceId, {
        name: newName.trim(),
      });
      setCampaigns([campaign, ...campaigns]);
      setShowCreate(false);
      setNewName("");
      setActiveCampaign(campaign);
      setView("editor");
    } catch (err) {
      console.error("Failed to create:", err);
    }
  };

  const handleSave = async () => {
    if (!workspaceId || !activeCampaign) return;
    setIsSaving(true);
    try {
      const { api } = await import("./client/src/lib/api");
      const updated = await api.updateCampaign(workspaceId, activeCampaign.id, {
        name: activeCampaign.name,
        description: activeCampaign.description,
        channel: activeCampaign.channel,
        subject: activeCampaign.subject,
        content: activeCampaign.content,
        listId: activeCampaign.listId,
        scheduledAt: activeCampaign.scheduledAt,
      });
      setCampaigns(campaigns.map((c) => (c.id === updated.id ? updated : c)));
      setActiveCampaign(updated);
    } catch (err) {
      console.error("Failed to save:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSend = async () => {
    if (!workspaceId || !activeCampaign) return;
    if (!confirm("Are you sure you want to send this campaign?")) return;
    setIsSending(true);
    setSendResult(null);
    try {
      const { api } = await import("./client/src/lib/api");
      const result = await api.sendCampaign(workspaceId, activeCampaign.id);
      setSendResult(result.message);
      setActiveCampaign({
        ...activeCampaign,
        status: "sent",
        sentCount: result.sentCount,
      });
      setCampaigns(
        campaigns.map((c) =>
          c.id === activeCampaign.id ? { ...c, status: "sent" } : c
        )
      );
    } catch (err: any) {
      setSendResult(err.message || "Failed to send campaign");
    } finally {
      setIsSending(false);
    }
  };

  const handleDelete = async (campaignId: string) => {
    if (!workspaceId || !confirm("Delete this campaign?")) return;
    try {
      const { api } = await import("./client/src/lib/api");
      await api.deleteCampaign(workspaceId, campaignId);
      setCampaigns(campaigns.filter((c) => c.id !== campaignId));
      if (activeCampaign?.id === campaignId) {
        setActiveCampaign(null);
        setView("list");
      }
    } catch (err) {
      console.error("Failed to delete:", err);
    }
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="flex h-full bg-gray-50">
      {view === "list" && (
        <div className="flex-1 p-8 overflow-y-auto">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Campaigns</h2>
            <button
              onClick={() => setShowCreate(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> New Campaign
            </button>
          </div>
          {campaigns.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="No campaigns yet"
              description="Create campaigns to send messages to your contacts"
              action="Create Campaign"
              onAction={() => setShowCreate(true)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {campaigns.map((c) => (
                <div
                  key={c.id}
                  className="bg-white p-6 rounded-xl border shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex justify-between mb-4">
                    <div className="p-2 bg-orange-50 rounded-lg text-orange-600">
                      <Megaphone className="w-5 h-5" />
                    </div>
                    <Badge
                      variant={
                        c.status === "sent"
                          ? "success"
                          : c.status === "scheduled"
                          ? "warning"
                          : "neutral"
                      }
                    >
                      {c.status}
                    </Badge>
                  </div>
                  <h3 className="font-bold text-lg text-gray-900 mb-1">
                    {c.name}
                  </h3>
                  <p className="text-sm text-gray-500 mb-2">
                    {c.channel
                      ? `Channel: ${c.channel}`
                      : "No channel selected"}
                  </p>
                  <div className="text-xs text-gray-400 mb-4">
                    {c.recipientCount || 0} recipients
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setActiveCampaign(c);
                        setView("editor");
                      }}
                      className="flex-1 px-3 py-2 text-sm border rounded-lg hover:bg-gray-50"
                    >
                      {c.status === "sent" ? "View" : "Edit"}
                    </button>
                    <button
                      onClick={() => handleDelete(c.id)}
                      className="px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {view === "editor" && activeCampaign && (
        <div className="flex flex-col flex-1">
          <div className="h-14 border-b bg-white flex items-center justify-between px-6 shrink-0">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setView("list")}
                className="hover:bg-gray-100 p-2 rounded-lg"
              >
                <ArrowRight className="w-5 h-5 rotate-180 text-gray-500" />
              </button>
              <input
                type="text"
                value={activeCampaign.name}
                onChange={(e) =>
                  setActiveCampaign({ ...activeCampaign, name: e.target.value })
                }
                className="font-bold text-lg border-0 focus:ring-0 bg-transparent"
              />
              <Badge
                variant={
                  activeCampaign.status === "sent" ? "success" : "neutral"
                }
              >
                {activeCampaign.status}
              </Badge>
            </div>
            <div className="flex items-center gap-3">
              {sendResult && (
                <span
                  className={`text-sm ${
                    sendResult.includes("sent")
                      ? "text-green-600"
                      : "text-red-600"
                  }`}
                >
                  {sendResult}
                </span>
              )}
              <button
                onClick={handleSave}
                disabled={isSaving || activeCampaign.status === "sent"}
                className="px-4 py-1.5 border rounded-lg text-sm flex items-center gap-2 disabled:opacity-50 hover:bg-gray-50"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Save
              </button>
              {activeCampaign.status !== "sent" && (
                <button
                  onClick={handleSend}
                  disabled={isSending}
                  className="bg-blue-600 text-white px-4 py-1.5 rounded-lg text-sm flex items-center gap-2 disabled:opacity-50"
                >
                  {isSending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  Send Now
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 p-8 overflow-y-auto">
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="bg-white rounded-xl border shadow-sm p-6">
                <h3 className="font-bold mb-4">Campaign Settings</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Channel
                    </label>
                    <select
                      value={activeCampaign.channel || ""}
                      onChange={(e) =>
                        setActiveCampaign({
                          ...activeCampaign,
                          channel: e.target.value,
                        })
                      }
                      className="w-full border rounded-lg px-3 py-2"
                      disabled={activeCampaign.status === "sent"}
                    >
                      <option value="">Select channel...</option>
                      <option value="email">Email</option>
                      <option value="sms">SMS</option>
                      <option value="whatsapp">WhatsApp</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Recipient List
                    </label>
                    <select
                      value={activeCampaign.listId || ""}
                      onChange={(e) =>
                        setActiveCampaign({
                          ...activeCampaign,
                          listId: e.target.value,
                        })
                      }
                      className="w-full border rounded-lg px-3 py-2"
                      disabled={activeCampaign.status === "sent"}
                    >
                      <option value="">Select list...</option>
                      {lists.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border shadow-sm p-6">
                <h3 className="font-bold mb-4">Message Content</h3>
                <div className="space-y-4">
                  {activeCampaign.channel === "email" && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Subject Line
                      </label>
                      <input
                        type="text"
                        value={activeCampaign.subject || ""}
                        onChange={(e) =>
                          setActiveCampaign({
                            ...activeCampaign,
                            subject: e.target.value,
                          })
                        }
                        placeholder="Enter email subject..."
                        className="w-full border rounded-lg px-3 py-2"
                        disabled={activeCampaign.status === "sent"}
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Message
                    </label>
                    <textarea
                      value={activeCampaign.content || ""}
                      onChange={(e) =>
                        setActiveCampaign({
                          ...activeCampaign,
                          content: e.target.value,
                        })
                      }
                      placeholder="Write your message here..."
                      className="w-full border rounded-lg px-3 py-2 h-40"
                      disabled={activeCampaign.status === "sent"}
                    />
                  </div>
                </div>
              </div>

              {activeCampaign.status === "sent" && (
                <div className="bg-green-50 rounded-xl border border-green-200 p-6">
                  <h3 className="font-bold text-green-800 mb-2">
                    Campaign Sent
                  </h3>
                  <p className="text-sm text-green-700">
                    Sent to {activeCampaign.sentCount || 0} recipients on{" "}
                    {new Date(activeCampaign.sentAt).toLocaleString()}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">
            <h3 className="text-lg font-bold mb-4">Create Campaign</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Campaign Name
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., July Newsletter"
                className="w-full border rounded-lg px-3 py-2"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowCreate(false);
                  setNewName("");
                }}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={!newName.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                Create Campaign
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const SettingsGeneralView = () => {
  const [settings, setSettings] = useState({
    timezone: "America/New_York",
    dateFormat: "MM/DD/YYYY",
    notifications: {
      emailNewMessages: true,
      dailyDigest: true,
      smsUrgent: false,
    },
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const { api } = await import("./client/src/lib/api");
        const data = await api.getUserSettings();
        setSettings({
          timezone: data.timezone || "America/New_York",
          dateFormat: data.dateFormat || "MM/DD/YYYY",
          notifications: {
            emailNewMessages: data.notifications?.emailNewMessages ?? true,
            dailyDigest: data.notifications?.dailyDigest ?? true,
            smsUrgent: data.notifications?.smsUrgent ?? false,
          },
        });
      } catch (error) {
        console.error("Failed to load settings:", error);
      } finally {
        setIsLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    setSaveMessage("");
    try {
      const { api } = await import("./client/src/lib/api");
      await api.updateUserSettings(settings);
      setSaveMessage("Settings saved successfully!");
      setTimeout(() => setSaveMessage(""), 3000);
    } catch (error) {
      setSaveMessage("Failed to save settings");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 bg-gray-50 p-8 overflow-y-auto h-full flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="flex-1 bg-gray-50 p-8 overflow-y-auto h-full">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">General Settings</h2>
          <div className="flex items-center gap-3">
            {saveMessage && (
              <span
                className={`text-sm ${
                  saveMessage.includes("success")
                    ? "text-green-600"
                    : "text-red-600"
                }`}
              >
                {saveMessage}
              </span>
            )}
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Save Changes
            </button>
          </div>
        </div>
        <div className="space-y-6">
          <div className="bg-white rounded-xl border shadow-sm p-6">
            <h3 className="font-bold mb-4">Workspace Preferences</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Timezone
                </label>
                <select
                  value={settings.timezone}
                  onChange={(e) =>
                    setSettings({ ...settings, timezone: e.target.value })
                  }
                  className="w-full max-w-xs px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="America/New_York">
                    America/New_York (EST)
                  </option>
                  <option value="America/Chicago">America/Chicago (CST)</option>
                  <option value="America/Denver">America/Denver (MST)</option>
                  <option value="America/Los_Angeles">
                    America/Los_Angeles (PST)
                  </option>
                  <option value="UTC">UTC</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date Format
                </label>
                <select
                  value={settings.dateFormat}
                  onChange={(e) =>
                    setSettings({ ...settings, dateFormat: e.target.value })
                  }
                  className="w-full max-w-xs px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                  <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                </select>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border shadow-sm p-6">
            <h3 className="font-bold mb-4">Notifications</h3>
            <div className="space-y-3">
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={settings.notifications.emailNewMessages}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      notifications: {
                        ...settings.notifications,
                        emailNewMessages: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                />
                <span className="text-gray-700">
                  Email notifications for new messages
                </span>
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={settings.notifications.dailyDigest}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      notifications: {
                        ...settings.notifications,
                        dailyDigest: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                />
                <span className="text-gray-700">Daily digest summary</span>
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={settings.notifications.smsUrgent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      notifications: {
                        ...settings.notifications,
                        smsUrgent: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                />
                <span className="text-gray-700">
                  SMS notifications for urgent matters
                </span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const SettingsBillingView = () => (
  <div className="flex-1 bg-gray-50 p-8 overflow-y-auto h-full">
    <div className="max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">
        Billing & Subscription
      </h2>
      <div className="space-y-6">
        <div className="bg-white rounded-xl border shadow-sm p-6">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h3 className="font-bold text-lg">Current Plan</h3>
              <p className="text-gray-500 text-sm">Your subscription details</p>
            </div>
            <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">
              Pro Plan
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <div className="text-sm text-gray-500">Monthly Price</div>
              <div className="text-2xl font-bold">$99</div>
            </div>
            <div>
              <div className="text-sm text-gray-500">Next Billing Date</div>
              <div className="text-lg font-medium">Jan 15, 2025</div>
            </div>
          </div>
          <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
            Upgrade Plan
          </button>
        </div>
        <div className="bg-white rounded-xl border shadow-sm p-6">
          <h3 className="font-bold mb-4">Payment Method</h3>
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
            <CreditCard className="w-8 h-8 text-gray-400" />
            <div>
              <div className="font-medium">•••• •••• •••• 4242</div>
              <div className="text-sm text-gray-500">Expires 12/25</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
);

const SettingsIntegrationsView = () => (
  <div className="flex-1 bg-gray-50 p-8 overflow-y-auto h-full">
    <div className="max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Integrations</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            name: "Twilio",
            desc: "SMS & WhatsApp messaging",
            connected: true,
            icon: Phone,
          },
          {
            name: "SendGrid",
            desc: "Email delivery",
            connected: true,
            icon: Mail,
          },
          { name: "ElevenLabs", desc: "Voice AI", connected: true, icon: Mic },
          {
            name: "OpenAI",
            desc: "AI & embeddings",
            connected: false,
            icon: Sparkles,
          },
          {
            name: "Stripe",
            desc: "Payment processing",
            connected: false,
            icon: CreditCard,
          },
          {
            name: "Slack",
            desc: "Team notifications",
            connected: false,
            icon: MessageSquare,
          },
        ].map((integration) => (
          <div
            key={integration.name}
            className="bg-white rounded-xl border shadow-sm p-4"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    integration.connected ? "bg-green-50" : "bg-gray-100"
                  }`}
                >
                  <integration.icon
                    className={`w-5 h-5 ${
                      integration.connected ? "text-green-600" : "text-gray-400"
                    }`}
                  />
                </div>
                <div>
                  <div className="font-medium">{integration.name}</div>
                  <div className="text-sm text-gray-500">
                    {integration.desc}
                  </div>
                </div>
              </div>
              <button
                className={`px-3 py-1 rounded text-sm font-medium ${
                  integration.connected
                    ? "bg-green-100 text-green-700"
                    : "bg-blue-600 text-white hover:bg-blue-700"
                }`}
              >
                {integration.connected ? "Connected" : "Connect"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const SettingsSecurityView = () => {
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // 2FA state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [show2FASetup, setShow2FASetup] = useState(false);
  const [show2FADisable, setShow2FADisable] = useState(false);
  const [showBackupCodes, setShowBackupCodes] = useState(false);
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [disablePassword, setDisablePassword] = useState("");
  const [twoFAError, setTwoFAError] = useState("");
  const [twoFASuccess, setTwoFASuccess] = useState("");
  const [twoFALoading, setTwoFALoading] = useState(false);

  useEffect(() => {
    const load2FAStatus = async () => {
      try {
        const { api } = await import("./client/src/lib/api");
        const status = await api.get2FAStatus();
        setTwoFactorEnabled(status.enabled);
      } catch (err) {
        console.error("Failed to load 2FA status:", err);
      }
    };
    load2FAStatus();
  }, []);

  const handleSetup2FA = async () => {
    setTwoFAError("");
    setTwoFALoading(true);
    try {
      const { api } = await import("./client/src/lib/api");
      const result = await api.setup2FA();
      setQrCode(result.qrCode);
      setSecret(result.secret);
      setShow2FASetup(true);
    } catch (err) {
      setTwoFAError(err instanceof Error ? err.message : "Failed to setup 2FA");
    } finally {
      setTwoFALoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFAError("");
    setTwoFALoading(true);
    try {
      const { api } = await import("./client/src/lib/api");
      const result = await api.verify2FA(verificationCode);
      setBackupCodes(result.backupCodes);
      setTwoFactorEnabled(true);
      setTwoFASuccess("Two-factor authentication enabled successfully!");
      setVerificationCode("");
    } catch (err) {
      setTwoFAError(
        err instanceof Error ? err.message : "Invalid verification code"
      );
    } finally {
      setTwoFALoading(false);
    }
  };

  const handleDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFAError("");
    setTwoFALoading(true);
    try {
      const { api } = await import("./client/src/lib/api");
      await api.disable2FA(disablePassword);
      setTwoFactorEnabled(false);
      setShow2FADisable(false);
      setDisablePassword("");
      setTwoFASuccess("Two-factor authentication disabled");
      setTimeout(() => setTwoFASuccess(""), 3000);
    } catch (err) {
      setTwoFAError(
        err instanceof Error ? err.message : "Failed to disable 2FA"
      );
    } finally {
      setTwoFALoading(false);
    }
  };

  const handleViewBackupCodes = async () => {
    setTwoFALoading(true);
    try {
      const { api } = await import("./client/src/lib/api");
      const result = await api.getBackupCodes();
      setBackupCodes(result.backupCodes);
      setShowBackupCodes(true);
    } catch (err) {
      setTwoFAError(
        err instanceof Error ? err.message : "Failed to load backup codes"
      );
    } finally {
      setTwoFALoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match");
      return;
    }

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters");
      return;
    }

    setIsLoading(true);
    try {
      const { api } = await import("./client/src/lib/api");
      await api.changePassword(currentPassword, newPassword);
      setSuccess("Password changed successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => {
        setShowChangePassword(false);
        setSuccess("");
      }, 2000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to change password"
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 bg-gray-50 p-8 overflow-y-auto h-full">
      <div className="max-w-4xl mx-auto">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Security</h2>

        {twoFASuccess && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2 text-green-700">
            <Check className="w-5 h-5" />
            {twoFASuccess}
          </div>
        )}

        <div className="space-y-6">
          <div className="bg-white rounded-xl border shadow-sm p-6">
            <h3 className="font-bold mb-4 flex items-center gap-2">
              <Lock className="w-5 h-5" /> Password
            </h3>
            <p className="text-gray-500 mb-4">
              Update your password to keep your account secure.
            </p>
            <button
              onClick={() => setShowChangePassword(true)}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              Change Password
            </button>
          </div>

          <div className="bg-white rounded-xl border shadow-sm p-6">
            <h3 className="font-bold mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5" /> Two-Factor Authentication
            </h3>
            <p className="text-gray-500 mb-4">
              Add an extra layer of security to your account using an
              authenticator app.
            </p>

            {twoFactorEnabled ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium flex items-center gap-1">
                    <Check className="w-4 h-4" /> Enabled
                  </span>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={handleViewBackupCodes}
                    disabled={twoFALoading}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors flex items-center gap-2"
                  >
                    <Key className="w-4 h-4" /> View Backup Codes
                  </button>
                  <button
                    onClick={() => setShow2FADisable(true)}
                    className="px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    Disable 2FA
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={handleSetup2FA}
                disabled={twoFALoading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                {twoFALoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Shield className="w-4 h-4" />
                )}
                Enable Two-Factor Authentication
              </button>
            )}
          </div>
          <div className="bg-white rounded-xl border shadow-sm p-6">
            <h3 className="font-bold mb-4 flex items-center gap-2">
              <Key className="w-5 h-5" /> API Keys
            </h3>
            <p className="text-gray-500 mb-4">
              Manage API keys for programmatic access.
            </p>
            <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded text-sm">
              Coming Soon
            </span>
          </div>
          <div className="bg-white rounded-xl border shadow-sm p-6">
            <h3 className="font-bold mb-4">Active Sessions</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <div className="font-medium">Current Session</div>
                  <div className="text-sm text-gray-500">
                    Browser • Active now
                  </div>
                </div>
                <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">
                  Current
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showChangePassword && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setShowChangePassword(false)}
        >
          <div
            className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold">Change Password</h3>
              <button
                onClick={() => setShowChangePassword(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700 text-sm">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}

            {success && (
              <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2 text-green-700 text-sm">
                <Check className="w-4 h-4" />
                {success}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                  minLength={8}
                />
                <p className="text-xs text-gray-500 mt-1">
                  Must be at least 8 characters
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowChangePassword(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : null}
                  {isLoading ? "Changing..." : "Change Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {show2FASetup && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => {
            setShow2FASetup(false);
            setTwoFAError("");
          }}
        >
          <div
            className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold">
                Setup Two-Factor Authentication
              </h3>
              <button
                onClick={() => {
                  setShow2FASetup(false);
                  setTwoFAError("");
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {backupCodes.length > 0 ? (
              <div>
                <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                  <div className="flex items-center gap-2 text-green-700 font-medium mb-2">
                    <Check className="w-5 h-5" /> 2FA Enabled Successfully!
                  </div>
                  <p className="text-sm text-green-600">
                    Save these backup codes in a secure location. You can use
                    them to sign in if you lose access to your authenticator
                    app.
                  </p>
                </div>
                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                  <div className="grid grid-cols-2 gap-2">
                    {backupCodes.map((code, i) => (
                      <code
                        key={i}
                        className="font-mono text-sm bg-white px-2 py-1 rounded border"
                      >
                        {code}
                      </code>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShow2FASetup(false);
                    setBackupCodes([]);
                    setQrCode("");
                    setSecret("");
                  }}
                  className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <div className="text-center mb-6">
                  <p className="text-gray-600 mb-4">
                    Scan this QR code with your authenticator app (like Google
                    Authenticator, Authy, or 1Password).
                  </p>
                  {qrCode && (
                    <img
                      src={qrCode}
                      alt="QR Code"
                      className="mx-auto w-48 h-48"
                    />
                  )}
                  <details className="mt-4 text-left">
                    <summary className="text-sm text-blue-600 cursor-pointer">
                      Can't scan? Enter code manually
                    </summary>
                    <code className="block mt-2 p-2 bg-gray-100 rounded text-sm font-mono break-all">
                      {secret}
                    </code>
                  </details>
                </div>

                {twoFAError && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700 text-sm">
                    <AlertCircle className="w-4 h-4" />
                    {twoFAError}
                  </div>
                )}

                <form onSubmit={handleVerify2FA}>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Verification Code
                    </label>
                    <input
                      type="text"
                      value={verificationCode}
                      onChange={(e) =>
                        setVerificationCode(
                          e.target.value.replace(/\D/g, "").slice(0, 6)
                        )
                      }
                      placeholder="Enter 6-digit code"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-center text-lg tracking-widest"
                      maxLength={6}
                      required
                    />
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setShow2FASetup(false);
                        setTwoFAError("");
                      }}
                      className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={twoFALoading || verificationCode.length !== 6}
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {twoFALoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : null}
                      Verify & Enable
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {show2FADisable && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => {
            setShow2FADisable(false);
            setTwoFAError("");
          }}
        >
          <div
            className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-red-600">
                Disable Two-Factor Authentication
              </h3>
              <button
                onClick={() => {
                  setShow2FADisable(false);
                  setTwoFAError("");
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800 text-sm">
              <strong>Warning:</strong> Disabling 2FA will make your account
              less secure. Your backup codes will be invalidated.
            </div>

            {twoFAError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700 text-sm">
                <AlertCircle className="w-4 h-4" />
                {twoFAError}
              </div>
            )}

            <form onSubmit={handleDisable2FA}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Enter your password to confirm
                </label>
                <input
                  type="password"
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                  placeholder="Your password"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShow2FADisable(false);
                    setTwoFAError("");
                    setDisablePassword("");
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={twoFALoading || !disablePassword}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {twoFALoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : null}
                  Disable 2FA
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBackupCodes && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setShowBackupCodes(false)}
        >
          <div
            className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold">Backup Codes</h3>
              <button
                onClick={() => setShowBackupCodes(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-gray-600 mb-4 text-sm">
              Use these codes to sign in if you lose access to your
              authenticator app. Each code can only be used once.
            </p>

            <div className="bg-gray-50 rounded-lg p-4 mb-4">
              <div className="grid grid-cols-2 gap-2">
                {backupCodes.map((code, i) => (
                  <code
                    key={i}
                    className="font-mono text-sm bg-white px-2 py-1 rounded border text-center"
                  >
                    {code}
                  </code>
                ))}
              </div>
            </div>

            <p className="text-sm text-gray-500 mb-4">
              {backupCodes.length} codes remaining
            </p>

            <button
              onClick={() => setShowBackupCodes(false)}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const MainApp = () => {
  const {
    user,
    account,
    workspaces,
    currentWorkspace,
    logout,
    setCurrentWorkspace,
  } = useAuth();
  const [currentView, setCurrentView] = useState("dashboard");

  const CRM_ITEMS = [
    { id: "contacts", label: "Contacts", icon: Users },
    { id: "lists", label: "Lists", icon: ListIcon },
    { id: "campaigns", label: "Campaigns", icon: Megaphone },
    { id: "tasks", label: "Tasks", icon: CheckSquare },
    { id: "forms", label: "Forms", icon: ClipboardList },
  ];

  const AI_TEAM_ITEMS = [
    { id: "agents", label: "AI Agents", icon: Bot },
    { id: "workflows", label: "Workflows", icon: WorkflowIcon },
    { id: "knowledge", label: "Knowledge", icon: BookOpen },
  ];

  const SETTINGS_ITEMS = [
    { id: "settings-general", label: "General", icon: Settings },
    { id: "organization", label: "Organization", icon: Building },
    { id: "settings-billing", label: "Billing", icon: CreditCard },
    { id: "settings-integrations", label: "Integrations", icon: Webhook },
    { id: "settings-security", label: "Security", icon: Shield },
  ];

  return (
    <div className="flex h-full w-full">
      <div className="w-64 bg-slate-900 text-white flex flex-col flex-shrink-0">
        <div className="p-6 flex items-center justify-center">
          <img
            src="/attached_assets/Lucidis_Horizontial_Logo.png"
            alt="Lucidis"
            className="h-8"
          />
        </div>
        <SidebarDropdown
          label="ACCOUNT"
          items={account ? [account] : []}
          activeId={account?.id}
          onSelect={() => {}}
        />
        <SidebarDropdown
          label="WORKSPACE"
          items={workspaces}
          activeId={currentWorkspace?.id}
          onSelect={(ws: any) => setCurrentWorkspace(ws)}
        />
        <nav className="flex-1 px-2 space-y-1 overflow-y-auto">
          <button
            onClick={() => setCurrentView("dashboard")}
            className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm rounded-lg transition-colors ${
              currentView === "dashboard"
                ? "bg-white/10 text-white font-medium"
                : "text-gray-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <LayoutDashboard className="w-5 h-5" /> Overview
          </button>
          <button
            onClick={() => setCurrentView("inbox")}
            className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm rounded-lg transition-colors ${
              currentView === "inbox"
                ? "bg-white/10 text-white font-medium"
                : "text-gray-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <MessageSquare className="w-5 h-5" /> Inbox
          </button>
          <SidebarNavGroup
            label="CRM"
            icon={Briefcase}
            items={CRM_ITEMS}
            currentView={currentView}
            onSelect={setCurrentView}
          />
          <SidebarNavGroup
            label="AI Team"
            icon={Sparkles}
            items={AI_TEAM_ITEMS}
            currentView={currentView}
            onSelect={setCurrentView}
          />
          <SidebarNavGroup
            label="Settings"
            icon={Settings}
            items={SETTINGS_ITEMS}
            currentView={currentView}
            onSelect={setCurrentView}
          />
        </nav>
        <div className="p-4 border-t border-white/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar name={user?.name || user?.email || "U"} />
              <div>
                <div className="text-sm font-medium truncate max-w-[120px]">
                  {user?.name || user?.email}
                </div>
                <div className="text-xs text-gray-400">Online</div>
              </div>
            </div>
            <button
              onClick={logout}
              className="p-1 hover:bg-white/10 rounded"
              title="Logout"
            >
              <LogOut className="w-4 h-4 text-gray-400" />
            </button>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-hidden bg-gray-50 relative">
        {currentView === "dashboard" && <DashboardView />}
        {currentView === "inbox" && <InboxView />}
        {currentView === "agents" && <AgentsView />}
        {currentView === "tasks" && <TasksView />}
        {currentView === "contacts" && <ContactsView />}
        {currentView === "lists" && <ListsView />}
        {currentView === "forms" && <FormsView />}
        {currentView === "workflows" && <WorkflowsView />}
        {currentView === "knowledge" && (
          <KnowledgeView workspaceId={currentWorkspace?.id || null} />
        )}
        {currentView === "campaigns" && <CampaignsView />}
        {currentView === "organization" && currentWorkspace && (
          <OrganizationView workspaceId={currentWorkspace.id} />
        )}
        {currentView === "settings-general" && <SettingsGeneralView />}
        {currentView === "settings-billing" && <SettingsBillingView />}
        {currentView === "settings-integrations" && (
          <SettingsIntegrationsView />
        )}
        {currentView === "settings-security" && <SettingsSecurityView />}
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
