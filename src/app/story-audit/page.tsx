"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowRight, ClipboardCheck, Film, Music } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import PlatformFilter from "@/app/components/stories/PlatformFilter"
import UserAvatar from "@/app/components/UserAvatar"
import { useEditorialRealtime } from "@/lib/hooks/useEditorialRealtime"
import { useAuditQueue } from "@/lib/api/storyAudit"
import type { FilingStatus, Platform, Story, StoryStatus } from "@/lib/api/stories"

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

function todayLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

interface Group {
  reporterId: string
  name: string
  email: string
  avatarUrl?: string | null
  stories: Story[]
  verified: number
  weight: number
  pending: number
  changes: number
  rejected: number
  platforms: Record<Platform, number>
}

function groupStories(stories: Story[]): Group[] {
  const map = new Map<string, Group>()
  for (const story of stories) {
    let g = map.get(story.reporter_id)
    if (!g) {
      g = {
        reporterId: story.reporter_id,
        name: story.reporters?.full_name || story.reporter_id,
        email: story.reporters?.email || "",
        avatarUrl: story.reporters?.profile_image_url || null,
        stories: [],
        verified: 0,
        weight: 0,
        pending: 0,
        changes: 0,
        rejected: 0,
        platforms: { tv: 0, live_tv: 0, radio: 0, live_radio: 0, website: 0, social: 0 },
      }
      map.set(story.reporter_id, g)
    }
    g.stories.push(story)
    for (const f of story.story_filings || []) {
      g.platforms[f.platform] = (g.platforms[f.platform] || 0) + 1
      if (f.status === "verified") {
        g.verified++
        g.weight += Number(f.weight || 0)
      } else if (f.status === "pending") {
        g.pending++
      } else if (f.status === "changes_requested") {
        g.changes++
      } else if (f.status === "rejected") {
        g.rejected++
      }
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
}

export default function StoryAuditPage() {
  const [date, setDate] = useState(todayLocal())
  const [platformFilter, setPlatformFilter] = useState("")
  useEditorialRealtime("story")
  const { data, isLoading, isError, error } = useAuditQueue(date || "all")
  const filteredStories = useMemo(() => {
    const stories = data?.stories || []
    if (!platformFilter) return stories
    return stories.filter((s) =>
      (s.story_filings || []).some((f) => f.platform === platformFilter),
    )
  }, [data, platformFilter])
  const groups = useMemo(() => groupStories(filteredStories), [filteredStories])

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">Story Desk</h1>
          <p className="mt-1 text-xs text-white/60 sm:text-sm">
            Review each filing: approve or reject it. Approved filings count immediately; closing the day archives and locks it.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-44">
            <Label htmlFor="audit-date" className="text-white/60">
              Audit day
            </Label>
            <Input
              id="audit-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          {date ? (
            <Button variant="ghost" size="sm" onClick={() => setDate("")} className="h-9 text-white/60">
              All days
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDate(todayLocal())}
              className="h-9 text-white/70"
            >
              Today
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-white/50">Platform:</span>
        <PlatformFilter value={platformFilter} onChange={setPlatformFilter} />
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      )}

      {isError && (
        <div className="frosted-glass p-4 text-sm text-red-300">
          Failed to load the queue: {String(error)}
        </div>
      )}

      {!isLoading && !isError && groups.length === 0 && (
        <div className="frosted-glass py-12 text-center">
          <ClipboardCheck className="mx-auto mb-3 text-white/30" size={28} />
          <p className="text-sm text-white/50">
            No {platformFilter ? `${PLATFORM_LABEL[platformFilter as Platform]} ` : ""}stories
            {date ? ` for ${date}` : ""}.
          </p>
        </div>
      )}

      {!isLoading && !isError && groups.length > 0 && (
        <div className="space-y-4">
          {groups.map((g) => (
            <div key={g.reporterId} className="frosted-glass overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 border-b border-white/10 p-4">
                <UserAvatar name={g.name} src={g.avatarUrl} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white">{g.name}</p>
                  <p className="text-xs text-white/50">{g.email || g.reporterId}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {(["tv", "live_tv", "radio", "live_radio", "website", "social"] as Platform[]).map((p) =>
                      g.platforms[p] ? (
                        <Badge
                          key={p}
                          className="bg-white/10 text-white/60 border-white/20"
                        >
                          {PLATFORM_LABEL[p]} {g.platforms[p]}
                        </Badge>
                      ) : null,
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
                  <Badge className="bg-green-500/15 text-green-300 border-green-500/30">
                    {g.verified} verified · {g.weight.toFixed(1)} weight
                  </Badge>
                  {g.pending > 0 && (
                    <Badge className="bg-blue-500/15 text-blue-300 border-blue-500/30">{g.pending} pending</Badge>
                  )}
                  {g.changes > 0 && (
                    <Badge className="bg-yellow-500/15 text-yellow-300 border-yellow-500/30">{g.changes} changes</Badge>
                  )}
                  {g.rejected > 0 && (
                    <Badge className="bg-red-500/15 text-red-300 border-red-500/30">{g.rejected} rejected</Badge>
                  )}
                </div>
                {g.stories[0] && (
                  <Link href={`/story-audit/${g.stories[0].id}`}>
                    <Button variant="outline" size="sm">
                      Open audit
                      <ArrowRight size={14} />
                    </Button>
                  </Link>
                )}
              </div>
              <div className="divide-y divide-white/5">
                {g.stories.map((story) => {
                  const media = story.story_media || []
                  return (
                    <Link key={story.id} href={`/story-audit/${story.id}`} className="block">
                      <div className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-white/5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-medium text-white">{story.title}</span>
                            <Badge className={STATUS_CLASS[story.status]}>{STATUS_LABEL[story.status]}</Badge>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {(story.story_filings || []).map((f) => {
                              const reviewer = f.reviewed_by_name || f.reviewed_by_email
                              return (
                                <Badge key={f.id} className={FILING_CLASS[f.status]}>
                                  {PLATFORM_LABEL[f.platform] || f.platform} · {FILING_LABEL[f.status]}
                                  {f.status !== "pending" && reviewer ? ` by ${reviewer}` : ""}
                                </Badge>
                              )
                            })}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/50">
                            {!date && story.story_date && <span>{story.story_date}</span>}
                            {story.program && <span>{story.program}</span>}
                            <span>
                              {media.length} media file{media.length === 1 ? "" : "s"}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-white/40">
                          {media.some((m) => m.kind === "video") && <Film size={15} />}
                          {media.some((m) => m.kind === "audio") && <Music size={15} />}
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
