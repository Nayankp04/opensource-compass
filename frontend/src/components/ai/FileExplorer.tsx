import { FileCode2, FolderGit2, RefreshCw } from 'lucide-react';
import { Button } from '../common/Button';

export function FileExplorer({
  repositoryFullName,
  files,
  selectedPath,
  onSelectFile,
  onIndexRepository,
  indexing,
  indexSummary,
}: {
  repositoryFullName: string;
  files: string[];
  selectedPath: string;
  onSelectFile: (path: string) => void;
  onIndexRepository: () => void;
  indexing: boolean;
  indexSummary?: string;
}) {
  return (
    <div className="glass-card gradient-border-subtle rounded-3xl p-4 flex flex-col space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FolderGit2 className="w-4 h-4 text-[#6D28D9] dark:text-[#22D3EE] shrink-0" />
          <span className="text-xs font-bold truncate">
            {repositoryFullName || 'Select a Repository'}
          </span>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={onIndexRepository}
          loading={indexing}
          icon={<RefreshCw className="w-3.5 h-3.5" />}
        >
          Index RAG
        </Button>
      </div>

      {indexSummary && (
        <div className="p-2.5 rounded-2xl reading-surface text-[11px] text-[#64748B] dark:text-slate-300">
          {indexSummary}
        </div>
      )}

      <div className="flex-1 overflow-y-auto space-y-1 max-h-[380px] pr-1">
        {files.length > 0 ? (
          files.map((filePath) => (
            <button
              key={filePath}
              onClick={() => onSelectFile(filePath)}
              className={`w-full text-left px-2.5 py-2 rounded-xl text-xs flex items-center gap-2 transition cursor-pointer ${
                selectedPath === filePath
                  ? 'bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white font-semibold shadow-sm'
                  : 'text-[#17152D] dark:text-slate-300 hover:bg-purple-100/70 dark:hover:bg-white/10'
              }`}
            >
              <FileCode2
                className={`w-3.5 h-3.5 shrink-0 ${
                  selectedPath === filePath ? 'text-[#22D3EE]' : 'text-[#8B5CF6]'
                }`}
              />
              <span className="truncate">{filePath}</span>
            </button>
          ))
        ) : (
          <p className="text-xs text-[#64748B] dark:text-slate-400 p-2">
            Enter a GitHub repository (e.g. <code>octocat/Hello-World</code> or{' '}
            <code>expressjs/express</code>) and click <strong>Index RAG</strong> to load files.
          </p>
        )}
      </div>
    </div>
  );
}
