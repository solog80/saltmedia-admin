"use client"

import { useState } from "react"
import Link from "next/link"
import { useQueryClient } from "@tanstack/react-query"
import { ClipboardCheck, Film, Loader2, MessageCircle, Music, Newspaper, Plus, Send, Trash2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import PlatformFilter from "@/app/components/stories/PlatformFilter"
import UserAvatar from "@/app/components/UserAvatar"
import { useAuth } from "@/context/AuthContext"
import {
  deleteStory,
  useStories,
  useStoryAction,
  type FilingStatus,
  type Platform,
  type Story,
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
  disputed: "Under appeal",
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

function thisMonth(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

function todayLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function monthlyTotals(stories: Story[]) {
  const month = thisMonth()
  let storiesThisMonth = 0
  let verified = 0
  let submitted = 0
  for (const s of stories) {
    if (!s.story_date?.startsWith(month)) continue
    storiesThisMonth++
    for (const f of s.story_filings || []) {
      if (f.status === "verified") verified += Number(f.weight || 0)
      if (f.status === "pending" && s.status === "submitted") submitted++
    }
  }
  return { storiesThisMonth, verified, submitted }
}

export default function StoriesPage() {
  const { role, uid } = useAuth()
  const qc = useQueryClient()
  const [date, setDate] = useState(todayLocal())
  const [platformFilter, setPlatformFilter] = useState("")
  const [submittingId, setSubmittingId] = useState<string | null>(null)
  const [deletingStoryId, setDeletingStoryId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<{ storyId: string; message: string } | null>(null)
  const { data: stories = [], isLoading } = useStories({ limit: 100, date: date || undefined })
  const { data: allStories = [] } = useStories({ limit: 100 })
  const submitStory = useStoryAction("submit")
  const isAuthor = role === "reporter" || role === "editor" || role === "admin"
  const isReporter = role === "reporter"
  const isManager = role === "editor" || role === "admin"

  async function submitDraft(id: string) {
    setActionError(null)
    setSubmittingId(id)
    try {
      await submitStory.mutateAsync(id)
    } catch (e) {
      setActionError({
        storyId: id,
        message: e instanceof Error ? e.message : "Could not submit the story",
      })
    } finally {
      setSubmittingId(null)
    }
  }

  async function deleteDraftStory(id: string) {
    if (!window.confirm("Delete this story permanently? Its media and draft will be removed. This cannot be undone.")) return
    setActionError(null)
    setDeletingStoryId(id)
    try {
      await deleteStory(id)
      await qc.invalidateQueries({ queryKey: ["stories"] })
    } catch (e) {
      setActionError({
        storyId: id,
        message: e instanceof Error ? e.message : "Could not delete the story",
      })
    } finally {
      setDeletingStoryId(null)
    }
  }
  const totals = monthlyTotals(allStories)
  const filteredStories = platformFilter
    ? stories.filter((s) => (s.story_filings || []).some((f) => f.platform === platformFilter))
    : stories

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">{isReporter ? "My Stories" : "Stories"}</h1>
          <p className="mt-1 text-xs text-white/60 sm:text-sm">
            {isReporter
              ? "File your own story, attach mp4/mp3 media, and submit it for editorial review."
              : "All stories filed across the newsroom. Open any story to review, edit or check its media."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          {isManager && (
            <Link href="/story-audit">
              <Button variant="outline">
                <ClipboardCheck size={16} />
                Story Desk
              </Button>
            </Link>
          )}
          {isReporter && (
            <a
              href={`https://wa.me/256772846163?text=${encodeURIComponent("@story")}`}
              target="_blank"
              rel="noreferrer"
            >
              <Button variant="outline">
                <MessageCircle size={16} />
                File story on WhatsApp
              </Button>
            </a>
          )}
          {isAuthor && (
            <Link href="/stories/new">
              <Button>
                <Plus size={16} />
                New Story
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="stories-date" className="text-xs text-white/50">
          Story day
        </Label>
        <Input
          id="stories-date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-8 w-40 border-white/20 bg-white/5 text-white"
        />
        {date && (
          <Button variant="ghost" size="sm" onClick={() => setDate("")} className="h-8 text-white/60">
            All days
          </Button>
        )}
        <span className="text-xs text-white/50">Platform:</span>
        <PlatformFilter value={platformFilter} onChange={setPlatformFilter} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="frosted-glass p-4">
          <p className="text-xs text-white/50">Stories this month</p>
          <p className="mt-1 text-2xl font-bold text-white">{totals.storiesThisMonth}</p>
        </div>
        <div className="frosted-glass p-4">
          <p className="text-xs text-white/50">Submitted filings awaiting review</p>
          <p className="mt-1 text-2xl font-bold text-white">{totals.submitted}</p>
        </div>
        <div className="frosted-glass p-4">
          <p className="text-xs text-white/50">Approved weight this month</p>
          <p className="mt-1 text-2xl font-bold text-white">
            {totals.verified.toFixed(1)} <span className="text-sm font-normal text-white/40">/ 60</span>
          </p>
        </div>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      )}

      {!isLoading && filteredStories.length === 0 && (
        <div className="frosted-glass py-12 text-center">
          <Newspaper className="mx-auto mb-3 text-white/30" size={28} />
          <p className="text-sm text-white/50">
            {platformFilter
              ? `No ${PLATFORM_LABEL[platformFilter as Platform]} stories${date ? ` for ${date}` : " in this list"}.`
              : date
                ? `No stories for ${date}.`
                : isReporter
                  ? "No stories yet."
                  : "No stories have been filed yet."}
          </p>
          {isAuthor && (
            <Link href="/stories/new" className="mt-4 inline-block">
              <Button variant="outline">File a story</Button>
            </Link>
          )}
        </div>
      )}

      {!isLoading && filteredStories.length > 0 && (
        <div className="space-y-3">
          {filteredStories.map((story) => {
            const media = story.story_media || []
            const hasFailedUpload = media.some((m) => m.status === "failed")
            const hasIncompleteUpload = media.some((m) => m.status === "uploading")
            const verifiedFilings = (story.story_filings || []).filter((f) => f.status === "verified")
            const websiteAutoApproved = verifiedFilings.some(
              (f) => story.external_source === "joomla" && f.platform === "website",
            )
            const approvers = Array.from(
              new Set(
                verifiedFilings
                  .filter((f) => !(story.external_source === "joomla" && f.platform === "website"))
                  .map((f) => f.reviewed_by_name || f.reviewed_by_email || f.reviewed_by)
                  .filter((name): name is string => Boolean(name)),
              ),
            )
            const isOwnStory = story.reporter_id === uid || role === "reporter"
            const canSubmit =
              isOwnStory &&
              (story.status === "draft" ||
                story.status === "changes_requested" ||
                story.status === "withdrawn")
            const canDelete =
              isOwnStory &&
              (story.status === "draft" ||
                story.status === "changes_requested" ||
                story.status === "withdrawn")
            const auditAfterClose =
              !!story.created_at &&
              !!story.audit_closed_at &&
              new Date(story.created_at).getTime() > new Date(story.audit_closed_at).getTime()
            const auditLabel = story.audit_included
              ? "Included in audit"
              : auditAfterClose
                ? "After audit close"
                : "Not included in audit"
            const auditHint = story.audit_included
              ? "Included in the closed audit snapshot"
              : auditAfterClose
                ? "Approved after the audit closed; still counts in payout"
                : "Not part of the closed audit snapshot"
            return (
              <div
                key={story.id}
                className="frosted-glass rounded-lg p-4 transition-colors hover:bg-white/10"
              >
                <Link href={`/stories/${story.id}`} className="block">
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="mb-1.5 flex items-center gap-2">
                        <UserAvatar
                          name={story.reporters?.full_name}
                          src={story.reporters?.profile_image_url}
                          size={24}
                        />
                        <span className="text-xs text-white/60">
                          {story.reporters?.full_name || story.reporter_id}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-sm font-semibold text-white">{story.title}</h2>
                        {story.source === "whatsapp" && (
                          <Badge className="border-emerald-400/30 bg-emerald-500/15 text-emerald-300">
                            WhatsApp
                          </Badge>
                        )}
                        <Badge className={STATUS_CLASS[story.status]}>{STATUS_LABEL[story.status]}</Badge>
                        {story.audit_closed && (
                          <Badge
                            className="border-orange-500/30 bg-orange-500/15 text-orange-300"
                            title={`${auditHint}${story.audit_closed_by_name ? ` — audit closed by ${story.audit_closed_by_name}` : ""}${
                              story.audit_closed_at ? ` on ${new Date(story.audit_closed_at).toLocaleString()}` : ""
                            }`}
                          >
                            {auditLabel}
                          </Badge>
                        )}
                        {story.external_source === "joomla" && (
                          <Badge className="border-sky-500/30 bg-sky-500/15 text-sky-300">Auto web</Badge>
                        )}
                        {story.joomla_article_id && story.external_source !== "joomla" && (
                          <Badge
                            className="border-violet-500/30 bg-violet-500/15 text-violet-300"
                            title={`Linked to Joomla article #${story.joomla_article_id}`}
                          >
                            Joomla draft
                          </Badge>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {(story.story_filings || []).map((f) => (
                          <Badge key={f.id} className={FILING_CLASS[f.status]}>
                            {PLATFORM_LABEL[f.platform] || f.platform} ·{" "}
                            {f.submitted_at ? FILING_LABEL[f.status] : "Not submitted"}
                          </Badge>
                        ))}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/50">
                        <span>{story.story_date}</span>
                        {story.program && <span>{story.program}</span>}
                        <span>
                          {media.length} media file{media.length === 1 ? "" : "s"}
                        </span>
                        {approvers.length > 0 && (
                          <span className="text-green-300/80">Approved by {approvers.join(", ")}</span>
                        )}
                        {websiteAutoApproved && (
                          <span className="text-sky-300/80">Website auto-approved</span>
                        )}
                        {hasFailedUpload && <span className="text-red-300/80">Upload failed</span>}
                        {!hasFailedUpload && hasIncompleteUpload && (
                          <span className="text-yellow-300/80">Upload incomplete</span>
                        )}
                        {story.audit_closed && (
                          <span className="text-orange-300/80">
                            Audit closed{story.audit_closed_by_name ? ` by ${story.audit_closed_by_name}` : ""}
                            {story.audit_closed_at
                              ? ` · ${new Date(story.audit_closed_at).toLocaleDateString()}`
                              : ""}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-white/40">
                      {media.some((m) => m.kind === "video") && <Film size={16} />}
                      {media.some((m) => m.kind === "audio") && <Music size={16} />}
                    </div>
                  </div>
                </Link>
                {(canSubmit || canDelete) && (
                  <div className="mt-3 border-t border-white/10 pt-3">
                    <div className="flex flex-wrap justify-end gap-2">
                      {canSubmit && (
                        <Button
                          size="sm"
                          onClick={() => submitDraft(story.id)}
                          disabled={submittingId === story.id || deletingStoryId === story.id}
                        >
                          {submittingId === story.id ? (
                            <Loader2 className="animate-spin" size={14} />
                          ) : (
                            <Send size={14} />
                          )}
                          {story.status === "withdrawn" ? "Resubmit for review" : "Submit for review"}
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteDraftStory(story.id)}
                          disabled={deletingStoryId === story.id || submittingId === story.id}
                        >
                          {deletingStoryId === story.id ? (
                            <Loader2 className="animate-spin" size={14} />
                          ) : (
                            <Trash2 size={14} />
                          )}
                          Delete
                        </Button>
                      )}
                    </div>
                    {actionError?.storyId === story.id && (
                      <p className="mt-2 text-right text-xs text-red-400">{actionError.message}</p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
