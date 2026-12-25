"use client"

import Link from "next/link"
import { Download, Loader2 } from "lucide-react"

import { useAuth } from "@/context/AuthContext"
import { formatBytes, useStoryDownloads } from "@/lib/api/stories"
import { adminHasPageTag } from "@/lib/pageTags"

export default function DownloadTray() {
  const { role, tags } = useAuth()
  const enabled =
    role === "reporter" ||
    role === "editor" ||
    (role === "admin" && adminHasPageTag(tags, "stories"))
  const { data: jobs = [] } = useStoryDownloads(enabled)

  if (!enabled || jobs.length === 0) return null

  return (
    <div className="fixed bottom-4 right-4 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-white/15 bg-zinc-950/95 text-white shadow-2xl backdrop-blur-md">
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2 text-xs font-semibold">
        <Download size={14} className="text-yellow-300" />
        Background downloads
        <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/70">
          {jobs.length}
        </span>
      </div>
      <div className="max-h-64 space-y-2 overflow-y-auto p-2">
        {jobs.map((job) => {
          const pct = Math.max(0, Math.min(100, job.progress || 0))
          const known = (job.bytes_total || 0) > 0
          return (
            <Link
              key={job.id}
              href={`/stories/${job.story_id}`}
              className="block rounded-lg border border-white/10 bg-white/5 p-2.5 transition-colors hover:bg-white/10"
            >
              <div className="flex items-center gap-2 text-xs">
                {job.status === "downloading" ? (
                  <Loader2 size={13} className="shrink-0 animate-spin text-yellow-300" />
                ) : (
                  <Download size={13} className="shrink-0 text-blue-300" />
                )}
                <span className="min-w-0 flex-1 truncate">{job.stories?.title || "Story media"}</span>
                <span className="shrink-0 text-[10px] uppercase tracking-wide text-white/40">
                  {job.provider.replace("_", " ")}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded bg-white/10">
                <div
                  className={`h-full bg-yellow-300 transition-all ${known ? "" : "animate-pulse"}`}
                  style={{ width: known ? `${pct}%` : "35%" }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] text-white/45">
                <span>
                  {job.status === "queued"
                    ? "Queued"
                    : known
                      ? `${pct}% of ${formatBytes(job.bytes_total)}`
                      : `Downloading… ${formatBytes(job.bytes_downloaded)}`}
                </span>
                {job.status === "downloading" && known && <span>{formatBytes(job.bytes_downloaded)}</span>}
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
