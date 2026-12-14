import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { contributionService } from '../services/contributionService';
import { profileService } from '../services/profileService';
import {
  ContributionRecord,
  SavedIssueRecord,
  SavedRepositoryRecord,
  SavedResourceRecord,
} from '../types/contribution';
import { DeveloperProfile } from '../types/user';

export interface RecentlyViewedIssueItem {
  id: number;
  number: number;
  title: string;
  repositoryFullName: string;
  htmlUrl: string;
  viewedAt: string;
}

interface UserContextValue {
  profile: DeveloperProfile | null;
  contributions: ContributionRecord[];
  savedRepositories: SavedRepositoryRecord[];
  savedIssues: SavedIssueRecord[];
  savedResources: SavedResourceRecord[];
  recentlyViewedIssues: RecentlyViewedIssueItem[];
  loadingProfile: boolean;
  refreshProfile: () => Promise<void>;
  refreshContributions: () => Promise<void>;
  recordViewedIssue: (item: Omit<RecentlyViewedIssueItem, 'viewedAt'>) => void;
  setProfile: React.Dispatch<React.SetStateAction<DeveloperProfile | null>>;
}

const UserContext = createContext<UserContextValue | undefined>(undefined);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<DeveloperProfile | null>(null);
  const [contributions, setContributions] = useState<ContributionRecord[]>([]);
  const [savedRepositories, setSavedRepositories] = useState<SavedRepositoryRecord[]>([]);
  const [savedIssues, setSavedIssues] = useState<SavedIssueRecord[]>([]);
  const [savedResources, setSavedResources] = useState<SavedResourceRecord[]>([]);
  const [recentlyViewedIssues, setRecentlyViewedIssues] = useState<RecentlyViewedIssueItem[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const storageKey = user?.uid ? `oc_recent_issues_${user.uid}` : 'oc_recent_issues_guest';

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setRecentlyViewedIssues(raw ? (JSON.parse(raw) as RecentlyViewedIssueItem[]) : []);
    } catch {
      setRecentlyViewedIssues([]);
    }
  }, [storageKey]);

  const recordViewedIssue = useCallback(
    (item: Omit<RecentlyViewedIssueItem, 'viewedAt'>) => {
      setRecentlyViewedIssues((prev) => {
        const next: RecentlyViewedIssueItem[] = [
          { ...item, viewedAt: new Date().toISOString() },
          ...prev.filter((p) => p.htmlUrl !== item.htmlUrl),
        ].slice(0, 6);
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [storageKey]
  );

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
      setSavedResources([]);
      return;
    }
    try {
      const data = await contributionService.listAll();
      setContributions(data.contributions);
      setSavedRepositories(data.savedRepositories);
      setSavedIssues(data.savedIssues);
      setSavedResources(data.savedResources || []);
    } catch {
      // ignore gracefully
    }
  }, [user]);

  useEffect(() => {
    setProfile(null);
    setContributions([]);
    setSavedRepositories([]);
    setSavedIssues([]);
    setSavedResources([]);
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
        savedResources,
        recentlyViewedIssues,
        loadingProfile,
        refreshProfile,
        refreshContributions,
        recordViewedIssue,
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
