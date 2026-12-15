import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="bg-[#050505] text-[#999999] border-t border-[#292929]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-[#F5F5F5]" />
          <span className="font-medium text-[#F5F5F5]">OpenSource Compass</span>
          <span className="text-[#666666]">· Minimalist GitHub Contribution Workflow</span>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <Link to="/repositories" className="hover:text-[#F5F5F5] transition-colors">
            Repositories
          </Link>
          <Link to="/issues" className="hover:text-[#F5F5F5] transition-colors">
            Issues
          </Link>
          <Link to="/ai-assistant" className="hover:text-[#F5F5F5] transition-colors">
            AI Workflow
          </Link>
          <Link to="/testing-lab" className="hover:text-[#F5F5F5] transition-colors">
            Testing Lab
          </Link>
        </div>
      </div>
    </footer>
  );
}
