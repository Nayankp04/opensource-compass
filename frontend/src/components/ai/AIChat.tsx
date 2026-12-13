import React, { useState } from 'react';
import { Bug, FlaskConical, GitPullRequest, Send, Sparkles, Wand2 } from 'lucide-react';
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
    <div className="glass-card gradient-border-subtle rounded-3xl flex flex-col h-full p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {/* Animated AI Assistant Visual */}
          <div className="relative w-8 h-8 rounded-xl bg-gradient-to-br from-[#8B5CF6] via-[#6D28D9] to-[#22D3EE] flex items-center justify-center shadow-md shadow-[#8B5CF6]/30">
            <span
              className={`absolute inset-0 rounded-xl bg-[#22D3EE]/35 blur-sm ${
                loading ? 'animate-ping' : 'animate-pulse-glow'
              }`}
            />
            <Sparkles className="w-4 h-4 text-white relative z-10" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#17152D] dark:text-white">
              AI Coding Mentor
            </h3>
            <p className="text-[10px] text-[#64748B] dark:text-slate-400">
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
          variant="cyan"
          onClick={onGeneratePr}
          disabled={loading}
          icon={<GitPullRequest className="w-3 h-3" />}
        >
          Draft PR
        </Button>
      </div>

      {showDebugBox && (
        <div className="p-3 rounded-2xl reading-surface border-rose-400/50 space-y-2">
          <textarea
            rows={3}
            value={debugInput}
            onChange={(e) => setDebugInput(e.target.value)}
            placeholder="Paste stack trace or error message here..."
            className="w-full bg-transparent text-xs outline-none resize-none"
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

      {/* Clean Readable Chat History Stream */}
      <div className="flex-1 overflow-y-auto space-y-3 min-h-[280px] max-h-[400px] p-2.5 rounded-2xl bg-[#17152D] border border-purple-500/20">
        {messages.map((m) => (
          <ChatMessage key={m.id} message={m} />
        ))}
        {loading && (
          <div className="text-xs text-[#22D3EE] animate-pulse px-2">
            Analyzing repository context...
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 pt-1">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about functions, implementation plan, or tests..."
          className="flex-1 px-3 py-2 rounded-xl reading-surface text-xs outline-none focus:border-[#8B5CF6]"
        />
        <Button type="submit" size="sm" loading={loading} icon={<Send className="w-3.5 h-3.5" />}>
          Send
        </Button>
      </form>
    </div>
  );
}
