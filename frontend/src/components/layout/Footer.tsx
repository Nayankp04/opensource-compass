import { Compass, Github } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="bg-[#17152D] text-slate-300 border-t border-purple-500/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#262348] flex items-center justify-center">
              <Compass className="w-5 h-5 text-[#22D3EE]" />
            </div>
            <span className="font-bold text-lg text-white">OpenSource Compass</span>
          </div>
          <p className="text-sm text-[#CBD5E1] max-w-md">
            AI-powered personalized open-source discovery, explainable issue compatibility matching,
            repository-aware RAG context, and guided contribution workspace.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-purple-300 mb-3">
            Platform
          </h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/discover" className="hover:text-[#22D3EE] transition">
                Discover Repositories
              </Link>
            </li>
            <li>
              <Link to="/issues" className="hover:text-[#22D3EE] transition">
                Smart Issue Finder
              </Link>
            </li>
            <li>
              <Link to="/ai-assistant" className="hover:text-[#22D3EE] transition">
                AI Coding Assistant
              </Link>
            </li>
            <li>
              <Link to="/learning" className="hover:text-[#22D3EE] transition">
                Learning Path
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-purple-300 mb-3">
            Architecture
          </h4>
          <ul className="space-y-2 text-sm text-slate-300">
            <li>Mandatory GitHub OAuth &amp; API</li>
            <li>GroqCloud Multi-Stack Reasoning</li>
            <li>Selective Repository-Aware RAG</li>
            <li className="flex items-center gap-1.5 pt-1 text-slate-200">
              <Github className="w-4 h-4 text-[#A78BFA]" aria-hidden="true" /> Universal Language Support
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-5 px-4 text-center text-xs text-slate-300">
        OpenSource Compass &copy; {new Date().getFullYear()} — Personalized GitHub &amp; GroqCloud Contribution Assistant.
        Compatibility scores are evidence-grounded estimates; always verify tests before submitting PRs.
      </div>
    </footer>
  );
}
