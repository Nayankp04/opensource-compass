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

    // Remove session token from URL fragment immediately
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
    <div className="min-h-screen flex items-center justify-center bg-dot-grid bg-[#F5F3FF] px-4">
      <div className="glass-card rounded-3xl max-w-md w-full p-8 text-center space-y-4">
        {error ? (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#17152D]">GitHub Sign-In Failed</h1>
            <p className="text-sm text-[#64748B]">{error}</p>
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9] transition-colors"
            >
              Return to Sign In
            </Link>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8B5CF6]/15 text-[#6D28D9] animate-pulse">
              <Compass className="h-6 w-6 animate-spin" />
            </div>
            <h1 className="text-xl font-bold text-[#17152D]">Completing GitHub Sign-In...</h1>
            <p className="text-sm text-[#64748B]">
              Verifying your GitHub identity and initializing developer intelligence.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
