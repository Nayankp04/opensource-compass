import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  GitMerge,
  GitPullRequest,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { Input } from '../components/common/Input';
import { StatsCard } from '../components/dashboard/StatsCard';
import { useUserContext } from '../context/UserContext';
import { contributionService } from '../services/contributionService';
import { githubService } from '../services/githubService';
import { extractErrorMessage } from '../services/api';
import {
  ContributionEffectivenessSummary,
  ContributionRecord,
  ContributionStatus,
} from '../types/contribution';
import { ContributionEvidenceSummary } from '../types/user';
import { CONTRIBUTION_STATUSES } from '../utils/constants';
import { formatRelativeDate } from '../utils/formatters';

export function ContributionsPage() {
  const { contributions, refreshContributions } = useUserContext();
  const [effectiveness, setEffectiveness] = useState<ContributionEffectivenessSummary | null>(null);
  const [githubActivity, setGithubActivity] = useState<ContributionEvidenceSummary | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [prDrafts, setPrDrafts] = useState<Record<string, string>>({});
  const [modalOpen, setModalOpen] = useState(false);

  const [repoName, setRepoName] = useState('');
  const [issueNumber, setIssueNumber] = useState(1);
  const [issueTitle, setIssueTitle] = useState('');
  const [issueUrl, setIssueUrl] = useState('');
  const [prUrl, setPrUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<ContributionStatus>('Planned');
  const [testResultStatus, setTestResultStatus] = useState<'not-run' | 'passed' | 'failed'>('not-run');
  const [testPassRate, setTestPassRate] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const loadEffectiveness = useCallback(async () => {
    try {
      const [summary, ghSummary] = await Promise.all([
        contributionService.getEffectiveness().catch(() => null),
        githubService.getContributions().catch(() => null),
      ]);
      if (summary) setEffectiveness(summary);
      if (ghSummary) setGithubActivity(ghSummary);
    } catch {
      // ignore if unauthorized/loading
    }
  }, []);

  useEffect(() => {
    loadEffectiveness();
  }, [loadEffectiveness, contributions]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await contributionService.createContribution({
        repositoryName: repoName.trim(),
        issueNumber,
        issueTitle: issueTitle.trim(),
        issueUrl: issueUrl.trim(),
        pullRequestUrl: prUrl.trim() || undefined,
        status,
        notes,
        testResultStatus,
        ...(testPassRate !== '' ? { testPassRate: Number(testPassRate) } : {}),
      });
      await refreshContributions();
      await loadEffectiveness();
      toast.success('Contribution entry added!');
      setModalOpen(false);
      setRepoName('');
      setIssueTitle('');
      setIssueUrl('');
      setPrUrl('');
      setNotes('');
      setTestResultStatus('not-run');
      setTestPassRate('');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (
    item: ContributionRecord,
    patch: {
      status?: ContributionStatus;
      notes?: string;
      pullRequestUrl?: string;
      testResultStatus?: 'not-run' | 'passed' | 'failed';
      testPassRate?: number;
      developerFeedback?: { rating?: number; helpfulness?: string; blockers?: string };
    }
  ) => {
    try {
      await contributionService.updateContribution(item.documentId, patch);
      await refreshContributions();
      await loadEffectiveness();
      toast.success('Contribution updated');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleVerifyPr = async (item: ContributionRecord) => {
    const urlToVerify = (prDrafts[item.documentId] ?? item.pullRequestUrl ?? '').trim();
    if (!urlToVerify) {
      toast.error('Enter a GitHub Pull Request URL first.');
      return;
    }
    setVerifyingId(item.documentId);
    try {
      await contributionService.verifyGitHubPr(item.documentId, urlToVerify);
      await refreshContributions();
      await loadEffectiveness();
      toast.success('Verified PR outcome against GitHub API!');
    } catch (err) {
      await refreshContributions();
      toast.error(extractErrorMessage(err, 'GitHub PR verification failed'));
    } finally {
      setVerifyingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await contributionService.deleteContribution(id);
      await refreshContributions();
      await loadEffectiveness();
      toast.success('Removed entry');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const verificationChartData = effectiveness
    ? [
        {
          name: 'GitHub-Verified',
          PRs:
            effectiveness.prsVerifiedMerged +
            effectiveness.githubVerifiedOpenPrs +
            effectiveness.githubVerifiedClosedPrs,
          Merged: effectiveness.prsVerifiedMerged,
        },
        {
          name: 'Manual Progress',
          PRs: effectiveness.manualPrsSubmitted,
          Merged: 0,
        },
      ]
    : [];

  return (
    <DashboardLayout
      title="My Contributions"
      subtitle="Live GitHub pull requests & issues alongside your verified contribution outcome tracker."
    >
      <div className="space-y-6">
        {/* Live GitHub Contribution History */}
        {githubActivity && (
          <div className="glass-card rounded-3xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#FFB347]" />
                Real GitHub Contribution Summary
              </h2>
              <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                Retrieved via GitHub API — unavailable metrics remain explicitly marked
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <div className="p-3 rounded-2xl reading-surface">
                <p className="text-[#64748B] dark:text-slate-400">PRs Created</p>
                <p className="text-base font-extrabold text-[#FFB347]">
                  {githubActivity.pullRequestsCreated === 'unavailable'
                    ? 'Unavailable'
                    : githubActivity.pullRequestsCreated}
                </p>
              </div>
              <div className="p-3 rounded-2xl reading-surface">
                <p className="text-[#64748B] dark:text-slate-400">PRs Merged</p>
                <p className="text-base font-extrabold text-emerald-400">
                  {githubActivity.pullRequestsMerged === 'unavailable'
                    ? 'Unavailable'
                    : githubActivity.pullRequestsMerged}
                </p>
              </div>
              <div className="p-3 rounded-2xl reading-surface">
                <p className="text-[#64748B] dark:text-slate-400">Issues Created</p>
                <p className="text-base font-extrabold">
                  {githubActivity.issuesCreated === 'unavailable'
                    ? 'Unavailable'
                    : githubActivity.issuesCreated}
                </p>
              </div>
              <div className="p-3 rounded-2xl reading-surface">
                <p className="text-[#64748B] dark:text-slate-400">Issues Contributed</p>
                <p className="text-base font-extrabold">
                  {githubActivity.issuesParticipated === 'unavailable'
                    ? 'Unavailable'
                    : githubActivity.issuesParticipated}
                </p>
              </div>
              <div className="p-3 rounded-2xl reading-surface">
                <p className="text-[#64748B] dark:text-slate-400">Code Reviews</p>
                <p className="text-base font-extrabold">
                  {githubActivity.codeReviews === 'unavailable'
                    ? 'Unavailable'
                    : githubActivity.codeReviews}
                </p>
              </div>
              <div className="p-3 rounded-2xl reading-surface">
                <p className="text-[#64748B] dark:text-slate-400">Commits Inspected</p>
                <p className="text-base font-extrabold">{githubActivity.commitsAnalyzed}</p>
              </div>
            </div>
            {githubActivity.externalReposContributed.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-bold text-[#64748B]">Repositories contributed to:</span>
                {githubActivity.externalReposContributed.map((r) => (
                  <a
                    key={r}
                    href={`https://github.com/${r}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2 py-0.5 rounded-full reading-surface text-[#FFB347] hover:underline"
                  >
                    {r}
                  </a>
                ))}
              </div>
            )}
            {githubActivity.unavailableNotes.length > 0 && (
              <p className="text-[11px] text-amber-300">
                {githubActivity.unavailableNotes.join(' ')}
              </p>
            )}
          </div>
        )}
        {/* Contribution Effectiveness Dashboard */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            label="Issues Attempted"
            value={effectiveness?.totalAttempted ?? contributions.length}
            icon={<GitPullRequest className="w-5 h-5" />}
            accent="purple"
            ringPercent={
              effectiveness && effectiveness.totalAttempted > 0
                ? Math.round((effectiveness.githubVerifiedCount / effectiveness.totalAttempted) * 100)
                : 0
            }
            hint={
              effectiveness
                ? `${effectiveness.githubVerifiedCount} GitHub-verified · ${effectiveness.manualCount} manual`
                : undefined
            }
          />
          <StatsCard
            label="Verified PRs Merged"
            value={effectiveness?.prsVerifiedMerged ?? 0}
            icon={<GitMerge className="w-5 h-5" />}
            accent="green"
            ringPercent={effectiveness?.mergeRateVerified ?? 0}
            hint={
              effectiveness?.mergeRateVerified !== null && effectiveness?.mergeRateVerified !== undefined
                ? `${effectiveness.mergeRateVerified}% verified merge rate`
                : 'No GitHub-verified PRs yet'
            }
          />
          <StatsCard
            label="Avg Test Pass Rate"
            value={effectiveness?.avgTestPassRate ?? 0}
            displayValue={
              effectiveness?.avgTestPassRate !== null && effectiveness?.avgTestPassRate !== undefined
                ? `${effectiveness.avgTestPassRate}%`
                : 'N/A'
            }
            icon={<CheckCircle2 className="w-5 h-5" />}
            accent="cyan"
            ringPercent={effectiveness?.avgTestPassRate ?? 0}
            hint={
              effectiveness
                ? `${effectiveness.testsPassedCount} passed · ${effectiveness.testsFailedCount} failed`
                : undefined
            }
          />
          <StatsCard
            label="Developer Feedback"
            value={effectiveness?.avgFeedbackRating ?? 0}
            displayValue={
              effectiveness?.avgFeedbackRating !== null &&
              effectiveness?.avgFeedbackRating !== undefined
                ? `${effectiveness.avgFeedbackRating}/5`
                : 'N/A'
            }
            icon={<Star className="w-5 h-5" />}
            accent="blue"
            ringPercent={
              effectiveness?.avgFeedbackRating
                ? Math.round((effectiveness.avgFeedbackRating / 5) * 100)
                : 0
            }
            hint={
              effectiveness ? `${effectiveness.feedbackCount} rating(s) recorded` : undefined
            }
          />
        </div>

        {effectiveness && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 glass-card gradient-border-subtle rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
                  GitHub-Verified vs Manually Recorded Outcomes
                </h2>
                <span className="text-xs text-[#64748B] dark:text-slate-400">
                  Total PRs logged: {effectiveness.prsSubmitted}
                </span>
              </div>
              <p className="text-xs text-[#64748B] dark:text-slate-300">
                {effectiveness.evidenceNote}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1">
                <div className="p-2.5 rounded-xl bg-emerald-500/10">
                  <p className="font-bold text-emerald-700 dark:text-emerald-300">
                    {effectiveness.prsVerifiedMerged}
                  </p>
                  <p className="text-[11px] text-[#64748B]">Verified Merged</p>
                </div>
                <div className="p-2.5 rounded-xl bg-cyan-500/10">
                  <p className="font-bold text-cyan-700 dark:text-cyan-300">
                    {effectiveness.githubVerifiedOpenPrs}
                  </p>
                  <p className="text-[11px] text-[#64748B]">Verified Open PRs</p>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-500/10">
                  <p className="font-bold">{effectiveness.githubVerifiedClosedPrs}</p>
                  <p className="text-[11px] text-[#64748B]">Verified Closed</p>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-500/10">
                  <p className="font-bold text-amber-700 dark:text-amber-300">
                    {effectiveness.manualPrsSubmitted}
                  </p>
                  <p className="text-[11px] text-[#64748B]">Manual Unverified PRs</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 glass-card gradient-border-subtle rounded-3xl p-5">
              <h3 className="text-sm font-bold mb-2">Verification Source Breakdown</h3>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={verificationChartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="PRs" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Merged" fill="#22C55E" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <Button onClick={() => setModalOpen(true)} icon={<Plus className="w-4 h-4" />}>
            Track New Contribution
          </Button>
        </div>

        {contributions.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center space-y-3">
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              No tracked contributions yet. Add an issue manually or start from Smart Issue Finder.
            </p>
            <Button size="sm" onClick={() => setModalOpen(true)}>
              Add First Contribution
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {contributions.map((item) => {
              const isVerified = item.verificationSource === 'github-verified';
              return (
                <div
                  key={item.documentId}
                  className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-bold text-[#6D5DFB] dark:text-[#22D3EE]">
                          {item.repositoryName} #{item.issueNumber}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isVerified
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {isVerified
                            ? `GitHub-Verified (${item.githubPrState || 'checked'})`
                            : 'Manual Progress'}
                        </span>
                      </div>
                      <h3 className="font-bold text-base mt-0.5">{item.issueTitle}</h3>
                    </div>

                    <select
                      value={item.status}
                      onChange={(e) =>
                        handleUpdate(item, { status: e.target.value as ContributionStatus })
                      }
                      className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-purple-50 dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 outline-none"
                    >
                      {CONTRIBUTION_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  {item.githubVerificationNote && (
                    <p className="text-[11px] text-[#64748B] dark:text-slate-300 bg-purple-50/70 dark:bg-white/5 px-2.5 py-1.5 rounded-lg">
                      {item.githubVerificationNote}
                    </p>
                  )}

                  {/* PR URL & GitHub Verification */}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="url"
                      value={prDrafts[item.documentId] ?? item.pullRequestUrl ?? ''}
                      onChange={(e) =>
                        setPrDrafts((prev) => ({ ...prev, [item.documentId]: e.target.value }))
                      }
                      placeholder="https://github.com/owner/repo/pull/123"
                      className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] text-xs border border-purple-100 dark:border-white/10 outline-none"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={verifyingId === item.documentId}
                      onClick={() => handleVerifyPr(item)}
                    >
                      Verify on GitHub
                    </Button>
                  </div>

                  {/* Test Results & Developer Feedback */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#64748B] mb-1">
                        Test Result
                      </label>
                      <select
                        value={item.testResultStatus || 'not-run'}
                        onChange={(e) =>
                          handleUpdate(item, {
                            testResultStatus: e.target.value as 'not-run' | 'passed' | 'failed',
                          })
                        }
                        className="w-full px-2 py-1.5 rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-100 dark:border-white/10 outline-none"
                      >
                        <option value="not-run">Not Run</option>
                        <option value="passed">Passed</option>
                        <option value="failed">Failed</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#64748B] mb-1">
                        Test Pass Rate (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        defaultValue={item.testPassRate ?? ''}
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val !== '' && Number(val) !== item.testPassRate) {
                            handleUpdate(item, { testPassRate: Number(val) });
                          }
                        }}
                        placeholder="0-100"
                        className="w-full px-2 py-1.5 rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-100 dark:border-white/10 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#64748B] mb-1">
                        Feedback Rating (1-5)
                      </label>
                      <select
                        value={item.developerFeedback?.rating ?? ''}
                        onChange={(e) => {
                          const rating = Number(e.target.value);
                          if (rating >= 1 && rating <= 5) {
                            handleUpdate(item, {
                              developerFeedback: { ...item.developerFeedback, rating },
                            });
                          }
                        }}
                        className="w-full px-2 py-1.5 rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-100 dark:border-white/10 outline-none"
                      >
                        <option value="">Rate...</option>
                        {[1, 2, 3, 4, 5].map((r) => (
                          <option key={r} value={r}>
                            {r} / 5
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <textarea
                    defaultValue={item.notes}
                    onBlur={(e) => {
                      if (e.target.value !== item.notes) {
                        handleUpdate(item, { notes: e.target.value });
                      }
                    }}
                    rows={2}
                    placeholder="Add implementation notes or blockers..."
                    className="w-full p-2.5 rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] text-xs border border-purple-100 dark:border-white/10 outline-none"
                  />

                  <div className="flex items-center justify-between gap-2 text-xs pt-1">
                    <span className="text-[#64748B]">Updated {formatRelativeDate(item.updatedAt)}</span>
                    <div className="flex items-center gap-2">
                      <a
                        href={item.issueUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#6D5DFB] hover:underline flex items-center gap-1"
                      >
                        Issue <ExternalLink className="w-3 h-3" />
                      </a>
                      {item.pullRequestUrl && (
                        <a
                          href={item.pullRequestUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#22C55E] hover:underline flex items-center gap-1"
                        >
                          PR <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        onClick={() => handleDelete(item.documentId)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
                        aria-label="Delete contribution"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Track Open-Source Contribution"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Repository (owner/repo)"
            value={repoName}
            onChange={(e) => setRepoName(e.target.value)}
            placeholder="expressjs/express"
            required
          />
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Issue #"
              type="number"
              value={issueNumber}
              onChange={(e) => setIssueNumber(Number(e.target.value))}
              required
            />
            <div className="col-span-2">
              <label className="block text-xs font-semibold uppercase text-[#64748B] mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ContributionStatus)}
                className="w-full rounded-xl bg-white dark:bg-[#17152D] border border-purple-200 dark:border-purple-500/30 px-3 py-2.5 text-sm"
              >
                {CONTRIBUTION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Input
            label="Issue Title"
            value={issueTitle}
            onChange={(e) => setIssueTitle(e.target.value)}
            placeholder="Fix middleware validation bug"
            required
          />
          <Input
            label="Issue URL"
            type="url"
            value={issueUrl}
            onChange={(e) => setIssueUrl(e.target.value)}
            placeholder="https://github.com/owner/repo/issues/123"
            required
          />
          <Input
            label="Pull Request URL (Optional)"
            type="url"
            value={prUrl}
            onChange={(e) => setPrUrl(e.target.value)}
            placeholder="https://github.com/owner/repo/pull/456"
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-[#64748B] mb-1.5">
                Test Result Status
              </label>
              <select
                value={testResultStatus}
                onChange={(e) =>
                  setTestResultStatus(e.target.value as 'not-run' | 'passed' | 'failed')
                }
                className="w-full rounded-xl bg-white dark:bg-[#17152D] border border-purple-200 dark:border-purple-500/30 px-3 py-2 text-sm"
              >
                <option value="not-run">Not Run</option>
                <option value="passed">Passed</option>
                <option value="failed">Failed</option>
              </select>
            </div>
            <Input
              label="Test Pass Rate (%)"
              type="number"
              min={0}
              max={100}
              value={testPassRate}
              onChange={(e) => setTestPassRate(e.target.value)}
              placeholder="e.g. 100"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-[#64748B] mb-1.5">
              Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl bg-white dark:bg-[#17152D] border border-purple-200 dark:border-purple-500/30 p-3 text-sm outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Contribution
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
