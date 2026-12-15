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
    <div className="rounded-lg border border-[#292929] bg-[#111111] p-3.5 flex flex-col space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#292929]">
        <div className="flex items-center gap-2 min-w-0">
          <FolderGit2 className="w-4 h-4 text-[#CCCCCC] shrink-0" />
          <span className="text-xs font-medium text-[#F5F5F5] truncate">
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
        <div className="p-2.5 rounded-md bg-[#151515] border border-[#292929] text-[11px] text-[#999999]">
          {indexSummary}
        </div>
      )}

      <div className="flex-1 overflow-y-auto space-y-1 max-h-[360px] pr-1">
        {files.length > 0 ? (
          files.map((filePath) => (
            <button
              key={filePath}
              onClick={() => onSelectFile(filePath)}
              className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center gap-2 transition cursor-pointer ${
                selectedPath === filePath
                  ? 'bg-[#262626] text-[#F5F5F5] font-medium border border-[#3A3A3A]'
                  : 'text-[#999999] hover:text-[#F5F5F5] hover:bg-[#151515]'
              }`}
            >
              <FileCode2
                className={`w-3.5 h-3.5 shrink-0 ${
                  selectedPath === filePath ? 'text-[#F5F5F5]' : 'text-[#737373]'
                }`}
              />
              <span className="truncate font-mono text-[11px]">{filePath}</span>
            </button>
          ))
        ) : (
          <p className="text-xs text-[#999999] p-2">
            Enter a GitHub repository (e.g. <code className="text-[#CCCCCC]">octocat/Hello-World</code>) and click <strong>Index RAG</strong> to load files.
          </p>
        )}
      </div>
    </div>
  );
}
