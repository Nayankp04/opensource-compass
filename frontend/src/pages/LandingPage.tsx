import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Code2,
  FolderGit2,
  GitPullRequest,
  Github,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { FloatingCard } from '../components/animations/FloatingCard';
import { GradientOrb } from '../components/animations/GradientOrb';
import { TiltCard } from '../components/animations/TiltCard';
import { Footer } from '../components/layout/Footer';
import { Navbar } from '../components/layout/Navbar';
import { AuthSystemStatus, authService } from '../services/authService';

const MODULE_PAGES = [
  {
    title: 'Explore Repositories',
    desc: 'Search live GitHub repositories across any language or ecosystem, ranked by profile fit and complexity.',
    icon: FolderGit2,
    to: '/repositories',
    color: 'from-[#8B5CF6] to-[#6D28D9]',
  },
  {
    title: 'Find Issues',
    desc: 'Inspect explainable compatibility breakdowns, developer readiness, and historical PR evidence.',
    icon: Search,
    to: '/issues',
    color: 'from-[#6D28D9] to-[#4F46E5]',
  },
  {
    title: 'AI Assistant Workspace',
    desc: 'Get repository-grounded code explanations, implementation plans, tests, and PR drafts powered by GroqCloud.',
    icon: Code2,
    to: '/ai-assistant',
    color: 'from-[#7C3AED] to-[#3B82F6]',
  },
  {
    title: 'My Contributions',
    desc: 'Track attempted issues, GitHub-verified PR states, test results, and outcome effectiveness.',
    icon: GitPullRequest,
    to: '/contributions',
    color: 'from-[#8B5CF6] to-[#3B82F6]',
  },
  {
    title: 'Learning Roadmap',
    desc: 'Turn detected skill gaps from your real repositories into focused preparation steps and matching issues.',
    icon: BookOpen,
    to: '/learning',
    color: 'from-[#6D28D9] to-[#9333EA]',
  },
  {
    title: 'Developer Intelligence',
    desc: 'Inspect your confirmed skills, primary/secondary languages, and repository complexity evidence.',
    icon: Target,
    to: '/profile',
    color: 'from-[#7C3AED] to-[#6366F1]',
  },
];

const SUPPORTED_STACKS = [
  'Python',
  'Rust',
  'Go',
  'Java',
  'Kotlin',
  'C++',
  'TypeScript',
  'C# / .NET',
  'Swift',
  'Dart / Flutter',
  'Ruby / PHP',
  'Kubernetes & CLI',
];

export function LandingPage() {
  const prefersReduced = useReducedMotion();
  const [sysStatus, setSysStatus] = useState<AuthSystemStatus | null>(null);

  useEffect(() => {
    authService.getAuthStatus().then(setSysStatus).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
        <GradientOrb className="w-[540px] h-[540px] -top-32 -right-24 absolute opacity-55" variant="purple" />
        <GradientOrb className="w-[460px] h-[460px] top-[28%] -left-24 absolute opacity-45" variant="cyan" />
        <GradientOrb className="w-[480px] h-[480px] bottom-[-140px] right-[18%] absolute opacity-45" variant="purple" />
      </div>

      <Navbar />

      {/* 3D Frosted Glass Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:pt-16 lg:pb-24 relative z-10 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
          {/* Left Hero Copy */}
          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.45 }}
            className="lg:col-span-5 space-y-6"
          >
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-card text-xs font-semibold text-[#09090B] dark:text-slate-200 hover:scale-[1.02] transition"
            >
              <span className="px-2 py-0.5 rounded-full bg-[#6D28D9] text-white text-xs font-bold">
                GitHub + GroqCloud
              </span>
              <span>Universal Developer Intelligence</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true" />
            </Link>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight leading-[1.06] text-[#09090B] dark:text-white">
              Discover smarter.{' '}
              <span className="block gradient-text">Contribute faster.</span>
            </h1>

            <p className="text-base text-[#09090B] dark:text-slate-300 max-w-md leading-relaxed">
              OpenSource Compass analyzes your actual GitHub repositories—across any programming
              language or domain—to match you with real issues, verify readiness, and assist with GroqCloud.
            </p>

            {/* Primary & Secondary CTAs: consistent pill shape, clear hierarchy, valid accessible links */}
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 font-semibold rounded-full px-6 py-3.5 text-base bg-[#6D28D9] hover:bg-[#5B21B6] text-white shadow-lg shadow-[#6D28D9]/25 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]"
              >
                <Github className="w-4 h-4" aria-hidden="true" />
                Continue with GitHub
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/repositories"
                className="inline-flex items-center justify-center gap-2 font-semibold rounded-full px-6 py-3.5 text-base bg-white/95 dark:bg-[#1B1D3B]/95 border border-[#6D28D9]/30 dark:border-white/25 text-[#09090B] dark:text-slate-100 hover:bg-white dark:hover:bg-[#252850] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]"
              >
                Explore Repositories
              </Link>
            </div>

            <div className="flex items-start gap-3 pt-2">
              <ShieldCheck className="w-5 h-5 text-[#6D28D9] dark:text-[#C4B5FD] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs text-[#09090B] dark:text-slate-300 leading-relaxed">
                OAuth tokens stay encrypted server-side. No fabricated user metrics—every
                recommendation adapts dynamically to your real GitHub commit &amp; language history.
              </p>
            </div>
          </motion.div>

          {/* Right 3D Glass Visual Scene with Generated 3D Assets */}
          <div className="lg:col-span-7 relative min-h-[420px] sm:min-h-[480px] flex items-center justify-center perspective-3d">
            <motion.div
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: prefersReduced ? 0 : 0.6 }}
              className="relative w-full max-w-[540px] glass-card gradient-border-subtle rounded-3xl p-5 sm:p-6 shadow-[0_32px_80px_-20px_rgba(91,33,182,0.28)] space-y-4"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src="/images/compass-3d.jpg"
                    alt="3D frosted OpenSource Compass emblem"
                    className="w-14 h-14 rounded-2xl object-cover shadow-md border border-white/80"
                  />
                  <div>
                    <p className="text-sm font-extrabold text-[#09090B] dark:text-white">
                      Multi-Stack Analysis Pipeline
                    </p>
                    <p className="text-xs text-[#09090B] dark:text-slate-300">
                      Adapts automatically to whatever tech stack your GitHub repos use.
                    </p>
                  </div>
                </div>
              </div>

              {/* Supported Ecosystems Grid (no bias toward a single stack) */}
              <div className="p-4 rounded-2xl reading-surface space-y-2.5">
                <p className="text-xs font-bold text-[#09090B] dark:text-white flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true" />
                  Supported Languages &amp; Project Domains
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUPPORTED_STACKS.map((stack) => (
                    <span
                      key={stack}
                      className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EDE9FE] dark:bg-purple-500/20 text-[#09090B] dark:text-slate-100"
                    >
                      {stack}
                    </span>
                  ))}
                </div>
              </div>

              {/* Live Backend Capability Readout */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl reading-surface space-y-1">
                  <p className="text-xs font-bold text-[#09090B] dark:text-slate-200 flex items-center gap-1.5">
                    <Github className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true" />
                    GitHub OAuth
                  </p>
                  <p className="text-sm font-extrabold text-[#09090B] dark:text-white">
                    {sysStatus
                      ? sysStatus.githubOAuthConfigured
                        ? 'Configured & Active'
                        : 'Awaiting OAuth Keys'
                      : 'Live Server Check'}
                  </p>
                  <p className="text-xs text-[#09090B] dark:text-slate-300">
                    Least-privilege scopes by default
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl reading-surface space-y-1">
                  <p className="text-xs font-bold text-[#09090B] dark:text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true" />
                    GroqCloud Reasoning
                  </p>
                  <p className="text-sm font-extrabold text-[#09090B] dark:text-white">
                    {sysStatus?.groqConfigured ? sysStatus.groqModel : 'GroqCloud API Ready'}
                  </p>
                  <p className="text-xs text-[#09090B] dark:text-slate-300">
                    Issue suitability &amp; code mentoring
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Floating AI Robot Card */}
            <FloatingCard delay={0.25} className="hidden sm:flex items-center gap-3 absolute -bottom-4 right-2 max-w-[260px] p-3.5">
              <img
                src="/images/ai-robot-3d.jpg"
                alt="3D AI Mentor Robot"
                className="w-12 h-12 rounded-2xl object-cover shrink-0 border border-white/80"
              />
              <div>
                <p className="text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
                  GroqCloud Contribution Agent
                </p>
                <p className="text-xs font-semibold text-[#09090B] dark:text-slate-200 leading-snug">
                  Reads repo chunks via RAG before suggesting code.
                </p>
              </div>
            </FloatingCard>
          </div>
        </div>
      </section>

      {/* Multi-Page Workspace Directory */}
      <section id="modules" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 relative z-10 w-full">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-bold uppercase tracking-widest text-[#6D28D9] dark:text-[#C4B5FD]">
            Multi-Page Developer Platform
          </span>
          <h2 className="text-3xl font-extrabold mt-2 text-[#09090B] dark:text-white">
            Open Any Workspace Directly
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {MODULE_PAGES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link key={mod.to} to={mod.to}>
                <TiltCard intensity={4} className="h-full">
                  <div className="glass-card gradient-border-subtle rounded-3xl p-6 h-full flex flex-col justify-between gap-4">
                    <div>
                      <div
                        className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${mod.color} text-white flex items-center justify-center shadow-lg mb-4`}
                      >
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <h3 className="text-lg font-bold text-[#09090B] dark:text-white">{mod.title}</h3>
                      <p className="text-sm text-[#09090B] dark:text-slate-300 mt-2 leading-relaxed">
                        {mod.desc}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] flex items-center gap-1">
                      Open Page <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </TiltCard>
              </Link>
            );
          })}
        </div>
      </section>

      <Footer />
    </div>
  );
}
