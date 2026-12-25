const AUTH_ERROR_MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "Invalid email or password.",
  "auth/wrong-password": "Invalid email or password.",
  "auth/user-not-found": "Invalid email or password.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/missing-password": "Enter your password.",
  "auth/weak-password": "Choose a stronger password.",
  "auth/email-already-in-use": "An account already exists with this email. Try signing in instead.",
  "auth/user-disabled": "This account has been disabled. Contact an administrator.",
  "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
  "auth/network-request-failed": "Network error. Check your connection and try again.",
  "auth/popup-closed-by-user": "Sign-in was cancelled.",
  "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups or try again.",
  "auth/cancelled-popup-request": "Sign-in was cancelled.",
  "auth/account-exists-with-different-credential": "An account already exists with this email using another sign-in method.",
  "auth/credential-already-in-use": "This sign-in method is already linked to another account.",
  "auth/operation-not-allowed": "This sign-in method is not enabled. Contact an administrator.",
  "auth/operation-not-supported-in-this-environment": "Google sign-in is not supported in this browser. Open in Chrome or Safari.",
  "auth/unauthorized-domain": "Sign-in is not available from this domain. Contact an administrator.",
  "auth/invalid-verification-code": "The verification code is incorrect.",
  "auth/code-expired": "The verification code has expired. Request a new one.",
  "auth/session-cookie-expired": "Your session expired. Please sign in again.",
  "auth/user-token-expired": "Your session expired. Please sign in again.",
  "auth/requires-recent-login": "Please sign in again and retry.",
  "auth/web-storage-unsupported": "Your browser is blocking storage needed for sign-in.",
  "auth/internal-error": "Sign-in failed. Please try again.",
  "auth/credential-already-in-use-google": "This Google account is already linked to another user.",
}

export function authErrorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code || "").toLowerCase()
      : ""
  if (code && AUTH_ERROR_MESSAGES[code]) return AUTH_ERROR_MESSAGES[code]

  const message = err instanceof Error ? err.message : typeof err === "string" ? err : ""
  const matchedCode = /auth\/[a-z0-9-]+/i.exec(message)?.[0]?.toLowerCase()
  if (matchedCode && AUTH_ERROR_MESSAGES[matchedCode]) return AUTH_ERROR_MESSAGES[matchedCode]

  if (matchedCode || /^Firebase:/i.test(message)) return fallback
  return message || fallback
}
