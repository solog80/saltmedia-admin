"use client"

import { useEffect, useState } from "react"
import { use } from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Check,
  Download,
  Film,
  Globe2,
  Loader2,
  Link2,
  Lock,
  MonitorPlay,
  Music,
  Radio,
  RotateCcw,
  Share2,
  Tv,
  X,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import RichTextEditor from "@/app/components/news/RichTextEditor"
import UserAvatar from "@/app/components/UserAvatar"
import { useAuth } from "@/context/AuthContext"
import { useEditorialRealtime } from "@/lib/hooks/useEditorialRealtime"
import {
  createStoryMediaShareLink,
  downloadMediaUrl,
  formatBytes,
  mediaUrl,
  useStory,
  type FilingStatus,
  type StoryFiling,
  type StoryStatus,
} from "@/lib/api/stories"
import {
  useCloseDailyAudit,
  useDailyAudit,
  useReopenDailyAudit,
  useReviewFiling,
} from "@/lib/api/storyAudit"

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

const PLATFORM_LABEL: Record<string, string> = {
  tv: "TV",
  radio: "Radio",
  website: "Website",
  social: "Social",
}

function PlatformIcon({ platform, size = 15 }: { platform: string; size?: number }) {
  const Icon =
    platform === "tv"
      ? Tv
      : platform === "live_tv"
        ? MonitorPlay
        : platform === "radio" || platform === "live_radio"
          ? Radio
          : platform === "website"
            ? Globe2
            : platform === "social"
              ? Share2
              : Film
  return <Icon size={size} />
}

const FILING_LABEL: Record<FilingStatus, string> = {
  pending: "Pending",
  verified: "Approved",
  rejected: "Rejected",
  changes_requested: "Changes requested",
  not_aired: "Not aired",
  disputed: "Disputed",
}

const REASON_LABEL: Record<string, string> = {
  quality: "Editorial quality",
  factual: "Factual error",
  technical: "Technical quality",
  duplication: "Duplication",
  not_newsworthy: "Not newsworthy",
  legal_rights: "Legal / rights",
  platform_format: "Platform format",
  scheduling_no_slot: "Scheduling / no slot",
  not_used: "Not used",
  not_resubmitted: "Not resubmitted by cut-off",
  other: "Other",
}

const REASON_OPTIONS = [
  "quality",
  "factual",
  "technical",
  "duplication",
  "not_newsworthy",
  "legal_rights",
  "platform_format",
  "scheduling_no_slot",
  "not_used",
  "not_resubmitted",
  "other",
] as const

const FILING_CLASS: Record<FilingStatus, string> = {
  pending: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  verified: "bg-green-500/15 text-green-300 border-green-500/30",
  rejected: "bg-red-500/15 text-red-300 border-red-500/30",
  changes_requested: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  not_aired: "bg-white/10 text-white/60 border-white/15",
  disputed: "bg-orange-500/15 text-orange-300 border-orange-500/30",
}

export default function StoryAuditDetailPage({ params }: { params: Promise<{ storyId: string }> }) {
  const { storyId } = use(params)
  const { uid, role } = useAuth()
  useEditorialRealtime("story")
  const [copiedMediaLinkId, setCopiedMediaLinkId] = useState<string | null>(null)
  const storyQuery = useStory(storyId)
  const story = storyQuery.data

  const daily = useDailyAudit(story?.reporter_id || "", story?.story_date || "", !!story)
  const review = useReviewFiling()
  const closeDay = useCloseDailyAudit()
  const reopenDay = useReopenDailyAudit()

  const [weights, setWeights] = useState<Record<string, string>>({})
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [reasons, setReasons] = useState<Record<string, string>>({})
  const [dayNotes, setDayNotes] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [archiveWarning, setArchiveWarning] = useState<string | null>(null)

  useEffect(() => {
    if (!story) return
    const w: Record<string, string> = {}
    const n: Record<string, string> = {}
    const r: Record<string, string> = {}
    for (const f of story.story_filings || []) {
      w[f.id] = String(f.weight)
      n[f.id] = f.review_note || ""
      r[f.id] = f.review_reason_code || ""
    }
    setWeights(w)
    setNotes(n)
    setReasons(r)
    // Only re-seed inputs when the loaded story changes, not on background refetches.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story?.id])

  if (storyQuery.isLoading) {
    return <p className="p-6 text-white/60">Loading story…</p>
  }
  if (storyQuery.isError || !story) {
    return <p className="p-6 text-red-400">Failed to load story: {String(storyQuery.error)}</p>
  }

  const dayLocked = daily.data?.audit?.status === "closed"
  const isSelfReview = uid === story.reporter_id
  const canReview = !dayLocked && story.status !== "withdrawn" && !isSelfReview
  const totals = daily.data?.totals
  const canClose =
    !dayLocked &&
    !!totals &&
    totals.pending === 0 &&
    totals.changes_requested === 0 &&
    totals.verified_count + totals.rejected > 0

  async function handleReview(
    filing: StoryFiling,
    action:
      | "verify"
      | "reject"
      | "changes_requested"
      | "not_aired"
      | "confirm_reject"
      | "overturn_reject",
  ) {
    setError(null)
    let reasonCode = reasons[filing.id] || ""
    if ((action === "reject" || action === "changes_requested") && !reasonCode) {
      setError("Choose a reason code before rejecting or requesting changes.")
      return
    }
    if (action === "not_aired" && !reasonCode) reasonCode = "scheduling_no_slot"
    if (action === "confirm_reject" || action === "overturn_reject") {
      reasonCode = filing.review_reason_code || ""
    }
    const rawWeight = Number(weights[filing.id])
    const weight =
      Number.isFinite(rawWeight) && rawWeight !== Number(filing.weight) ? rawWeight : undefined
    try {
      await review.mutateAsync({
        filingId: filing.id,
        action,
        reasonCode,
        note: notes[filing.id] || "",
        weight,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not review this filing")
    }
  }

  async function handleClose() {
    if (!story) return
    setError(null)
    setArchiveWarning(null)
    try {
      const res = (await closeDay.mutateAsync({
        reporterId: story.reporter_id,
        date: story.story_date,
        notes: dayNotes,
      })) as { archive_error?: string }
      if (res?.archive_error) setArchiveWarning(String(res.archive_error))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not close the day")
    }
  }

  async function handleReopen() {
    if (!story) return
    const reason = window.prompt("Reason for reopening this day?")
    if (!reason) return
    setError(null)
    setArchiveWarning(null)
    try {
      await reopenDay.mutateAsync({
        reporterId: story.reporter_id,
        date: story.story_date,
        reason,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reopen the day")
    }
  }

  async function handleCopyMediaLink(mediaId: string) {
    setError(null)
    try {
      const share = await createStoryMediaShareLink(mediaId)
      await navigator.clipboard.writeText(share.url)
      setCopiedMediaLinkId(mediaId)
      setTimeout(() => setCopiedMediaLinkId((cur) => (cur === mediaId ? null : cur)), 2000)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not copy media link")
    }
  }

  const media = story.story_media || []
  const canDownloadMedia =
    story.can_download_media ?? (story.story_filings || []).some((f) => f.status === "verified")
  const hasWebsiteFiling = (story.story_filings || []).some((f) => f.platform === "website")
  const hasLiveFiling = (story.story_filings || []).some(
    (f) => f.platform === "live_tv" || f.platform === "live_radio",
  )
  const websiteArticle =
    story.web_article_html || (hasWebsiteFiling ? story.script_html || "" : "")
  const reporterName = story.reporters?.full_name || story.reporter_id

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <Link
          href="/story-audit"
          className="mb-3 inline-flex items-center gap-2 text-xs text-white/50 hover:text-white"
        >
          <ArrowLeft size={14} />
          Back to Story Desk
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-white sm:text-3xl">{story.title}</h1>
          <Badge className={STATUS_CLASS[story.status]}>{STATUS_LABEL[story.status]}</Badge>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/60">
          <span className="inline-flex items-center gap-2">
            <UserAvatar name={reporterName} src={story.reporters?.profile_image_url} size={22} />
            {reporterName}
          </span>
          <span>{story.story_date}</span>
          <span>
            {(story.story_filings || [])
              .filter((f) => Boolean(f.submitted_at))
              .map((f) => PLATFORM_LABEL[f.platform] || f.platform)
              .join(" · ")}
          </span>
          {story.program && <span>{story.program}</span>}
          {story.submitted_at && <span>Submitted {new Date(story.submitted_at).toLocaleString()}</span>}
        </div>
      </div>

      {uid === story.reporter_id && (
        <div className="rounded-md border border-yellow-400/30 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-200">
          You cannot approve, reject or request changes on your own story. Another editor or admin must review it.
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {archiveWarning && (
        <div className="rounded-md border border-yellow-400/30 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-200">
          Day closed, but the library archive failed: {archiveWarning}. Reopen and close the day to retry.
        </div>
      )}

      {(story.brief || hasLiveFiling) && (
        <div className="frosted-glass space-y-3 p-6">
          <h2 className="text-sm font-semibold text-white">Brief / Notes</h2>
          {story.brief ? (
            <p className="whitespace-pre-wrap text-sm text-white/80">{story.brief}</p>
          ) : (
            <p className="text-sm text-white/40">No brief / notes recorded.</p>
          )}
        </div>
      )}

      {(story.script_html || (!hasWebsiteFiling && !hasLiveFiling)) && (
        <div className="frosted-glass space-y-5 p-6">
          <h2 className="text-sm font-semibold text-white">Script</h2>
          <RichTextEditor value={story.script_html || ""} onChange={() => {}} readOnly />
        </div>
      )}

      {hasWebsiteFiling && (
        <div className="frosted-glass space-y-5 p-6">
          <h2 className="text-sm font-semibold text-white">Website article</h2>
          <RichTextEditor value={websiteArticle} onChange={() => {}} readOnly />
        </div>
      )}

      {media.length > 0 && (
        <div className="frosted-glass space-y-4 p-6">
          <h2 className="text-sm font-semibold text-white">Media</h2>
          {media.map((m) => (
            <div key={m.id} className="rounded-md border border-white/10 bg-white/5 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm text-white/80">
                {m.kind === "video" ? <Film size={16} /> : m.kind === "audio" ? <Music size={16} /> : null}
                <span className="truncate">{m.original_filename || m.storage_key.split("/").pop()}</span>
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
                <span className="ml-auto" />
                {canDownloadMedia ? (
                  <>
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
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-white/40">
                    <Lock size={12} />
                    Download after approval
                  </span>
                )}
              </div>
              {m.kind === "video" && (
                <video controls preload="metadata" src={mediaUrl(m.id)} className="max-h-80 w-full rounded bg-black" />
              )}
              {m.kind === "audio" && <audio controls preload="metadata" src={mediaUrl(m.id)} className="w-full" />}
            </div>
          ))}
        </div>
      )}

      <div className="frosted-glass space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Filings</h2>
          {dayLocked && (
            <span className="inline-flex items-center gap-1 text-xs text-green-300">
              <Lock size={13} /> Day locked
            </span>
          )}
        </div>

        {(story.story_filings || []).filter((f) => Boolean(f.submitted_at)).map((f) => {
          const provisional = f.rejection_state === "provisional"
          const confirmed = f.rejection_state === "confirmed"
          const disputed = f.status === "disputed"
          const showReview = canReview && !provisional && !confirmed && !disputed
          return (
            <div key={f.id} className="rounded-md border border-white/10 bg-white/5 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                  <PlatformIcon platform={f.platform} />
                  {PLATFORM_LABEL[f.platform] || f.platform}
                </span>
                <Badge className={FILING_CLASS[f.status]}>{FILING_LABEL[f.status]}</Badge>
                {provisional && (
                  <Badge className="bg-yellow-500/15 text-yellow-300 border-yellow-500/30">
                    Awaiting second review
                  </Badge>
                )}
                {confirmed && (
                  <Badge className="bg-red-500/15 text-red-300 border-red-500/30">
                    Rejection confirmed
                  </Badge>
                )}
                {f.rejection_state === "overturned" && (
                  <Badge className="bg-green-500/15 text-green-300 border-green-500/30">
                    Rejection overturned
                  </Badge>
                )}
                <span className="text-xs text-white/50">weight {f.weight}</span>
                {(f.reviewed_by_name || f.reviewed_by_email || f.reviewed_at) && f.status !== "pending" && (
                  <span className="text-xs text-white/60">
                    {FILING_LABEL[f.status].toLowerCase()}
                    {f.reviewed_by_name || f.reviewed_by_email ? (
                      <>
                        {" "}
                        by{" "}
                        <span className="font-medium text-white">
                          {f.reviewed_by_name || f.reviewed_by_email}
                        </span>
                      </>
                    ) : null}
                    {f.reviewed_at ? ` · ${new Date(f.reviewed_at).toLocaleString()}` : ""}
                  </span>
                )}
              </div>

              {f.review_reason_code && (
                <p className="mt-2 text-xs text-white/60">
                  Reason:{" "}
                  <span className="text-white/80">
                    {REASON_LABEL[f.review_reason_code] || f.review_reason_code}
                  </span>
                </p>
              )}
              {f.review_note && <p className="mt-1 text-xs text-white/60">Note: {f.review_note}</p>}
              {f.second_reviewed_at && (
                <p className="mt-1 text-xs text-white/50">
                  Second review
                  {f.second_reviewer_name ? ` by ${f.second_reviewer_name}` : ""}:{" "}
                  {new Date(f.second_reviewed_at).toLocaleString()}
                </p>
              )}

              {disputed && (
                <p className="mt-3 text-xs text-orange-200">
                  Under appeal. This filing is not counted until the editor-in-chief resolves it.
                </p>
              )}

              {provisional && (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-yellow-200">
                    A quality rejection needs a second editor. It cannot be counted until it is
                    confirmed or overturned.
                  </p>
                  {uid && uid !== f.reviewed_by ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleReview(f, "confirm_reject")}
                        disabled={review.isPending}
                      >
                        {review.isPending && review.variables?.filingId === f.id ? (
                          <Loader2 className="animate-spin" size={14} />
                        ) : (
                          <Check size={14} />
                        )}
                        Confirm rejection
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleReview(f, "overturn_reject")}
                        disabled={review.isPending}
                      >
                        <RotateCcw size={14} />
                        Overturn (approve)
                      </Button>
                    </div>
                  ) : (
                    <p className="text-xs text-white/50">
                      You made this rejection. A different editor must confirm or overturn it.
                    </p>
                  )}
                </div>
              )}

              {confirmed && !disputed && (
                <p className="mt-3 text-xs text-red-200/80">
                  Rejection confirmed. The reporter can appeal within 48 hours.
                </p>
              )}

              {showReview && (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[140px_1fr]">
                  <div className="space-y-1">
                    <Label htmlFor={`weight-${f.id}`} className="text-white/60">
                      Weight override
                    </Label>
                    <Input
                      id={`weight-${f.id}`}
                      type="number"
                      min="0"
                      step="0.25"
                      value={weights[f.id] ?? String(f.weight)}
                      onChange={(e) => setWeights({ ...weights, [f.id]: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-white/60">Reason code</Label>
                    <Select
                      value={reasons[f.id] || "none"}
                      onValueChange={(v) =>
                        setReasons({ ...reasons, [f.id]: v === "none" ? "" : (v || "") })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Reason…" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Reason…</SelectItem>
                        {REASON_OPTIONS.map((code) => (
                          <SelectItem key={code} value={code}>
                            {REASON_LABEL[code] || code}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor={`note-${f.id}`} className="text-white/60">
                      Review note
                    </Label>
                    <Textarea
                      id={`note-${f.id}`}
                      rows={2}
                      value={notes[f.id] ?? ""}
                      onChange={(e) => setNotes({ ...notes, [f.id]: e.target.value })}
                      placeholder="Required context for the reporter"
                    />
                    <p className="text-[11px] text-white/40">
                      This note is emailed to the reporter when you save the review.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 sm:col-span-2">
                    <Button
                      size="sm"
                      onClick={() => handleReview(f, "verify")}
                      disabled={review.isPending}
                    >
                      {review.isPending && review.variables?.filingId === f.id ? (
                        <Loader2 className="animate-spin" size={14} />
                      ) : (
                        <Check size={14} />
                      )}
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleReview(f, "changes_requested")}
                      disabled={review.isPending}
                    >
                      <RotateCcw size={14} />
                      Request changes
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleReview(f, "not_aired")}
                      disabled={review.isPending}
                    >
                      <Ban size={14} />
                      Not aired
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleReview(f, "reject")}
                      disabled={review.isPending}
                    >
                      <X size={14} />
                      Reject
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="frosted-glass space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Daily audit · {story.story_date}</h2>
            <p className="text-xs text-white/50">
              Approved filings count immediately. Closing the day archives it and locks the filings; it is not required for pay.
            </p>
          </div>
          {daily.data?.audit && (
            <Badge
              className={
                dayLocked
                  ? "bg-green-500/15 text-green-300 border-green-500/30"
                  : "bg-white/10 text-white/70 border-white/20"
              }
            >
              {dayLocked ? "Closed" : "Open"}
            </Badge>
          )}
        </div>

        {daily.isLoading ? (
          <p className="text-sm text-white/50">Loading audit…</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-md border border-white/10 bg-white/5 p-3">
                <p className="text-xs text-white/50">Approved</p>
                <p className="text-xl font-bold text-white">{totals?.verified_count ?? 0}</p>
              </div>
              <div className="rounded-md border border-white/10 bg-white/5 p-3">
                <p className="text-xs text-white/50">Weight</p>
                <p className="text-xl font-bold text-white">{(totals?.verified_weight ?? 0).toFixed(1)}</p>
              </div>
              <div className="rounded-md border border-white/10 bg-white/5 p-3">
                <p className="text-xs text-white/50">Pending</p>
                <p className="text-xl font-bold text-white">{totals?.pending ?? 0}</p>
              </div>
              <div className="rounded-md border border-white/10 bg-white/5 p-3">
                <p className="text-xs text-white/50">Changes</p>
                <p className="text-xl font-bold text-white">{totals?.changes_requested ?? 0}</p>
              </div>
              <div className="rounded-md border border-white/10 bg-white/5 p-3">
                <p className="text-xs text-white/50">Rejected</p>
                <p className="text-xl font-bold text-white">{totals?.rejected ?? 0}</p>
              </div>
            </div>

            {dayLocked ? (
              <div className="space-y-3">
                <p className="text-xs text-white/60">
                  Closed {daily.data?.audit?.closed_at ? new Date(daily.data.audit.closed_at).toLocaleString() : ""}
                  {daily.data?.audit?.closed_by_name
                    ? ` by ${daily.data.audit.closed_by_name}${
                        daily.data.audit.closed_by_email ? ` (${daily.data.audit.closed_by_email})` : ""
                      }`
                    : daily.data?.audit?.closed_by
                      ? ` by ${daily.data.audit.closed_by}`
                      : ""}
                  {daily.data?.audit?.notes ? ` — ${daily.data.audit.notes}` : ""}
                </p>
                {role === "admin" && (
                  <Button variant="outline" onClick={handleReopen} disabled={reopenDay.isPending}>
                    {reopenDay.isPending ? <Loader2 className="animate-spin" size={14} /> : <RotateCcw size={14} />}
                    Reopen day
                  </Button>
                )}
              </div>
            ) : canClose ? (
              <div className="space-y-3">
                <Textarea
                  rows={2}
                  value={dayNotes}
                  onChange={(e) => setDayNotes(e.target.value)}
                  placeholder="Audit note (optional)"
                />
                <Button onClick={handleClose} disabled={closeDay.isPending}>
                  {closeDay.isPending ? <Loader2 className="animate-spin" size={14} /> : <Lock size={14} />}
                  Close day
                </Button>
              </div>
            ) : (
              <p className="text-xs text-yellow-300/80">
                Resolve all pending or changes-requested filings before closing the day.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
