import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { contributionService } from '../services/contributionService';
import { profileService } from '../services/profileService';
import { ContributionRecord, SavedIssueRecord, SavedRepositoryRecord } from '../types/contribution';
import { DeveloperProfile } from '../types/user';

interface UserContextValue {
  profile: DeveloperProfile | null;
  contributions: ContributionRecord[];
  savedRepositories: SavedRepositoryRecord[];
  savedIssues: SavedIssueRecord[];
  loadingProfile: boolean;
  refreshProfile: () => Promise<void>;
  refreshContributions: () => Promise<void>;
  setProfile: React.Dispatch<React.SetStateAction<DeveloperProfile | null>>;
}

const UserContext = createContext<UserContextValue | undefined>(undefined);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<DeveloperProfile | null>(null);
  const [contributions, setContributions] = useState<ContributionRecord[]>([]);
  const [savedRepositories, setSavedRepositories] = useState<SavedRepositoryRecord[]>([]);
  const [savedIssues, setSavedIssues] = useState<SavedIssueRecord[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      return;
    }
    setLoadingProfile(true);
    try {
      const data = await profileService.getProfile();
      setProfile(data.profile);
    } catch {
      // ignore gracefully if backend offline
    } finally {
      setLoadingProfile(false);
    }
  }, [user]);

  const refreshContributions = useCallback(async () => {
    if (!user) {
      setContributions([]);
      setSavedRepositories([]);
      setSavedIssues([]);
      return;
    }
    try {
      const data = await contributionService.listAll();
      setContributions(data.contributions);
      setSavedRepositories(data.savedRepositories);
      setSavedIssues(data.savedIssues);
    } catch {
      // ignore gracefully
    }
  }, [user]);

  useEffect(() => {
    setProfile(null);
    setContributions([]);
    setSavedRepositories([]);
    setSavedIssues([]);
    refreshProfile();
    refreshContributions();
  }, [user?.uid, refreshProfile, refreshContributions]);

  return (
    <UserContext.Provider
      value={{
        profile,
        contributions,
        savedRepositories,
        savedIssues,
        loadingProfile,
        refreshProfile,
        refreshContributions,
        setProfile,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUserContext() {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error('useUserContext must be used inside UserProvider');
  return ctx;
}
