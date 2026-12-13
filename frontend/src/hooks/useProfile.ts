import { useUserContext } from '../context/UserContext';

export function useProfile() {
  const { profile, loadingProfile, refreshProfile, setProfile } = useUserContext();
  return { profile, loadingProfile, refreshProfile, setProfile };
}
