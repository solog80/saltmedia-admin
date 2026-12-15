import type { NextRequest } from "next/server";

export const STAFF_ROLES = ["admin", "editor", "moderator", "reporter", "accounts"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export interface StaffSession {
  /** Firebase uid (user_id / sub claim). */
  uid: string;
  role: string;
}

/** Decodes the full staff session (uid + role) from the session cookie value. */
export function sessionFromCookieValue(token?: string): StaffSession | null {
  if (!token) return null;
  try {
    const payload = token.split(".")[1];
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof decoded?.exp === "number" && decoded.exp * 1000 <= Date.now()) {
      return null;
    }
    const role = (decoded?.role as string) || "";
    const uid =
      (decoded?.user_id as string) ||
      (decoded?.sub as string) ||
      (decoded?.uid as string) ||
      "";
    if (!role || !uid) return null;
    return { uid, role };
  } catch {
    return null;
  }
}

export function sessionFromRequest(request: NextRequest): StaffSession | null {
  return sessionFromCookieValue(request.cookies.get("firebaseToken")?.value);
}

/** Decodes the Firebase session/ID token stored in the httpOnly cookie and returns its role claim if unexpired. */
export function roleFromCookieValue(token?: string): string | null {
  if (!token) return null;
  try {
    const payload = token.split(".")[1];
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof decoded?.exp === "number" && decoded.exp * 1000 <= Date.now()) {
      return null;
    }
    return (decoded?.role as string) ?? null;
  } catch {
    return null;
  }
}

export function sessionRole(request: NextRequest): string | null {
  return roleFromCookieValue(request.cookies.get("firebaseToken")?.value);
}

/** True when the caller is any authenticated staff role. */
export function isStaff(request: NextRequest): boolean {
  const role = sessionRole(request);
  return !!role && (STAFF_ROLES as readonly string[]).includes(role);
}

/** True when the caller has exactly the given role(s). */
export function hasRole(request: NextRequest, ...roles: string[]): boolean {
  const role = sessionRole(request);
  return !!role && roles.includes(role);
}
