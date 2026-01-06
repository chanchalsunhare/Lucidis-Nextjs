import React, { useState, useCallback, useEffect, useMemo } from 'react';
import ReactFlow, {
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Node,
  Edge,
  Handle,
  Position,
  NodeProps,
  ReactFlowProvider,
  useReactFlow,
  Panel,
} from 'reactflow';
import 'reactflow/dist/style.css';
import {
  X, Save, Play, ArrowLeft, Plus, Settings, Trash2, Copy,
  Mail, MessageSquare, Phone, Users, CheckSquare, Bot, Sparkles,
  Clock, GitBranch, Webhook, Bell, Tag, UserPlus, List, Zap,
  FileText, Filter, ArrowRight, ChevronDown, ChevronRight,
  AlertCircle, Loader2
} from 'lucide-react';
import { api } from '../lib/api';

interface WorkflowBuilderProps {
  workspaceId: string;
  workflow: any;
  onBack: () => void;
  onSave: (workflow: any) => void;
  agents?: any[];
  contactLists?: any[];
  forms?: any[];
}

const nodeCategories = [
  {
    name: 'Triggers',
    color: 'bg-green-500',
    items: [
      { type: 'trigger_form', label: 'Form Submission', icon: FileText, description: 'When a form is submitted' },
      { type: 'trigger_message', label: 'Message Received', icon: MessageSquare, description: 'When a message arrives' },
      { type: 'trigger_keyword', label: 'Keyword Match', icon: Filter, description: 'When message contains keywords' },
      { type: 'trigger_schedule', label: 'Scheduled', icon: Clock, description: 'Run on a schedule' },
      { type: 'trigger_contact', label: 'Contact Created', icon: UserPlus, description: 'When a new contact is added' },
    ]
  },
  {
    name: 'Communication',
    color: 'bg-blue-500',
    items: [
      { type: 'send_email', label: 'Send Email', icon: Mail, description: 'Send an email message' },
      { type: 'send_sms', label: 'Send SMS', icon: Phone, description: 'Send a text message' },
      { type: 'send_whatsapp', label: 'Send WhatsApp', icon: MessageSquare, description: 'Send WhatsApp message' },
    ]
  },
  {
    name: 'AI & Agents',
    color: 'bg-purple-500',
    items: [
      { type: 'ai_response', label: 'AI Response', icon: Sparkles, description: 'Generate AI response using RAG' },
      { type: 'assign_agent', label: 'Assign Agent', icon: Bot, description: 'Assign an AI agent to handle' },
      { type: 'handoff', label: 'Agent Handoff', icon: Users, description: 'Transfer to another agent' },
      { type: 'sentiment_analysis', label: 'Sentiment Analysis', icon: Filter, description: 'Analyze message sentiment' },
    ]
  },
  {
    name: 'CRM Actions',
    color: 'bg-orange-500',
    items: [
      { type: 'update_contact', label: 'Update Contact', icon: Users, description: 'Update contact fields' },
      { type: 'add_tag', label: 'Add Tag', icon: Tag, description: 'Add tag to contact' },
      { type: 'remove_tag', label: 'Remove Tag', icon: Tag, description: 'Remove tag from contact' },
      { type: 'add_to_list', label: 'Add to List', icon: List, description: 'Add contact to a list' },
      { type: 'remove_from_list', label: 'Remove from List', icon: List, description: 'Remove from list' },
      { type: 'create_task', label: 'Create Task', icon: CheckSquare, description: 'Create a new task' },
      { type: 'create_conversation', label: 'Create Conversation', icon: MessageSquare, description: 'Start new conversation' },
    ]
  },
  {
    name: 'Flow Control',
    color: 'bg-yellow-500',
    items: [
      { type: 'condition', label: 'Condition', icon: GitBranch, description: 'Branch based on condition' },
      { type: 'delay', label: 'Delay', icon: Clock, description: 'Wait before continuing' },
    ]
  },
  {
    name: 'Integrations',
    color: 'bg-gray-500',
    items: [
      { type: 'webhook', label: 'Webhook', icon: Webhook, description: 'Call external API' },
      { type: 'notify_user', label: 'Notify User', icon: Bell, description: 'Send notification to user' },
    ]
  },
];

const getNodeColor = (type: string) => {
  if (type.startsWith('trigger')) return 'border-green-500 bg-green-50';
  if (type.startsWith('send')) return 'border-blue-500 bg-blue-50';
  if (type.startsWith('ai') || type.startsWith('assign') || type.startsWith('agent')) return 'border-purple-500 bg-purple-50';
  if (type === 'condition' || type === 'delay') return 'border-yellow-500 bg-yellow-50';
  if (type === 'webhook' || type === 'notify') return 'border-gray-500 bg-gray-50';
  return 'border-orange-500 bg-orange-50';
};

const getNodeIcon = (type: string) => {
  const allItems = nodeCategories.flatMap(c => c.items);
  const item = allItems.find(i => i.type === type);
  return item?.icon || Zap;
};

const CustomNode = ({ data, selected, id }: NodeProps) => {
  const Icon = getNodeIcon(data.type);
  const isTrigger = data.type?.startsWith('trigger');
  const isCondition = data.type === 'condition';
  
  return (
    <div className={`px-4 py-3 rounded-lg border-2 shadow-sm min-w-[200px] ${getNodeColor(data.type)} ${selected ? 'ring-2 ring-blue-400' : ''}`}>
      {!isTrigger && (
        <Handle type="target" position={Position.Top} className="w-3 h-3 !bg-gray-400" />
      )}
      <div className="flex items-center gap-2">
        <div className={`p-1.5 rounded ${isTrigger ? 'bg-green-100 text-green-600' : data.type?.startsWith('send') ? 'bg-blue-100 text-blue-600' : data.type?.startsWith('ai') || data.type?.startsWith('assign') ? 'bg-purple-100 text-purple-600' : 'bg-gray-100 text-gray-600'}`}>
          <Icon className="w-4 h-4" />
        </div>
        <div className="flex-1">
          <div className="font-medium text-sm text-gray-900">{data.label}</div>
          {data.config?.summary && (
            <div className="text-xs text-gray-500 truncate max-w-[150px]">{data.config.summary}</div>
          )}
        </div>
      </div>
      {isCondition ? (
        <>
          <Handle type="source" position={Position.Bottom} id="yes" style={{ left: '30%' }} className="w-3 h-3 !bg-green-500" />
          <Handle type="source" position={Position.Bottom} id="no" style={{ left: '70%' }} className="w-3 h-3 !bg-red-500" />
          <div className="flex justify-between text-xs mt-2 px-2">
            <span className="text-green-600">Yes</span>
            <span className="text-red-600">No</span>
          </div>
        </>
      ) : (
        <Handle type="source" position={Position.Bottom} className="w-3 h-3 !bg-gray-400" />
      )}
    </div>
  );
};

const nodeTypes = {
  custom: CustomNode,
};

const NodePalette = ({ onDragStart }: { onDragStart: (e: React.DragEvent, nodeType: string, label: string) => void }) => {
  const [expandedCategory, setExpandedCategory] = useState<string | null>('Triggers');

  return (
    <div className="w-64 bg-white border-r overflow-y-auto">
      <div className="p-4 border-b">
        <h3 className="font-semibold text-gray-900">Node Palette</h3>
        <p className="text-xs text-gray-500 mt-1">Drag nodes to the canvas</p>
      </div>
      <div className="p-2">
        {nodeCategories.map(category => (
          <div key={category.name} className="mb-2">
            <button
              onClick={() => setExpandedCategory(expandedCategory === category.name ? null : category.name)}
              className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-lg"
            >
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${category.color}`} />
                {category.name}
              </div>
              {expandedCategory === category.name ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            {expandedCategory === category.name && (
              <div className="mt-1 space-y-1 pl-2">
                {category.items.map(item => (
                  <div
                    key={item.type}
                    draggable
                    onDragStart={(e) => onDragStart(e, item.type, item.label)}
                    className="flex items-center gap-2 px-3 py-2 text-sm bg-gray-50 rounded-lg cursor-grab hover:bg-gray-100 border border-transparent hover:border-gray-200"
                  >
                    <item.icon className="w-4 h-4 text-gray-500" />
                    <div>
                      <div className="font-medium text-gray-700">{item.label}</div>
                      <div className="text-xs text-gray-400">{item.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

const NodeConfigPanel = ({
  node,
  onClose,
  onUpdate,
  onDelete,
  agents = [],
  contactLists = [],
  forms = [],
}: {
  node: Node;
  onClose: () => void;
  onUpdate: (config: any) => void;
  onDelete: () => void;
  agents?: any[];
  contactLists?: any[];
  forms?: any[];
}) => {
  const [config, setConfig] = useState(node.data.config || {});

  const handleSave = () => {
    onUpdate(config);
    onClose();
  };

  const renderConfigFields = () => {
    const type = node.data.type;

    if (type === 'trigger_form') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Select Form</label>
            <select
              value={config.formId || ''}
              onChange={(e) => setConfig({ ...config, formId: e.target.value })}
              className="w-full border rounded-lg px-3 py-2"
            >
              <option value="">Any form</option>
              {forms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
        </div>
      );
    }

    if (type === 'trigger_keyword') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Keywords (comma-separated)</label>
            <input
              type="text"
              value={config.keywords || ''}
              onChange={(e) => setConfig({ ...config, keywords: e.target.value })}
              placeholder="help, support, urgent"
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Match Type</label>
            <select
              value={config.matchType || 'contains'}
              onChange={(e) => setConfig({ ...config, matchType: e.target.value })}
              className="w-full border rounded-lg px-3 py-2"
            >
              <option value="contains">Contains any keyword</option>
              <option value="exact">Exact match</option>
              <option value="starts">Starts with</option>
            </select>
          </div>
        </div>
      );
    }

    if (type === 'trigger_schedule') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Schedule Type</label>
            <select
              value={config.scheduleType || 'interval'}
              onChange={(e) => setConfig({ ...config, scheduleType: e.target.value })}
              className="w-full border rounded-lg px-3 py-2"
            >
              <option value="interval">Run every interval</option>
              <option value="cron">Cron expression</option>
              <option value="daily">Daily at specific time</option>
            </select>
          </div>
          {config.scheduleType === 'interval' && (
            <div className="flex gap-2">
              <input
                type="number"
                value={config.intervalValue || 1}
                onChange={(e) => setConfig({ ...config, intervalValue: parseInt(e.target.value) })}
                className="w-20 border rounded-lg px-3 py-2"
              />
              <select
                value={config.intervalUnit || 'hours'}
                onChange={(e) => setConfig({ ...config, intervalUnit: e.target.value })}
                className="flex-1 border rounded-lg px-3 py-2"
              >
                <option value="minutes">Minutes</option>
                <option value="hours">Hours</option>
                <option value="days">Days</option>
              </select>
            </div>
          )}
          {config.scheduleType === 'cron' && (
            <input
              type="text"
              value={config.cronExpression || ''}
              onChange={(e) => setConfig({ ...config, cronExpression: e.target.value })}
              placeholder="0 9 * * 1-5"
              className="w-full border rounded-lg px-3 py-2"
            />
          )}
        </div>
      );
    }

    if (type === 'send_email') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">To (leave empty for contact's email)</label>
            <input
              type="text"
              value={config.to || ''}
              onChange={(e) => setConfig({ ...config, to: e.target.value })}
              placeholder="{{contact.email}}"
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
            <input
              type="text"
              value={config.subject || ''}
              onChange={(e) => setConfig({ ...config, subject: e.target.value })}
              placeholder="Your request has been received"
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Body (HTML supported)</label>
            <textarea
              value={config.body || ''}
              onChange={(e) => setConfig({ ...config, body: e.target.value })}
              placeholder="Hello {{contact.name}},\n\nThank you for reaching out..."
              className="w-full border rounded-lg px-3 py-2 h-32"
            />
          </div>
        </div>
      );
    }

    if (type === 'send_sms' || type === 'send_whatsapp') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">To (leave empty for contact's phone)</label>
            <input
              type="text"
              value={config.to || ''}
              onChange={(e) => setConfig({ ...config, to: e.target.value })}
              placeholder="{{contact.phone}}"
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
            <textarea
              value={config.body || ''}
              onChange={(e) => setConfig({ ...config, body: e.target.value })}
              placeholder="Hi {{contact.name}}, we received your message..."
              className="w-full border rounded-lg px-3 py-2 h-24"
            />
          </div>
        </div>
      );
    }

    if (type === 'ai_response') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Prompt</label>
            <textarea
              value={config.prompt || ''}
              onChange={(e) => setConfig({ ...config, prompt: e.target.value })}
              placeholder="Generate a helpful response to the customer's inquiry about {{trigger.data.message}}"
              className="w-full border rounded-lg px-3 py-2 h-24"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Save Response To Variable</label>
            <input
              type="text"
              value={config.saveToVariable || ''}
              onChange={(e) => setConfig({ ...config, saveToVariable: e.target.value })}
              placeholder="aiResponse"
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={config.useKnowledgeBase || false}
              onChange={(e) => setConfig({ ...config, useKnowledgeBase: e.target.checked })}
              className="rounded"
            />
            <span className="text-sm text-gray-700">Use Knowledge Base (RAG)</span>
          </label>
        </div>
      );
    }

    if (type === 'assign_agent') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Select Agent</label>
            <select
              value={config.agentId || ''}
              onChange={(e) => setConfig({ ...config, agentId: e.target.value })}
              className="w-full border rounded-lg px-3 py-2"
            >
              <option value="">Select an agent...</option>
              {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={config.autoRespond || false}
              onChange={(e) => setConfig({ ...config, autoRespond: e.target.checked })}
              className="rounded"
            />
            <span className="text-sm text-gray-700">Auto-respond to messages</span>
          </label>
        </div>
      );
    }

    if (type === 'handoff') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Handoff To Agent</label>
            <select
              value={config.toAgentId || ''}
              onChange={(e) => setConfig({ ...config, toAgentId: e.target.value })}
              className="w-full border rounded-lg px-3 py-2"
            >
              <option value="">Select target agent...</option>
              {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Handoff Reason (optional)</label>
            <input
              type="text"
              value={config.reason || ''}
              onChange={(e) => setConfig({ ...config, reason: e.target.value })}
              placeholder="Escalation required"
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
        </div>
      );
    }

    if (type === 'sentiment_analysis') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Text to Analyze</label>
            <input
              type="text"
              value={config.text || ''}
              onChange={(e) => setConfig({ ...config, text: e.target.value })}
              placeholder="{{trigger.data.message}} or {{lastMessage.content}}"
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Save Result To Variable</label>
            <input
              type="text"
              value={config.saveToVariable || 'sentiment'}
              onChange={(e) => setConfig({ ...config, saveToVariable: e.target.value })}
              placeholder="sentiment"
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
          <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded">
            Result will be: positive, negative, or neutral. 
            Use in conditions like: sentiment.result equals positive
          </div>
        </div>
      );
    }

    if (type === 'condition') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Field</label>
            <input
              type="text"
              value={config.field || ''}
              onChange={(e) => setConfig({ ...config, field: e.target.value })}
              placeholder="contact.email or trigger.data.channel"
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Operator</label>
            <select
              value={config.operator || 'equals'}
              onChange={(e) => setConfig({ ...config, operator: e.target.value })}
              className="w-full border rounded-lg px-3 py-2"
            >
              <option value="equals">Equals</option>
              <option value="not_equals">Not Equals</option>
              <option value="contains">Contains</option>
              <option value="greater_than">Greater Than</option>
              <option value="less_than">Less Than</option>
              <option value="exists">Exists</option>
              <option value="not_exists">Does Not Exist</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Value</label>
            <input
              type="text"
              value={config.value || ''}
              onChange={(e) => setConfig({ ...config, value: e.target.value })}
              placeholder="Compare value"
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
        </div>
      );
    }

    if (type === 'delay') {
      return (
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              type="number"
              value={config.delayValue || 1}
              onChange={(e) => setConfig({ ...config, delayValue: parseInt(e.target.value) })}
              className="w-20 border rounded-lg px-3 py-2"
            />
            <select
              value={config.delayUnit || 'minutes'}
              onChange={(e) => setConfig({ ...config, delayUnit: e.target.value })}
              className="flex-1 border rounded-lg px-3 py-2"
            >
              <option value="seconds">Seconds</option>
              <option value="minutes">Minutes</option>
              <option value="hours">Hours</option>
              <option value="days">Days</option>
            </select>
          </div>
        </div>
      );
    }

    if (type === 'add_tag' || type === 'remove_tag') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tag Name</label>
            <input
              type="text"
              value={config.tag || ''}
              onChange={(e) => setConfig({ ...config, tag: e.target.value })}
              placeholder="VIP, Priority, Follow-up"
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
        </div>
      );
    }

    if (type === 'add_to_list' || type === 'remove_from_list') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Select List</label>
            <select
              value={config.listId || ''}
              onChange={(e) => setConfig({ ...config, listId: e.target.value })}
              className="w-full border rounded-lg px-3 py-2"
            >
              <option value="">Select a list...</option>
              {contactLists.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
        </div>
      );
    }

    if (type === 'create_task') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Task Title</label>
            <input
              type="text"
              value={config.title || ''}
              onChange={(e) => setConfig({ ...config, title: e.target.value })}
              placeholder="Follow up with {{contact.name}}"
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={config.description || ''}
              onChange={(e) => setConfig({ ...config, description: e.target.value })}
              className="w-full border rounded-lg px-3 py-2 h-20"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Priority</label>
            <select
              value={config.priority || 'medium'}
              onChange={(e) => setConfig({ ...config, priority: e.target.value })}
              className="w-full border rounded-lg px-3 py-2"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
        </div>
      );
    }

    if (type === 'update_contact') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Field Updates (JSON)</label>
            <textarea
              value={config.updates || '{\n  "customFields": {\n    "source": "workflow"\n  }\n}'}
              onChange={(e) => setConfig({ ...config, updates: e.target.value })}
              className="w-full border rounded-lg px-3 py-2 h-32 font-mono text-sm"
            />
          </div>
        </div>
      );
    }

    if (type === 'webhook') {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">URL</label>
            <input
              type="url"
              value={config.url || ''}
              onChange={(e) => setConfig({ ...config, url: e.target.value })}
              placeholder="https://api.example.com/webhook"
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Method</label>
            <select
              value={config.method || 'POST'}
              onChange={(e) => setConfig({ ...config, method: e.target.value })}
              className="w-full border rounded-lg px-3 py-2"
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="PATCH">PATCH</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Headers (JSON)</label>
            <textarea
              value={config.headers || '{}'}
              onChange={(e) => setConfig({ ...config, headers: e.target.value })}
              className="w-full border rounded-lg px-3 py-2 h-20 font-mono text-sm"
            />
          </div>
        </div>
      );
    }

    return (
      <div className="text-sm text-gray-500">
        No configuration available for this node type.
      </div>
    );
  };

  return (
    <div className="w-80 bg-white border-l flex flex-col">
      <div className="p-4 border-b flex items-center justify-between">
        <h3 className="font-semibold text-gray-900">Configure Node</h3>
        <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-2">
            {React.createElement(getNodeIcon(node.data.type), { className: 'w-5 h-5 text-gray-500' })}
            <span className="font-medium">{node.data.label}</span>
          </div>
        </div>
        {renderConfigFields()}
      </div>
      <div className="p-4 border-t flex gap-2">
        <button
          onClick={onDelete}
          className="flex-1 px-4 py-2 text-red-600 border border-red-200 rounded-lg hover:bg-red-50 flex items-center justify-center gap-2"
        >
          <Trash2 className="w-4 h-4" /> Delete
        </button>
        <button
          onClick={handleSave}
          className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2"
        >
          <Save className="w-4 h-4" /> Save
        </button>
      </div>
    </div>
  );
};

const WorkflowCanvas = ({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onNodeClick,
  onDrop,
  onDragOver,
}: {
  nodes: Node[];
  edges: Edge[];
  onNodesChange: any;
  onEdgesChange: any;
  onConnect: any;
  onNodeClick: (e: React.MouseEvent, node: Node) => void;
  onDrop: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
}) => {
  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      onNodeClick={onNodeClick}
      onDrop={onDrop}
      onDragOver={onDragOver}
      nodeTypes={nodeTypes}
      fitView
      snapToGrid
      snapGrid={[15, 15]}
      defaultEdgeOptions={{
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#94a3b8', strokeWidth: 2 },
      }}
    >
      <Background color="#e2e8f0" gap={20} />
      <Controls />
      <MiniMap 
        nodeColor={(node) => {
          if (node.data?.type?.startsWith('trigger')) return '#22c55e';
          if (node.data?.type?.startsWith('send')) return '#3b82f6';
          if (node.data?.type?.startsWith('ai') || node.data?.type?.startsWith('assign')) return '#a855f7';
          return '#f97316';
        }}
      />
      <Panel position="top-right" className="bg-white p-3 rounded-lg shadow-lg border">
        <div className="text-xs text-gray-500">
          <div className="flex items-center gap-2 mb-1"><div className="w-3 h-3 rounded bg-green-500" /> Triggers</div>
          <div className="flex items-center gap-2 mb-1"><div className="w-3 h-3 rounded bg-blue-500" /> Communication</div>
          <div className="flex items-center gap-2 mb-1"><div className="w-3 h-3 rounded bg-purple-500" /> AI & Agents</div>
          <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-orange-500" /> CRM Actions</div>
        </div>
      </Panel>
    </ReactFlow>
  );
};

export function WorkflowBuilder({
  workspaceId,
  workflow,
  onBack,
  onSave,
  agents = [],
  contactLists = [],
  forms = [],
}: WorkflowBuilderProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [workflowName, setWorkflowName] = useState(workflow?.name || 'New Workflow');
  const [showTriggerConfig, setShowTriggerConfig] = useState(false);
  const [triggerType, setTriggerType] = useState(workflow?.triggerConfig?.type || 'manual');

  useEffect(() => {
    if (workflow?.definition?.steps) {
      const def = workflow.definition;
      const loadedNodes: Node[] = def.steps.map((step: any, idx: number) => ({
        id: step.id,
        type: 'custom',
        position: step.position || { x: 250, y: idx * 120 },
        data: {
          label: step.name,
          type: step.type,
          config: step.config || {},
        },
      }));
      
      const loadedEdges: Edge[] = [];
      def.steps.forEach((step: any) => {
        if (step.nextStepId) {
          loadedEdges.push({
            id: `e-${step.id}-${step.nextStepId}`,
            source: step.id,
            target: step.nextStepId,
            type: 'smoothstep',
            animated: true,
          });
        }
        if (step.onSuccessStepId) {
          loadedEdges.push({
            id: `e-${step.id}-${step.onSuccessStepId}-yes`,
            source: step.id,
            sourceHandle: 'yes',
            target: step.onSuccessStepId,
            type: 'smoothstep',
            animated: true,
            style: { stroke: '#22c55e' },
          });
        }
        if (step.onFailureStepId) {
          loadedEdges.push({
            id: `e-${step.id}-${step.onFailureStepId}-no`,
            source: step.id,
            sourceHandle: 'no',
            target: step.onFailureStepId,
            type: 'smoothstep',
            animated: true,
            style: { stroke: '#ef4444' },
          });
        }
      });
      
      setNodes(loadedNodes);
      setEdges(loadedEdges);
    }
    if (workflow?.triggerConfig?.type) {
      setTriggerType(workflow.triggerConfig.type);
    }
  }, [workflow, setNodes, setEdges]);

  const onConnect = useCallback((connection: Connection) => {
    setEdges((eds) => addEdge({
      ...connection,
      type: 'smoothstep',
      animated: true,
      style: { stroke: '#94a3b8', strokeWidth: 2 },
    }, eds));
  }, [setEdges]);

  const onNodeClick = useCallback((e: React.MouseEvent, node: Node) => {
    setSelectedNode(node);
  }, []);

  const onDragStart = (e: React.DragEvent, nodeType: string, label: string) => {
    e.dataTransfer.setData('application/reactflow-type', nodeType);
    e.dataTransfer.setData('application/reactflow-label', label);
    e.dataTransfer.effectAllowed = 'move';
  };

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('application/reactflow-type');
    const label = e.dataTransfer.getData('application/reactflow-label');
    if (!type) return;

    const reactFlowBounds = (e.target as HTMLElement).closest('.react-flow')?.getBoundingClientRect();
    if (!reactFlowBounds) return;

    const position = {
      x: e.clientX - reactFlowBounds.left - 100,
      y: e.clientY - reactFlowBounds.top - 25,
    };

    const newNode: Node = {
      id: `node-${Date.now()}`,
      type: 'custom',
      position,
      data: { label, type, config: {} },
    };

    setNodes((nds) => [...nds, newNode]);
  }, [setNodes]);

  const handleNodeUpdate = (config: any) => {
    if (!selectedNode) return;
    setNodes((nds) =>
      nds.map((node) =>
        node.id === selectedNode.id
          ? { ...node, data: { ...node.data, config, summary: getSummary(node.data.type, config) } }
          : node
      )
    );
    setSelectedNode(null);
  };

  const getSummary = (type: string, config: any): string => {
    if (type === 'send_email' && config.subject) return config.subject;
    if (type === 'send_sms' && config.body) return config.body.substring(0, 30) + '...';
    if (type === 'delay') return `${config.delayValue || 1} ${config.delayUnit || 'minutes'}`;
    if (type === 'condition' && config.field) return `${config.field} ${config.operator} ${config.value}`;
    return '';
  };

  const handleNodeDelete = () => {
    if (!selectedNode) return;
    setNodes((nds) => nds.filter((n) => n.id !== selectedNode.id));
    setEdges((eds) => eds.filter((e) => e.source !== selectedNode.id && e.target !== selectedNode.id));
    setSelectedNode(null);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const steps = nodes.map((node) => {
        const outgoingEdges = edges.filter((e) => e.source === node.id);
        const step: any = {
          id: node.id,
          type: node.data.type,
          name: node.data.label,
          config: node.data.config || {},
          position: node.position,
        };
        
        if (node.data.type === 'condition') {
          const yesEdge = outgoingEdges.find((e) => e.sourceHandle === 'yes');
          const noEdge = outgoingEdges.find((e) => e.sourceHandle === 'no');
          if (yesEdge) step.onSuccessStepId = yesEdge.target;
          if (noEdge) step.onFailureStepId = noEdge.target;
        } else {
          const nextEdge = outgoingEdges[0];
          if (nextEdge) step.nextStepId = nextEdge.target;
        }
        
        return step;
      });

      const triggerNode = nodes.find((n) => n.data.type?.startsWith('trigger'));
      const entryStepId = triggerNode?.id || nodes[0]?.id;

      const definition = {
        steps,
        entryStepId,
        variables: {},
      };

      const triggerConfig = {
        type: triggerType,
        ...(triggerNode?.data.config || {}),
      };

      const updatedWorkflow = {
        ...workflow,
        name: workflowName,
        definition,
        triggerConfig,
      };

      await api.updateWorkflow(workspaceId, workflow.id, {
        name: workflowName,
        definition,
        triggerConfig,
      });

      onSave(updatedWorkflow);
    } catch (err) {
      console.error('Failed to save workflow:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex h-full bg-gray-100">
      <NodePalette onDragStart={onDragStart} />
      <div className="flex-1 flex flex-col">
        <div className="h-14 bg-white border-b flex items-center justify-between px-4">
          <div className="flex items-center gap-4">
            <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-lg">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <input
              type="text"
              value={workflowName}
              onChange={(e) => setWorkflowName(e.target.value)}
              className="text-lg font-semibold bg-transparent border-none focus:outline-none focus:ring-2 focus:ring-blue-500 rounded px-2"
            />
          </div>
          <div className="flex items-center gap-3">
            <select
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value)}
              className="border rounded-lg px-3 py-1.5 text-sm"
            >
              <option value="manual">Manual Trigger</option>
              <option value="form_submission">Form Submission</option>
              <option value="message_received">Message Received</option>
              <option value="scheduled">Scheduled</option>
              <option value="contact_created">Contact Created</option>
            </select>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 flex items-center gap-2 disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save
            </button>
          </div>
        </div>
        <div className="flex-1">
          <ReactFlowProvider>
            <WorkflowCanvas
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={onNodeClick}
              onDrop={onDrop}
              onDragOver={onDragOver}
            />
          </ReactFlowProvider>
        </div>
      </div>
      {selectedNode && (
        <NodeConfigPanel
          node={selectedNode}
          onClose={() => setSelectedNode(null)}
          onUpdate={handleNodeUpdate}
          onDelete={handleNodeDelete}
          agents={agents}
          contactLists={contactLists}
          forms={forms}
        />
      )}
    </div>
  );
}
