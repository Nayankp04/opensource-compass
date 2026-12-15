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
      <div className="space-y-5">
        <form onSubmit={handleAnalyze} className="rounded-lg border border-[#292929] bg-[#111111] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
              <Microscope className="w-4 h-4 text-[#999999]" />
              Inspect Repository Health &amp; Structure
            </h2>
            <span className="text-[11px] text-[#737373]">
              Rubric grounded strictly in repository files, CI workflows, README, and open issues
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="Paste GitHub repository URL (e.g. https://github.com/vitejs/vite)"
              className="flex-1 px-3.5 py-2 rounded-lg bg-[#0B0B0B] border border-[#292929] text-xs text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
            />
            <Button type="submit" size="sm" loading={loading}>
              Generate Health Report
            </Button>
          </div>
        </form>

        {report && (
          <div className="space-y-5">
            <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <a
                  href={report.repository.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-base font-medium text-[#F5F5F5] hover:underline flex items-center gap-1.5"
                >
                  {report.repository.fullName}
                  <ExternalLink className="w-3.5 h-3.5 text-[#999999]" />
                </a>
                <p className="text-xs text-[#999999]">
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

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4">
                <h3 className="text-xs font-medium text-emerald-400 flex items-center gap-2 pb-2 border-b border-[#292929]">
                  <FolderGit2 className="w-4 h-4" />
                  Observed GitHub Facts
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-md bg-[#151515] border border-[#292929]">
                    <p className="text-[#999999] text-[11px]">Language</p>
                    <p className="font-medium text-[#F5F5F5] mt-0.5">{report.repository.language || 'Mixed'}</p>
                  </div>
                  <div className="p-2.5 rounded-md bg-[#151515] border border-[#292929]">
                    <p className="text-[#999999] text-[11px]">License</p>
                    <p className="font-medium text-[#F5F5F5] mt-0.5">{report.repository.license || 'None detected'}</p>
                  </div>
                  <div className="p-2.5 rounded-md bg-[#151515] border border-[#292929]">
                    <p className="text-[#999999] text-[11px]">Last Push</p>
                    <p className="font-medium text-[#F5F5F5] mt-0.5">{report.observedFacts.daysSinceLastPush}d ago</p>
                  </div>
                  <div className="p-2.5 rounded-md bg-[#151515] border border-[#292929]">
                    <p className="text-[#999999] text-[11px]">README</p>
                    <p className="font-medium text-[#F5F5F5] mt-0.5">
                      {report.observedFacts.hasReadme
                        ? `Present (${report.observedFacts.readmeLengthChars} chars)`
                        : 'Missing'}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-md bg-[#151515] border border-[#292929]">
                    <p className="text-[#999999] text-[11px]">CONTRIBUTING</p>
                    <p className="font-medium text-[#F5F5F5] mt-0.5">
                      {report.observedFacts.hasContributingGuide ? 'Present' : 'Not detected'}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-md bg-[#151515] border border-[#292929]">
                    <p className="text-[#999999] text-[11px]">Tests / CI</p>
                    <p className="font-medium text-[#F5F5F5] mt-0.5">
                      {report.observedFacts.hasTestsDirectoryOrFiles ? 'Tests Yes' : 'Tests No'} ·{' '}
                      {report.observedFacts.hasCiWorkflows ? 'CI Yes' : 'CI No'}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#999999] mb-1.5">
                    Top-Level Folders &amp; Manifest
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {report.observedFacts.manifestDetected && (
                      <span className="px-2 py-0.5 rounded bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] text-[11px] font-mono">
                        {report.observedFacts.manifestDetected}
                      </span>
                    )}
                    {report.observedFacts.topLevelFolders.slice(0, 12).map((item) => (
                      <span key={item} className="px-2 py-0.5 rounded bg-[#151515] border border-[#292929] text-[#CCCCCC] text-[11px] font-mono">
                        {item}
                      </span>
                    ))}
                  </div>
                </div>

                {report.observedFacts.ciWorkflowFiles.length > 0 && (
                  <p className="text-xs text-[#999999]">
                    <strong className="text-[#CCCCCC]">CI Workflows:</strong> {report.observedFacts.ciWorkflowFiles.join(', ')}
                  </p>
                )}

                {report.observedFacts.topDependencies.length > 0 && (
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#999999] mb-1">
                      Sample Manifest Dependencies
                    </p>
                    <p className="text-xs font-mono text-[#CCCCCC]">
                      {report.observedFacts.topDependencies.slice(0, 18).join(', ')}
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#292929]">
                  <h3 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#999999]" />
                    Estimated Assessments (Transparent Rubric)
                  </h3>
                  <span className="text-xs font-mono text-[#F5F5F5]">
                    {report.estimatedAssessments.transparentRubric.totalPoints}/
                    {report.estimatedAssessments.transparentRubric.maxPoints} pts
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-md bg-[#151515] border border-[#292929]">
                    <p className="text-[#999999] text-[11px]">Complexity</p>
                    <p className="font-medium capitalize text-[#F5F5F5] mt-0.5">{report.estimatedAssessments.complexity}</p>
                  </div>
                  <div className="p-2.5 rounded-md bg-[#151515] border border-[#292929]">
                    <p className="text-[#999999] text-[11px]">Contributor Friendliness</p>
                    <p className="font-medium text-[#F5F5F5] mt-0.5">{report.estimatedAssessments.contributorFriendliness}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  {report.estimatedAssessments.transparentRubric.criteria.map((row) => (
                    <div key={row.label} className="p-2.5 rounded-md bg-[#151515] border border-[#292929] text-xs space-y-1">
                      <div className="flex justify-between font-medium text-[#F5F5F5]">
                        <span>{row.label}</span>
                        <span className="font-mono text-[#CCCCCC]">
                          {row.points}/{row.maxPoints}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#999999]">{row.basis}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-2.5">
                <h4 className="text-xs font-medium uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Strengths
                </h4>
                <ul className="list-disc list-inside text-xs text-[#CCCCCC] space-y-1">
                  {report.estimatedAssessments.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-2.5">
                <h4 className="text-xs font-medium uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Weaknesses &amp; Maintenance Concerns
                </h4>
                <ul className="list-disc list-inside text-xs text-[#CCCCCC] space-y-1">
                  {[
                    ...report.estimatedAssessments.weaknesses,
                    ...report.estimatedAssessments.maintenanceConcerns,
                  ].map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-2.5">
                <h4 className="text-xs font-medium uppercase tracking-wider text-[#F5F5F5] flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#999999]" /> Areas Needing Documentation
                </h4>
                <ul className="list-disc list-inside text-xs text-[#CCCCCC] space-y-1">
                  {report.estimatedAssessments.documentationGaps.length > 0 ? (
                    report.estimatedAssessments.documentationGaps.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))
                  ) : (
                    <li>No obvious documentation gaps detected in root manifests.</li>
                  )}
                </ul>
              </div>

              <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-2.5">
                <h4 className="text-xs font-medium uppercase tracking-wider text-[#F5F5F5] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#999999]" /> Contribution Opportunities
                </h4>
                <div className="space-y-2">
                  {report.estimatedAssessments.contributionOpportunities.map((op, i) => (
                    <div key={i} className="p-2.5 rounded-md bg-[#151515] border border-[#292929] text-xs space-y-0.5">
                      <div className="flex items-center justify-between font-medium text-[#F5F5F5]">
                        <span>{op.title}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[#0B0B0B] border border-[#292929] text-[#CCCCCC] capitalize">
                          {op.difficulty}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#999999]">{op.reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#292929] bg-[#111111] p-4 text-xs flex items-center gap-2 text-[#999999]">
              <ShieldAlert className="w-4 h-4 text-[#CCCCCC] shrink-0" />
              Observed counts and file presence reflect live GitHub repository state at inspection time; scores use the transparent rubric shown above.
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
