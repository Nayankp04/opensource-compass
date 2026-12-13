import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { firebaseAuth, isFirebaseClientConfigured } from './config';

export function mapFirebaseError(codeOrMessage: string): string {
  const msg = codeOrMessage.toLowerCase();
  if (msg.includes('user-not-found') || msg.includes('invalid-credential')) {
    return 'No account matched that email and password. Please verify your credentials.';
  }
  if (msg.includes('wrong-password')) {
    return 'Incorrect password. Try again or use "Forgot password".';
  }
  if (msg.includes('email-already-in-use')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (msg.includes('weak-password')) {
    return 'Password should be at least 6 characters long.';
  }
  if (msg.includes('popup-closed-by-user')) {
    return 'Google sign-in popup was closed before completion.';
  }
  return 'Authentication error occurred. Please check your configuration and try again.';
}

export async function firebaseSignUp(email: string, password: string, displayName: string): Promise<User> {
  if (!isFirebaseClientConfigured || !firebaseAuth) {
    throw new Error('Firebase Authentication is not configured in frontend/.env');
  }
  const cred = await createUserWithEmailAndPassword(firebaseAuth, email, password);
  if (displayName) {
    await updateProfile(cred.user, { displayName });
  }
  return cred.user;
}

export async function firebaseSignIn(email: string, password: string): Promise<User> {
  if (!isFirebaseClientConfigured || !firebaseAuth) {
    throw new Error('Firebase Authentication is not configured in frontend/.env');
  }
  const cred = await signInWithEmailAndPassword(firebaseAuth, email, password);
  return cred.user;
}

export async function firebaseGoogleSignIn(): Promise<User> {
  if (!isFirebaseClientConfigured || !firebaseAuth) {
    throw new Error('Firebase Authentication is not configured in frontend/.env');
  }
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(firebaseAuth, provider);
  return cred.user;
}

export async function firebaseResetPassword(email: string): Promise<void> {
  if (!isFirebaseClientConfigured || !firebaseAuth) {
    throw new Error('Firebase Authentication is not configured in frontend/.env');
  }
  await sendPasswordResetEmail(firebaseAuth, email);
}

export async function firebaseLogout(): Promise<void> {
  if (firebaseAuth) {
    await signOut(firebaseAuth);
  }
}
