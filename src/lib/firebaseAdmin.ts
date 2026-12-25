import admin from "firebase-admin";

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  });
}

export const firebaseAdmin = admin;

// Firebase session cookies support up to 14 days (in seconds / milliseconds).
export const SESSION_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 14;
export const SESSION_COOKIE_EXPIRES_IN_MS = SESSION_COOKIE_MAX_AGE_SECONDS * 1000;

export interface SessionUser {
  uid: string;
  email?: string;
  role?: string;
  tags?: string[];
}

/**
 * Verifies the Firebase session cookie (or legacy ID token) from the httpOnly
 * cookie and returns the decoded session (uid/email/role). Returns null when
 * absent, invalid, or expired.
 */
export async function verifySession(token?: string): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const decoded = await admin.auth().verifySessionCookie(token, false);
    return {
      uid: decoded.uid,
      email: decoded.email ?? undefined,
      role: (decoded.role as string) ?? undefined,
      tags: Array.isArray(decoded.tags) ? (decoded.tags as string[]) : undefined,
    };
  } catch {
    // Fallback for browsers still holding a 1-hour ID token cookie before re-sync.
    try {
      const decoded = await admin.auth().verifyIdToken(token);
      return {
        uid: decoded.uid,
        email: decoded.email ?? undefined,
        role: (decoded.role as string) ?? undefined,
        tags: Array.isArray(decoded.tags) ? (decoded.tags as string[]) : undefined,
      };
    } catch {
      return null;
    }
  }
}
