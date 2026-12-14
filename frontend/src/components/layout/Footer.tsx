import { Compass, Github } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="relative z-10 bg-[#0D0805]/95 text-[#C7B9AC] border-t border-[#F4EFE8]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#F4EFE8]/10 border border-[#F4EFE8]/15 flex items-center justify-center">
              <Compass className="w-5 h-5 text-[#FFB347]" />
            </div>
            <span className="font-display font-bold text-base text-[#F4EFE8]">
              OpenSource <span className="text-[#FFB347]">Compass</span>
            </span>
          </div>
          <p className="text-sm text-[#B8ABA0] max-w-md leading-relaxed">
            AI-powered personalized open-source discovery, explainable issue compatibility matching,
            repository-aware RAG context, and guided contribution mentoring.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D9BC85] mb-3">
            Platform
          </h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/discover" className="hover:text-[#FFB347] transition">
                Discover Repositories
              </Link>
            </li>
            <li>
              <Link to="/issues" className="hover:text-[#FFB347] transition">
                Smart Issue Finder
              </Link>
            </li>
            <li>
              <Link to="/ai-assistant" className="hover:text-[#FFB347] transition">
                AI Coding Assistant
              </Link>
            </li>
            <li>
              <Link to="/testing-lab" className="hover:text-[#FFB347] transition">
                Testing &amp; Evaluation Lab
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D9BC85] mb-3">
            Architecture
          </h4>
          <ul className="space-y-2 text-sm text-[#B8ABA0]">
            <li>Isolated Per-User GitHub OAuth</li>
            <li>GroqCloud Multi-Stack Reasoning</li>
            <li>Grounded Repository-Aware RAG</li>
            <li className="flex items-center gap-1.5 pt-1 text-[#F4EFE8]">
              <Github className="w-4 h-4 text-[#FFB347]" aria-hidden="true" /> Universal Language Support
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#F4EFE8]/10 py-5 px-4 text-center text-xs text-[#9C8E82]">
        OpenSource Compass &copy; {new Date().getFullYear()} — Personalized GitHub &amp; GroqCloud Contribution Agent.
        Compatibility scores are evidence-grounded estimates; always verify tests before opening PRs.
      </div>
    </footer>
  );
}
