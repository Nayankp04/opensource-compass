import { doc, getDoc, setDoc } from 'firebase/firestore';
import { firebaseDb, isFirebaseClientConfigured } from './config';
import { DeveloperProfile } from '../types/user';

export async function getFirestoreProfileDirect(uid: string): Promise<DeveloperProfile | null> {
  if (!isFirebaseClientConfigured || !firebaseDb) return null;
  const snap = await getDoc(doc(firebaseDb, 'developerProfiles', uid));
  return snap.exists() ? (snap.data() as DeveloperProfile) : null;
}

export async function saveFirestoreProfileDirect(
  uid: string,
  profile: Partial<DeveloperProfile>
): Promise<void> {
  if (!isFirebaseClientConfigured || !firebaseDb) return;
  await setDoc(doc(firebaseDb, 'developerProfiles', uid), profile, { merge: true });
}
