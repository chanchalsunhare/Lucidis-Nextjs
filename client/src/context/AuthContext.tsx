import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '../lib/api';

interface User {
  id: string;
  email: string;
  name: string | null;
  role: string;
}

interface Account {
  id: string;
  name: string;
}

interface Workspace {
  id: string;
  name: string;
}

interface LoginResult {
  requiresTwoFactor?: boolean;
  success?: boolean;
}

interface AuthContextType {
  user: User | null;
  account: Account | null;
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string, twoFactorCode?: string) => Promise<LoginResult>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
  setCurrentWorkspace: (workspace: Workspace) => void;
  refreshAccount: () => Promise<void>;
  refreshWorkspaces: () => Promise<void>;
  updateAccount: (account: Account) => void;
  updateWorkspace: (workspace: Workspace) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = api.getToken();
    if (token) {
      api.getMe()
        .then(data => {
          setUser(data.user);
          setAccount(data.account);
          setWorkspaces(data.workspaces);
          if (data.workspaces.length > 0) {
            const savedWorkspaceId = localStorage.getItem('current_workspace_id');
            const savedWorkspace = data.workspaces.find(w => w.id === savedWorkspaceId);
            setCurrentWorkspace(savedWorkspace || data.workspaces[0]);
          }
        })
        .catch(() => {
          api.logout();
        })
        .finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = async (email: string, password: string, twoFactorCode?: string): Promise<LoginResult> => {
    const result = await api.login(email, password, twoFactorCode);
    
    if (result.requiresTwoFactor) {
      return { requiresTwoFactor: true };
    }
    
    if (result.user && result.workspaces) {
      setUser(result.user);
      setAccount(result.account || null);
      setWorkspaces(result.workspaces);
      if (result.workspaces.length > 0) {
        setCurrentWorkspace(result.workspaces[0]);
        localStorage.setItem('current_workspace_id', result.workspaces[0].id);
      }
    }
    
    return { success: true };
  };

  const register = async (email: string, password: string, name: string) => {
    const result = await api.register(email, password, name);
    setUser(result.user);
    setAccount(result.account);
    setWorkspaces([result.workspace]);
    setCurrentWorkspace(result.workspace);
    localStorage.setItem('current_workspace_id', result.workspace.id);
  };

  const logout = () => {
    api.logout();
    setUser(null);
    setAccount(null);
    setWorkspaces([]);
    setCurrentWorkspace(null);
    localStorage.removeItem('current_workspace_id');
  };

  const handleSetCurrentWorkspace = (workspace: Workspace) => {
    setCurrentWorkspace(workspace);
    localStorage.setItem('current_workspace_id', workspace.id);
  };

  const refreshAccount = async () => {
    try {
      const data = await api.getMe();
      setAccount(data.account);
    } catch (err) {
      console.error('Failed to refresh account:', err);
    }
  };

  const refreshWorkspaces = async () => {
    try {
      const data = await api.getMe();
      setWorkspaces(data.workspaces);
      if (currentWorkspace) {
        const updated = data.workspaces.find((w: Workspace) => w.id === currentWorkspace.id);
        if (updated) {
          setCurrentWorkspace(updated);
        }
      }
    } catch (err) {
      console.error('Failed to refresh workspaces:', err);
    }
  };

  const updateAccount = (updatedAccount: Account) => {
    setAccount(updatedAccount);
  };

  const updateWorkspace = (updatedWorkspace: Workspace) => {
    setWorkspaces(prev => prev.map(w => w.id === updatedWorkspace.id ? updatedWorkspace : w));
    if (currentWorkspace?.id === updatedWorkspace.id) {
      setCurrentWorkspace(updatedWorkspace);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      account,
      workspaces,
      currentWorkspace,
      isLoading,
      isAuthenticated: !!user,
      login,
      register,
      logout,
      setCurrentWorkspace: handleSetCurrentWorkspace,
      refreshAccount,
      refreshWorkspaces,
      updateAccount,
      updateWorkspace,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
