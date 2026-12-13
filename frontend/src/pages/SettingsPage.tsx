import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Moon, Save, Shield, Sun } from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { useAuth } from '../hooks/useAuth';
import { useProfile } from '../hooks/useProfile';
import { useTheme } from '../context/ThemeContext';
import { profileService } from '../services/profileService';
import { aiService } from '../services/aiService';
import { authService } from '../services/authService';
import { extractErrorMessage } from '../services/api';
import { AIStatusConfig } from '../types/ai';

export function SettingsPage() {
  const { user, logout } = useAuth();
  const { profile, refreshProfile } = useProfile();
  const { theme, toggleTheme } = useTheme();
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
      subtitle="Manage your profile, GitHub handle, theme, and inspect active backend integrations."
    >
      <div className="max-w-3xl space-y-6">
        <form
          onSubmit={handleSave}
          className="glass-card gradient-border-subtle rounded-3xl p-6 space-y-4"
        >
          <h2 className="text-base font-bold">Profile &amp; GitHub Connection</h2>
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
            <Button type="submit" loading={saving} icon={<Save className="w-4 h-4" />}>
              Save Profile Settings
            </Button>
          </div>
        </form>

        {/* Appearance & Notifications */}
        <div className="glass-card gradient-border-subtle rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-bold">Appearance &amp; Preferences</h2>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">Color Theme</p>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Switch between light SaaS theme and dark AI workspace theme.
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={toggleTheme}
              icon={theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            >
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </Button>
          </div>

          <div className="space-y-2 pt-2 border-t border-purple-100 dark:border-white/10 text-sm">
            <label className="flex items-center justify-between cursor-pointer">
              <span>Notify on new high-match issues</span>
              <input
                type="checkbox"
                checked={notifyMatches}
                onChange={(e) => setNotifyMatches(e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Notify on tracked PR reminders</span>
              <input
                type="checkbox"
                checked={notifyPrUpdates}
                onChange={(e) => setNotifyPrUpdates(e.target.checked)}
              />
            </label>
          </div>
        </div>

        {/* Backend Integration Status (Read-only, zero secrets exposed) */}
        <div className="glass-card gradient-border-subtle rounded-3xl p-6 space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#22D3EE]" />
            Backend Integration Status
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            API keys and tokens are stored strictly on the backend in environment variables and are
            never exposed to the frontend.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2">
            <div className="p-3 rounded-xl bg-purple-50 dark:bg-white/5">
              <p className="text-[#64748B]">Active AI Provider</p>
              <p className="font-bold mt-0.5 capitalize">
                {aiStatus?.activeProvider === 'groq'
  ? `GroqCloud (${aiStatus.model})`
  : aiStatus?.activeProvider === 'mock'
    ? 'Test Mock Mode'
    : 'GroqCloud Unconfigured (set GROQ_API_KEY)'}
{aiStatus?.usage && aiStatus.usage.totalRequests > 0
  ? ` · ${aiStatus.usage.totalTokens.toLocaleString()} tokens ($${aiStatus.usage.estimatedCostUsd.toFixed(4)})`
  : ''}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-purple-50 dark:bg-white/5">
              <p className="text-[#64748B]">RAG Retrieval Mode</p>
              <p className="font-bold mt-0.5 capitalize">{aiStatus?.embeddingMode || 'lexical'}</p>
            </div>
            <div className="p-3 rounded-xl bg-purple-50 dark:bg-white/5">
              <p className="text-[#64748B]">Persistence</p>
              <p className="font-bold mt-0.5">{healthIntegrations?.firestore || 'checking...'}</p>
            </div>
            <div className="p-3 rounded-xl bg-purple-50 dark:bg-white/5">
              <p className="text-[#64748B]">GitHub API Token</p>
              <p className="font-bold mt-0.5">{healthIntegrations?.githubToken || 'checking...'}</p>
            </div>
          </div>
        </div>

        {/* Logout */}
        <div className="flex justify-end">
          <Button
            variant="danger"
            onClick={async () => {
              await logout();
              navigate('/');
              toast.success('Signed out');
            }}
            icon={<LogOut className="w-4 h-4" />}
          >
            Sign Out
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
