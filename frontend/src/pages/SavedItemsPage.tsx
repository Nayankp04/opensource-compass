import { ExternalLink, Play, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { useUserContext } from '../context/UserContext';
import { contributionService } from '../services/contributionService';
import { extractErrorMessage } from '../services/api';

export function SavedItemsPage() {
  const { savedRepositories, savedIssues, refreshContributions } = useUserContext();
  const navigate = useNavigate();

  return (
    <DashboardLayout
      title="Saved Repositories & Issues"
      subtitle="Bookmarked GitHub repositories and issues ready for your next contribution sprint."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="space-y-3">
          <h2 className="text-base font-extrabold">
            Saved Repositories ({savedRepositories.length})
          </h2>

          {savedRepositories.length === 0 ? (
            <div className="glass-card rounded-3xl p-6 text-sm text-[#64748B]">
              No saved repositories yet. Bookmark repositories from Explore Repositories.
            </div>
          ) : (
            savedRepositories.map((repo) => {
              const [owner, name] = repo.fullName.split('/');
              return (
                <div
                  key={repo.documentId}
                  className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3
                        onClick={() =>
                          navigate(`/repositories/${encodeURIComponent(`${owner}__${name}`)}`)
                        }
                        className="font-bold text-sm hover:text-[#6D28D9] dark:hover:text-[#22D3EE] cursor-pointer"
                      >
                        {repo.fullName}
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                        {repo.description || 'Saved GitHub repository'}
                      </p>
                    </div>
                    <button
                      onClick={async () => {
                        await contributionService.removeSavedRepository(repo.documentId);
                        await refreshContributions();
                        toast.success('Removed saved repository');
                      }}
                      className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                      aria-label="Remove saved repository"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      size="sm"
                      onClick={() =>
                        navigate(`/repositories/${encodeURIComponent(`${owner}__${name}`)}`)
                      }
                    >
                      View Repository
                    </Button>
                    <a href={repo.repositoryUrl} target="_blank" rel="noreferrer">
                      <Button size="sm" variant="secondary" icon={<ExternalLink className="w-3.5 h-3.5" />}>
                        GitHub
                      </Button>
                    </a>
                  </div>
                </div>
              );
            })
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-extrabold">Saved Issues ({savedIssues.length})</h2>

          {savedIssues.length === 0 ? (
            <div className="glass-card rounded-3xl p-6 text-sm text-[#64748B]">
              No bookmarked issues yet. Bookmark issues from Find Issues.
            </div>
          ) : (
            savedIssues.map((issue) => {
              const [owner, name] = issue.repositoryName.split('/');
              return (
                <div
                  key={issue.documentId}
                  className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#6D28D9] dark:text-[#22D3EE]">
                        {issue.repositoryName} #{issue.issueNumber} · {issue.matchScore}% match
                      </p>
                      <h3
                        onClick={() =>
                          navigate(
                            `/issues/${encodeURIComponent(`${owner}__${name}__${issue.issueNumber}`)}`
                          )
                        }
                        className="font-bold text-sm mt-0.5 hover:text-[#6D28D9] dark:hover:text-[#22D3EE] cursor-pointer"
                      >
                        {issue.issueTitle}
                      </h3>
                    </div>
                    <button
                      onClick={async () => {
                        await contributionService.removeSavedIssue(issue.documentId);
                        await refreshContributions();
                        toast.success('Removed saved issue');
                      }}
                      className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                      aria-label="Remove saved issue"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        navigate(
                          `/issues/${encodeURIComponent(`${owner}__${name}__${issue.issueNumber}`)}`
                        )
                      }
                    >
                      View Issue
                    </Button>
                    <Button
                      size="sm"
                      icon={<Play className="w-3.5 h-3.5" />}
                      onClick={async () => {
                        try {
                          await contributionService.createContribution({
                            repositoryName: issue.repositoryName,
                            issueNumber: issue.issueNumber,
                            issueTitle: issue.issueTitle,
                            issueUrl: issue.issueUrl,
                            status: 'In Progress',
                            notes: 'Started from Saved Items',
                          });
                          await refreshContributions();
                          toast.success('Moved to My Contributions as In Progress!');
                          navigate('/contributions');
                        } catch (err) {
                          toast.error(extractErrorMessage(err));
                        }
                      }}
                    >
                      Start Contributing
                    </Button>
                    <a href={issue.issueUrl} target="_blank" rel="noreferrer">
                      <Button size="sm" variant="ghost" aria-label="Open on GitHub">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Button>
                    </a>
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
