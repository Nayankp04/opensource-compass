import { useCallback, useState } from 'react';
import { githubService } from '../services/githubService';
import { extractErrorMessage } from '../services/api';

export function useGitHub() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async <T>(fn: () => Promise<T>): Promise<T | null> => {
    setLoading(true);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      setError(extractErrorMessage(err, 'GitHub request failed'));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { loading, error, run, githubService };
}
