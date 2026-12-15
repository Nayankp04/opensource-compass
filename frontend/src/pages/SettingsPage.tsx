import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Save, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { useAuth } from '../hooks/useAuth';
import { useProfile } from '../hooks/useProfile';
import { profileService } from '../services/profileService';
import { aiService } from '../services/aiService';
import { authService } from '../services/authService';
import { extractErrorMessage } from '../services/api';
import { AIStatusConfig } from '../types/ai';

export function SettingsPage() {
  const { user, logout } = useAuth();
  const { profile, refreshProfile } = useProfile();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [githubUsername, setGithubUsername] = useState(
    profile?.githubUsername || user?.githubUsername || ''
  );
  const [notifyMatches, setNotifyMatches] = useState(true);
  const [notifyPrUpdates, setNotifyPrUpdates] = useState(true);
  const [saving, setSaving] = useState(false);

  const [aiStatus, setAiStatus] = useState<AIStatusConfig | null>(null);
  const [healthIntegrations, setHealthIntegrations] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    aiService.getStatus().then(setAiStatus).catch(() => {});
    authService
      .getHealth()
      .then((h) => setHealthIntegrations(h.integrations))
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await profileService.updateProfile({
        displayName: displayName.trim() || undefined,
        githubUsername: githubUsername.trim(),
      });
      await refreshProfile();
      toast.success('Settings saved');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="Settings"
      subtitle="Manage your profile, GitHub handle, workspace preferences, and inspect active backend integrations."
    >
      <div className="max-w-3xl space-y-5">
        <form
          onSubmit={handleSave}
          className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4"
        >
          <h2 className="text-sm font-medium text-[#F5F5F5] pb-2 border-b border-[#292929]">
            Profile &amp; GitHub Connection
          </h2>
          <Input
            label="Display Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
          <Input
            label="Email"
            value={user?.email || ''}
            disabled
          />
          <Input
            label="GitHub Username"
            value={githubUsername}
            onChange={(e) => setGithubUsername(e.target.value)}
            placeholder="octocat"
          />
          <div className="flex justify-end">
            <Button type="submit" size="sm" loading={saving} icon={<Save className="w-3.5 h-3.5" />}>
              Save Profile Settings
            </Button>
          </div>
        </form>

        <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4">
          <h2 className="text-sm font-medium text-[#F5F5F5] pb-2 border-b border-[#292929]">
            Workspace Preferences
          </h2>

          <div className="flex items-center justify-between text-xs">
            <div>
              <p className="font-medium text-[#F5F5F5]">Workspace Theme</p>
              <p className="text-[#999999]">Pure Black Minimalist Workflow Editor (#050505)</p>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-[#151515] border border-[#292929] text-[#CCCCCC]">
              Monochrome Dark
            </span>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#292929] text-xs text-[#CCCCCC]">
            <label className="flex items-center justify-between cursor-pointer">
              <span>Notify on new high-match issues</span>
              <input
                type="checkbox"
                checked={notifyMatches}
                onChange={(e) => setNotifyMatches(e.target.checked)}
                className="rounded accent-[#F5F5F5]"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Notify on tracked PR reminders</span>
              <input
                type="checkbox"
                checked={notifyPrUpdates}
                onChange={(e) => setNotifyPrUpdates(e.target.checked)}
                className="rounded accent-[#F5F5F5]"
              />
            </label>
          </div>
        </div>

        <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
          <h2 className="text-sm font-medium text-[#F5F5F5] flex items-center gap-2 pb-2 border-b border-[#292929]">
            <Shield className="w-4 h-4 text-[#999999]" />
            Backend Integration Status
          </h2>
          <p className="text-xs text-[#999999]">
            API keys and tokens are stored strictly on the backend in environment variables and are never exposed to the frontend.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
            <div className="p-3.5 rounded-lg bg-[#151515] border border-[#292929] space-y-1.5">
              <p className="text-[#999999] text-[11px]">AI Service Status</p>
              <p className="font-medium text-[#F5F5F5]">
                {aiStatus?.hasConfiguredProvider || aiStatus?.activeProvider === 'groq'
                  ? 'Active (Free-Tier Multi-Provider Routing)'
                  : aiStatus?.activeProvider === 'mock'
                    ? 'Test Mock Mode'
                    : 'Unconfigured (set GROQ_API_KEY / OPENROUTER_API_KEY / GEMINI_API_KEY)'}
              </p>
              <p className="text-[11px] text-[#CCCCCC]">
                Current Provider:{' '}
                <strong className="uppercase text-[#F5F5F5]">
                  {aiStatus?.failover?.activeProviderUsed || aiStatus?.activeProvider || '—'}
                </strong>{' '}
                · Model: <span className="font-mono">{aiStatus?.failover?.activeModelUsed || aiStatus?.model || '—'}</span>
              </p>
              <p className="text-[11px] text-[#999999]">
                Fallback: <strong>{aiStatus?.fallbackEnabled === false ? 'Disabled' : 'Enabled'}</strong> ·
                Free-Only Policy: <strong>{aiStatus?.freeModelsOnly === false ? 'Off' : 'Enforced'}</strong>
                {aiStatus?.usage && aiStatus.usage.totalRequests > 0
                  ? ` · ${aiStatus.usage.totalTokens.toLocaleString()} tokens`
                  : ''}
              </p>
              {aiStatus?.configuredProviders && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {aiStatus.configuredProviders
                    .filter((p) => p.configured)
                    .map((p) => (
                      <span
                        key={p.id}
                        className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                          p.inCooldown
                            ? 'bg-amber-500/10 border-amber-500/25 text-amber-300'
                            : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                        }`}
                      >
                        {p.displayName} ({p.model || 'blocked'})
                      </span>
                    ))}
                </div>
              )}
            </div>
            <div className="p-3.5 rounded-lg bg-[#151515] border border-[#292929]">
              <p className="text-[#999999] text-[11px]">RAG Retrieval Mode</p>
              <p className="font-medium text-[#F5F5F5] mt-1 capitalize">{aiStatus?.embeddingMode || 'lexical'}</p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#151515] border border-[#292929]">
              <p className="text-[#999999] text-[11px]">Persistence</p>
              <p className="font-medium text-[#F5F5F5] mt-1">{String(healthIntegrations?.firestore || 'checking...')}</p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#151515] border border-[#292929]">
              <p className="text-[#999999] text-[11px]">GitHub API Token</p>
              <p className="font-medium text-[#F5F5F5] mt-1">{String(healthIntegrations?.githubToken || 'checking...')}</p>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              await logout();
              navigate('/');
              toast.success('Signed out');
            }}
            icon={<LogOut className="w-3.5 h-3.5" />}
          >
            Sign Out
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
