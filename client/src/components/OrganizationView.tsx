import { useState, useEffect } from 'react';
import { 
  Building2, Users, FolderTree, UserPlus, Settings, Mail, 
  ChevronRight, ChevronDown, Plus, Pencil, Trash2, Shield, Crown, User
} from 'lucide-react';
import { api, Account, AccountUser, Workspace, Department, Team, Invitation, WorkspaceHierarchy } from '../lib/api';

interface OrganizationViewProps {
  workspaceId: string;
}

type Tab = 'overview' | 'users' | 'workspaces' | 'invitations' | 'settings';

export function OrganizationView({ workspaceId }: OrganizationViewProps) {
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [account, setAccount] = useState<Account | null>(null);
  const [users, setUsers] = useState<AccountUser[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [hierarchy, setHierarchy] = useState<WorkspaceHierarchy | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showCreateWorkspaceModal, setShowCreateWorkspaceModal] = useState(false);
  const [showCreateDeptModal, setShowCreateDeptModal] = useState(false);
  const [showCreateTeamModal, setShowCreateTeamModal] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, [workspaceId]);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [accountData, usersData, workspacesData, invitationsData, hierarchyData] = await Promise.all([
        api.getAccount(),
        api.getAccountUsers(),
        api.getAccountWorkspaces(),
        api.getInvitations(),
        api.getWorkspaceHierarchy(workspaceId),
      ]);
      setAccount(accountData);
      setUsers(usersData);
      setWorkspaces(workspacesData);
      setInvitations(invitationsData);
      setHierarchy(hierarchyData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load organization data');
    } finally {
      setLoading(false);
    }
  }

  const tabs = [
    { id: 'overview' as Tab, label: 'Overview', icon: Building2 },
    { id: 'users' as Tab, label: 'Users', icon: Users },
    { id: 'workspaces' as Tab, label: 'Workspaces', icon: FolderTree },
    { id: 'invitations' as Tab, label: 'Invitations', icon: Mail },
    { id: 'settings' as Tab, label: 'Settings', icon: Settings },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-400">Loading organization...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-red-400">{error}</div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-slate-900">
      <div className="border-b border-slate-700 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-white">{account?.name || 'Organization'}</h1>
              <p className="text-sm text-gray-400">
                {account?.subscriptionPlan || 'Starter'} Plan • {users.length} members
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Invite User
          </button>
        </div>

        <div className="flex gap-1 mt-4">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                activeTab === tab.id
                  ? 'bg-slate-700 text-white'
                  : 'text-gray-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {activeTab === 'overview' && (
          <OverviewTab hierarchy={hierarchy} account={account} />
        )}
        {activeTab === 'users' && (
          <UsersTab users={users} onRefresh={loadData} />
        )}
        {activeTab === 'workspaces' && (
          <WorkspacesTab 
            workspaces={workspaces} 
            hierarchy={hierarchy}
            onRefresh={loadData}
            onCreateWorkspace={() => setShowCreateWorkspaceModal(true)}
            onCreateDepartment={() => setShowCreateDeptModal(true)}
            onCreateTeam={(deptId) => setShowCreateTeamModal(deptId)}
            currentWorkspaceId={workspaceId}
          />
        )}
        {activeTab === 'invitations' && (
          <InvitationsTab invitations={invitations} onRefresh={loadData} />
        )}
        {activeTab === 'settings' && (
          <SettingsTab account={account} onRefresh={loadData} />
        )}
      </div>

      {showInviteModal && (
        <InviteModal 
          workspaces={workspaces}
          onClose={() => setShowInviteModal(false)} 
          onSuccess={() => {
            setShowInviteModal(false);
            loadData();
          }}
        />
      )}

      {showCreateWorkspaceModal && (
        <CreateWorkspaceModal
          onClose={() => setShowCreateWorkspaceModal(false)}
          onSuccess={() => {
            setShowCreateWorkspaceModal(false);
            loadData();
          }}
        />
      )}

      {showCreateDeptModal && (
        <CreateDepartmentModal
          workspaceId={workspaceId}
          onClose={() => setShowCreateDeptModal(false)}
          onSuccess={() => {
            setShowCreateDeptModal(false);
            loadData();
          }}
        />
      )}

      {showCreateTeamModal && (
        <CreateTeamModal
          workspaceId={workspaceId}
          departmentId={showCreateTeamModal}
          onClose={() => setShowCreateTeamModal(null)}
          onSuccess={() => {
            setShowCreateTeamModal(null);
            loadData();
          }}
        />
      )}
    </div>
  );
}

function OverviewTab({ hierarchy, account }: { hierarchy: WorkspaceHierarchy | null; account: Account | null }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ workspace: true });

  const toggleExpand = (key: string) => {
    setExpanded(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600/20 rounded-lg flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-white">
                {hierarchy?.workspace.members.length || 0}
              </div>
              <div className="text-sm text-gray-400">Team Members</div>
            </div>
          </div>
        </div>
        <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-600/20 rounded-lg flex items-center justify-center">
              <FolderTree className="w-5 h-5 text-green-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-white">
                {hierarchy?.departments.length || 0}
              </div>
              <div className="text-sm text-gray-400">Departments</div>
            </div>
          </div>
        </div>
        <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-600/20 rounded-lg flex items-center justify-center">
              <Shield className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-white capitalize">
                {account?.subscriptionStatus || 'Trial'}
              </div>
              <div className="text-sm text-gray-400">Subscription</div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-slate-800 rounded-lg border border-slate-700 p-4">
        <h3 className="text-lg font-semibold text-white mb-4">Organization Hierarchy</h3>
        
        {hierarchy && (
          <div className="space-y-1">
            <button
              onClick={() => toggleExpand('workspace')}
              className="flex items-center gap-2 w-full p-2 rounded hover:bg-slate-700 transition-colors"
            >
              {expanded.workspace ? (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-gray-400" />
              )}
              <Building2 className="w-4 h-4 text-blue-400" />
              <span className="text-white font-medium">{hierarchy.workspace.name}</span>
              <span className="text-gray-500 text-sm ml-2">
                ({hierarchy.workspace.members.length} members)
              </span>
            </button>

            {expanded.workspace && (
              <div className="ml-6 space-y-1">
                {hierarchy.departments.map((dept) => (
                  <div key={dept.id}>
                    <button
                      onClick={() => toggleExpand(`dept-${dept.id}`)}
                      className="flex items-center gap-2 w-full p-2 rounded hover:bg-slate-700 transition-colors"
                    >
                      {expanded[`dept-${dept.id}`] ? (
                        <ChevronDown className="w-4 h-4 text-gray-400" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                      )}
                      <FolderTree className="w-4 h-4 text-green-400" />
                      <span className="text-white">{dept.name}</span>
                      <span className="text-gray-500 text-sm ml-2">
                        ({dept.members.length} members, {dept.teams.length} teams)
                      </span>
                    </button>

                    {expanded[`dept-${dept.id}`] && (
                      <div className="ml-6 space-y-1">
                        {dept.teams.map((team) => (
                          <div
                            key={team.id}
                            className="flex items-center gap-2 p-2 rounded hover:bg-slate-700 transition-colors"
                          >
                            <div className="w-4" />
                            <Users className="w-4 h-4 text-purple-400" />
                            <span className="text-gray-300">{team.name}</span>
                            <span className="text-gray-500 text-sm ml-2">
                              ({team.members.length} members)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function UsersTab({ users, onRefresh }: { users: AccountUser[]; onRefresh: () => void }) {
  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'owner':
        return <Crown className="w-4 h-4 text-yellow-400" />;
      case 'admin':
        return <Shield className="w-4 h-4 text-blue-400" />;
      default:
        return <User className="w-4 h-4 text-gray-400" />;
    }
  };

  const getRoleBadge = (role: string) => {
    const colors: Record<string, string> = {
      owner: 'bg-yellow-600/20 text-yellow-400',
      admin: 'bg-blue-600/20 text-blue-400',
      member: 'bg-gray-600/20 text-gray-400',
    };
    return colors[role] || colors.member;
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700">
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">User</th>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Role</th>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Status</th>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Last Active</th>
              <th className="text-right px-4 py-3 text-sm font-medium text-gray-400">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-slate-600 rounded-full flex items-center justify-center">
                      {user.avatar ? (
                        <img src={user.avatar} alt="" className="w-8 h-8 rounded-full" />
                      ) : (
                        <span className="text-white text-sm">
                          {(user.name || user.email)[0].toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="text-white">{user.name || 'Unnamed'}</div>
                      <div className="text-sm text-gray-400">{user.email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs ${getRoleBadge(user.accountRole)}`}>
                    {getRoleIcon(user.accountRole)}
                    <span className="capitalize">{user.accountRole}</span>
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs ${
                    user.isActive ? 'bg-green-600/20 text-green-400' : 'bg-red-600/20 text-red-400'
                  }`}>
                    {user.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-400 text-sm">
                  {user.lastLoginAt 
                    ? new Date(user.lastLoginAt).toLocaleDateString()
                    : 'Never'
                  }
                </td>
                <td className="px-4 py-3 text-right">
                  <button className="p-1 text-gray-400 hover:text-white transition-colors">
                    <Pencil className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function WorkspacesTab({ 
  workspaces, 
  hierarchy, 
  onRefresh, 
  onCreateWorkspace,
  onCreateDepartment,
  onCreateTeam,
  currentWorkspaceId,
}: { 
  workspaces: Workspace[]; 
  hierarchy: WorkspaceHierarchy | null;
  onRefresh: () => void;
  onCreateWorkspace: () => void;
  onCreateDepartment: () => void;
  onCreateTeam: (deptId: string) => void;
  currentWorkspaceId: string;
}) {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold text-white">Workspaces</h3>
        <button
          onClick={onCreateWorkspace}
          className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
        >
          <Plus className="w-4 h-4" />
          New Workspace
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {workspaces.map((ws) => (
          <div
            key={ws.id}
            className={`bg-slate-800 rounded-lg border p-4 ${
              ws.id === currentWorkspaceId ? 'border-blue-500' : 'border-slate-700'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div 
                  className="w-10 h-10 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: ws.color || '#3B82F6' }}
                >
                  <Building2 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-white font-medium">{ws.name}</span>
                    {ws.id === currentWorkspaceId && (
                      <span className="text-xs bg-blue-600/20 text-blue-400 px-2 py-0.5 rounded">Current</span>
                    )}
                  </div>
                  {ws.description && (
                    <p className="text-sm text-gray-400 mt-1">{ws.description}</p>
                  )}
                </div>
              </div>
              <button className="p-1 text-gray-400 hover:text-white transition-colors">
                <Pencil className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {hierarchy && (
        <>
          <div className="flex justify-between items-center mt-8">
            <h3 className="text-lg font-semibold text-white">Departments</h3>
            <button
              onClick={onCreateDepartment}
              className="flex items-center gap-2 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
            >
              <Plus className="w-4 h-4" />
              New Department
            </button>
          </div>

          <div className="space-y-4">
            {hierarchy.departments.map((dept) => (
              <div key={dept.id} className="bg-slate-800 rounded-lg border border-slate-700 p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div 
                      className="w-10 h-10 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: dept.color || '#22C55E' }}
                    >
                      <FolderTree className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <div className="text-white font-medium">{dept.name}</div>
                      {dept.description && (
                        <p className="text-sm text-gray-400">{dept.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onCreateTeam(dept.id)}
                      className="flex items-center gap-1 px-2 py-1 text-purple-400 hover:bg-purple-600/20 rounded transition-colors text-sm"
                    >
                      <Plus className="w-3 h-3" />
                      Add Team
                    </button>
                    <button className="p-1 text-gray-400 hover:text-white transition-colors">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button className="p-1 text-gray-400 hover:text-red-400 transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {dept.teams.length > 0 && (
                  <div className="ml-4 mt-3 space-y-2">
                    {dept.teams.map((team) => (
                      <div
                        key={team.id}
                        className="flex items-center justify-between p-2 bg-slate-700/50 rounded-lg"
                      >
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-purple-400" />
                          <span className="text-gray-300">{team.name}</span>
                          <span className="text-gray-500 text-sm">
                            ({team.members.length} members)
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button className="p-1 text-gray-400 hover:text-white transition-colors">
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button className="p-1 text-gray-400 hover:text-red-400 transition-colors">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {dept.teams.length === 0 && (
                  <div className="ml-4 mt-3 text-gray-500 text-sm italic">
                    No teams yet
                  </div>
                )}
              </div>
            ))}

            {hierarchy.departments.length === 0 && (
              <div className="bg-slate-800 rounded-lg border border-slate-700 p-8 text-center">
                <FolderTree className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                <div className="text-gray-400">No departments yet</div>
                <button
                  onClick={onCreateDepartment}
                  className="mt-3 text-green-400 hover:text-green-300 text-sm"
                >
                  Create your first department
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function InvitationsTab({ invitations, onRefresh }: { invitations: Invitation[]; onRefresh: () => void }) {
  const handleRevoke = async (id: string) => {
    try {
      await api.revokeInvitation(id);
      onRefresh();
    } catch (err) {
      console.error('Failed to revoke invitation:', err);
    }
  };

  return (
    <div className="space-y-4">
      {invitations.length === 0 ? (
        <div className="bg-slate-800 rounded-lg border border-slate-700 p-8 text-center">
          <Mail className="w-12 h-12 text-gray-600 mx-auto mb-3" />
          <div className="text-gray-400">No pending invitations</div>
        </div>
      ) : (
        <div className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Email</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Role</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Expires</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody>
              {invitations.map((inv) => (
                <tr key={inv.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                  <td className="px-4 py-3 text-white">{inv.email}</td>
                  <td className="px-4 py-3">
                    <span className="capitalize text-gray-300">{inv.role}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-sm">
                    {new Date(inv.expiresAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleRevoke(inv.id)}
                      className="text-red-400 hover:text-red-300 text-sm"
                    >
                      Revoke
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SettingsTab({ account, onRefresh }: { account: Account | null; onRefresh: () => void }) {
  const [name, setName] = useState(account?.name || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await api.updateAccount({ name });
      onRefresh();
    } catch (err) {
      console.error('Failed to update account:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-slate-800 rounded-lg border border-slate-700 p-4">
        <h3 className="text-lg font-semibold text-white mb-4">Organization Settings</h3>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Organization Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">Subscription Plan</label>
            <div className="flex items-center gap-3">
              <span className="text-white capitalize">{account?.subscriptionPlan || 'Starter'}</span>
              <button className="text-blue-400 hover:text-blue-300 text-sm">
                Upgrade Plan
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">Subscription Status</label>
            <span className={`inline-flex items-center px-2 py-1 rounded text-sm ${
              account?.subscriptionStatus === 'active' 
                ? 'bg-green-600/20 text-green-400'
                : 'bg-yellow-600/20 text-yellow-400'
            }`}>
              {account?.subscriptionStatus || 'Trial'}
            </span>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

function InviteModal({ 
  workspaces,
  onClose, 
  onSuccess 
}: { 
  workspaces: Workspace[];
  onClose: () => void; 
  onSuccess: () => void;
}) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [workspaceId, setWorkspaceId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setLoading(true);
    setError('');
    try {
      await api.createInvitation({
        email,
        role,
        workspaceId: workspaceId || undefined,
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invitation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-slate-800 rounded-lg border border-slate-700 w-full max-w-md p-6">
        <h2 className="text-xl font-semibold text-white mb-4">Invite User</h2>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">Add to Workspace (Optional)</label>
            <select
              value={workspaceId}
              onChange={(e) => setWorkspaceId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500"
            >
              <option value="">Select workspace...</option>
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>{ws.name}</option>
              ))}
            </select>
          </div>

          {error && (
            <div className="text-red-400 text-sm">{error}</div>
          )}

          <div className="flex justify-end gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {loading ? 'Sending...' : 'Send Invitation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CreateWorkspaceModal({ 
  onClose, 
  onSuccess 
}: { 
  onClose: () => void; 
  onSuccess: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    setError('');
    try {
      await api.createWorkspace({ name, description });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create workspace');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-slate-800 rounded-lg border border-slate-700 w-full max-w-md p-6">
        <h2 className="text-xl font-semibold text-white mb-4">Create Workspace</h2>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Customer Support"
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">Description (Optional)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500 resize-none"
            />
          </div>

          {error && (
            <div className="text-red-400 text-sm">{error}</div>
          )}

          <div className="flex justify-end gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create Workspace'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CreateDepartmentModal({ 
  workspaceId,
  onClose, 
  onSuccess 
}: { 
  workspaceId: string;
  onClose: () => void; 
  onSuccess: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    setError('');
    try {
      await api.createDepartment(workspaceId, { name, description });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create department');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-slate-800 rounded-lg border border-slate-700 w-full max-w-md p-6">
        <h2 className="text-xl font-semibold text-white mb-4">Create Department</h2>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Engineering"
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">Description (Optional)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500 resize-none"
            />
          </div>

          {error && (
            <div className="text-red-400 text-sm">{error}</div>
          )}

          <div className="flex justify-end gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create Department'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CreateTeamModal({ 
  workspaceId,
  departmentId,
  onClose, 
  onSuccess 
}: { 
  workspaceId: string;
  departmentId: string;
  onClose: () => void; 
  onSuccess: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    setError('');
    try {
      await api.createTeam(workspaceId, departmentId, { name, description });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create team');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-slate-800 rounded-lg border border-slate-700 w-full max-w-md p-6">
        <h2 className="text-xl font-semibold text-white mb-4">Create Team</h2>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Frontend Team"
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">Description (Optional)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500 resize-none"
            />
          </div>

          {error && (
            <div className="text-red-400 text-sm">{error}</div>
          )}

          <div className="flex justify-end gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create Team'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
