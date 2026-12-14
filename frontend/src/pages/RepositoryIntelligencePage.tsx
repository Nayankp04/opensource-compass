import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FolderGit2,
  Microscope,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { githubService } from '../services/githubService';
import { extractErrorMessage } from '../services/api';

type RepoIntelligenceResult = Awaited<ReturnType<typeof githubService.getRepositoryIntelligence>>;

export function RepositoryIntelligencePage() {
  const [searchParams] = useSearchParams();
  const [repoUrl, setRepoUrl] = useState(
    searchParams.get('repo') ? `https://github.com/${searchParams.get('repo')}` : ''
  );
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<RepoIntelligenceResult | null>(null);

  const handleAnalyze = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = repoUrl.trim();
    if (!trimmed) {
      toast.error('Paste a public GitHub repository URL first.');
      return;
    }
    setLoading(true);
    try {
      const data = await githubService.getRepositoryIntelligence(trimmed);
      setReport(data);
      toast.success(`Generated health report for ${data.repository.fullName}`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to inspect repository quality'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout
      title="Repository Intelligence"
      subtitle="Deep repository health, maintenance, testing setup, and contributor-friendliness report separating observed facts from assessments."
    >
      <div className="space-y-6">
        <form onSubmit={handleAnalyze} className="glass-card rounded-3xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              <Microscope className="w-4 h-4 text-[#FFB347]" />
              Inspect Repository Health &amp; Structure
            </h2>
            <span className="text-[11px] text-[#64748B] dark:text-slate-400">
              Transparent rubric based strictly on repository files, CI workflows, README, and open issues
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="Paste GitHub repository URL (e.g. https://github.com/vitejs/vite)"
              className="flex-1 px-4 py-2.5 rounded-2xl reading-surface text-sm outline-none focus:border-[#FFB347]"
            />
            <Button type="submit" loading={loading}>
              Generate Health Report
            </Button>
          </div>
        </form>

        {report && (
          <div className="space-y-5">
            {/* Header Summary */}
            <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <a
                  href={report.repository.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-lg font-extrabold text-[#FFB347] hover:underline flex items-center gap-1.5"
                >
                  {report.repository.fullName}
                  <ExternalLink className="w-4 h-4" />
                </a>
                <p className="text-xs text-[#64748B] dark:text-slate-300">
                  {report.repository.description || 'No description provided.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to={`/issues?repo=${encodeURIComponent(report.repository.fullName)}`}>
                  <Button size="sm" variant="secondary">
                    Find Issues ({report.repository.openIssuesCount})
                  </Button>
                </Link>
                <Link to={`/testing-lab?repo=${encodeURIComponent(report.repository.fullName)}`}>
                  <Button size="sm" variant="ghost">
                    Inspect Test Setup
                  </Button>
                </Link>
              </div>
            </div>

            {/* Observed Facts vs Estimated Assessments */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Column 1: Observed GitHub Facts */}
              <div className="glass-card rounded-3xl p-5 space-y-4">
                <h3 className="text-sm font-extrabold text-emerald-400 flex items-center gap-2">
                  <FolderGit2 className="w-4 h-4" />
                  Observed GitHub Facts
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl reading-surface">
                    <p className="text-[#64748B]">Language</p>
                    <p className="font-bold">{report.repository.language || 'Mixed'}</p>
                  </div>
                  <div className="p-2.5 rounded-xl reading-surface">
                    <p className="text-[#64748B]">License</p>
                    <p className="font-bold">{report.repository.license || 'None detected'}</p>
                  </div>
                  <div className="p-2.5 rounded-xl reading-surface">
                    <p className="text-[#64748B]">Last Push</p>
                    <p className="font-bold">{report.observedFacts.daysSinceLastPush}d ago</p>
                  </div>
                  <div className="p-2.5 rounded-xl reading-surface">
                    <p className="text-[#64748B]">README</p>
                    <p className="font-bold">
                      {report.observedFacts.hasReadme
                        ? `Present (${report.observedFacts.readmeLengthChars} chars)`
                        : 'Missing'}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl reading-surface">
                    <p className="text-[#64748B]">CONTRIBUTING</p>
                    <p className="font-bold">
                      {report.observedFacts.hasContributingGuide ? 'Present' : 'Not detected'}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl reading-surface">
                    <p className="text-[#64748B]">Tests / CI</p>
                    <p className="font-bold">
                      {report.observedFacts.hasTestsDirectoryOrFiles ? 'Tests Yes' : 'Tests No'} ·{' '}
                      {report.observedFacts.hasCiWorkflows ? 'CI Yes' : 'CI No'}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase text-[#64748B] mb-1">
                    Top-Level Folders &amp; Manifest
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {report.observedFacts.manifestDetected && (
                      <span className="px-2 py-0.5 rounded-md bg-[#F07D24]/15 text-[#FFB347] text-[11px] font-mono">
                        {report.observedFacts.manifestDetected}
                      </span>
                    )}
                    {report.observedFacts.topLevelFolders.slice(0, 12).map((item) => (
                      <span key={item} className="px-2 py-0.5 rounded-md reading-surface text-[11px] font-mono">
                        {item}
                      </span>
                    ))}
                  </div>
                </div>

                {report.observedFacts.ciWorkflowFiles.length > 0 && (
                  <p className="text-xs text-[#64748B] dark:text-slate-300">
                    <strong>CI Workflows:</strong> {report.observedFacts.ciWorkflowFiles.join(', ')}
                  </p>
                )}

                {report.observedFacts.topDependencies.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold uppercase text-[#64748B] mb-1">
                      Sample Manifest Dependencies
                    </p>
                    <p className="text-xs font-mono text-[#64748B] dark:text-slate-300">
                      {report.observedFacts.topDependencies.slice(0, 18).join(', ')}
                    </p>
                  </div>
                )}
              </div>

              {/* Column 2: Estimated Assessments & Transparent Rubric */}
              <div className="glass-card rounded-3xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#FFB347] flex items-center gap-2">
                    <Activity className="w-4 h-4" />
                    Estimated Assessments (Transparent Rubric)
                  </h3>
                  <span className="text-xs font-extrabold text-[#FFB347]">
                    {report.estimatedAssessments.transparentRubric.totalPoints}/
                    {report.estimatedAssessments.transparentRubric.maxPoints} pts
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl reading-surface">
                    <p className="text-[#64748B]">Complexity</p>
                    <p className="font-bold capitalize">{report.estimatedAssessments.complexity}</p>
                  </div>
                  <div className="p-2.5 rounded-xl reading-surface">
                    <p className="text-[#64748B]">Contributor Friendliness</p>
                    <p className="font-bold">{report.estimatedAssessments.contributorFriendliness}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  {report.estimatedAssessments.transparentRubric.criteria.map((row) => (
                    <div key={row.label} className="p-2.5 rounded-xl reading-surface text-xs space-y-1">
                      <div className="flex justify-between font-bold">
                        <span>{row.label}</span>
                        <span className="text-[#FFB347]">
                          {row.points}/{row.maxPoints}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-300">{row.basis}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Strengths, Weaknesses, Maintenance & Documentation Gaps */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="glass-card rounded-3xl p-5 space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Strengths
                </h4>
                <ul className="list-disc list-inside text-xs space-y-1">
                  {report.estimatedAssessments.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>

              <div className="glass-card rounded-3xl p-5 space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" /> Weaknesses &amp; Maintenance Concerns
                </h4>
                <ul className="list-disc list-inside text-xs space-y-1">
                  {[
                    ...report.estimatedAssessments.weaknesses,
                    ...report.estimatedAssessments.maintenanceConcerns,
                  ].map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>

              <div className="glass-card rounded-3xl p-5 space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase text-cyan-400 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" /> Areas Needing Documentation
                </h4>
                <ul className="list-disc list-inside text-xs space-y-1">
                  {report.estimatedAssessments.documentationGaps.length > 0 ? (
                    report.estimatedAssessments.documentationGaps.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))
                  ) : (
                    <li>No obvious documentation gaps detected in root manifests.</li>
                  )}
                </ul>
              </div>

              <div className="glass-card rounded-3xl p-5 space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase text-[#FFB347] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> Contribution Opportunities
                </h4>
                <div className="space-y-2">
                  {report.estimatedAssessments.contributionOpportunities.map((op, i) => (
                    <div key={i} className="p-2.5 rounded-xl reading-surface text-xs space-y-0.5">
                      <div className="flex items-center justify-between font-bold">
                        <span>{op.title}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F07D24]/20 text-[#FFB347] capitalize">
                          {op.difficulty}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-300">{op.reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="glass-card rounded-2xl p-4 text-xs flex items-center gap-2 text-[#64748B] dark:text-slate-300">
              <ShieldAlert className="w-4 h-4 text-[#FFB347] shrink-0" />
              Observed counts and file presence reflect live GitHub repository state at inspection time; scores use the transparent rubric shown above.
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
