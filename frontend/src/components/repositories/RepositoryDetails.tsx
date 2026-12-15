import { ExternalLink, Terminal } from 'lucide-react';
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
        <p className="text-xs text-[#999999] leading-relaxed">
          {repo.description || 'No description provided.'}
        </p>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-3 rounded-lg bg-[#151515] border border-[#292929]">
            <p className="text-base font-mono font-medium text-[#F5F5F5]">{repo.stargazersCount.toLocaleString()}</p>
            <p className="text-[11px] text-[#999999]">Stars</p>
          </div>
          <div className="p-3 rounded-lg bg-[#151515] border border-[#292929]">
            <p className="text-base font-mono font-medium text-[#F5F5F5]">{repo.forksCount.toLocaleString()}</p>
            <p className="text-[11px] text-[#999999]">Forks</p>
          </div>
          <div className="p-3 rounded-lg bg-[#151515] border border-[#292929]">
            <p className="text-base font-mono font-medium text-[#F5F5F5]">{repo.openIssuesCount.toLocaleString()}</p>
            <p className="text-[11px] text-[#999999]">Open Issues</p>
          </div>
        </div>

        {details && (
          <div className="p-4 rounded-lg bg-[#151515] border border-[#292929] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#F5F5F5]">
                Recommendation Match: {details.overallScore}/100 ({details.estimatedComplexity} complexity)
              </span>
            </div>
            <p className="text-xs text-[#CCCCCC] leading-relaxed">{details.explanation}</p>

            <div className="flex flex-wrap gap-1.5 text-xs">
              {details.matchingSkills.map((s) => (
                <span
                  key={`m-${s}`}
                  className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px]"
                >
                  ✓ Matching: {s}
                </span>
              ))}
              {details.missingSkills.map((s) => (
                <span
                  key={`miss-${s}`}
                  className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px]"
                >
                  + Missing: {s}
                </span>
              ))}
            </div>

            {details.supportingEvidence.length > 0 && (
              <div className="text-xs space-y-1 pt-2 border-t border-[#292929]">
                <p className="font-medium uppercase text-[10px] tracking-wider text-[#999999]">
                  Supporting Evidence
                </p>
                <ul className="list-disc list-inside space-y-0.5 text-[#999999]">
                  {details.supportingEvidence.map((ev, i) => (
                    <li key={i}>{ev}</li>
                  ))}
                </ul>
              </div>
            )}

            <p className="text-[11px] text-[#737373]">{details.disclaimer}</p>
          </div>
        )}

        {details?.readiness && <ReadinessPanel readiness={details.readiness} />}

        <div className="flex flex-wrap gap-1.5">
          {repo.topics.map((t) => (
            <span
              key={t}
              className="px-2 py-0.5 rounded-md text-xs bg-[#151515] border border-[#292929] text-[#999999]"
            >
              #{t}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <a href={repo.htmlUrl} target="_blank" rel="noreferrer" className="flex-1">
            <Button variant="secondary" className="w-full" icon={<ExternalLink className="w-3.5 h-3.5" />}>
              Open on GitHub
            </Button>
          </a>
          <Button
            className="flex-1"
            onClick={() => {
              onClose();
              navigate(`/ai-assistant?repo=${encodeURIComponent(repo.fullName)}`);
            }}
            icon={<Terminal className="w-3.5 h-3.5" />}
          >
            Open in AI Workflow
          </Button>
        </div>
      </div>
    </Modal>
  );
}
