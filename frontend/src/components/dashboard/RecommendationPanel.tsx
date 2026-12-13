import { ArrowRight, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LearningPathItem } from '../../types/contribution';

export function RecommendationPanel({ items }: { items: LearningPathItem[] }) {
  return (
    <div className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-3 h-full">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#22D3EE]" />
          Recommended Skills
        </h3>
        <Link to="/learning" className="text-xs font-semibold text-[#6D28D9] dark:text-[#22D3EE] hover:underline flex items-center gap-1">
          Full Roadmap <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="space-y-2.5">
        {items.slice(0, 3).map((item) => (
          <div
            key={item.documentId}
            className="p-3 rounded-2xl reading-surface"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-sm">{item.skillName}</span>
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#8B5CF6]/15 text-[#6D28D9] dark:text-purple-300">
                {item.level}
              </span>
            </div>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1 line-clamp-2">
              {item.reasonToLearn}
            </p>
          </div>
        ))}
        {items.length === 0 && (
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Open Learning Roadmap to generate skill gap recommendations.
          </p>
        )}
      </div>
    </div>
  );
}
