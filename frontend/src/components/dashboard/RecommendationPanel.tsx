import { ArrowRight, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LearningPathItem } from '../../types/contribution';

export function RecommendationPanel({ items }: { items: LearningPathItem[] }) {
  return (
    <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3 h-full">
      <div className="flex items-center justify-between pb-2 border-b border-[#292929]">
        <h3 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#999999]" />
          Recommended Skills
        </h3>
        <Link to="/learning" className="text-xs font-medium text-[#999999] hover:text-[#F5F5F5] flex items-center gap-1">
          Full Roadmap <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="space-y-2.5">
        {items.slice(0, 3).map((item) => (
          <div
            key={item.documentId}
            className="p-3 rounded-lg bg-[#151515] border border-[#292929]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-xs text-[#F5F5F5]">{item.skillName}</span>
              <span className="text-[10px] uppercase font-medium px-2 py-0.5 rounded-md bg-[#0B0B0B] border border-[#292929] text-[#CCCCCC]">
                {item.level}
              </span>
            </div>
            <p className="text-xs text-[#999999] mt-1 line-clamp-2">
              {item.reasonToLearn}
            </p>
          </div>
        ))}
        {items.length === 0 && (
          <p className="text-xs text-[#737373]">
            Open Learning Roadmap to generate skill gap recommendations.
          </p>
        )}
      </div>
    </div>
  );
}
