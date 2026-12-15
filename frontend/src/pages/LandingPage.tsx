import { ArrowRight, Code2, Cpu, Database, FolderGit2, GitPullRequest, Github, Search, Terminal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Footer } from '../components/layout/Footer';
import { Navbar } from '../components/layout/Navbar';
import { useAuth } from '../hooks/useAuth';

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-[#050505] text-[#F5F5F5]">
      <Navbar />

      <main className="flex-1 bg-dot-grid">
        {/* Top Workflow Studio Hero */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 space-y-10">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#151515] border border-[#292929] text-[11px] text-[#999999]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Open-Source Contribution Workflow Studio
            </div>
            <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-[#F5F5F5] leading-tight">
              Discover repositories, match real issues, and ship verified pull requests.
            </h1>
            <p className="text-sm text-[#999999] leading-relaxed">
              Analyze your GitHub stack, evaluate repository health, inspect code through RAG, and get step-by-step contribution guidance backed by free-tier multi-provider AI routing.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={user ? '/ai-assistant' : '/login'}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#F5F5F5] text-[#050505] hover:bg-white text-xs font-medium transition-colors"
              >
                <Github className="w-3.5 h-3.5" />
                {user ? 'Open AI Workflow' : 'Continue with GitHub'}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/repositories"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#151515] text-[#F5F5F5] border border-[#292929] hover:border-[#404040] text-xs font-medium transition-colors"
              >
                Explore Repositories
              </Link>
              <Link
                to="/issues"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-[#999999] hover:text-[#F5F5F5] text-xs font-medium transition-colors"
              >
                Find Issues
              </Link>
            </div>
          </div>

          {/* Pure-Black Node Graph Preview (matching reference screenshot structure) */}
          <div className="rounded-xl bg-[#0B0B0B] border border-[#292929] overflow-hidden">
            {/* Editor Sub-Toolbar */}
            <div className="h-10 px-4 bg-[#111111] border-b border-[#292929] flex items-center justify-between text-xs">
              <div className="flex items-center gap-4 text-[#999999]">
                <span className="text-[#F5F5F5] font-medium">Workflow Preview</span>
                <span className="hidden sm:inline">contribution-pipeline.flow</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#151515] border border-[#292929] text-[11px] text-[#999999]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Groq → OpenRouter → Gemini
                </span>
              </div>
            </div>

            {/* Canvas */}
            <div className="relative bg-dot-grid p-6 sm:p-10">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative z-10">
                {/* Node 1 */}
                <div className="rounded-lg bg-[#151515] border border-[#292929]">
                  <div className="px-3 py-2 border-b border-[#292929] flex items-center justify-between">
                    <span className="text-xs font-medium text-[#F5F5F5] flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Model Router
                    </span>
                    <Cpu className="w-3.5 h-3.5 text-[#777777]" />
                  </div>
                  <div className="p-3 space-y-2 text-xs">
                    <p className="text-[11px] text-[#999999]">Free-tier failover active</p>
                    <div className="px-2 py-1.5 rounded bg-[#0B0B0B] border border-[#292929] font-mono text-[11px] text-[#F5F5F5]">
                      openai/gpt-oss-20b
                    </div>
                  </div>
                </div>

                {/* Node 2 */}
                <div className="rounded-lg bg-[#151515] border border-[#292929]">
                  <div className="px-3 py-2 border-b border-[#292929] flex items-center justify-between">
                    <span className="text-xs font-medium text-[#F5F5F5] flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      GitHub Analyzer
                    </span>
                    <Github className="w-3.5 h-3.5 text-[#777777]" />
                  </div>
                  <div className="p-3 space-y-2 text-xs">
                    <p className="text-[11px] text-[#999999]">Extracts languages &amp; open issues</p>
                    <div className="px-2 py-1.5 rounded bg-[#0B0B0B] border border-[#292929] text-[11px] text-[#CCCCCC]">
                      Good Match · Learning · Advanced
                    </div>
                  </div>
                </div>

                {/* Node 3 */}
                <div className="rounded-lg bg-[#151515] border border-[#292929]">
                  <div className="px-3 py-2 border-b border-[#292929] flex items-center justify-between">
                    <span className="text-xs font-medium text-[#F5F5F5] flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#CCCCCC]" />
                      RAG Code Context
                    </span>
                    <Database className="w-3.5 h-3.5 text-[#777777]" />
                  </div>
                  <div className="p-3 space-y-2 text-xs">
                    <p className="text-[11px] text-[#999999]">Tree-verified file inspection</p>
                    <div className="px-2 py-1.5 rounded bg-[#0B0B0B] border border-[#292929] font-mono text-[11px] text-[#CCCCCC]">
                      src/ → tests/ → package.json
                    </div>
                  </div>
                </div>

                {/* Node 4 */}
                <div className="rounded-lg bg-[#151515] border border-[#3A3A3A]">
                  <div className="px-3 py-2 border-b border-[#292929] flex items-center justify-between">
                    <span className="text-xs font-medium text-[#F5F5F5] flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Contribution Plan
                    </span>
                    <Terminal className="w-3.5 h-3.5 text-[#777777]" />
                  </div>
                  <div className="p-3 space-y-2 text-xs">
                    <p className="text-[11px] text-[#999999]">7-part implementation &amp; PR checklist</p>
                    <Link
                      to="/ai-assistant"
                      className="block text-center py-1.5 rounded bg-[#F5F5F5] text-[#050505] font-medium text-[11px] hover:bg-white transition-colors"
                    >
                      Launch Studio
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Core Modules Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4">
            {[
              {
                title: 'Explore Repositories',
                desc: 'Personalized GitHub discovery or paste any repository URL.',
                icon: FolderGit2,
                to: '/repositories',
              },
              {
                title: 'Find Matching Issues',
                desc: 'Skill-matched open issues with misleading label detection.',
                icon: Search,
                to: '/issues',
              },
              {
                title: 'AI Workflow Studio',
                desc: 'Node-based issue solver, repository explainer, and RAG workspace.',
                icon: Code2,
                to: '/ai-assistant',
              },
              {
                title: 'Testing & PR Validation',
                desc: 'Manifest-verified test commands, error debugging, and PR tracker.',
                icon: GitPullRequest,
                to: '/testing-lab',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.title}
                  to={card.to}
                  className="p-4 rounded-lg bg-[#151515] border border-[#292929] hover:border-[#404040] transition-colors space-y-2"
                >
                  <Icon className="w-4 h-4 text-[#999999]" />
                  <h2 className="text-sm font-medium text-[#F5F5F5]">{card.title}</h2>
                  <p className="text-xs text-[#999999] leading-relaxed">{card.desc}</p>
                </Link>
              );
            })}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
