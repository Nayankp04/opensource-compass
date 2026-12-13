import { API_BASE_URL, SESSION_TOKEN_KEY, api } from './api';
import { DeveloperProfile, UserRecord } from '../types/user';

export interface AuthSystemStatus {
  githubOAuthConfigured: boolean;
  activeAiProvider: 'groq' | 'mock' | 'unconfigured';
  groqConfigured: boolean;
  groqModel: string;
  firestoreConfigured: boolean;
  authMode: 'github-oauth-mandatory';
}

export interface HealthStatusResponse {
  status: string;
  service: string;
  environment: string;
  integrations: Record<string, string>;
  groqUsage?: {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    totalTokens: number;
    estimatedCostUsd: number;
    lastModelUsed: string;
  };
}

export const authService = {
  async getAuthStatus(): Promise<AuthSystemStatus> {
    const res = await api.get<{ success: boolean; data: AuthSystemStatus }>('/auth/status');
    return res.data.data;
  },

  async getHealth(): Promise<HealthStatusResponse> {
    const res = await api.get<{ success: boolean; data: HealthStatusResponse }>('/health');
    return res.data.data;
  },

  startGitHubLogin(
    options: { includePrivateRepos?: boolean; redirectPath?: string; loginHint?: string } = {}
  ) {
    const params = new URLSearchParams();
    if (options.redirectPath) {
      params.set('returnPath', options.redirectPath);
    }
    if (options.includePrivateRepos) {
      params.set('includePrivate', 'true');
    }
    if (options.loginHint?.trim()) {
      params.set('loginHint', options.loginHint.trim());
    }
    const qs = params.toString();
    window.location.href = `${API_BASE_URL}/auth/github${qs ? `?${qs}` : ''}`;
  },

  async me(): Promise<{
    user: UserRecord;
    profile: DeveloperProfile | null;
    grantedScopes?: string[];
  }> {
    const res = await api.get<{
      success: boolean;
      data: {
        user: UserRecord;
        profile: DeveloperProfile | null;
        grantedScopes?: string[];
      };
    }>('/auth/me');
    return res.data.data;
  },

  async logout(): Promise<void> {
    try {
      await api.post('/auth/logout');
    } finally {
      window.localStorage.removeItem(SESSION_TOKEN_KEY);
    }
  },
};
