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
        <div className="w-6 h-6 rounded-md border border-[#292929] bg-[#151515] text-[#CCCCCC] flex items-center justify-center shrink-0 mt-0.5">
          <Bot className="w-3.5 h-3.5" />
        </div>
      )}

      <div
        className={`max-w-[88%] rounded-lg px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
          isUser
            ? 'bg-[#F5F5F5] text-[#050505]'
            : 'bg-[#151515] text-[#F5F5F5] border border-[#292929]'
        }`}
      >
        {!isUser && message.providerLabel && (
          <div className="text-[10px] font-medium text-[#999999] mb-1">
            {message.providerLabel} {message.isDemo ? '· Sample Mode' : ''}
          </div>
        )}
        {displayed}
      </div>

      {isUser && (
        <div className="w-6 h-6 rounded-md border border-[#292929] bg-[#151515] text-[#CCCCCC] flex items-center justify-center shrink-0 mt-0.5">
          <User className="w-3.5 h-3.5" />
        </div>
      )}
    </div>
  );
}
