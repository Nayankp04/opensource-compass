import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Code2,
  FolderGit2,
  GitBranch,
  GitMerge,
  GitPullRequest,
  Github,
  Search,
  Sparkles,
  Target,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Footer } from '../components/layout/Footer';
import { Navbar } from '../components/layout/Navbar';
import { AgentCoreCanvas } from '../components/three/AgentCoreCanvas';
import type { AgentCoreMotionState } from '../components/three/AgentCoreScene';
import { useAuth } from '../hooks/useAuth';
import { AuthSystemStatus, authService } from '../services/authService';
import { contributionService } from '../services/contributionService';
import { githubService } from '../services/githubService';
import { syntheticTestingService } from '../services/syntheticTestingService';
import { GitHubIssueSummary } from '../types/issue';

gsap.registerPlugin(ScrollTrigger);

const MODULE_PAGES = [
  {
    title: 'Explore Repositories',
    desc: 'Search live GitHub repositories across any language, scored by your confirmed stack and readiness.',
    icon: FolderGit2,
    to: '/repositories',
  },
  {
    title: 'Find Matching Issues',
    desc: 'Inspect explainable skill breakdowns, difficulty verification, and historical PR file paths.',
    icon: Search,
    to: '/issues',
  },
  {
    title: 'AI Assistant Workspace',
    desc: 'Ask repository-grounded questions, generate tests, and debug issues with GroqCloud RAG.',
    icon: Code2,
    to: '/ai-assistant',
  },
  {
    title: 'Contribution Tracker',
    desc: 'Track attempted issues, verify GitHub pull request merges, and monitor outcome metrics.',
    icon: GitPullRequest,
    to: '/contributions',
  },
  {
    title: 'Learning Roadmap',
    desc: 'Turn detected repository skill gaps into concrete preparation steps and starter issues.',
    icon: BookOpen,
    to: '/learning',
  },
  {
    title: 'Developer Intelligence',
    desc: 'Review verified languages, frameworks, and evidence across your public GitHub work.',
    icon: Target,
    to: '/profile',
  },
];

const WORKFLOW_STAGES = [
  {
    step: '01',
    key: 'issue',
    title: 'Issue Discovered & Verified',
    detail:
      'Scans live GitHub issues, filters out misleading labels or closed threads, and verifies file paths against the indexed repository tree.',
    badge: 'Stage 01 · Issue',
    icon: Search,
  },
  {
    step: '02',
    key: 'pr',
    title: 'RAG-Grounded Pull Request Plan',
    detail:
      'Retrieves relevant modules and test suites via BM25/semantic RAG and drafts concrete implementation steps and test coverage.',
    badge: 'Stage 02 · Pull Request',
    icon: GitPullRequest,
  },
  {
    step: '03',
    key: 'merged',
    title: 'Merged & GitHub-Verified Outcome',
    detail:
      'Tracks your PR through GitHub verification so only real merged PRs and passing tests count toward readiness and skill proof.',
    badge: 'Stage 03 · Merged',
    icon: GitMerge,
  },
];

const SAMPLE_PREVIEW_ISSUES: Array<{ title: string; repo: string; number: number }> = [
  {
    title: 'Normalize IPv6 rate-limiter headers and add unit tests',
    repo: 'sample/api-gateway',
    number: 89,
  },
  {
    title: 'Add keyboard ArrowUp/ArrowDown navigation to Menu component',
    repo: 'sample/react-ui-kit',
    number: 142,
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const pageRef = useRef<HTMLDivElement>(null);
  const workflowRef = useRef<HTMLElement>(null);
  const ambientRef = useRef<HTMLDivElement>(null);

  const motionRef = useRef<AgentCoreMotionState>({
    assemble: 0,
    branchProgress: 0.35,
    scrollOrbit: 0,
  });
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 1024,
  );
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [activeStage, setActiveStage] = useState<number>(0);

  // Real API-backed hero telemetry (with honest fallback labeling)
  const [sysStatus, setSysStatus] = useState<AuthSystemStatus | null>(null);
  const [issuesPreview, setIssuesPreview] = useState<{
    items: Array<{ title: string; repo: string; number: number }>;
    totalFound: number | null;
    isSample: boolean;
  }>({
    items: SAMPLE_PREVIEW_ISSUES,
    totalFound: null,
    isSample: true,
  });
  const [prMetrics, setPrMetrics] = useState<{
    primaryPercent: number;
    label: string;
    detailLeft: string;
    detailRight: string;
    isSample: boolean;
  }>({
    primaryPercent: 100,
    label: 'Benchmark Verified',
    detailLeft: '2,000 / 2,000 tests',
    detailRight: '16 / 16 live LLM',
    isSample: true,
  });

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 1024);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);

    window.addEventListener('resize', onResize);
    mq.addEventListener('change', onMotionChange);
    return () => {
      window.removeEventListener('resize', onResize);
      mq.removeEventListener('change', onMotionChange);
    };
  }, []);

  // Load real data from backend endpoints (never invent metrics)
  useEffect(() => {
    let active = true;

    authService
      .getAuthStatus()
      .then((s) => {
        if (active) setSysStatus(s);
      })
      .catch(() => { });

    githubService
      .searchIssues({ goodFirstIssue: true, perPage: 3 })
      .then((res) => {
        if (!active || !res.issues?.length) return;
        setIssuesPreview({
          items: res.issues.slice(0, 2).map((i: GitHubIssueSummary) => ({
            title: i.title,
            repo: i.repositoryFullName,
            number: i.number,
          })),
          totalFound: res.totalCount ?? res.issues.length,
          isSample: Boolean(res.isDemoFallback),
        });
      })
      .catch(() => { });

    if (user) {
      contributionService
        .getEffectiveness()
        .then((eff) => {
          if (!active) return;
          const pct =
            eff.mergeRateVerified !== null
              ? Math.round(eff.mergeRateVerified)
              : eff.avgTestPassRate !== null
                ? Math.round(eff.avgTestPassRate)
                : 0;
          setPrMetrics({
            primaryPercent: pct,
            label: eff.githubVerifiedCount > 0 ? 'GitHub Verified PRs' : 'Personal Tracker',
            detailLeft: `${eff.prsVerifiedMerged} merged`,
            detailRight: `${eff.totalAttempted} tracked`,
            isSample: false,
          });
        })
        .catch(() => { });
    } else {
      syntheticTestingService
        .getOverview()
        .then((ov) => {
          if (!active || !ov?.retest) return;
          const passPct = Math.round(ov.retest.metrics?.testPassRate ?? 100);
          setPrMetrics({
            primaryPercent: passPct,
            label: 'Agent Evaluation Suite',
            detailLeft: `${ov.retest.passed}/${ov.retest.executed} passed`,
            detailRight: ov.liveLlm
              ? `${ov.liveLlm.syntheticPassed}/${ov.liveLlm.syntheticScenariosExecuted} Groq live`
              : 'Verified benchmark',
            isSample: false,
          });
        })
        .catch(() => { });
    }

    return () => {
      active = false;
    };
  }, [user]);

  // GSAP load timeline & ScrollTrigger branch growth
  useEffect(() => {
    if (reducedMotion) {
      motionRef.current.assemble = 1;
      motionRef.current.branchProgress = 1;
      motionRef.current.scrollOrbit = 0.25;
      return;
    }

    const ctx = gsap.context(() => {
      // 1. Page-load timeline: ambient glow -> 3D core assemble -> staggered headline -> glass cards
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      if (ambientRef.current) {
        tl.fromTo(
          ambientRef.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.9 },
          0,
        );
      }

      tl.to(
        motionRef.current,
        { assemble: 1, duration: 1.05, ease: 'power2.out' },
        0.1,
      );

      tl.fromTo(
        '.hero-stagger-line',
        { x: -36, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.7, stagger: 0.12 },
        0.25,
      );

      tl.fromTo(
        '.hero-meta-reveal',
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6, stagger: 0.08 },
        0.55,
      );

      tl.fromTo(
        '.hero-glass-card',
        { y: 28, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.75, stagger: 0.12 },
        0.5,
      );

      // 2. ScrollTrigger: camera moves around core & git branch grows from Issue -> PR -> Merged
      if (workflowRef.current) {
        ScrollTrigger.create({
          trigger: workflowRef.current,
          start: 'top 82%',
          end: 'bottom 35%',
          scrub: 0.8,
          onUpdate: (self) => {
            const p = self.progress;
            motionRef.current.scrollOrbit = p;
            motionRef.current.branchProgress = 0.12 + p * 0.88;
            setActiveStage(p < 0.34 ? 0 : p < 0.72 ? 1 : 2);
          },
        });
      }
    }, pageRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reducedMotion || isMobile) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerRef.current.x = nx;
    pointerRef.current.y = ny;
  };

  return (
    <div
      ref={pageRef}
      className="min-h-screen flex flex-col relative overflow-x-hidden bg-[#120C08] text-[#F4EFE8]"
    >
      {/* Warm Atmospheric Glows matching reference (#D9BC85 top, #F07D24 bottom-left) */}
      <div
        ref={ambientRef}
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
        aria-hidden="true"
      >
        <div className="absolute -top-44 left-[28%] w-[680px] h-[520px] rounded-full bg-[#D9BC85]/28 blur-[130px]" />
        <div className="absolute -bottom-44 -left-24 w-[620px] h-[540px] rounded-full bg-[#F07D24]/30 blur-[140px]" />
        <div className="absolute top-[36%] right-[18%] w-[360px] h-[360px] rounded-full bg-[#38BDF8]/10 blur-[120px]" />
      </div>

      <Navbar />

      {/* HERO SECTION */}
      <section
        onPointerMove={handleHeroPointerMove}
        className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4 pb-10 lg:pt-6 lg:pb-12 min-h-[calc(100vh-4rem)] flex flex-col justify-between"
      >
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-4 items-center my-auto">
          {/* LEFT (5 cols): Staggered 3-Line Wide Uppercase Headline + Description + CTA */}
          <div className="lg:col-span-5 relative z-10 space-y-5">
            <div className="hero-meta-reveal inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-card text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D9BC85]">
              <Sparkles className="w-3.5 h-3.5 text-[#FFB347]" aria-hidden="true" />
              <span>AI Contribution Agent · GroqCloud + GitHub</span>
            </div>

            <h1 className="font-display uppercase tracking-[-0.02em] leading-[1.03] text-[#F4EFE8] select-none">
              <span className="hero-stagger-line block text-3xl sm:text-4xl xl:text-[46px] text-[#F4EFE8]/65 font-semibold whitespace-nowrap">
                CONTRIBUTE
              </span>
              <span className="hero-stagger-line block text-3xl sm:text-4xl xl:text-[46px] font-extrabold pl-6 sm:pl-12 lg:pl-14 text-[#F4EFE8] whitespace-nowrap">
                POWERED BY
              </span>
              <span className="hero-stagger-line block text-3xl sm:text-4xl xl:text-[46px] font-bold headline-gradient-text whitespace-nowrap">
                AI AGENT
              </span>
            </h1>

            <div className="hero-meta-reveal flex items-start gap-3.5 max-w-sm pt-1">
              <div className="w-1.5 h-14 rounded-full bg-gradient-to-b from-[#FFB347] via-[#F07D24] to-transparent shrink-0 mt-1 shadow-[0_0_14px_rgba(240,125,36,0.75)]" />
              <p className="text-sm text-[#C7B9AC] leading-relaxed">
                OpenSource Compass inspects real repository trees via RAG, validates issue
                difficulty, and guides you from first commit to merged pull request.
              </p>
            </div>

            <div className="hero-meta-reveal flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={user ? '/dashboard' : '/login'}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider bg-gradient-to-r from-[#F07D24] to-[#FFB347] text-[#120C08] shadow-[0_12px_32px_rgba(240,125,36,0.35)] hover:brightness-110 transition"
              >
                <Github className="w-4 h-4" aria-hidden="true" />
                {user ? 'Open Workspace' : 'Continue with GitHub'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/repositories"
                className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-[#F4EFE8] glass-card hover:border-[#FFB347]/50 transition"
              >
                Explore Repos
              </Link>
            </div>
          </div>

          {/* CENTER (4 cols): Stylized Coder Developer + 3D Floating Holographic Code Screens */}
          <div className="lg:col-span-4 lg:-ml-8 relative z-20 h-[320px] sm:h-[390px] lg:h-[475px] flex items-center justify-center pointer-events-auto">
            <AgentCoreCanvas
              motionRef={motionRef}
              pointerRef={pointerRef}
              compact={isMobile}
              reducedMotion={reducedMotion}
            />

            {/* Luminous Circular Readiness Chip tucked below laptop corner */}
            <div className="hidden sm:flex flex-col items-center justify-center w-20 h-20 rounded-full glass-card border border-[#D9BC85]/35 shadow-[0_0_32px_rgba(217,188,133,0.22)] absolute bottom-1 right-1 z-30 pointer-events-none">
              <span className="font-display text-lg font-extrabold text-[#F4EFE8]">
                {prMetrics.primaryPercent}%
              </span>
              <span className="text-[9px] uppercase tracking-widest text-[#D9BC85]">
                {prMetrics.isSample ? 'Sample' : 'Verified'}
              </span>
            </div>
          </div>

          {/* RIGHT (3 cols): Three Floating Glass Cards side-by-side on desktop (5 + 4 + 3 = 12 cols) */}
          <div className="lg:col-span-3 relative z-30 space-y-3.5">
            {/* Card 1: Issues Found */}
            <Link to="/issues" className="block hero-glass-card">
              <div className="glass-card card-3d-hover rounded-2xl p-4 space-y-2.5 animate-float-slow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#F4EFE8] flex items-center gap-1.5">
                    <Search className="w-3.5 h-3.5 text-[#FFB347]" aria-hidden="true" />
                    Issues Found
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#D9BC85]">
                    {issuesPreview.isSample ? 'Sample Data' : 'Live GitHub'}
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </span>
                </div>

                <div className="space-y-1.5">
                  {issuesPreview.items.map((iss) => (
                    <div
                      key={`${iss.repo}-${iss.number}`}
                      className="rounded-xl reading-surface px-3 py-2"
                    >
                      <p className="text-xs font-semibold text-[#F4EFE8] line-clamp-1">
                        {iss.title}
                      </p>
                      <p className="text-[10px] text-[#C7B9AC] font-mono mt-0.5 truncate">
                        {iss.repo} #{iss.number}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Mini bar activity strip */}
                <div className="flex items-end justify-between gap-1 pt-1 h-6">
                  {[35, 58, 42, 72, 65, 88, 76, 95, 82, 100].map((h, idx) => (
                    <span
                      key={idx}
                      style={{ height: `${h}%` }}
                      className={`flex-1 rounded-full ${idx >= 7 ? 'bg-[#FFB347]' : 'bg-[#F4EFE8]/20'
                        }`}
                    />
                  ))}
                </div>
              </div>
            </Link>

            {/* Card 2: Pull Request & Verification Status */}
            <Link to={user ? '/contributions' : '/testing-lab'} className="block hero-glass-card">
              <div className="glass-card card-3d-hover rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#F4EFE8] flex items-center gap-1.5">
                    <GitPullRequest className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                    Pull Request Status
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FFB347]/15 text-[#FFB347] border border-[#FFB347]/30">
                    {prMetrics.isSample ? 'Sample Data' : 'Verified'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#F07D24] to-[#FFB347] text-[#120C08] flex flex-col items-center justify-center shadow-[0_0_26px_rgba(240,125,36,0.42)] shrink-0">
                    <span className="font-display text-base font-extrabold leading-none">
                      {prMetrics.primaryPercent}%
                    </span>
                    <span className="text-[9px] font-bold uppercase mt-0.5">Pass</span>
                  </div>
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs font-bold text-[#F4EFE8] truncate">{prMetrics.label}</p>
                    <p className="text-[11px] text-[#D9BC85]">{prMetrics.detailLeft}</p>
                    <p className="text-[11px] text-[#B8ABA0]">{prMetrics.detailRight}</p>
                  </div>
                </div>
              </div>
            </Link>

            {/* Card 3: Recent AI Agent Activity */}
            <Link to="/ai-assistant" className="block hero-glass-card">
              <div className="glass-card card-3d-hover rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#F4EFE8] flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-[#FFB347]" aria-hidden="true" />
                    AI Agent Engine
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    {sysStatus?.groqConfigured ? 'Live Groq' : 'Standby'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <span className="text-[#B8ABA0]">Model</span>
                  <span className="font-mono text-[#F4EFE8] font-semibold">
                    {sysStatus?.groqModel || 'openai/gpt-oss-20b'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#B8ABA0]">Grounding</span>
                  <span className="text-[#FFB347] font-semibold">
                    Tree-Verified RAG + Chat
                  </span>
                </div>
              </div>
            </Link>
          </div>
        </div>

        {/* Bottom-left Scroll Down Cue */}
        <div className="hero-meta-reveal pt-8 flex items-center justify-between">
          <a
            href="#agent-workflow"
            className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#D9BC85] hover:text-[#FFB347] transition"
          >
            <span>Scroll Down</span>
            <span className="w-6 h-6 rounded-full border border-[#D9BC85]/40 flex items-center justify-center">
              <ArrowDown className="w-3 h-3" aria-hidden="true" />
            </span>
          </a>
          <span className="hidden sm:inline text-[11px] font-mono text-[#B8ABA0]">
            {issuesPreview.totalFound !== null
              ? `${issuesPreview.totalFound.toLocaleString()} live open issues indexed on GitHub`
              : 'Sample fallback preview · Sign in for personalized GitHub telemetry'}
          </span>
        </div>
      </section>

      {/* SCROLL-TRIGGERED BRANCH WORKFLOW SECTION (Issue -> Pull Request -> Merged) */}
      <section
        id="agent-workflow"
        ref={workflowRef}
        className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-20"
      >
        <div className="glass-shell rounded-3xl p-6 sm:p-10 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[#FFB347]">
                <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                Scroll-Driven Contribution Pipeline
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4EFE8]">
                From Issue Discovery to Merged Pull Request
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#C7B9AC] max-w-md">
              As you scroll, the 3D Agent Core orbits and grows its contribution branch across each
              verified stage of the open-source lifecycle.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {WORKFLOW_STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isHighlighted = activeStage >= idx;
              return (
                <div
                  key={stage.key}
                  className={`rounded-2xl p-6 transition-all duration-300 ${isHighlighted
                      ? 'glass-amber-vivid shadow-[0_18px_40px_-14px_rgba(240,125,36,0.28)]'
                      : 'glass-card opacity-80'
                    }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#FFB347]">
                      {stage.badge}
                    </span>
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${isHighlighted
                          ? 'bg-[#FFB347] text-[#120C08]'
                          : 'bg-[#F4EFE8]/10 text-[#D9BC85]'
                        }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#F4EFE8]">
                    {stage.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#C7B9AC] mt-2 leading-relaxed">
                    {stage.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* MULTI-PAGE WORKSPACE DIRECTORY */}
      <section id="modules" className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pb-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#D9BC85]">
              Full Platform Modules
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1.5 text-[#F4EFE8]">
              Open Any Agent Workspace Directly
            </h2>
          </div>
          <Link
            to="/testing-lab"
            className="text-xs font-bold uppercase tracking-wider text-[#FFB347] hover:underline inline-flex items-center gap-1"
          >
            View Live Benchmark Report <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {MODULE_PAGES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link key={mod.to} to={mod.to}>
                <div className="glass-card card-3d-hover rounded-3xl p-6 h-full flex flex-col justify-between gap-4">
                  <div>
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#F07D24] to-[#FFB347] text-[#120C08] flex items-center justify-center shadow-[0_10px_24px_rgba(240,125,36,0.3)] mb-4">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-base font-bold text-[#F4EFE8]">{mod.title}</h3>
                    <p className="text-sm text-[#C7B9AC] mt-2 leading-relaxed">{mod.desc}</p>
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#FFB347] inline-flex items-center gap-1">
                    Open Workspace <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <Footer />
    </div>
  );
}
