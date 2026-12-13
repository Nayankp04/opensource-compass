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
    <div className="rounded-2xl bg-[#17152D] border border-purple-500/25 flex flex-col h-full overflow-hidden">
      {/* Header tabs */}
      <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'original', label: 'Original Source' },
            { id: 'suggested', label: 'AI Suggested' },
            { id: 'approved', label: 'Developer Approved' },
            { id: 'compare', label: 'Compare' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                activeTab === tab.id
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-slate-300 hover:bg-white/10'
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
              variant="cyan"
              onClick={onApproveSuggestion}
              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
            >
              Approve Suggestion
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            onClick={handleCopy}
            icon={copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          >
            {copied ? 'Copied' : 'Copy Code'}
          </Button>
        </div>
      </div>

      <div className="px-4 py-1.5 bg-[#11132B] text-[11px] text-slate-400 border-b border-white/5 flex items-center justify-between">
        <span>File: {filePath || 'scratch.ts'}</span>
        <span>Manual review required before pushing to GitHub</span>
      </div>

      {activeTab === 'compare' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 flex-1 min-h-[380px] divide-y md:divide-y-0 md:divide-x divide-white/10">
          <div className="p-3 overflow-auto">
            <p className="text-[11px] font-bold text-slate-400 mb-2 flex items-center gap-1">
              <GitCompare className="w-3.5 h-3.5" /> Original Source
            </p>
            <pre className="text-xs text-slate-200 whitespace-pre-wrap">{originalCode || '// Empty'}</pre>
          </div>
          <div className="p-3 overflow-auto bg-purple-950/20">
            <p className="text-[11px] font-bold text-[#22D3EE] mb-2">AI Suggested Changes</p>
            <pre className="text-xs text-cyan-100 whitespace-pre-wrap">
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
          placeholder="// Select a file from the left explorer or paste code here..."
          className="code-font flex-1 w-full min-h-[380px] bg-[#11132B] text-slate-100 p-4 text-xs leading-relaxed outline-none resize-none"
        />
      )}
    </div>
  );
}
