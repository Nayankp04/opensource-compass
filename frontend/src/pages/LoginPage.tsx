import { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, Github, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { FloatingCard } from '../components/animations/FloatingCard';
import { GradientOrb } from '../components/animations/GradientOrb';
import { useAuth } from '../hooks/useAuth';

export function LoginPage() {
  const { user, authStatus, startGitHubLogin } = useAuth();
  const [searchParams] = useSearchParams();
  const [includePrivateRepos, setIncludePrivateRepos] = useState(false);
  const [loginHint, setLoginHint] = useState('');

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const oauthError = searchParams.get('error');
  const oauthConfigured = authStatus ? authStatus.githubOAuthConfigured : true;

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12 overflow-hidden bg-dot-grid bg-[#F5F3FF]">
      <GradientOrb variant="purple" className="-top-28 -left-24 h-80 w-80" />
      <GradientOrb variant="cyan" className="-bottom-28 -right-20 h-96 w-96" />

      <div className="relative z-10 w-full max-w-md space-y-5">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#6D28D9] transition-colors"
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
              <img
                src="/images/compass-3d.jpg"
                alt="OpenSource Compass 3D emblem"
                className="h-12 w-12 rounded-2xl object-cover shadow-lg border border-white/80"
              />
              <div>
                <h1 className="text-xl font-bold text-[#17152D]">OpenSource Compass</h1>
                <p className="text-xs text-[#64748B]">
                  GitHub-powered contribution intelligence via GroqCloud
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-[#17152D]">
                  Sign in with GitHub
                </h2>
                <p className="mt-1.5 text-sm text-[#64748B]">
                  OpenSource Compass analyzes your real GitHub repositories, languages, and commit
                  evidence so GroqCloud can tailor open-source recommendations to your level.
                </p>
              </div>

              {oauthError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-800 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{oauthError}</span>
                </div>
              )}

              {!oauthConfigured && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">GitHub Sign-In Temporarily Unavailable</p>
                    <p className="mt-0.5 text-amber-800">
                      GitHub OAuth credentials are not active on this server yet. Please contact the workspace administrator or try again shortly.
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="github-account-hint"
                  className="block text-xs font-semibold text-[#09090B]"
                >
                  GitHub Username or Verified Email (optional — to switch accounts)
                </label>
                <input
                  id="github-account-hint"
                  type="text"
                  value={loginHint}
                  onChange={(e) => setLoginHint(e.target.value)}
                  placeholder="e.g. octocat or user@gmail.com"
                  className="w-full rounded-2xl border border-[#8B5CF6]/25 bg-white/85 px-4 py-2.5 text-sm text-[#09090B] outline-none focus:border-[#7C3AED]"
                />
              </div>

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
                className="w-full flex items-center justify-center gap-2.5 rounded-full bg-[#17152D] hover:bg-[#272347] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3.5 px-5 shadow-lg shadow-[#17152D]/15 transition-all cursor-pointer"
              >
                <Github className="h-5 w-5" />
                Verify &amp; Continue with GitHub
              </button>
              <div className="text-xs text-[#09090B] text-center space-y-1">
                <p>
                  Requires a <strong>verified email address (or Gmail)</strong> on your GitHub account. Open to every GitHub user with isolated profiles.
                </p>
                <p>
                  Already signed into another account on github.com?{' '}
                  <a
                    href="https://github.com/logout"
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-[#6D28D9] underline"
                  >
                    Switch GitHub session
                  </a>
                </p>
              </div>

              <label className="flex items-start gap-3 rounded-2xl border border-[#8B5CF6]/15 bg-white/70 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePrivateRepos}
                  onChange={(e) => setIncludePrivateRepos(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#8B5CF6]/40 text-[#8B5CF6] focus:ring-[#8B5CF6]"
                />
                <div className="text-xs leading-relaxed">
                  <span className="font-semibold text-[#17152D] inline-flex items-center gap-1">
                    <Lock className="h-3.5 w-3.5 text-[#8B5CF6]" />
                    Include private repository signals (optional)
                  </span>
                  <p className="text-[#64748B] mt-0.5">
                    Default login requests only public profile & email (<code>read:user user:email</code>).
                    Enable this only if you want your private repository tech stack factored in.
                  </p>
                </div>
              </label>

              <div className="rounded-2xl bg-[#EDE9FE]/60 border border-[#8B5CF6]/15 p-3.5 space-y-2 text-xs text-[#475569]">
                <div className="flex items-center gap-2 font-semibold text-[#6D28D9]">
                  <ShieldCheck className="h-4 w-4" />
                  Security & Transparency Guarantees
                </div>
                <ul className="space-y-1 pl-5 list-disc">
                  <li>OAuth tokens remain encrypted on the backend server only.</li>
                  <li>CSRF-protected OAuth state & signed session tokens.</li>
                  <li>
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-[#8B5CF6]" />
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
