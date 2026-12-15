import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ExternalLink,
  FileText,
  FolderGit2,
  Search,
  Terminal,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { contributionService } from '../services/contributionService';
import { extractErrorMessage } from '../services/api';
import { useUserContext } from '../context/UserContext';
import { SavedItemStatus } from '../types/contribution';

const SAVED_STATUSES: SavedItemStatus[] = [
  'Bookmarked',
  'Reading',
  'In Progress',
  'Completed',
];

export function SavedItemsPage() {
  const {
    savedRepositories,
    savedIssues,
    savedResources,
    refreshContributions,
  } = useUserContext();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'repos' | 'issues' | 'resources'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});

  const normalizedQ = searchQuery.trim().toLowerCase();

  const filteredRepos = useMemo(() => {
    if (typeFilter !== 'all' && typeFilter !== 'repos') return [];
    return savedRepositories.filter((r) => {
      const st = r.itemStatus || 'Bookmarked';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!normalizedQ) return true;
      return `${r.fullName} ${r.description || ''} ${r.notes || ''} ${r.language || ''}`
        .toLowerCase()
        .includes(normalizedQ);
    });
  }, [savedRepositories, typeFilter, statusFilter, normalizedQ]);

  const filteredIssues = useMemo(() => {
    if (typeFilter !== 'all' && typeFilter !== 'issues') return [];
    return savedIssues.filter((iss) => {
      const st = iss.itemStatus || 'Bookmarked';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!normalizedQ) return true;
      return `${iss.repositoryName} ${iss.issueTitle} ${iss.notes || ''} ${iss.requiredSkills.join(' ')}`
        .toLowerCase()
        .includes(normalizedQ);
    });
  }, [savedIssues, typeFilter, statusFilter, normalizedQ]);

  const filteredResources = useMemo(() => {
    if (typeFilter !== 'all' && typeFilter !== 'resources') return [];
    return savedResources.filter((res) => {
      const st = res.itemStatus || 'Bookmarked';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!normalizedQ) return true;
      return `${res.title} ${res.content} ${res.notes || ''} ${res.repositoryFullName || ''}`
        .toLowerCase()
        .includes(normalizedQ);
    });
  }, [savedResources, typeFilter, statusFilter, normalizedQ]);

  const handleSaveRepoMeta = async (id: string, notes?: string, itemStatus?: SavedItemStatus) => {
    try {
      await contributionService.updateSavedRepository(id, { notes, itemStatus });
      await refreshContributions();
      toast.success('Updated saved repository');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleSaveIssueMeta = async (id: string, notes?: string, itemStatus?: SavedItemStatus) => {
    try {
      await contributionService.updateSavedIssue(id, { notes, itemStatus });
      await refreshContributions();
      toast.success('Updated saved issue');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleSaveResourceMeta = async (id: string, notes?: string, itemStatus?: SavedItemStatus) => {
    try {
      await contributionService.updateSavedResource(id, { notes, itemStatus });
      await refreshContributions();
      toast.success('Updated saved resource');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <DashboardLayout
      title="Saved Collection"
      subtitle="Personal Firestore-backed collection of repositories, issues, learning resources, and AI implementation plans."
    >
      <div className="space-y-5">
        <div className="rounded-lg border border-[#292929] bg-[#111111] p-4 flex flex-wrap items-center gap-2.5">
          <div className="flex-1 min-w-[220px] relative">
            <Search className="w-3.5 h-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved repositories, issues, plans, or notes..."
              className="w-full pl-8 pr-3 py-2 text-xs rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
            className="px-3 py-2 text-xs rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] outline-none"
          >
            <option value="all">All Types</option>
            <option value="repos">Repositories ({savedRepositories.length})</option>
            <option value="issues">Issues ({savedIssues.length})</option>
            <option value="resources">Resources &amp; Plans ({savedResources.length})</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] outline-none"
          >
            <option value="all">All Statuses</option>
            {SAVED_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {(typeFilter === 'all' || typeFilter === 'repos') && (
          <section className="space-y-3">
            <h2 className="text-sm font-medium text-[#F5F5F5] flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-[#999999]" />
              Saved Repositories ({filteredRepos.length})
            </h2>

            {filteredRepos.length === 0 ? (
              <div className="rounded-lg border border-[#292929] bg-[#111111] p-6 text-xs text-[#999999]">
                No saved repositories matched. Bookmark repositories in Explore Repositories.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredRepos.map((repo) => (
                  <div
                    key={repo.documentId}
                    className="rounded-lg border border-[#292929] bg-[#151515] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <a
                          href={repo.repositoryUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-xs text-[#F5F5F5] hover:underline flex items-center gap-1"
                        >
                          {repo.fullName}
                          <ExternalLink className="w-3 h-3 text-[#999999]" />
                        </a>
                        <p className="text-xs text-[#999999] mt-1 line-clamp-2">
                          {repo.description || 'Bookmarked repository'}
                        </p>
                      </div>

                      <button
                        onClick={async () => {
                          try {
                            await contributionService.removeSavedRepository(repo.documentId);
                            await refreshContributions();
                            toast.success('Removed saved repository');
                          } catch (err) {
                            toast.error(extractErrorMessage(err));
                          }
                        }}
                        className="p-1.5 rounded-md text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        aria-label="Remove saved repository"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <select
                        value={repo.itemStatus || 'Bookmarked'}
                        onChange={(e) =>
                          void handleSaveRepoMeta(repo.documentId, undefined, e.target.value as SavedItemStatus)
                        }
                        className="px-2.5 py-1 rounded-md text-xs bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] outline-none"
                      >
                        {SAVED_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <Link
                        to={`/issues?repo=${encodeURIComponent(repo.fullName)}`}
                        className="text-xs text-[#CCCCCC] hover:text-[#F5F5F5] hover:underline"
                      >
                        Find Issues
                      </Link>
                      <Link
                        to={`/ai-assistant?mode=understand-repo&repo=${encodeURIComponent(repo.fullName)}`}
                        className="text-xs text-[#F5F5F5] hover:underline"
                      >
                        AI Understand
                      </Link>
                    </div>

                    <div className="flex gap-2">
                      <input
                        value={notesDraft[repo.documentId] ?? repo.notes ?? ''}
                        onChange={(e) =>
                          setNotesDraft((prev) => ({ ...prev, [repo.documentId]: e.target.value }))
                        }
                        placeholder="Add personal notes..."
                        className="flex-1 px-3 py-1.5 rounded-lg text-xs bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          void handleSaveRepoMeta(
                            repo.documentId,
                            notesDraft[repo.documentId] ?? repo.notes ?? ''
                          )
                        }
                      >
                        Save Note
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {(typeFilter === 'all' || typeFilter === 'issues') && (
          <section className="space-y-3">
            <h2 className="text-sm font-medium text-[#F5F5F5] flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-[#999999]" />
              Saved Issues ({filteredIssues.length})
            </h2>

            {filteredIssues.length === 0 ? (
              <div className="rounded-lg border border-[#292929] bg-[#111111] p-6 text-xs text-[#999999]">
                No saved issues matched. Bookmark issues from Find Issues to organize them here.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredIssues.map((issue) => (
                  <div
                    key={issue.documentId}
                    className="rounded-lg border border-[#292929] bg-[#151515] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-mono text-[#999999]">
                          {issue.repositoryName} #{issue.issueNumber}
                        </p>
                        <a
                          href={issue.issueUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-xs text-[#F5F5F5] hover:underline flex items-center gap-1 mt-0.5"
                        >
                          {issue.issueTitle}
                          <ExternalLink className="w-3 h-3 shrink-0 text-[#999999]" />
                        </a>
                      </div>
                      <button
                        onClick={async () => {
                          try {
                            await contributionService.removeSavedIssue(issue.documentId);
                            await refreshContributions();
                            toast.success('Removed saved issue');
                          } catch (err) {
                            toast.error(extractErrorMessage(err));
                          }
                        }}
                        className="p-1.5 rounded-md text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        aria-label="Remove saved issue"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <select
                        value={issue.itemStatus || 'Bookmarked'}
                        onChange={(e) =>
                          void handleSaveIssueMeta(issue.documentId, undefined, e.target.value as SavedItemStatus)
                        }
                        className="px-2.5 py-1 rounded-md text-xs bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] outline-none"
                      >
                        {SAVED_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <Link
                        to={`/ai-assistant?repo=${encodeURIComponent(issue.repositoryName)}&issue=${issue.issueNumber}`}
                        className="inline-flex items-center gap-1 text-xs text-[#F5F5F5] hover:underline"
                      >
                        <Terminal className="w-3.5 h-3.5 text-[#999999]" /> Solve in AI
                      </Link>
                    </div>

                    <div className="flex gap-2">
                      <input
                        value={notesDraft[issue.documentId] ?? issue.notes ?? ''}
                        onChange={(e) =>
                          setNotesDraft((prev) => ({ ...prev, [issue.documentId]: e.target.value }))
                        }
                        placeholder="Add personal notes..."
                        className="flex-1 px-3 py-1.5 rounded-lg text-xs bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          void handleSaveIssueMeta(
                            issue.documentId,
                            notesDraft[issue.documentId] ?? issue.notes ?? ''
                          )
                        }
                      >
                        Save Note
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {(typeFilter === 'all' || typeFilter === 'resources') && (
          <section className="space-y-3">
            <h2 className="text-sm font-medium text-[#F5F5F5] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#999999]" />
              Saved Learning Resources &amp; AI Implementation Plans ({filteredResources.length})
            </h2>

            {filteredResources.length === 0 ? (
              <div className="rounded-lg border border-[#292929] bg-[#111111] p-6 text-xs text-[#999999]">
                Save stages from Learning Roadmap or implementation plans from AI Workflow to review them here.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredResources.map((res) => (
                  <div key={res.documentId} className="rounded-lg border border-[#292929] bg-[#151515] p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase px-2 py-0.5 rounded bg-[#0B0B0B] border border-[#292929] text-[#CCCCCC]">
                          <BookOpen className="w-3 h-3 text-[#999999]" />
                          {res.kind === 'implementation-plan' ? 'AI Implementation Plan' : 'Learning Resource'}
                        </span>
                        <h3 className="font-medium text-xs text-[#F5F5F5] mt-1.5">{res.title}</h3>
                      </div>
                      <button
                        onClick={async () => {
                          try {
                            await contributionService.removeSavedResource(res.documentId);
                            await refreshContributions();
                            toast.success('Removed saved item');
                          } catch (err) {
                            toast.error(extractErrorMessage(err));
                          }
                        }}
                        className="p-1.5 rounded-md text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        aria-label="Remove saved resource"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p className="text-xs whitespace-pre-wrap text-[#999999] line-clamp-4">
                      {res.content}
                    </p>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <select
                        value={res.itemStatus || 'Bookmarked'}
                        onChange={(e) =>
                          void handleSaveResourceMeta(res.documentId, undefined, e.target.value as SavedItemStatus)
                        }
                        className="px-2.5 py-1 rounded-md text-xs bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] outline-none"
                      >
                        {SAVED_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      {res.url && (
                        <a
                          href={res.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-[#CCCCCC] hover:text-[#F5F5F5] hover:underline flex items-center gap-1"
                        >
                          Open Link <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <input
                        value={notesDraft[res.documentId] ?? res.notes ?? ''}
                        onChange={(e) =>
                          setNotesDraft((prev) => ({ ...prev, [res.documentId]: e.target.value }))
                        }
                        placeholder="Add personal notes..."
                        className="flex-1 px-3 py-1.5 rounded-lg text-xs bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          void handleSaveResourceMeta(
                            res.documentId,
                            notesDraft[res.documentId] ?? res.notes ?? ''
                          )
                        }
                      >
                        Save Note
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
