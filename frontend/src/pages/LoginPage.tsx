import { useState } from 'react';
import { AlertCircle, ArrowLeft, Github, Lock, ShieldCheck, Cpu } from 'lucide-react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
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
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-[#050505] bg-dot-grid text-[#F5F5F5]">
      <div className="w-full max-w-md space-y-5">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#999999] hover:text-[#F5F5F5] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>

        <div className="rounded-xl border border-[#292929] bg-[#111111] p-7 space-y-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg border border-[#292929] bg-[#151515] flex items-center justify-center">
              <Github className="h-5 w-5 text-[#F5F5F5]" />
            </div>
            <div>
              <h1 className="text-sm font-medium text-[#F5F5F5]">OpenSource Compass</h1>
              <p className="text-xs text-[#999999]">
                AI contribution mentor &amp; repository workspace
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-medium tracking-tight text-[#F5F5F5]">
                Sign in with GitHub
              </h2>
              <p className="mt-1.5 text-xs text-[#999999] leading-relaxed">
                Analyze your repositories, language stack, and commit history to match real open-source issues to your skills.
              </p>
            </div>

            {oauthError && (
              <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-300 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{oauthError}</span>
              </div>
            )}

            {!oauthConfigured && (
              <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
                <div>
                  <p className="font-medium text-[#F5F5F5]">GitHub Sign-In Temporarily Unavailable</p>
                  <p className="mt-0.5 text-[#999999]">
                    GitHub OAuth credentials are not active on this server yet. Contact the administrator or try again shortly.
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
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#F5F5F5] hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed text-[#050505] text-sm font-medium py-2.5 px-4 transition-colors cursor-pointer"
            >
              <Github className="h-4 w-4" />
              Continue with GitHub
            </button>

            <div className="text-xs text-[#999999] text-center space-y-1.5">
              <p>
                Each developer signs in with their own GitHub account for a private, isolated workspace.
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowAccountSwitch((v) => !v)}
                  className="font-medium text-[#F5F5F5] hover:underline cursor-pointer"
                >
                  {showAccountSwitch ? 'Hide account hint' : 'Use a different GitHub username'}
                </button>
                <span aria-hidden="true">·</span>
                <a
                  href="https://github.com/logout"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#F5F5F5] hover:underline"
                >
                  Switch GitHub session
                </a>
              </div>
            </div>

            {showAccountSwitch && (
              <div className="space-y-1.5 rounded-lg border border-[#292929] bg-[#0B0B0B] p-3.5">
                <label
                  htmlFor="github-account-hint"
                  className="block text-xs font-medium text-[#999999]"
                >
                  GitHub Username or Email (optional)
                </label>
                <input
                  id="github-account-hint"
                  type="text"
                  value={loginHint}
                  onChange={(e) => setLoginHint(e.target.value)}
                  placeholder="e.g. your-github-handle"
                  className="w-full rounded-lg border border-[#292929] bg-[#151515] px-3 py-2 text-xs text-[#F5F5F5] outline-none focus:border-[#737373]"
                />
                <p className="text-[11px] text-[#737373]">
                  If another GitHub account is already signed in on github.com in this browser, click &ldquo;Switch GitHub session&rdquo; or use an Incognito window first.
                </p>
              </div>
            )}

            <label className="flex items-start gap-3 rounded-lg border border-[#292929] bg-[#151515] p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includePrivateRepos}
                onChange={(e) => setIncludePrivateRepos(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#F5F5F5]"
              />
              <div className="text-xs leading-relaxed">
                <span className="font-medium text-[#F5F5F5] inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#999999]" />
                  Include private repository signals (optional)
                </span>
                <p className="text-[#999999] mt-0.5">
                  Default login requests only public profile &amp; email (<code className="text-[#CCCCCC]">read:user user:email</code>).
                  Enable only if you want your private repository tech stack factored in.
                </p>
              </div>
            </label>

            <div className="rounded-lg border border-[#292929] bg-[#0B0B0B] p-3.5 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-medium text-[#F5F5F5]">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Security &amp; Multi-Provider AI Guarantees
              </div>
              <ul className="space-y-1 pl-5 list-disc text-[#999999]">
                <li>OAuth tokens remain encrypted on the backend server only.</li>
                <li>CSRF-protected OAuth state &amp; signed session tokens.</li>
                <li>
                  <span className="inline-flex items-center gap-1">
                    <Cpu className="h-3 w-3 text-[#CCCCCC]" />
                    Free-tier AI routing ({authStatus?.groqModel || 'Groq -> OpenRouter -> Gemini'}).
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
