"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Download, Link2, Loader2, Mic, Music, RefreshCw, Tv, Video } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { formatBytes } from "@/lib/api/stories"

interface PromoEntry {
  id: string
  name: string
  phone: string
  category: "tv" | "radio"
  media_kind: "video" | "audio"
  mime_type?: string | null
  original_filename?: string | null
  size_bytes?: number | null
  status?: string | null
  created_at?: string | null
}

const WHATSAPP_PROMO_LINE = "256776495481"

export default function SseMunnyoPage() {
  const params = useParams<{ category: string }>()
  const category = params?.category === "radio" ? "radio" : "tv"
  const [entries, setEntries] = useState<PromoEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/ssemunnyo?category=${category}`, { cache: "no-store" })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || "Could not load entries")
      setEntries(body.entries || [])
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load entries")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category])

  const isTv = category === "tv"

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">
            <Mic size={14} />
            Promotional Campaign
          </div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">SseMunnyo</h1>
          <p className="mt-1 max-w-2xl text-xs text-white/60 sm:text-sm">
            Presenter Mimic Competition — entries received on WhatsApp {`+${WHATSAPP_PROMO_LINE}`}. Users send
            <span className="mx-1 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-white">Ssemunnyo</span>
            to start, then their name and a video or audio performance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/ssemunnyo/connect">
            <Button variant="outline">
              <Link2 size={15} />
              Connect WhatsApp
            </Button>
          </Link>
          <Button variant="outline" onClick={() => load()} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" size={15} /> : <RefreshCw size={15} />}
            Refresh
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/ssemunnyo/tv"
          className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm transition ${
            isTv
              ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
              : "border-white/15 bg-white/5 text-white/70 hover:bg-white/10"
          }`}
        >
          <Tv size={15} />
          TV Entries
        </Link>
        <Link
          href="/ssemunnyo/radio"
          className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm transition ${
            !isTv
              ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
              : "border-white/15 bg-white/5 text-white/70 hover:bg-white/10"
          }`}
        >
          <Music size={15} />
          Radio Entries
        </Link>
        <Badge className="ml-auto border-white/20 bg-white/10 text-white/70">
          {isTv ? "Video entries" : "Audio entries"} · {entries.length}
        </Badge>
      </div>

      {error && (
        <div className="rounded-md border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      )}

      {!loading && !error && entries.length === 0 && (
        <div className="frosted-glass py-14 text-center">
          {isTv ? (
            <Video className="mx-auto mb-3 text-white/25" size={30} />
          ) : (
            <Music className="mx-auto mb-3 text-white/25" size={30} />
          )}
          <p className="text-sm text-white/60">No {isTv ? "TV video" : "Radio audio"} entries yet.</p>
          <p className="mt-1 text-xs text-white/35">
            Send <span className="font-mono text-white/60">Ssemunnyo</span> to +{WHATSAPP_PROMO_LINE} to register.
          </p>
        </div>
      )}

      {!loading && !error && entries.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {entries.map((entry) => (
            <div key={entry.id} className="frosted-glass space-y-3 p-4">
              <div className="flex flex-wrap items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-white">{entry.name}</h2>
                  <p className="mt-0.5 text-xs text-white/50">
                    {entry.phone}
                    {entry.created_at ? ` · ${new Date(entry.created_at).toLocaleString()}` : ""}
                  </p>
                </div>
                <Badge className="border-amber-400/30 bg-amber-500/15 text-amber-200">
                  {isTv ? "TV" : "Radio"}
                </Badge>
              </div>

              <div className="overflow-hidden rounded-lg border border-white/10 bg-black/40">
                {entry.media_kind === "video" ? (
                  <video
                    controls
                    preload="metadata"
                    src={`/api/ssemunnyo/media/${entry.id}`}
                    className="max-h-[360px] w-full bg-black"
                  />
                ) : (
                  <div className="p-4">
                    <audio
                      controls
                      preload="metadata"
                      src={`/api/ssemunnyo/media/${entry.id}`}
                      className="w-full"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-white/50">
                <span className="min-w-0 flex-1 truncate">{entry.original_filename || entry.id}</span>
                <span>{formatBytes(entry.size_bytes || 0)}</span>
                <a
                  href={`/api/ssemunnyo/media/${entry.id}?download=1`}
                  className="inline-flex items-center gap-1 rounded-md border border-white/20 px-2.5 py-1 text-xs text-white/80 hover:bg-white/10"
                >
                  <Download size={13} />
                  Download
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
