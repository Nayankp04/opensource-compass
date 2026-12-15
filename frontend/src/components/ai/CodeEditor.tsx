import { useState } from 'react';
import { Check, CheckCircle2, Copy, GitCompare } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../common/Button';

export function CodeEditor({
  filePath,
  originalCode,
  suggestedCode,
  approvedCode,
  onChangeOriginal,
  onApproveSuggestion,
}: {
  filePath: string;
  originalCode: string;
  suggestedCode: string;
  approvedCode: string;
  onChangeOriginal: (val: string) => void;
  onApproveSuggestion: () => void;
}) {
  const [activeTab, setActiveTab] = useState<'original' | 'suggested' | 'approved' | 'compare'>('original');
  const [copied, setCopied] = useState(false);

  const activeText =
    activeTab === 'suggested'
      ? suggestedCode
      : activeTab === 'approved'
        ? approvedCode
        : originalCode;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeText || '');
    setCopied(true);
    toast.success('Copied code to clipboard');
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="rounded-lg bg-[#111111] border border-[#292929] flex flex-col h-full overflow-hidden">
      {/* Header tabs */}
      <div className="px-3.5 py-2.5 border-b border-[#292929] bg-[#151515] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'original', label: 'Original' },
            { id: 'suggested', label: 'AI Suggested' },
            { id: 'approved', label: 'Approved' },
            { id: 'compare', label: 'Compare' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#F5F5F5] text-[#050505]'
                  : 'text-[#999999] hover:text-[#F5F5F5] hover:bg-[#1C1C1C]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {suggestedCode && (
            <Button
              size="sm"
              variant="primary"
              onClick={onApproveSuggestion}
              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
            >
              Approve
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            onClick={handleCopy}
            icon={copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
      </div>

      <div className="px-3.5 py-1.5 bg-[#0B0B0B] text-[11px] text-[#999999] border-b border-[#292929] flex items-center justify-between">
        <span className="font-mono">File: {filePath || 'scratch.ts'}</span>
        <span>Review changes before pushing</span>
      </div>

      {activeTab === 'compare' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 flex-1 min-h-[340px] divide-y md:divide-y-0 md:divide-x divide-[#292929]">
          <div className="p-3 overflow-auto bg-[#080808]">
            <p className="text-[11px] font-medium text-[#999999] mb-2 flex items-center gap-1">
              <GitCompare className="w-3.5 h-3.5" /> Original Source
            </p>
            <pre className="text-xs font-mono text-[#CCCCCC] whitespace-pre-wrap">{originalCode || '// Empty'}</pre>
          </div>
          <div className="p-3 overflow-auto bg-[#0B0B0B]">
            <p className="text-[11px] font-medium text-[#F5F5F5] mb-2">AI Suggested Changes</p>
            <pre className="text-xs font-mono text-[#F5F5F5] whitespace-pre-wrap">
              {suggestedCode || '// Run "Suggest Code" in the AI panel to preview changes.'}
            </pre>
          </div>
        </div>
      ) : (
        <textarea
          value={activeText}
          onChange={(e) => {
            if (activeTab === 'original') onChangeOriginal(e.target.value);
          }}
          readOnly={activeTab !== 'original'}
          spellCheck={false}
          placeholder="// Select a file or paste code here..."
          className="code-font flex-1 w-full min-h-[340px] bg-[#080808] text-[#F5F5F5] p-3.5 text-xs leading-relaxed outline-none resize-none"
        />
      )}
    </div>
  );
}
