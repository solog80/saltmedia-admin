"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft, CheckCircle2, Loader2, RefreshCw, Smartphone } from "lucide-react"

import { Button } from "@/components/ui/button"

interface PairingState {
  status?: string
  phone?: string
  pushName?: string
  qrCode?: string
  error?: string
}

export default function SseMunnyoConnectPage() {
  const [state, setState] = useState<PairingState>({})
  const [loading, setLoading] = useState(true)

  async function load() {
    try {
      const res = await fetch("/api/ssemunnyo/qr", { cache: "no-store" })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || "Could not load WhatsApp pairing")
      setState(body as PairingState)
    } catch (e) {
      setState({ error: e instanceof Error ? e.message : "Could not load WhatsApp pairing" })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    const timer = setInterval(() => void load(), 2500)
    return () => clearInterval(timer)
  }, [])

  const connected = state.status === "ready" || state.status === "connected"

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <Link href="/ssemunnyo/tv" className="mb-3 inline-flex items-center gap-2 text-xs text-white/50 hover:text-white">
          <ArrowLeft size={14} />
          Back to SseMunnyo
        </Link>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Connect SseMunnyo WhatsApp</h1>
        <p className="mt-1 text-xs text-white/60 sm:text-sm">
          Pair the SseMunnyo line <span className="font-mono text-white/80">+256776495481</span> with OpenWA.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="frosted-glass flex min-h-[460px] flex-col items-center justify-center p-6 text-center">
          {loading && !state.qrCode && !state.error && (
            <Loader2 className="animate-spin text-white/50" size={30} />
          )}
          {state.error && <p className="text-sm text-red-300">{state.error}</p>}
          {connected && (
            <>
              <CheckCircle2 className="text-green-300" size={46} />
              <h2 className="mt-3 text-lg font-semibold text-white">WhatsApp connected</h2>
              <p className="mt-1 text-sm text-white/60">
                {state.pushName || "SseMunnyo"} {state.phone ? `(+${state.phone})` : ""}
              </p>
              <div className="mt-5 flex gap-2">
                <Link href="/ssemunnyo/tv">
                  <Button>View TV entries</Button>
                </Link>
                <Link href="/ssemunnyo/radio">
                  <Button variant="outline">View Radio entries</Button>
                </Link>
              </div>
            </>
          )}
          {!connected && state.qrCode && (
            <>
              <img
                src={state.qrCode}
                alt="SseMunnyo WhatsApp pairing QR"
                className="h-72 w-72 rounded-xl bg-white p-3"
              />
              <p className="mt-3 text-xs text-white/50">
                QR refreshes automatically. Status: <span className="text-white/80">{state.status || "waiting"}</span>
              </p>
            </>
          )}
          {!loading && !state.error && !connected && !state.qrCode && (
            <p className="text-sm text-white/50">Waiting for QR code…</p>
          )}
        </div>

        <div className="space-y-4">
          <div className="frosted-glass p-5">
            <h2 className="text-sm font-semibold text-white">Pair with QR (recommended on iPhone)</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-white/70">
              <li>Open this page on a computer screen.</li>
              <li>On <span className="font-mono text-white">+256776495481</span>, open WhatsApp → Settings → Linked devices → Link a device.</li>
              <li>Scan the QR on this screen with the phone camera.</li>
              <li>Wait for this page to show “WhatsApp connected”.</li>
            </ol>
          </div>
          <div className="frosted-glass p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Smartphone size={16} className="text-amber-300" />
              Why QR instead of the code
            </h2>
            <p className="mt-2 text-sm text-white/60">
              The phone-number pairing code can sit on “Logging in…” on iPhone and expires quickly. The rotating QR on
              this page is the standard linked-device method. Keep this page open while scanning.
            </p>
            <Button variant="outline" className="mt-4" onClick={() => load()} disabled={loading}>
              {loading ? <Loader2 className="animate-spin" size={14} /> : <RefreshCw size={14} />}
              Refresh now
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
