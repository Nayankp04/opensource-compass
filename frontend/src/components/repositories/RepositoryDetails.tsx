import { ExternalLink, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GitHubRepositorySummary } from '../../types/repository';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { ReadinessPanel } from '../common/ReadinessPanel';

export function RepositoryDetails({
  repo,
  onClose,
}: {
  repo: GitHubRepositorySummary | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  if (!repo) return null;
  const details = repo.recommendationDetails;

  return (
    <Modal
      open={Boolean(repo)}
      onClose={onClose}
      title={repo.fullName}
      subtitle={`Default branch: ${repo.defaultBranch} · ${repo.license || 'Open Source'}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <p className="text-sm text-[#64748B] dark:text-slate-300">
          {repo.description || 'No description provided.'}
        </p>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-3 rounded-xl bg-purple-50 dark:bg-white/5">
            <p className="text-lg font-bold">{repo.stargazersCount.toLocaleString()}</p>
            <p className="text-[11px] text-[#64748B]">Stars</p>
          </div>
          <div className="p-3 rounded-xl bg-purple-50 dark:bg-white/5">
            <p className="text-lg font-bold">{repo.forksCount.toLocaleString()}</p>
            <p className="text-[11px] text-[#64748B]">Forks</p>
          </div>
          <div className="p-3 rounded-xl bg-purple-50 dark:bg-white/5">
            <p className="text-lg font-bold">{repo.openIssuesCount.toLocaleString()}</p>
            <p className="text-[11px] text-[#64748B]">Open Issues</p>
          </div>
        </div>

        {details && (
          <div className="p-4 rounded-2xl bg-purple-50/70 dark:bg-white/5 border border-purple-200/70 dark:border-purple-500/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold">
                Recommendation Match: {details.overallScore}/100 ({details.estimatedComplexity} complexity)
              </span>
            </div>
            <p className="text-xs text-[#17152D] dark:text-slate-200">{details.explanation}</p>

            <div className="flex flex-wrap gap-1.5 text-xs">
              {details.matchingSkills.map((s) => (
                <span
                  key={`m-${s}`}
                  className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold"
                >
                  ✓ Matching: {s}
                </span>
              ))}
              {details.missingSkills.map((s) => (
                <span
                  key={`miss-${s}`}
                  className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold"
                >
                  + Missing: {s}
                </span>
              ))}
            </div>

            {details.supportingEvidence.length > 0 && (
              <div className="text-xs space-y-1">
                <p className="font-bold uppercase text-[11px] text-[#64748B]">
                  Supporting Evidence
                </p>
                <ul className="list-disc list-inside space-y-0.5 text-[#64748B] dark:text-slate-300">
                  {details.supportingEvidence.map((ev, i) => (
                    <li key={i}>{ev}</li>
                  ))}
                </ul>
              </div>
            )}

            <p className="text-[11px] text-[#64748B]">{details.disclaimer}</p>
          </div>
        )}

        {details?.readiness && <ReadinessPanel readiness={details.readiness} />}

        <div className="flex flex-wrap gap-1.5">
          {repo.topics.map((t) => (
            <span
              key={t}
              className="px-2.5 py-1 rounded-full text-xs bg-purple-100 dark:bg-white/10 text-[#6D5DFB] dark:text-purple-300"
            >
              #{t}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <a href={repo.htmlUrl} target="_blank" rel="noreferrer" className="flex-1">
            <Button variant="secondary" className="w-full" icon={<ExternalLink className="w-4 h-4" />}>
              Open on GitHub
            </Button>
          </a>
          <Button
            className="flex-1"
            onClick={() => {
              onClose();
              navigate(`/ai-assistant?repo=${encodeURIComponent(repo.fullName)}`);
            }}
            icon={<Sparkles className="w-4 h-4" />}
          >
            Index in AI Workspace
          </Button>
        </div>
      </div>
    </Modal>
  );
}
