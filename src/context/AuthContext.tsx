'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onIdTokenChanged, User } from 'firebase/auth';
import { auth } from '@/lib/firebase';

interface AuthContextType {
  user: User | null;
  uid: string | null;
  role: string | null;
  tags: string[] | null;
  isReporter: boolean | null;
  isPermanent: boolean | null;
  loading: boolean;
  refreshSession: (forceRefresh?: boolean) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  uid: null,
  role: null,
  tags: null,
  isReporter: null,
  isPermanent: null,
  loading: true,
  refreshSession: async () => false,
});

const PROACTIVE_REFRESH_INTERVAL_MS = 45 * 60 * 1000; // 45 min
const VISIBILITY_STALE_MS = 30 * 60 * 1000; // 30 min
const ONLINE_STALE_MS = 5 * 60 * 1000; // 5 min
const SKIP_INTERCEPT_PATHS = ['/api/login', '/api/logout', '/api/hls', '/api/whep'];

// Module-level state so the fetch interceptor and AuthProvider share one
// deduplicated refresh lock and never recurse through patched window.fetch.
let rawFetch: typeof window.fetch | null = null;
let interceptorInstalled = false;
let lastSyncSuccessAt = 0;
let refreshInFlight: Promise<boolean> | null = null;
// Admins refresh their ID token once per page load so page-tag changes made by
// another admin take effect on the next reload instead of waiting for the
// token/claims cache to expire.
let adminClaimsRefreshed = false;

function getRawFetch(): typeof window.fetch {
  if (!rawFetch && typeof window !== 'undefined') {
    rawFetch = window.fetch.bind(window);
  }
  return rawFetch || fetch;
}

async function syncCookieFromFirebase(
  forceRefresh = false,
  targetUser?: User | null
): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      let u = targetUser;
      if (u === undefined) {
        await auth.authStateReady();
        u = auth.currentUser;
      }
      if (!u) return false;

      const idToken = await u.getIdToken(forceRefresh);
      const res = await getRawFetch()('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });

      if (res.ok) {
        lastSyncSuccessAt = Date.now();
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

function getSameOriginApiPathname(input: RequestInfo | URL): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const rawUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const url = new URL(rawUrl, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    if (!url.pathname.startsWith('/api/')) return null;
    if (SKIP_INTERCEPT_PATHS.some((p) => url.pathname.startsWith(p))) return null;
    return url.pathname;
  } catch {
    return null;
  }
}

async function isUnauthorizedSessionResponse(res: Response): Promise<boolean> {
  if (res.status === 401) return true;
  if (res.status !== 403) return false;
  try {
    const data = await res.clone().json();
    const msg = String(data?.error ?? data?.message ?? '').trim();
    return msg === 'Unauthorized';
  } catch {
    return false;
  }
}

function redirectToLoginIfNeeded() {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/login')) return;
  window.location.href = '/login';
}

function installAuthFetchInterceptor() {
  if (typeof window === 'undefined' || interceptorInstalled) return;
  const originalFetch = getRawFetch();
  interceptorInstalled = true;

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const apiPath = getSameOriginApiPathname(input);
    if (!apiPath) {
      return originalFetch(input, init);
    }

    // Streaming request bodies cannot be replayed after consumption.
    const canReplay = !(init?.body instanceof ReadableStream);
    let retryRequest: Request | null = null;
    if (canReplay && input instanceof Request) {
      try {
        retryRequest = input.clone();
      } catch {
        retryRequest = null;
      }
    }

    const res = await originalFetch(input, init);
    if (res.status !== 401 && res.status !== 403) {
      return res;
    }

    // Only intercept session-level auth errors; leave role-specific 403s intact
    // unless we can transparently refresh the cookie and retry.
    const isSessionAuthError = await isUnauthorizedSessionResponse(res);
    if (!isSessionAuthError && res.status === 403) {
      return res;
    }

    const refreshed = await syncCookieFromFirebase(true);
    if (refreshed && canReplay && (!(input instanceof Request) || retryRequest)) {
      const retryRes = await originalFetch(retryRequest ?? input, retryRequest ? undefined : init);
      return retryRes;
    }

    // Refresh failed (e.g. Firebase user signed out or revoked): if the server
    // confirmed the session cookie is missing/expired, route cleanly to /login.
    if (!refreshed && isSessionAuthError) {
      redirectToLoginIfNeeded();
    }

    return res;
  };
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  // Install synchronously on client render so child effects on initial mount
  // already benefit from automatic 401/403 session refresh and retry.
  installAuthFetchInterceptor();

  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [claimTags, setClaimTags] = useState<string[] | null>(null);
  const [sessionRole, setSessionRole] = useState<string | null>(null);
  const [sessionUid, setSessionUid] = useState<string | null>(null);
  const [sessionTags, setSessionTags] = useState<string[] | null>(null);
  const [sessionIsReporter, setSessionIsReporter] = useState<boolean | null>(null);
  const [sessionIsPermanent, setSessionIsPermanent] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  // The server session cookie is what every API route trusts. Use it as a
  // fallback so client-side role gates still work when the Firebase client SDK
  // session is missing/stale but the httpOnly cookie is valid.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/session", { cache: "no-store", credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (cancelled) return;
        if (body?.role) setSessionRole(String(body.role));
        if (body?.uid) setSessionUid(String(body.uid));
        if (Array.isArray(body?.tags)) setSessionTags(body.tags.map(String));
        else if (body?.tags === null) setSessionTags(null);
        if (typeof body?.isReporter === "boolean") setSessionIsReporter(body.isReporter);
        if (typeof body?.isPermanent === "boolean") setSessionIsPermanent(body.isPermanent);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshSession = useCallback(async (forceRefresh = true): Promise<boolean> => {
    return syncCookieFromFirebase(forceRefresh);
  }, []);

  useEffect(() => {
    const syncUser = async (u: User | null) => {
      setUser(u);
      if (u) {
        try {
          let tokenResult = await u.getIdTokenResult();
          const claimRole = (tokenResult.claims.role as string) || null;
          if (claimRole === 'admin' && !adminClaimsRefreshed) {
            adminClaimsRefreshed = true;
            await u.getIdToken(true);
            tokenResult = await u.getIdTokenResult();
          }
          setRole((tokenResult.claims.role as string) || null);
          const rawTags = tokenResult.claims.tags;
          setClaimTags(Array.isArray(rawTags) ? rawTags.map(String) : null);
          await syncCookieFromFirebase(false, u);
        } catch {
          setRole(null);
          setClaimTags(null);
        }
      } else {
        adminClaimsRefreshed = false;
        setRole(null);
        setClaimTags(null);
      }
      setLoading(false);
    };

    const unsubscribe = onIdTokenChanged(auth, (u) => {
      void syncUser(u);
    });

    // Proactive refresh while tab stays open, wakes from sleep, or reconnects.
    const maybeRefreshIfStale = (maxAgeMs: number) => {
      if (!auth.currentUser) return;
      if (Date.now() - lastSyncSuccessAt >= maxAgeMs) {
        void syncCookieFromFirebase(true, auth.currentUser);
      }
    };

    const intervalId = window.setInterval(() => {
      maybeRefreshIfStale(PROACTIVE_REFRESH_INTERVAL_MS);
    }, PROACTIVE_REFRESH_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        maybeRefreshIfStale(VISIBILITY_STALE_MS);
      }
    };
    const onFocus = () => maybeRefreshIfStale(VISIBILITY_STALE_MS);
    const onOnline = () => maybeRefreshIfStale(ONLINE_STALE_MS);

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);

    return () => {
      unsubscribe();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        uid: sessionUid || user?.uid || null,
        role: sessionRole || role,
        tags: claimTags ?? sessionTags,
        isReporter: sessionIsReporter,
        isPermanent: sessionIsPermanent,
        loading,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
