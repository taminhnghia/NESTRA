/**
 * Standalone NESTRA DEMO Firebase stub (/demo).
 * Firebase Auth is permanently disabled in DEMO mode — zero SDK initialization,
 * zero external project config, zero network calls.
 */

export interface FirebaseUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  getIdToken: () => Promise<string>;
}

export const auth = { currentUser: null as FirebaseUser | null };

export async function signInWithGoogle(): Promise<FirebaseUser> {
  throw new Error('Firebase Auth bị tắt trong môi trường NESTRA DEMO.');
}

export async function logOut(): Promise<void> {
  // No-op in DEMO mode
}

export function subscribeToAuth(callback: (user: FirebaseUser | null) => void): () => void {
  callback(null);
  return () => {};
}

export async function authFetch(_input: string, _init: RequestInit = {}): Promise<Response> {
  throw new Error('Backend Auth API bị tắt trong môi trường NESTRA DEMO.');
}
