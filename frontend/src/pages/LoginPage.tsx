import { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, Github, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { FloatingCard } from '../components/animations/FloatingCard';
import { useAuth } from '../hooks/useAuth';

export function LoginPage() {
  const { user, authStatus, startGitHubLogin } = useAuth();
  const [searchParams] = useSearchParams();
  const [includePrivateRepos, setIncludePrivateRepos] = useState(false);
  const [loginHint, setLoginHint] = useState('');
  const [showAccountSwitch, setShowAccountSwitch] = useState(false);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const oauthError = searchParams.get('error');
  const oauthConfigured = authStatus ? authStatus.githubOAuthConfigured : true;

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12 overflow-hidden bg-[#120C08] text-[#F4EFE8]">
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
        <div className="absolute -top-36 left-[30%] w-[520px] h-[420px] rounded-full bg-[#D9BC85]/26 blur-[130px]" />
        <div className="absolute -bottom-36 -left-24 w-[520px] h-[440px] rounded-full bg-[#F07D24]/28 blur-[130px]" />
      </div>

      <div className="relative z-10 w-full max-w-md space-y-5">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#C7B9AC] hover:text-[#FFB347] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <FloatingCard className="glass-card rounded-3xl p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#F07D24] to-[#FFB347] flex items-center justify-center shadow-[0_0_24px_rgba(240,125,36,0.4)]">
                <Github className="h-6 w-6 text-[#120C08]" />
              </div>
              <div>
                <h1 className="font-display text-lg font-bold text-[#F4EFE8]">OpenSource Compass</h1>
                <p className="text-xs text-[#D9BC85]">
                  GitHub-powered contribution agent via GroqCloud
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4EFE8]">
                  Sign in with GitHub
                </h2>
                <p className="mt-1.5 text-sm text-[#C7B9AC]">
                  OpenSource Compass analyzes your own GitHub repositories, languages, and commit
                  evidence so GroqCloud tailors open-source recommendations to your stack.
                </p>
              </div>

              {oauthError && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 p-3.5 text-xs text-rose-200 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                  <span>{oauthError}</span>
                </div>
              )}

              {!oauthConfigured && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/15 p-3.5 text-xs text-amber-100 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#FFB347]" />
                  <div>
                    <p className="font-semibold">GitHub Sign-In Temporarily Unavailable</p>
                    <p className="mt-0.5 text-amber-200/80">
                      GitHub OAuth credentials are not active on this server yet. Please contact the workspace administrator or try again shortly.
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={!oauthConfigured}
                onClick={() =>
                  startGitHubLogin({
                    includePrivateRepos,
                    redirectPath: '/analyzing',
                    loginHint: loginHint.trim() || undefined,
                  })
                }
                className="w-full flex items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-[#F07D24] to-[#FFB347] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-[#120C08] font-bold py-3.5 px-5 shadow-[0_12px_28px_rgba(240,125,36,0.35)] transition-all cursor-pointer"
              >
                <Github className="h-5 w-5" />
                Continue with GitHub
              </button>

              <div className="text-xs text-[#C7B9AC] text-center space-y-1.5">
                <p>
                  Every developer signs in with their own GitHub account and gets a private, isolated profile and workspace.
                </p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAccountSwitch((v) => !v)}
                    className="font-semibold text-[#FFB347] hover:underline cursor-pointer"
                  >
                    {showAccountSwitch ? 'Hide account hint' : 'Use a different GitHub username'}
                  </button>
                  <span aria-hidden="true">·</span>
                  <a
                    href="https://github.com/logout"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#FFB347] hover:underline"
                  >
                    Switch GitHub session
                  </a>
                </div>
              </div>

              {showAccountSwitch && (
                <div className="space-y-1.5 rounded-2xl border border-[#F4EFE8]/15 bg-[#120C08]/75 p-3.5">
                  <label
                    htmlFor="github-account-hint"
                    className="block text-xs font-semibold text-[#D9BC85]"
                  >
                    GitHub Username or Email (optional)
                  </label>
                  <input
                    id="github-account-hint"
                    type="text"
                    value={loginHint}
                    onChange={(e) => setLoginHint(e.target.value)}
                    placeholder="e.g. your-github-handle"
                    className="w-full rounded-xl border border-[#F4EFE8]/15 bg-[#1A120D] px-3.5 py-2 text-sm text-[#F4EFE8] outline-none focus:border-[#FFB347]"
                  />
                  <p className="text-[11px] text-[#B8ABA0]">
                    If another GitHub account is already signed in on github.com in this browser, click &ldquo;Switch GitHub session&rdquo; or use an Incognito window first.
                  </p>
                </div>
              )}

              <label className="flex items-start gap-3 rounded-2xl border border-[#F4EFE8]/12 bg-[#120C08]/60 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePrivateRepos}
                  onChange={(e) => setIncludePrivateRepos(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#FFB347]"
                />
                <div className="text-xs leading-relaxed">
                  <span className="font-semibold text-[#F4EFE8] inline-flex items-center gap-1">
                    <Lock className="h-3.5 w-3.5 text-[#FFB347]" />
                    Include private repository signals (optional)
                  </span>
                  <p className="text-[#B8ABA0] mt-0.5">
                    Default login requests only public profile &amp; email (<code>read:user user:email</code>).
                    Enable this only if you want your private repository tech stack factored in.
                  </p>
                </div>
              </label>

              <div className="rounded-2xl glass-amber-vivid p-3.5 space-y-2 text-xs text-[#F4EFE8]">
                <div className="flex items-center gap-2 font-semibold text-[#FFB347]">
                  <ShieldCheck className="h-4 w-4" />
                  Security &amp; Transparency Guarantees
                </div>
                <ul className="space-y-1 pl-5 list-disc text-[#D9BC85]">
                  <li>OAuth tokens remain encrypted on the backend server only.</li>
                  <li>CSRF-protected OAuth state &amp; signed session tokens.</li>
                  <li>
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-[#FFB347]" />
                      Powered exclusively by GroqCloud API ({authStatus?.groqModel || 'openai/gpt-oss-20b'}).
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </FloatingCard>
        </motion.div>
      </div>
    </div>
  );
}
