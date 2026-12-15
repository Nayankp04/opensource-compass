import React, { useState } from 'react';
import { Bug, FlaskConical, GitPullRequest, Send, Terminal, Wand2 } from 'lucide-react';
import { Button } from '../common/Button';
import { ChatMessage, ChatMessageItem } from './ChatMessage';

export function AIChat({
  messages,
  loading,
  onSendPrompt,
  onExplainCode,
  onSuggestSolution,
  onDebugError,
  onGenerateTests,
  onGeneratePr,
}: {
  messages: ChatMessageItem[];
  loading: boolean;
  onSendPrompt: (prompt: string) => void;
  onExplainCode: () => void;
  onSuggestSolution: () => void;
  onDebugError: (errMsg: string) => void;
  onGenerateTests: () => void;
  onGeneratePr: () => void;
}) {
  const [input, setInput] = useState('');
  const [debugInput, setDebugInput] = useState('');
  const [showDebugBox, setShowDebugBox] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    onSendPrompt(input.trim());
    setInput('');
  };

  return (
    <div className="rounded-lg border border-[#292929] bg-[#111111] flex flex-col h-full p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#292929]">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md border border-[#292929] bg-[#151515] flex items-center justify-center">
            <Terminal className="w-3.5 h-3.5 text-[#F5F5F5]" />
          </div>
          <div>
            <h3 className="text-xs font-medium text-[#F5F5F5]">
              AI Coding Mentor
            </h3>
            <p className="text-[11px] text-[#999999]">
              {loading ? 'Retrieving RAG context & reasoning...' : 'Grounded in indexed repository chunks'}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Action Bar */}
      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" variant="secondary" onClick={onExplainCode} disabled={loading}>
          Explain Code
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={onSuggestSolution}
          disabled={loading}
          icon={<Wand2 className="w-3 h-3" />}
        >
          Suggest Fix
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setShowDebugBox((s) => !s)}
          disabled={loading}
          icon={<Bug className="w-3 h-3" />}
        >
          Debug Error
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={onGenerateTests}
          disabled={loading}
          icon={<FlaskConical className="w-3 h-3" />}
        >
          Generate Tests
        </Button>
        <Button
          size="sm"
          variant="primary"
          onClick={onGeneratePr}
          disabled={loading}
          icon={<GitPullRequest className="w-3 h-3" />}
        >
          Draft PR
        </Button>
      </div>

      {showDebugBox && (
        <div className="p-3 rounded-lg bg-[#0B0B0B] border border-rose-500/40 space-y-2">
          <textarea
            rows={3}
            value={debugInput}
            onChange={(e) => setDebugInput(e.target.value)}
            placeholder="Paste stack trace or error message here..."
            className="w-full bg-transparent text-xs text-[#F5F5F5] placeholder-[#737373] outline-none resize-none"
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => {
                if (!debugInput.trim()) return;
                onDebugError(debugInput.trim());
                setShowDebugBox(false);
              }}
            >
              Analyze Error
            </Button>
          </div>
        </div>
      )}

      {/* Chat Stream */}
      <div className="flex-1 overflow-y-auto space-y-3 min-h-[260px] max-h-[380px] p-2.5 rounded-lg bg-[#080808] border border-[#292929]">
        {messages.map((m) => (
          <ChatMessage key={m.id} message={m} />
        ))}
        {loading && (
          <div className="text-xs text-[#999999] animate-pulse px-2">
            Analyzing repository context...
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 pt-1">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about functions, implementation plan, or tests..."
          className="flex-1 px-3 py-2 rounded-lg bg-[#0B0B0B] border border-[#292929] text-xs text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
        />
        <Button type="submit" size="sm" loading={loading} icon={<Send className="w-3.5 h-3.5" />}>
          Send
        </Button>
      </form>
    </div>
  );
}
