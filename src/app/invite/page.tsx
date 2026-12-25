"use client"

import { Suspense, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { GoogleAuthProvider, getRedirectResult, signInWithRedirect, type User } from "firebase/auth"
import { Loader2, MailCheck, ShieldAlert } from "lucide-react"

import { Button } from "@/components/ui/button"
import { auth } from "@/lib/firebase"
import { authErrorMessage } from "@/lib/authErrorMessage"

interface InviteInfo {
  fullName: string
  email?: string | null
  role?: "reporter" | "editor"
  expiresAt?: string
}

function InviteContent() {
  const params = useSearchParams()
  const token = params.get("token") || ""
  const [invite, setInvite] = useState<InviteInfo | null>(null)
  const [loadingInvite, setLoadingInvite] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!token) {
      setError("Invite token is missing.")
      setLoadingInvite(false)
      return
    }
    try {
      localStorage.setItem("pendingInviteToken", token)
    } catch {}
    fetch(`/api/invite/validate?token=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(body?.error || "This invite is not valid")
        setInvite(body as InviteInfo)
      })
      .catch((e) => setError(e instanceof Error ? e.message : "This invite is not valid"))
      .finally(() => setLoadingInvite(false))
  }, [token])

  async function finishInviteSignIn(user: User) {
    const idToken = await user.getIdToken()
    const claim = await fetch("/api/invite/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, idToken }),
    })
    const claimBody = await claim.json().catch(() => ({}))
    if (!claim.ok) throw new Error(claimBody?.error || "Could not accept the invite")

    const freshToken = await user.getIdToken(true)
    const login = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: freshToken }),
    })
    const loginBody = await login.json().catch(() => ({}))
    if (!login.ok) throw new Error(loginBody?.message || "Invite accepted, but sign-in failed")
    try {
      localStorage.removeItem("pendingInviteToken")
    } catch {}
    window.location.href = claimBody?.role === "editor" ? "/news" : "/pitches"
  }

  useEffect(() => {
    if (!token) return
    let cancelled = false
    getRedirectResult(auth)
      .then(async (result) => {
        if (cancelled || !result?.user) return
        setLoading(true)
        setError(null)
        try {
          await finishInviteSignIn(result.user)
        } catch (e) {
          if (!cancelled) setError(authErrorMessage(e, "Could not accept the invite"))
        } finally {
          if (!cancelled) setLoading(false)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  async function acceptWithGoogle() {
    setError(null)
    setLoading(true)
    try {
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: "select_account" })
      await signInWithRedirect(auth, provider)
    } catch (e) {
      setError(authErrorMessage(e, "Google sign-in failed"))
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
        className="relative w-full max-w-md rounded-2xl border border-white/30 bg-white/10 p-8 shadow-2xl text-white"
        style={{ backdropFilter: "blur(10px)" }}
      >
        <div className="flex flex-col items-center text-center">
          <img src="/SALT-MEDIA-Logo.png" alt="Salt Media" className="mb-5 h-10 w-auto" />
          <h1 className="text-2xl font-bold">Salt Media Story Desk</h1>

          {loadingInvite ? (
            <p className="mt-6 flex items-center gap-2 text-sm text-white/60">
              <Loader2 className="animate-spin" size={16} /> Checking your invite…
            </p>
          ) : invite ? (
            <>
              <div className="mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-green-500/15 text-green-300">
                <MailCheck size={24} />
              </div>
              <p className="mt-3 text-sm text-white/80">
                Hi <span className="font-semibold text-white">{invite.fullName}</span>, you’ve been invited
                as {invite.role === "editor" ? "an editor" : "a reporter"}.
              </p>
              <p className="mt-1 text-xs text-white/50">
                {invite.email ? (
                  <>
                    Sign in with Google using <span className="text-white/80">{invite.email}</span>.
                  </>
                ) : (
                  "Continue with Google to create your account and accept the invite."
                )}
              </p>
              <Button onClick={acceptWithGoogle} disabled={loading} className="mt-6 w-full">
                {loading ? <Loader2 className="animate-spin" size={16} /> : null}
                Continue with Google
              </Button>
            </>
          ) : (
            <div className="mt-6 flex flex-col items-center text-red-200">
              <ShieldAlert size={28} />
              <p className="mt-2 text-sm">{error || "This invite link is invalid."}</p>
            </div>
          )}

          {error && invite && (
            <p className="mt-4 rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {error}
            </p>
          )}
          {invite?.expiresAt && (
            <p className="mt-4 text-[11px] text-white/40">
              Invite expires {new Date(invite.expiresAt).toLocaleDateString()}.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export default function InvitePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-white/60">
          Loading invite…
        </div>
      }
    >
      <InviteContent />
    </Suspense>
  )
}
