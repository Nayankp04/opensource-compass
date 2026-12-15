import { useEffect, useState } from 'react';
import { Compass, AlertCircle } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { completeOAuthToken } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const queryError = searchParams.get('error');
    if (queryError) {
      setError(queryError);
      return;
    }

    const hash = window.location.hash.replace(/^#/, '');
    const hashParams = new URLSearchParams(hash);
    const token = hashParams.get('token');
    const redirect = hashParams.get('returnPath') || hashParams.get('redirect') || '/analyzing';

    if (!token) {
      setError('Missing authentication token from GitHub callback.');
      return;
    }

    window.history.replaceState(null, '', window.location.pathname);

    completeOAuthToken(token)
      .then(() => {
        navigate(redirect.startsWith('/') ? redirect : '/analyzing', { replace: true });
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : 'Failed to validate GitHub OAuth session.',
        );
      });
  }, [completeOAuthToken, navigate, searchParams]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050505] bg-dot-grid text-[#F5F5F5] px-4">
      <div className="rounded-xl border border-[#292929] bg-[#111111] max-w-md w-full p-7 text-center space-y-4">
        {error ? (
          <>
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400">
              <AlertCircle className="h-5 w-5" />
            </div>
            <h1 className="text-base font-medium text-[#F5F5F5]">GitHub Sign-In Failed</h1>
            <p className="text-xs text-[#999999]">{error}</p>
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-lg bg-[#F5F5F5] hover:bg-white px-4 py-2 text-xs font-medium text-[#050505] transition-colors"
            >
              Return to Sign In
            </Link>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-[#292929] bg-[#151515] text-[#F5F5F5]">
              <Compass className="h-5 w-5 animate-spin" />
            </div>
            <h1 className="text-base font-medium text-[#F5F5F5]">Completing GitHub Sign-In...</h1>
            <p className="text-xs text-[#999999]">
              Verifying your GitHub identity and initializing your workspace.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
