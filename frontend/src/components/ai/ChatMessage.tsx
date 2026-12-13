import { useEffect, useState } from 'react';
import { Bot, User } from 'lucide-react';

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  providerLabel?: string;
  isDemo?: boolean;
  animate?: boolean;
}

export function ChatMessage({ message }: { message: ChatMessageItem }) {
  const [displayed, setDisplayed] = useState(message.animate ? '' : message.content);

  useEffect(() => {
    if (!message.animate) {
      setDisplayed(message.content);
      return;
    }
    let idx = 0;
    const step = Math.max(2, Math.ceil(message.content.length / 45));
    const timer = setInterval(() => {
      idx += step;
      setDisplayed(message.content.slice(0, idx));
      if (idx >= message.content.length) clearInterval(timer);
    }, 18);
    return () => clearInterval(timer);
  }, [message.content, message.animate]);

  const isUser = message.role === 'user';

  return (
    <div className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="w-7 h-7 rounded-lg bg-[#6D5DFB]/20 text-[#22D3EE] flex items-center justify-center shrink-0 mt-0.5">
          <Bot className="w-4 h-4" />
        </div>
      )}

      <div
        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
          isUser
            ? 'bg-[#6D5DFB] text-white'
            : 'bg-[#221F44] text-slate-200 border border-purple-500/20'
        }`}
      >
        {!isUser && message.providerLabel && (
          <div className="text-[10px] font-semibold text-[#22D3EE] mb-1">
            {message.providerLabel} {message.isDemo ? '· Demo Mode' : ''}
          </div>
        )}
        {displayed}
      </div>

      {isUser && (
        <div className="w-7 h-7 rounded-lg bg-cyan-500/20 text-[#22D3EE] flex items-center justify-center shrink-0 mt-0.5">
          <User className="w-4 h-4" />
        </div>
      )}
    </div>
  );
}
