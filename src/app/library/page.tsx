"use client"

import { useMemo, useState } from "react"
import { Archive, Check, Download, Film, FileText, Link2, Music, Search } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import PlatformFilter from "@/app/components/stories/PlatformFilter"
import { useLibrary, type LibraryStory } from "@/lib/api/library"
import {
  createStoryMediaShareLink,
  downloadMediaUrl,
  formatBytes,
  type FilingStatus,
  type Platform,
  type StoryStatus,
} from "@/lib/api/stories"

const STATUS_LABEL: Record<StoryStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  changes_requested: "Changes requested",
  verified: "Approved",
  partially_verified: "Partially approved",
  rejected: "Rejected",
  not_aired: "Not aired",
  withdrawn: "Withdrawn",
}

const PLATFORM_LABEL: Record<Platform, string> = {
  tv: "TV",
  live_tv: "Live TV",
  radio: "Radio",
  live_radio: "Live Radio",
  website: "Website",
  social: "Social",
}

const FILING_LABEL: Record<FilingStatus, string> = {
  pending: "Pending",
  verified: "Approved",
  rejected: "Rejected",
  changes_requested: "Changes",
  not_aired: "Not aired",
  disputed: "Disputed",
}

const FILING_CLASS: Record<FilingStatus, string> = {
  pending: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  verified: "bg-green-500/15 text-green-300 border-green-500/30",
  rejected: "bg-red-500/15 text-red-300 border-red-500/30",
  changes_requested: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  not_aired: "bg-white/10 text-white/60 border-white/15",
  disputed: "bg-orange-500/15 text-orange-300 border-orange-500/30",
}

const STATUS_CLASS: Record<StoryStatus, string> = {
  draft: "bg-white/10 text-white/70 border-white/20",
  submitted: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  changes_requested: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  verified: "bg-green-500/15 text-green-300 border-green-500/30",
  partially_verified: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  rejected: "bg-red-500/15 text-red-300 border-red-500/30",
  not_aired: "bg-white/10 text-white/60 border-white/15",
  withdrawn: "bg-red-500/15 text-red-300 border-red-500/30",
}

function groupByDate(stories: LibraryStory[]): [string, LibraryStory[]][] {
  const map = new Map<string, LibraryStory[]>()
  for (const story of stories) {
    const key = story.story_date
    const list = map.get(key) || []
    list.push(story)
    map.set(key, list)
  }
  return [...map.entries()]
}

function prettyDate(date: string): string {
  const d = new Date(`${date}T00:00:00`)
  if (Number.isNaN(d.getTime())) return date
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  })
}

export default function LibraryPage() {
  const [copiedMediaLinkId, setCopiedMediaLinkId] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [platformFilter, setPlatformFilter] = useState("")
  const { data: stories = [], isLoading, isError, error } = useLibrary({ q: search, from, to, limit: 300 })
  const filteredStories = useMemo(
    () =>
      platformFilter
        ? stories.filter((s) => (s.story_filings || []).some((f) => f.platform === platformFilter))
        : stories,
    [stories, platformFilter],
  )
  const groups = useMemo(() => groupByDate(filteredStories), [filteredStories])

  async function handleCopyMediaLink(mediaId: string) {
    try {
      const share = await createStoryMediaShareLink(mediaId)
      await navigator.clipboard.writeText(share.url)
      setCopiedMediaLinkId(mediaId)
      setTimeout(() => setCopiedMediaLinkId((cur) => (cur === mediaId ? null : cur)), 2000)
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Could not copy media link")
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-white sm:text-3xl">
          <Archive size={26} className="text-yellow-300" />
          Digital Library
        </h1>
        <p className="mt-1 text-xs text-white/60 sm:text-sm">
          Archived stories are arranged on QNAP by date → platform → reporter → story, with
          metadata, script and original media files.
        </p>
      </div>

      <div className="frosted-glass space-y-3 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
          <Input
            className="pl-9"
            placeholder="Search archived stories…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") setSearch(searchInput.trim())
            }}
          />
        </div>
        <div>
          <Label htmlFor="library-from" className="text-white/60">
            From
          </Label>
          <Input id="library-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="library-to" className="text-white/60">
            To
          </Label>
          <Input id="library-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-white/50">Platform:</span>
          <PlatformFilter value={platformFilter} onChange={setPlatformFilter} />
        </div>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      )}

      {isError && (
        <div className="frosted-glass p-4 text-sm text-red-300">Failed to load the library: {String(error)}</div>
      )}

      {!isLoading && !isError && groups.length === 0 && (
        <div className="frosted-glass py-12 text-center">
          <Archive className="mx-auto mb-3 text-white/30" size={28} />
          <p className="text-sm text-white/50">
            {platformFilter
              ? `No archived ${PLATFORM_LABEL[platformFilter as Platform]} stories.`
              : "No archived stories yet. Close an audit day to archive it."}
          </p>
        </div>
      )}

      {!isLoading && !isError && groups.map(([date, items]) => (
        <div key={date} className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-white/50">{prettyDate(date)}</h2>
          {items.map((story) => {
            const media = story.story_media || []
            return (
              <div key={story.id} className="frosted-glass rounded-lg p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-white">{story.title}</h3>
                      <Badge className={STATUS_CLASS[story.status]}>{STATUS_LABEL[story.status]}</Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/50">
                      <span>{story.reporters?.full_name || story.reporter_id}</span>
                      {story.program && <span>{story.program}</span>}
                      {story.archived_at && (
                        <span>Archived {new Date(story.archived_at).toLocaleString()}</span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {(story.story_filings || []).map((f) => (
                        <Badge key={f.id} className={FILING_CLASS[f.status]}>
                          {PLATFORM_LABEL[f.platform] || f.platform} · {FILING_LABEL[f.status]}
                        </Badge>
                      ))}
                    </div>
                    {story.archive_path && (
                      <p className="mt-2 break-all font-mono text-[11px] text-white/35">
                        {story.archive_path}/
                      </p>
                    )}
                  </div>
                </div>

                {media.length > 0 && (
                  <div className="mt-3 space-y-2 border-t border-white/5 pt-3">
                    {media.map((m) => (
                      <div key={m.id} className="flex flex-wrap items-center gap-3 text-sm text-white/80">
                        {m.kind === "video" ? (
                          <Film size={15} className="text-white/50" />
                        ) : m.kind === "audio" ? (
                          <Music size={15} className="text-white/50" />
                        ) : (
                          <FileText size={15} className="text-white/50" />
                        )}
                        <span className="min-w-0 flex-1 truncate">
                          {m.original_filename || m.storage_key.split("/").pop()}
                        </span>
                        <span className="text-xs text-white/40">{formatBytes(m.size_bytes)}</span>
                        {m.source_url && (
                          <a
                            href={m.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-yellow-300/80 hover:text-yellow-200"
                          >
                            <Link2 size={12} />
                            Source
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopyMediaLink(m.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-white/20 px-2.5 py-1 text-xs text-white/80 hover:bg-white/10"
                        >
                          {copiedMediaLinkId === m.id ? <Check size={13} /> : <Link2 size={13} />}
                          {copiedMediaLinkId === m.id ? "Copied" : "Copy link"}
                        </button>
                        <a
                          href={downloadMediaUrl(m.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-white/20 px-2.5 py-1 text-xs text-white/80 hover:bg-white/10"
                        >
                          <Download size={13} />
                          Download
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
