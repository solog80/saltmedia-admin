"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { GoogleAuthProvider, getRedirectResult, signInWithRedirect, signOut, type User } from "firebase/auth"
import { Loader2, MailCheck, ShieldAlert } from "lucide-react"

import { auth } from "@/lib/firebase"
import { authErrorMessage } from "@/lib/authErrorMessage"

const STAFF_ROLES = ["admin", "moderator", "editor", "reporter", "accounts"]

export default function RegisterPage() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ email: string; role: string } | null>(null)

  async function signInWithRole(user: User, role: string) {
    const freshToken = await user.getIdToken(true)
    const login = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: freshToken }),
    })
    const loginBody = await login.json().catch(() => ({}))
    if (!login.ok) throw new Error(loginBody?.message || "Sign-in failed")
    window.location.href =
      role === "reporter"
        ? "/pitches"
        : role === "editor"
          ? "/news"
          : role === "accounts"
            ? "/payouts"
            : "/home"
  }

  async function finishRegistration(user: User) {
    const idToken = await user.getIdToken()

    // If this browser opened an invite link earlier, claim that invite instead
    // of creating a viewer account; the invite defines the correct staff role.
    let pendingInviteToken = ""
    try {
      pendingInviteToken = localStorage.getItem("pendingInviteToken") || ""
    } catch {}
    if (pendingInviteToken) {
      const claim = await fetch("/api/invite/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: pendingInviteToken, idToken }),
      })
      const claimBody = await claim.json().catch(() => ({}))
      if (claim.ok) {
        try {
          localStorage.removeItem("pendingInviteToken")
        } catch {}
        await signInWithRole(user, String(claimBody?.role || "reporter"))
        return
      }
    }

    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data?.error || "Could not create your account")

    const role = String(data?.role || "viewer")
    if (STAFF_ROLES.includes(role)) {
      await signInWithRole(user, role)
      return
    }

    setDone({ email: user.email || "", role })
    await signOut(auth).catch(() => {})
  }

  useEffect(() => {
    let cancelled = false
    getRedirectResult(auth)
      .then(async (result) => {
        if (cancelled || !result?.user) return
        setLoading(true)
        setError(null)
        try {
          await finishRegistration(result.user)
        } catch (e) {
          if (!cancelled) setError(authErrorMessage(e, "Could not create your account"))
        } finally {
          if (!cancelled) setLoading(false)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  async function handleGoogle() {
    setError(null)
    setLoading(true)
    try {
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: "select_account" })
      await signInWithRedirect(auth, provider)
    } catch (e) {
      setError(authErrorMessage(e, "Google sign-up failed"))
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 flex items-center justify-center overflow-hidden p-4"
      style={{
        backgroundImage: "url('/Dolmites.jpg')",
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <div className="fixed inset-0 bg-black/20" />
      <div
        className="relative w-full max-w-md rounded-2xl border border-white/30 bg-white/10 p-8 text-white shadow-2xl"
        style={{ backdropFilter: "blur(10px)" }}
      >
        <div className="flex flex-col items-center text-center">
          <img src="/SALT-MEDIA-Logo.png" alt="Salt Media" className="mb-5 h-10 w-auto" />
          <h1 className="text-2xl font-bold">Create Account</h1>

          {done ? (
            <>
              <div className="mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-green-500/15 text-green-300">
                <MailCheck size={24} />
              </div>
              <p className="mt-3 text-sm text-white/80">
                Your account for <span className="font-semibold text-white">{done.email}</span> has been created.
              </p>
              <p className="mt-2 text-xs text-white/60">
                An administrator needs to assign your Story Desk role before you can sign in.
              </p>
              <Link
                href="/login"
                className="mt-6 inline-flex w-full items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 font-medium text-white transition hover:bg-blue-700"
              >
                Back to sign in
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2 text-xs text-white/60 sm:text-sm">
                Use your Google account to create an account. Already have one?{" "}
                <Link href="/login" className="text-white underline hover:text-white/80">
                  Sign in
                </Link>
              </p>
              {error && (
                <div className="mt-5 flex w-full items-start gap-2 rounded-lg border border-red-400/40 bg-red-400/10 p-3 text-left text-sm text-red-200">
                  <ShieldAlert size={16} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <button
                type="button"
                onClick={handleGoogle}
                disabled={loading}
                className="mt-6 flex w-full items-center justify-center rounded-lg border border-blue-400/30 bg-blue-500 px-4 py-2.5 font-medium text-white transition enabled:hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                ) : (
                  <img src="/google.svg" alt="Google" className="mr-2 h-5 w-5 invert" />
                )}
                Create account / Sign in with Google
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
