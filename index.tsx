import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { createRoot } from "react-dom/client";
import { GoogleGenAI } from "@google/genai";
// React Flow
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
// Icons - Aliased Workflow to prevent name collision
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
  Download
} from "lucide-react";

// --- Safe Env Helper ---
const getApiKey = () => {
  try {
    if (typeof process !== "undefined" && process.env && process.env.API_KEY) {
      return process.env.API_KEY;
    }
  } catch (e) {
    return "";
  }
  return "";
};

// --- Error Boundary ---
interface ErrorBoundaryProps {
  children?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error) {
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
            <p className="mb-4">Something went wrong while rendering the application.</p>
            <pre className="bg-white p-4 rounded border border-red-200 text-xs overflow-auto font-mono shadow-sm">
              {this.state.error?.toString()}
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

// --- Types ---

type MessageType = "email" | "sms" | "voice";

interface Message {
  id: string;
  conversationId: string;
  sender: "agent" | "contact" | "system";
  content: string;
  timestamp: Date;
  type: MessageType;
}

interface Contact {
  id: string;
  name: string;
  email: string;
  phone: string;
  tags: string[];
  sentiment?: "positive" | "neutral" | "negative";
  lastInteraction: Date;
}

interface ContactList {
  id: string;
  name: string;
  description: string;
  contactIds: string[];
  createdAt: Date;
}

interface Conversation {
  id: string;
  contactId: string;
  status: "open" | "closed" | "snoozed";
  subject: string;
  lastMessageAt: Date;
  unreadCount: number;
  channel: MessageType;
  location?: { x: number; y: number; zone: string };
}

interface Task {
  id: string;
  title: string;
  description?: string;
  status: "todo" | "in_progress" | "done";
  priority: "low" | "medium" | "high";
  dueDate: Date;
  linkedConversationId?: string;
  assignee: string;
}

interface AccountTheme {
  primaryColor: string;
  sidebarBg: string;
}

interface OrgUser { id: string; name: string; email: string; role: string; }
interface Team { id: string; name: string; users: OrgUser[]; }
interface Department { id: string; name: string; teams: Team[]; }
interface Workspace { id: string; name: string; departments: Department[]; }
interface Account { id: string; name: string; theme: AccountTheme; workspaces: Workspace[]; }

interface Campaign {
  id: string;
  name: string;
  status: "Draft" | "Active" | "Completed";
  audience: string;
  channel: "email" | "sms";
  sentCount: number;
  openRate?: number;
}

interface KnowledgeSource {
  id: string;
  type: "website" | "document" | "integration";
  name: string;
  detail: string;
  status: "indexed" | "indexing" | "error";
  lastIndexed: Date;
}

// Form Builder
type FormFieldType = "text" | "paragraph" | "select" | "checkbox" | "date" | "file" | "payment" | "signature" | "address";
interface FormField {
  id: string;
  type: FormFieldType;
  label: string;
  required: boolean;
  options?: string[]; 
  placeholder?: string;
}
interface Form {
  id: string;
  name: string;
  status: "draft" | "published";
  fields: FormField[];
  submissions: number;
  lastUpdated: Date;
}

// Workflows
interface Workflow {
  id: string;
  name: string;
  status: "active" | "inactive";
  description: string;
  nodes: Node[];
  edges: Edge[];
  lastRun: Date | null;
}

// Billing
interface Transaction {
  id: string;
  date: Date;
  description: string;
  amount: number;
  status: "paid" | "pending";
}

// --- Mock Data ---

const MOCK_ACCOUNTS: Account[] = [{
    id: "acc_frisco",
    name: "City of Frisco",
    theme: { primaryColor: "#0284c7", sidebarBg: "#0f172a" },
    workspaces: [{ 
        id: "ws_traffic", name: "Traffic Dept", departments: [
          { id: "dept_road", name: "Road Maint", teams: [] }
        ] 
    }],
}];

const MOCK_CONTACTS: Record<string, Contact> = {
  c1: { id: "c1", name: "Sarah Connor", email: "sarah.c@gmail.com", phone: "+1 555 0199", tags: ["Resident", "VIP"], sentiment: "negative", lastInteraction: new Date() },
  c2: { id: "c2", name: "John Doe", email: "j.doe@yahoo.com", phone: "+1 555 0123", tags: ["Vendor"], sentiment: "neutral", lastInteraction: new Date() },
};

const INITIAL_CONVERSATIONS: Conversation[] = [
  { id: "conv_1", contactId: "c1", status: "open", subject: "Pothole on Main St", lastMessageAt: new Date(Date.now() - 1000 * 60 * 5), unreadCount: 1, channel: "sms", location: { x: 45, y: 30, zone: "Downtown" } },
  { id: "conv_2", contactId: "c2", status: "open", subject: "Invoice #9928 Inquiry", lastMessageAt: new Date(Date.now() - 1000 * 60 * 60 * 2), unreadCount: 0, channel: "email", location: { x: 75, y: 80, zone: "Finance District" } },
];

const INITIAL_MESSAGES: Message[] = [
  { id: "m1", conversationId: "conv_1", sender: "contact", content: "Hi, there's a massive pothole on Main St near the library. It nearly wrecked my tire!", timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24), type: "sms" },
  { id: "m2", conversationId: "conv_1", sender: "agent", content: "Hello Sarah, thanks for reporting this. We've logged it with Public Works. Do you have a photo?", timestamp: new Date(Date.now() - 1000 * 60 * 60 * 23), type: "sms" },
  { id: "m3", conversationId: "conv_1", sender: "contact", content: "No I was driving. It's right in the left lane going north. Please fix it asap.", timestamp: new Date(Date.now() - 1000 * 60 * 5), type: "sms" },
];

const INITIAL_TASKS: Task[] = [
  { id: "t1", title: "Dispatch Road Crew to Main St", description: "Verify pothole complaint.", status: "todo", priority: "high", dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24), linkedConversationId: "conv_1", assignee: "ws_traffic" },
  { id: "t2", title: "Review Vendor Contract #9928", description: "Payment terms review.", status: "in_progress", priority: "medium", dueDate: new Date(Date.now() + 1000 * 60 * 60 * 48), linkedConversationId: "conv_2", assignee: "ws_finance" },
];

const INITIAL_FORMS: Form[] = [
  { id: "form_1", name: "Event Permit Application", status: "published", submissions: 142, lastUpdated: new Date(), fields: [] },
  { id: "form_2", name: "Pothole Report", status: "published", submissions: 89, lastUpdated: new Date(), fields: [] }
];

const INITIAL_WORKFLOWS: Workflow[] = [
  { 
    id: "wf_1", name: "Auto-Assign Potholes", status: "active", description: "Route incoming pothole reports.", lastRun: new Date(),
    nodes: [
      { id: '1', type: 'input', data: { label: 'Trigger: New Message' }, position: { x: 250, y: 0 }, style: { background: '#dcfce7', border: '1px solid #22c55e' } },
      { id: '2', data: { label: 'Condition: "Pothole"' }, position: { x: 250, y: 100 }, style: { background: '#fef9c3', border: '1px solid #eab308' } },
      { id: '3', data: { label: 'Action: Create Task' }, position: { x: 100, y: 200 }, style: { background: '#dbeafe', border: '1px solid #3b82f6' } }
    ],
    edges: [
      { id: 'e1-2', source: '1', target: '2', animated: true },
      { id: 'e2-3', source: '2', target: '3', label: 'Yes' }
    ]
  }
];

const INITIAL_TRANSACTIONS: Transaction[] = [
  { id: "tx_1", date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2), description: "Monthly Subscription (Pro)", amount: 499.00, status: "paid" },
  { id: "tx_2", date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 32), description: "Monthly Subscription (Pro)", amount: 499.00, status: "paid" },
  { id: "tx_3", date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 35), description: "AI Token Overage", amount: 45.20, status: "paid" },
];

const INITIAL_KNOWLEDGE_SOURCES: KnowledgeSource[] = [
  { id: "ks_1", type: "website", name: "City Ordinances", detail: "https://friscotexas.gov/ordinances", status: "indexed", lastIndexed: new Date() },
  { id: "ks_2", type: "document", name: "Vendor Handbook 2024", detail: "PDF (2.4MB)", status: "indexed", lastIndexed: new Date() }
];

const INITIAL_CONTACT_LISTS: ContactList[] = [
  { id: "cl_1", name: "Downtown Residents", description: "Residents living in zone A", contactIds: ["c1"], createdAt: new Date() },
  { id: "cl_2", name: "High Priority Vendors", description: "Vendors with >$10k contracts", contactIds: ["c2"], createdAt: new Date() }
];


// --- Components ---

const Avatar = ({ name }: { name: string }) => (
  <div className="flex items-center justify-center rounded-full bg-gray-200 text-gray-600 font-medium w-8 h-8 text-xs">
    {name.substring(0, 2).toUpperCase()}
  </div>
);

const Badge = ({ children, variant = "default" }: { children?: React.ReactNode; variant?: string }) => {
  const map: any = { success: 'bg-green-100 text-green-800', danger: 'bg-red-100 text-red-800', neutral: 'bg-gray-100 text-gray-600', default: 'bg-blue-50 text-blue-800' };
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${map[variant] || map.default}`}>{children}</span>;
};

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
                         <button key={i.id} onClick={() => {onSelect(i.id); setIsOpen(false);}} className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-700 text-gray-200 transition-colors border-l-2 border-transparent hover:border-blue-500">{i.name}</button>
                     ))}
                     {onAdd && <button onClick={() => {onAdd(); setIsOpen(false);}} className="block w-full text-left px-3 py-2 text-xs text-blue-400 hover:bg-gray-700 border-t border-gray-700 font-medium flex items-center gap-2"><Plus className="w-3 h-3" /> {addLabel}</button>}
                 </div>
             )}
        </div>
    );
};

// --- Views ---

const DashboardView = ({ conversations }: { conversations: Conversation[] }) => {
    const [viewMode, setViewMode] = useState<'analytics' | 'map'>('analytics');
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

                {viewMode === 'analytics' ? (
                    <div className="bg-white p-6 rounded-xl border shadow-sm h-64 flex items-center justify-center text-gray-400 bg-slate-50/50 border-dashed">
                        <BarChart3 className="w-12 h-12 opacity-20 mb-2" />
                        <p>Traffic Analysis Chart Placeholder</p>
                    </div>
                ) : (
                    <div className="bg-white p-6 rounded-xl border shadow-sm h-96 relative overflow-hidden bg-blue-50/30">
                        <div className="absolute top-4 left-4 bg-white/90 backdrop-blur p-2 rounded shadow border text-xs"><MapPin className="w-3 h-3 inline mr-1 text-red-500" /> Live Incidents</div>
                        <svg viewBox="0 0 100 100" className="w-full h-full opacity-50"><path d="M0 50 Q 50 0 100 50 T 200 50" fill="none" stroke="#cbd5e1" strokeWidth="2" /></svg>
                        {conversations.map((c, i) => <div key={c.id} className="absolute w-3 h-3 bg-red-500 rounded-full border-2 border-white shadow-md" style={{ top: `${30 + (i * 20)}%`, left: `${20 + (i * 30)}%` }} title={c.subject}></div>)}
                    </div>
                )}
            </div>
        </div>
    );
};

const InboxView = ({ conversations, messages, contacts, selectedConvId, onSelectConversation, onSendMessage, activeWorkspace }: any) => {
    const [text, setText] = useState("");
    const activeConv = conversations.find((c: any) => c.id === selectedConvId);
    const msgs = messages.filter((m: any) => m.conversationId === selectedConvId).sort((a:any, b:any) => a.timestamp - b.timestamp);
    
    return (
        <div className="flex h-full bg-white">
            <div className="w-80 border-r flex flex-col">
                <div className="p-4 border-b bg-gray-50"><h3 className="font-bold text-gray-800">Inbox</h3><p className="text-xs text-gray-500">{activeWorkspace}</p></div>
                <div className="flex-1 overflow-y-auto">
                    {conversations.map((c: any) => (
                        <div key={c.id} onClick={() => onSelectConversation(c.id)} className={`p-4 border-b cursor-pointer hover:bg-gray-50 transition-colors ${selectedConvId === c.id ? 'bg-blue-50 border-l-4 border-l-blue-500' : 'border-l-4 border-l-transparent'}`}>
                            <div className="font-medium text-sm text-gray-900">{contacts[c.contactId]?.name}</div>
                            <div className="text-xs text-gray-500 truncate">{c.subject}</div>
                        </div>
                    ))}
                </div>
            </div>
            {activeConv ? (
                <div className="flex-1 flex flex-col">
                    <div className="h-14 border-b flex items-center justify-between px-6">
                        <span className="font-bold text-gray-900">{contacts[activeConv.contactId]?.name}</span>
                        <div className="flex gap-2 text-gray-400"><Phone className="w-4 h-4" /><Archive className="w-4 h-4" /></div>
                    </div>
                    <div className="flex-1 p-6 bg-gray-50 overflow-y-auto space-y-4">
                        {msgs.map((m: any) => (
                            <div key={m.id} className={`flex ${m.sender === 'agent' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[75%] p-3 rounded-lg shadow-sm text-sm ${m.sender === 'agent' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white border rounded-bl-none'}`}>
                                    {m.content}
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="p-4 border-t bg-white">
                        <div className="flex gap-2">
                            <input className="flex-1 border rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Reply..." value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && (onSendMessage(selectedConvId, text, 'agent'), setText(''))} />
                            <button className="bg-blue-600 text-white p-2 rounded-lg hover:bg-blue-700"><Send className="w-4 h-4" /></button>
                        </div>
                    </div>
                </div>
            ) : <div className="flex-1 flex items-center justify-center text-gray-400">Select a conversation</div>}
        </div>
    );
};

const TasksView = ({ tasks }: any) => (
    <div className="p-8 bg-gray-50 h-full overflow-y-auto">
        <div className="max-w-6xl mx-auto">
            <div className="flex justify-between mb-8"><h2 className="text-2xl font-bold text-gray-900">Tasks</h2><button className="bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2"><Plus className="w-4 h-4" /> New Task</button></div>
            <div className="grid grid-cols-3 gap-6">
                {['todo', 'in_progress', 'done'].map(status => (
                    <div key={status} className="bg-gray-100/50 p-4 rounded-xl border border-gray-200/50">
                        <h3 className="font-bold text-xs uppercase text-gray-500 mb-4 tracking-wider">{status.replace('_', ' ')}</h3>
                        <div className="space-y-3">
                            {tasks.filter((t:any) => t.status === status).map((t:any) => (
                                <div key={t.id} className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
                                    <div className="flex justify-between mb-2"><Badge variant={t.priority === 'high' ? 'danger' : 'default'}>{t.priority}</Badge></div>
                                    <div className="font-medium text-gray-900 text-sm">{t.title}</div>
                                    <div className="text-xs text-gray-500 mt-1 flex items-center gap-1"><Clock className="w-3 h-3" /> {t.dueDate.toLocaleDateString()}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    </div>
);

const ContactsView = ({ contacts }: any) => (
    <div className="p-8 bg-white h-full overflow-y-auto">
        <div className="max-w-6xl mx-auto">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Contacts</h2>
            <div className="border rounded-xl overflow-hidden">
                <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 border-b text-gray-500"><tr><th className="px-6 py-3">Name</th><th className="px-6 py-3">Email</th><th className="px-6 py-3">Status</th></tr></thead>
                    <tbody className="divide-y">
                        {contacts.map((c:any) => (
                            <tr key={c.id} className="hover:bg-gray-50">
                                <td className="px-6 py-4 font-medium">{c.name}</td>
                                <td className="px-6 py-4 text-gray-500">{c.email}</td>
                                <td className="px-6 py-4"><Badge variant={c.sentiment === 'positive' ? 'success' : 'danger'}>{c.sentiment}</Badge></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    </div>
);

const FormsView = ({ forms, onUpdateForms }: any) => {
    const [view, setView] = useState<'list' | 'builder'>('list');
    return (
        <div className="flex h-full bg-gray-50">
            {view === 'list' ? (
                <div className="flex-1 p-8 overflow-y-auto">
                    <div className="flex justify-between items-center mb-8">
                        <h2 className="text-2xl font-bold text-gray-900">Forms</h2>
                        <button onClick={() => setView('builder')} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2"><Plus className="w-4 h-4" /> New Form</button>
                    </div>
                    <div className="grid grid-cols-3 gap-6">
                        {forms.map((f:any) => (
                            <div key={f.id} className="bg-white p-6 rounded-xl border shadow-sm hover:shadow-md cursor-pointer transition-shadow" onClick={() => setView('builder')}>
                                <div className="flex justify-between mb-4"><div className="p-2 bg-blue-50 rounded text-blue-600"><ClipboardList className="w-5 h-5" /></div><Badge variant="success">{f.status}</Badge></div>
                                <h3 className="font-bold text-lg text-gray-900">{f.name}</h3>
                                <p className="text-sm text-gray-500 mt-1">{f.submissions} submissions</p>
                            </div>
                        ))}
                    </div>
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

const WorkflowsView = ({ workflows }: any) => {
    const [view, setView] = useState<'list' | 'builder'>('list');
    const [activeWf, setActiveWf] = useState<any>(null);
    
    const [nodes, setNodes, onNodesChange] = useNodesState([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState([]);

    const onConnect = useCallback((params: Connection) => setEdges((eds) => addEdge(params, eds)), [setEdges]);

    useEffect(() => {
        if(activeWf) {
            setNodes(activeWf.nodes);
            setEdges(activeWf.edges);
        }
    }, [activeWf, setNodes, setEdges]);

    return (
        <div className="flex h-full bg-gray-50">
             {view === 'list' ? (
                 <div className="flex-1 p-8 overflow-y-auto">
                    <div className="flex justify-between items-center mb-8">
                        <h2 className="text-2xl font-bold text-gray-900">Workflows</h2>
                        <button onClick={() => {
                            setActiveWf({ id: 'new', name: 'New Workflow', nodes: [{id:'1', type:'input', data:{label:'Trigger'}, position:{x:250,y:5}}], edges:[] });
                            setView('builder');
                        }} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2"><Plus className="w-4 h-4" /> New Workflow</button>
                    </div>
                    <div className="grid grid-cols-2 gap-6">
                        {workflows.map((wf: any) => (
                             <div key={wf.id} className="bg-white p-6 rounded-xl shadow-sm border cursor-pointer hover:shadow-md transition-shadow" onClick={() => { setActiveWf(wf); setView('builder'); }}>
                                 <div className="flex justify-between mb-2">
                                     <WorkflowIcon className="w-6 h-6 text-purple-500" />
                                     <Badge variant={wf.status === 'active' ? 'success' : 'neutral'}>{wf.status}</Badge>
                                 </div>
                                 <h3 className="font-bold text-lg">{wf.name}</h3>
                                 <p className="text-sm text-gray-500">{wf.description}</p>
                             </div>
                        ))}
                    </div>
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
                                <ReactFlow
                                    nodes={nodes}
                                    edges={edges}
                                    onNodesChange={onNodesChange}
                                    onEdgesChange={onEdgesChange}
                                    onConnect={onConnect}
                                    fitView
                                >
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

const ListsView = ({ lists }: any) => <div className="p-8"><h2 className="text-2xl font-bold mb-4">Lists</h2><div className="grid grid-cols-3 gap-4">{lists.map((l:any)=><div key={l.id} className="bg-white p-4 rounded border shadow-sm font-medium">{l.name}</div>)}</div></div>;
const CampaignsView = () => <div className="p-8"><h2 className="text-2xl font-bold">Campaigns</h2></div>;
const OrganizationView = () => <div className="p-8"><h2 className="text-2xl font-bold">Organization</h2></div>;

// Updated Settings View with Billing & Interactive Knowledge Base
const SettingsView = () => {
    const [activeTab, setActiveTab] = useState("general");
    const [sources, setSources] = useState(INITIAL_KNOWLEDGE_SOURCES);
    const [isAddingSource, setIsAddingSource] = useState(false);

    const handleAddSource = () => {
        const url = window.prompt("Enter Website URL to index:");
        if (url) {
            setSources([...sources, { id: `ks_${Date.now()}`, type: 'website', name: new URL(url).hostname, detail: url, status: 'indexing', lastIndexed: new Date() }]);
        }
    };

    return (
        <div className="flex-1 bg-gray-50 p-8 overflow-y-auto h-full">
            <div className="max-w-4xl mx-auto">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">Settings</h2>
                <div className="flex border-b border-gray-200 mb-6">
                    {['General', 'Billing', 'Knowledge', 'Simulation'].map(tab => (
                        <button key={tab} onClick={() => setActiveTab(tab.toLowerCase())} className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === tab.toLowerCase() ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>{tab}</button>
                    ))}
                </div>

                {activeTab === 'billing' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-2 gap-6">
                             <div className="bg-white p-6 rounded-xl border shadow-sm">
                                 <h3 className="text-sm font-bold text-gray-500 uppercase mb-2">Credit Balance</h3>
                                 <div className="text-3xl font-bold text-gray-900 mb-2">4,250 <span className="text-sm font-normal text-gray-400">/ 10,000</span></div>
                                 <div className="w-full bg-gray-100 rounded-full h-2 mb-2"><div className="bg-blue-600 h-2 rounded-full" style={{ width: '42%' }}></div></div>
                                 <p className="text-xs text-gray-500">Resets on Dec 1, 2025</p>
                             </div>
                             <div className="bg-white p-6 rounded-xl border shadow-sm">
                                 <h3 className="text-sm font-bold text-gray-500 uppercase mb-2">Current Plan</h3>
                                 <div className="text-2xl font-bold text-gray-900 mb-1">Pro Plan</div>
                                 <p className="text-sm text-gray-500 mb-4">$499 / month</p>
                                 <button className="text-xs bg-gray-100 hover:bg-gray-200 px-3 py-1 rounded font-medium">Manage Subscription</button>
                             </div>
                        </div>
                        <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
                            <div className="px-6 py-4 border-b bg-gray-50 font-bold text-sm text-gray-700">Billing History</div>
                            {INITIAL_TRANSACTIONS.map(tx => (
                                <div key={tx.id} className="px-6 py-4 border-b flex justify-between items-center">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-green-50 text-green-600 rounded"><Receipt className="w-4 h-4" /></div>
                                        <div><div className="text-sm font-medium text-gray-900">{tx.description}</div><div className="text-xs text-gray-500">{tx.date.toLocaleDateString()}</div></div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <span className="font-mono text-sm">${tx.amount.toFixed(2)}</span>
                                        <button className="text-gray-400 hover:text-gray-600"><Download className="w-4 h-4" /></button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {activeTab === 'knowledge' && (
                    <div>
                        <div className="flex justify-between items-center mb-4">
                            <p className="text-sm text-gray-500">Manage data sources for the AI Agent.</p>
                            <button onClick={handleAddSource} className="bg-blue-600 text-white px-3 py-1.5 rounded text-sm flex items-center gap-2"><Plus className="w-4 h-4" /> Add Source</button>
                        </div>
                        <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
                            {sources.map(s => (
                                <div key={s.id} className="p-4 border-b flex justify-between items-center hover:bg-gray-50">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-blue-50 text-blue-600 rounded"><Globe className="w-4 h-4" /></div>
                                        <div><div className="text-sm font-medium">{s.name}</div><div className="text-xs text-gray-500">{s.detail}</div></div>
                                    </div>
                                    <Badge variant={s.status === 'indexed' ? 'success' : 'warning'}>{s.status}</Badge>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {activeTab === 'general' && <div className="p-4 bg-white border rounded">General Settings Placeholder</div>}
                {activeTab === 'simulation' && <div className="p-4 bg-white border rounded">Simulation Controls Placeholder</div>}
            </div>
        </div>
    );
}

// --- App Component ---

const App = () => {
  const [currentView, setCurrentView] = useState("dashboard");
  const [activeAccountId, setActiveAccountId] = useState(MOCK_ACCOUNTS[0].id);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(MOCK_ACCOUNTS[0].workspaces[0].id);
  
  // Data State
  const [forms, setForms] = useState<Form[]>(INITIAL_FORMS);
  const [workflows, setWorkflows] = useState<Workflow[]>(INITIAL_WORKFLOWS);
  const [conversations, setConversations] = useState(INITIAL_CONVERSATIONS);
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);

  const activeAccount = MOCK_ACCOUNTS.find(a => a.id === activeAccountId) || MOCK_ACCOUNTS[0];
  const activeWorkspace = activeAccount.workspaces.find(w => w.id === activeWorkspaceId) || activeAccount.workspaces[0];

  const NAV_ITEMS = [
      { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
      { id: 'inbox', label: 'Inbox', icon: MessageSquare },
      { id: 'tasks', label: 'Tasks', icon: CheckSquare },
      { id: 'contacts', label: 'Contacts', icon: Users },
      { id: 'lists', label: 'Lists', icon: ListIcon },
      { id: 'forms', label: 'Forms', icon: ClipboardList }, 
      { id: 'workflows', label: 'Workflows', icon: WorkflowIcon }, 
      { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
      { id: 'organization', label: 'Organization', icon: Building },
      { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
      <div className="flex h-full w-full">
          <div className="w-64 bg-slate-900 text-white flex flex-col flex-shrink-0" style={{ backgroundColor: activeAccount.theme.sidebarBg }}>
              <div className="p-6 flex items-center gap-3 font-bold text-xl tracking-tight"><Zap className="text-blue-500" /> Lucidis</div>
              <SidebarDropdown label="Account" items={MOCK_ACCOUNTS} activeId={activeAccountId} onSelect={setActiveAccountId} addLabel="Add Account" />
              <SidebarDropdown label="Workspace" items={activeAccount.workspaces} activeId={activeWorkspaceId} onSelect={setActiveWorkspaceId} addLabel="Add Workspace" />
              <nav className="flex-1 px-2 space-y-1 overflow-y-auto">
                  {NAV_ITEMS.map(item => (
                      <button key={item.id} onClick={() => setCurrentView(item.id)} className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm rounded-lg transition-colors ${currentView === item.id ? 'bg-white/10 text-white font-medium' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}>
                          <item.icon className="w-5 h-5" /> {item.label}
                      </button>
                  ))}
              </nav>
              <div className="p-4 border-t border-white/10 flex items-center gap-3">
                  <Avatar name="Admin" /> <div><div className="text-sm font-medium">Admin User</div><div className="text-xs text-gray-400">Online</div></div>
              </div>
          </div>
          <div className="flex-1 overflow-hidden bg-gray-50 relative">
              {currentView === 'dashboard' && <DashboardView conversations={conversations} />}
              {currentView === 'inbox' && <InboxView conversations={conversations} messages={messages} contacts={MOCK_CONTACTS} selectedConvId={selectedConvId} onSelectConversation={setSelectedConvId} onSendMessage={(id:string, txt:string) => setMessages([...messages, {id: Date.now().toString(), conversationId:id, sender:'agent', content:txt, timestamp:new Date(), type:'email'}])} activeWorkspace={activeWorkspace.name} />}
              {currentView === 'tasks' && <TasksView tasks={INITIAL_TASKS} />}
              {currentView === 'contacts' && <ContactsView contacts={Object.values(MOCK_CONTACTS)} />}
              {currentView === 'lists' && <ListsView lists={INITIAL_CONTACT_LISTS} />}
              {currentView === 'forms' && <FormsView forms={forms} onUpdateForms={setForms} />}
              {currentView === 'workflows' && <WorkflowsView workflows={workflows} />}
              {currentView === 'campaigns' && <CampaignsView />}
              {currentView === 'organization' && <OrganizationView />}
              {currentView === 'settings' && <SettingsView />}
          </div>
      </div>
  );
};

const container = document.getElementById("root");
if (container) {
    const root = createRoot(container);
    root.render(
        <ErrorBoundary>
            <App />
        </ErrorBoundary>
    );
}