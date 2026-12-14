import React, { createContext, useCallback, useEffect, useState } from 'react';
import { SESSION_TOKEN_KEY } from '../services/api';
import { AuthSystemStatus, authService } from '../services/authService';
import { UserRecord } from '../types/user';

interface AuthContextValue {
  user: UserRecord | null;
  loading: boolean;
  isDemoMode: boolean;
  authStatus: AuthSystemStatus | null;
  grantedScopes: string[];
  startGitHubLogin: (options?: {
    includePrivateRepos?: boolean;
    redirectPath?: string;
    loginHint?: string;
  }) => void;
  completeOAuthToken: (token: string) => Promise<UserRecord>;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserRecord | null>(null);
  const [grantedScopes, setGrantedScopes] = useState<string[]>([]);
  const [authStatus, setAuthStatus] = useState<AuthSystemStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    const statusPromise = authService.getAuthStatus().catch(() => null);
    const token = window.localStorage.getItem(SESSION_TOKEN_KEY);

    if (!token) {
      const status = await statusPromise;
      if (status) setAuthStatus(status);
      setUser(null);
      setGrantedScopes([]);
      setLoading(false);
      return;
    }

    try {
      const [status, meData] = await Promise.all([statusPromise, authService.me()]);
      if (status) setAuthStatus(status);
      setUser(meData.user);
      setGrantedScopes(meData.grantedScopes || meData.user.grantedScopes || []);
    } catch {
      window.localStorage.removeItem(SESSION_TOKEN_KEY);
      setUser(null);
      setGrantedScopes([]);
      const status = await statusPromise;
      if (status) setAuthStatus(status);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const startGitHubLogin = useCallback(
    (options?: {
      includePrivateRepos?: boolean;
      redirectPath?: string;
      loginHint?: string;
    }) => {
      // Clear any previous local session before starting a fresh OAuth sign-in
      window.localStorage.removeItem(SESSION_TOKEN_KEY);
      setUser(null);
      setGrantedScopes([]);
      authService.startGitHubLogin(options);
    },
    [],
  );

  const completeOAuthToken = useCallback(async (token: string) => {
    window.localStorage.setItem(SESSION_TOKEN_KEY, token);
    const meData = await authService.me();
    setUser(meData.user);
    setGrantedScopes(meData.grantedScopes || meData.user.grantedScopes || []);
    return meData.user;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setGrantedScopes([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isDemoMode: false,
        authStatus,
        grantedScopes,
        startGitHubLogin,
        completeOAuthToken,
        refreshAuth,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
