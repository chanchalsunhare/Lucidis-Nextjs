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

interface AuthContextType {
  user: User | null;
  account: Account | null;
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
  setCurrentWorkspace: (workspace: Workspace) => void;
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

  const login = async (email: string, password: string) => {
    const result = await api.login(email, password);
    setUser(result.user);
    setAccount(result.account);
    setWorkspaces(result.workspaces);
    if (result.workspaces.length > 0) {
      setCurrentWorkspace(result.workspaces[0]);
      localStorage.setItem('current_workspace_id', result.workspaces[0].id);
    }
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
