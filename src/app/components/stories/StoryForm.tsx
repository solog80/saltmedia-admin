"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { AlertCircle, Check, Download, Film, Image as ImageIcon, Link2, Loader2, Lock, Music, Paperclip, Save, Send, Trash2, Undo2, Upload } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import RichTextEditor from "@/app/components/news/RichTextEditor"
import { useAuth } from "@/context/AuthContext"
import {
  createStoryMediaShareLink,
  deleteStory,
  deleteStoryMedia,
  downloadMediaUrl,
  resumeStoryUpload,
  formatBytes,
  mediaUrl,
  uploadStoryMedia,
  useCreateStory,
  useFetchStoryLink,
  useStory,
  useStoryAction,
  useUpdateStory,
  type FilingStatus,
  type Platform,
  type StoryDownloadJob,
  type StoryFiling,
  type StoryMedia,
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
  changes_requested: "Changes requested",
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

const JOB_LABEL: Record<StoryDownloadJob["status"], string> = {
  queued: "Queued",
  downloading: "Downloading",
  ready: "Downloaded",
  failed: "Failed",
}

const JOB_CLASS: Record<StoryDownloadJob["status"], string> = {
  queued: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  downloading: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  ready: "bg-green-500/15 text-green-300 border-green-500/30",
  failed: "bg-red-500/15 text-red-300 border-red-500/30",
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

const ACCEPT = "video/mp4,video/quicktime,video/webm,audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,image/jpeg,image/png,image/webp"

function todayLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function mediaName(m: StoryMedia): string {
  return m.storage_key.split("/").pop() || m.kind
}

function hasTextContent(html: string): boolean {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .trim().length > 0
}

export default function StoryForm({
  storyId,
  pitchId,
  initial,
}: {
  storyId?: string
  pitchId?: string
  initial?: { title?: string; summary?: string; brief?: string; script?: string; platforms?: Platform[] }
}) {
  const router = useRouter()
  const qc = useQueryClient()
  const { role, uid } = useAuth()
  const [pollDownloads, setPollDownloads] = useState(false)
  const storyQuery = useStory(storyId || "", { refetchInterval: pollDownloads ? 3000 : false })
  const createStory = useCreateStory()
  const updateStory = useUpdateStory()
  const submitAction = useStoryAction("submit")
  const withdrawAction = useStoryAction("withdraw")
  const fetchLink = useFetchStoryLink()

  const existing = storyQuery.data
  const [title, setTitle] = useState(initial?.title ?? "")
  const [summary, setSummary] = useState(initial?.summary ?? "")
  const [brief, setBrief] = useState(initial?.brief ?? "")
  const [script, setScript] = useState(initial?.script ?? "")
  const [webArticle, setWebArticle] = useState("")
  const [storyDate, setStoryDate] = useState(todayLocal())
  const [program, setProgram] = useState("")
  const [platforms, setPlatforms] = useState<Platform[]>(initial?.platforms ?? [])
  const [media, setMedia] = useState<StoryMedia[]>([])
  const [files, setFiles] = useState<File[]>([])
  const [uploadingFile, setUploadingFile] = useState<{ index: number; total: number; name: string } | null>(null)
  const [mediaLink, setMediaLink] = useState("")
  const [createdId, setCreatedId] = useState<string | null>(null)
  const [removingMediaId, setRemovingMediaId] = useState<string | null>(null)
  const [copiedMediaLinkId, setCopiedMediaLinkId] = useState<string | null>(null)
  const [restoredDraft, setRestoredDraft] = useState(false)
  const [resumeTarget, setResumeTarget] = useState<StoryMedia | null>(null)
  const [resumingMediaId, setResumingMediaId] = useState<string | null>(null)
  const [deletingStory, setDeletingStory] = useState(false)
  const [resumeProgress, setResumeProgress] = useState<number | null>(null)
  const resumeInputRef = useRef<HTMLInputElement | null>(null)
  const draftKey = `saltmedia:new-story:${uid || "anon"}:${pitchId || "free"}`
  const [progress, setProgress] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!existing) return
    setTitle(existing.title || "")
    setSummary(existing.summary || "")
    setBrief(existing.brief || "")
    setScript(existing.script_html || "")
    setWebArticle(
      existing.web_article_html ||
        ((existing.story_filings || []).some((f) => f.platform === "website")
          ? existing.script_html || ""
          : ""),
    )
    setStoryDate(existing.story_date || todayLocal())
    setProgram(existing.program || "")
    setPlatforms((existing.story_filings || []).map((f) => f.platform))
    setMedia(existing.story_media || [])
  }, [existing])

  useEffect(() => {
    if (storyId) return
    try {
      const raw = localStorage.getItem(draftKey)
      if (!raw) return
      const d = JSON.parse(raw)
      if (!d || (!d.title && !d.script && !d.webArticle)) return
      setTitle(d.title || initial?.title || "")
      setSummary(d.summary || initial?.summary || "")
      setBrief(d.brief || initial?.brief || "")
      setScript(d.script || initial?.script || "")
      setWebArticle(d.webArticle || "")
      setStoryDate(d.storyDate || todayLocal())
      setProgram(d.program || "")
      setPlatforms(Array.isArray(d.platforms) ? d.platforms : initial?.platforms || [])
      setMediaLink(d.mediaLink || "")
      setRestoredDraft(true)
    } catch {
      // ignore malformed local drafts
    }
    // Restore once per new-story form; field changes are saved below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storyId, draftKey])

  useEffect(() => {
    if (storyId) return
    const timer = window.setTimeout(() => {
      try {
        if (!title.trim() && !script.trim() && !webArticle.trim()) return
        localStorage.setItem(
          draftKey,
          JSON.stringify({ title, summary, brief, script, webArticle, storyDate, program, platforms, mediaLink }),
        )
      } catch {
        // storage can be unavailable/private mode
      }
    }, 600)
    return () => window.clearTimeout(timer)
  }, [storyId, draftKey, title, summary, brief, script, webArticle, storyDate, program, platforms, mediaLink])

  useEffect(() => {
    if (!saving) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [saving])

  const isAuthor = role === "reporter" || role === "editor" || role === "admin"
  const isOwner = !existing || existing.reporter_id === uid
  const canEditStatus =
    !existing ||
    existing.status === "draft" ||
    existing.status === "changes_requested" ||
    existing.status === "withdrawn"
  const editable = existing
    ? typeof existing.can_edit === "boolean"
      ? existing.can_edit
      : isAuthor && isOwner && canEditStatus
    : isAuthor
  const canDownloadMedia = existing?.can_download_media ?? role === "reporter"
  const hasWebsitePlatform = platforms.includes("website")
  const hasLivePlatform = platforms.includes("live_tv") || platforms.includes("live_radio")
  const needsRecordedMedia = platforms.some((p) => ["tv", "radio", "social"].includes(p))
  const showMediaUploader = !hasLivePlatform || needsRecordedMedia
  const hasBroadcastPlatform = platforms.some((p) =>
    ["tv", "live_tv", "radio", "live_radio", "social"].includes(p),
  )
  const needsScript = platforms.some((p) => ["tv", "radio", "social"].includes(p))
  const showScriptField = needsScript
  const hasReadyVideo =
    media.some((m) => m.status === "ready" && m.kind === "video") ||
    files.some((f) => f.type.startsWith("video/"))
  const hasReadyAudio =
    media.some((m) => m.status === "ready" && m.kind === "audio") ||
    files.some((f) => f.type.startsWith("audio/"))
  const hasReadyImage =
    media.some((m) => m.status === "ready" && m.kind === "image") ||
    files.some((f) => f.type.startsWith("image/"))
  const platformReady = (p: Platform): boolean => {
    switch (p) {
      case "tv":
        return hasTextContent(script) && hasReadyVideo
      case "radio":
        return hasTextContent(script) && (hasReadyAudio || hasReadyVideo)
      case "social":
        return hasTextContent(script) && (hasReadyVideo || hasReadyImage)
      case "live_tv":
      case "live_radio":
        return Boolean(program.trim())
      case "website":
        return hasTextContent(webArticle)
      default:
        return false
    }
  }
  const readyPlatformsForSubmit = platforms.filter(platformReady)
  const skippedPlatforms = platforms.filter((p) => !platformReady(p))
  const skippedLabels = skippedPlatforms.map((p) => PLATFORM_LABEL[p] || p).join(", ")
  const submitBlocked = platforms.length > 0 && readyPlatformsForSubmit.length === 0

  const downloadJobs = existing?.story_download_jobs || []
  const activeDownloads = downloadJobs.some((j) => j.status === "queued" || j.status === "downloading")
  useEffect(() => {
    if (activeDownloads) setPollDownloads(true)
    else if (pollDownloads) setPollDownloads(false)
  }, [activeDownloads, pollDownloads])

  function buildInput() {
    return {
      title: title.trim(),
      summary: summary.trim(),
      brief: brief.trim(),
      scriptHtml: script,
      webArticleHtml: webArticle,
      storyDate,
      program: program.trim(),
      platforms,
      pitchId: pitchId || undefined,
    }
  }

  function chooseResumeFile(m: StoryMedia) {
    setResumeTarget(m)
    setError(null)
    if (resumeInputRef.current) {
      resumeInputRef.current.value = ""
      resumeInputRef.current.click()
    }
  }

  async function handleResumeFile(file: File | null) {
    const m = resumeTarget
    if (!file || !m) return
    setError(null)
    setResumingMediaId(m.id)
    setResumeProgress(0)
    try {
      const uploaded = await resumeStoryUpload(m.id, file, { onProgress: setResumeProgress })
      setMedia((prev) => prev.map((x) => (x.id === m.id ? uploaded : x)))
      if (storyId) {
        await qc.invalidateQueries({ queryKey: ["stories", storyId] })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not resume the upload")
    } finally {
      setResumingMediaId(null)
      setResumeProgress(null)
      setResumeTarget(null)
    }
  }

  async function handleCopyMediaLink(m: StoryMedia) {
    setError(null)
    try {
      const share = await createStoryMediaShareLink(m.id)
      await navigator.clipboard.writeText(share.url)
      setCopiedMediaLinkId(m.id)
      setTimeout(() => setCopiedMediaLinkId((cur) => (cur === m.id ? null : cur)), 2000)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not copy media link")
    }
  }

  async function handleRemoveMedia(m: StoryMedia) {
    if (!window.confirm(`Remove ${m.original_filename || mediaName(m)}?`)) return
    setError(null)
    setRemovingMediaId(m.id)
    try {
      await deleteStoryMedia(m.id)
      setMedia((prev) => prev.filter((x) => x.id !== m.id))
      if (storyId) {
        await qc.invalidateQueries({ queryKey: ["stories", storyId] })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove media")
    } finally {
      setRemovingMediaId(null)
    }
  }

  function discardUnsavedDraft() {
    try {
      localStorage.removeItem(draftKey)
    } catch {}
    setRestoredDraft(false)
    setTitle(initial?.title ?? "")
    setSummary(initial?.summary ?? "")
    setBrief(initial?.brief ?? "")
    setScript(initial?.script ?? "")
    setWebArticle("")
    setStoryDate(todayLocal())
    setProgram("")
    setPlatforms(initial?.platforms ?? [])
    setMediaLink("")
  }

  async function handleFetchLink() {
    const url = mediaLink.trim()
    if (!url) return
    if (!title.trim()) {
      setError("Title is required")
      return
    }
    if (platforms.length === 0) {
      setError("Choose at least one platform")
      return
    }
    setError(null)
    setSaving(true)
    setPollDownloads(true)
    try {
      let id = storyId || createdId || undefined
      if (!id) {
        const created = await createStory.mutateAsync(buildInput())
        id = created.id
        setCreatedId(id)
        try {
          localStorage.removeItem(draftKey)
        } catch {}
        setRestoredDraft(false)
      }
      await fetchLink.mutateAsync({ id, url })
      setMediaLink("")
      if (!storyId) {
        router.replace(`/stories/${id}`)
        router.refresh()
      }
    } catch (e) {
      setPollDownloads(false)
      setError(e instanceof Error ? e.message : "Could not queue the media link")
    } finally {
      setSaving(false)
    }
  }

  function togglePlatform(p: Platform) {
    setPlatforms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]))
  }

  async function handleAppeal(filing: StoryFiling) {
    const reason = window.prompt("Why are you appealing this rejection?")
    if (!reason) return
    setError(null)
    try {
      const res = await fetch("/api/stories/appeal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filingId: filing.id, reason }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || "Could not submit appeal")
      if (storyId) {
        await qc.invalidateQueries({ queryKey: ["stories", storyId] })
      }
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit appeal")
    }
  }

  async function handleSave(submit: boolean, submitPlatforms?: Platform[]) {
    setError(null)
    if (!title.trim()) {
      setError("Title is required")
      return
    }
    if (platforms.length === 0) {
      setError("Choose at least one platform")
      return
    }
    if (submit) {
      if (submitPlatforms && submitPlatforms.length > 0) {
        for (const p of submitPlatforms) {
          if (platformReady(p)) continue
          const label = PLATFORM_LABEL[p] || p
          if (p === "live_tv" || p === "live_radio") {
            setError(`Tell us which show the ${label} story was done for before submitting`)
          } else if (p === "website") {
            setError("Add the Articles (Website) content before submitting")
          } else if (p === "tv") {
            setError("TV requires the Script and a ready video before submitting")
          } else if (p === "radio") {
            setError("Radio requires the Script and a ready audio or video before submitting")
          } else if (p === "social") {
            setError("Social requires the Script and a ready image or video before submitting")
          } else {
            setError(`Add the required content for ${label} before submitting`)
          }
          return
        }
      } else if (readyPlatformsForSubmit.length === 0) {
        setError(
          skippedLabels
            ? `${skippedLabels}: add the required media/content before submitting`
            : "Choose at least one platform",
        )
        return
      }
    }
    setSaving(true)
    try {
      const input = buildInput()
      let id = storyId || createdId || undefined
      if (id) {
        await updateStory.mutateAsync({ id, input })
      } else {
        const created = await createStory.mutateAsync(input)
        id = created.id
        setCreatedId(id)
        try {
          localStorage.removeItem(draftKey)
        } catch {}
        setRestoredDraft(false)
      }
      if (files.length && id) {
        const pending = [...files]
        for (let i = 0; i < pending.length; i++) {
          const f = pending[i]
          setUploadingFile({ index: i + 1, total: pending.length, name: f.name })
          setProgress(0)
          const uploaded = await uploadStoryMedia(id, f, {
            onProgress: (p) => setProgress(p),
          })
          setMedia((prev) => [...prev, uploaded])
          setFiles((prev) => prev.filter((x) => x !== f))
        }
        setUploadingFile(null)
      }
      if (submit && id) {
        await submitAction.mutateAsync({ id, platforms: submitPlatforms })
      }
      if (submit && submitPlatforms && storyId && id) {
        await qc.invalidateQueries({ queryKey: ["stories", id] })
        router.refresh()
        return
      }
      router.push(id ? `/stories/${id}` : "/stories")
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save story")
    } finally {
      setSaving(false)
      setProgress(null)
      setUploadingFile(null)
    }
  }

  async function handleDeleteStory() {
    if (!storyId) return
    if (!window.confirm("Delete this story permanently? Its media and draft will be removed. This cannot be undone.")) return
    setDeletingStory(true)
    setError(null)
    try {
      await deleteStory(storyId)
      await qc.invalidateQueries({ queryKey: ["stories"] })
      router.push("/stories")
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete the story")
    } finally {
      setDeletingStory(false)
    }
  }

  async function handleWithdraw() {
    if (!storyId) return
    setSaving(true)
    setError(null)
    try {
      await withdrawAction.mutateAsync(storyId)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not withdraw story")
    } finally {
      setSaving(false)
    }
  }

  if (storyId && storyQuery.isLoading) {
    return <p className="text-white/60">Loading story…</p>
  }
  if (storyId && storyQuery.isError) {
    return <p className="text-red-400">Failed to load story: {String(storyQuery.error)}</p>
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-center gap-2 rounded-md border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {restoredDraft && !storyId && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-blue-400/30 bg-blue-500/10 px-4 py-3 text-sm text-blue-200">
          Restored your unsaved draft from this browser.
          <Button type="button" size="sm" variant="ghost" onClick={discardUnsavedDraft}>
            Start fresh
          </Button>
        </div>
      )}

      {existing?.joomla_article_id && existing.external_source !== "joomla" && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-violet-400/30 bg-violet-500/10 px-4 py-3 text-sm text-violet-200">
          Linked to unpublished Joomla draft
          <a
            href={`/news/${existing.joomla_article_id}`}
            className="inline-flex items-center gap-1 rounded border border-violet-300/30 bg-violet-500/15 px-2 py-0.5 text-xs font-medium text-violet-100 hover:bg-violet-500/25"
          >
            #{existing.joomla_article_id}
          </a>
          — publish it from News; the web result will link here instead of creating a duplicate.
        </div>
      )}

      {existing?.audit_closed && (
        <div className="rounded-md border border-orange-400/30 bg-orange-500/10 px-4 py-3 text-sm text-orange-200">
          {existing.audit_included
            ? `This story is locked by the closed audit day (${existing.story_date})`
            : existing.status === "verified" || existing.status === "partially_verified"
              ? `This story was approved after the audit day (${existing.story_date}) closed`
              : `The audit day (${existing.story_date}) is closed, but this story was not included in the close`}
          {existing.audit_closed_by_name
            ? ` — closed by ${existing.audit_closed_by_name}${existing.audit_closed_by_email ? ` (${existing.audit_closed_by_email})` : ""}`
            : ""}
          {existing.audit_closed_at ? ` on ${new Date(existing.audit_closed_at).toLocaleString()}` : ""}.
          {existing.audit_included
            ? " Reopen the day before changing filings."
            : existing.status === "verified" || existing.status === "partially_verified"
              ? " It still counts in payout, but is not part of the closed archive snapshot."
              : " Reopen the day before submitting it."}
        </div>
      )}

      {existing && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-white/60">
          <Badge className={STATUS_CLASS[existing.status]}>{STATUS_LABEL[existing.status]}</Badge>
          <span>Story date: {existing.story_date}</span>
          {existing.submitted_at && (
            <span>Submitted: {new Date(existing.submitted_at).toLocaleString()}</span>
          )}
          {!editable && isAuthor && isOwner && (
            <span className="text-yellow-300/80">This story is locked while it is under review.</span>
          )}
          {existing.status === "withdrawn" && (
            <span className="text-red-300/80">Withdrawn — you can edit and resubmit this story.</span>
          )}
        </div>
      )}

      {existing && (existing.story_filings?.length ?? 0) > 0 && (
        <div className="frosted-glass space-y-3 p-6">
          <h2 className="text-sm font-semibold text-white">Review status</h2>
          {(existing.story_filings || []).map((f) => {
            const filingSubmitted = Boolean(f.submitted_at)
            const openAppeal = (f.appeals || []).some((a) => a.status === "open")
            const canAppeal =
              isOwner &&
              uid === existing.reporter_id &&
              f.status === "rejected" &&
              f.rejection_state === "confirmed" &&
              !openAppeal
            return (
              <div key={f.id} className="rounded-md border border-white/10 bg-white/5 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-white">
                    {PLATFORM_LABEL[f.platform] || f.platform}
                  </span>
                  <Badge className={filingSubmitted ? FILING_CLASS[f.status] : "bg-white/10 text-white/60 border-white/20"}>
                    {filingSubmitted ? FILING_LABEL[f.status] : "Not submitted — required"}
                  </Badge>
                  {f.rejection_state === "provisional" && (
                    <Badge className="bg-yellow-500/15 text-yellow-300 border-yellow-500/30">
                      Awaiting second review
                    </Badge>
                  )}
                  {openAppeal && (
                    <Badge className="bg-orange-500/15 text-orange-300 border-orange-500/30">
                      Appeal pending
                    </Badge>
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
                {f.review_note && (
                  <p className="mt-1 text-xs text-white/60">Note: {f.review_note}</p>
                )}
                {f.status === "verified" && (
                  <p className="mt-1 text-xs text-white/40">
                    {existing.external_source === "joomla" &&
                    (f.platform === "website" || /auto/i.test(f.review_note || ""))
                      ? "Auto-approved from website publication"
                      : `Approved by ${
                          f.reviewed_by_name || f.reviewed_by_email || f.reviewed_by || "unknown"
                        }`}
                    {f.reviewed_at ? ` · ${new Date(f.reviewed_at).toLocaleString()}` : ""}
                  </p>
                )}
                {editable && !filingSubmitted && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() => handleSave(true, [f.platform])}
                    disabled={saving}
                  >
                    {saving ? <Loader2 className="animate-spin" size={14} /> : <Send size={14} />}
                    Submit {PLATFORM_LABEL[f.platform] || f.platform}
                  </Button>
                )}
                {canAppeal && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() => handleAppeal(f)}
                  >
                    <AlertCircle size={14} />
                    Appeal (48h window)
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      )}

      <div className="frosted-glass space-y-5 p-6">
        <div className="space-y-2">
          <Label htmlFor="story-title">Title</Label>
          <Input
            id="story-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Story headline"
            disabled={!editable}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="story-date">Story date</Label>
            <Input
              id="story-date"
              type="date"
              value={storyDate}
              onChange={(e) => setStoryDate(e.target.value)}
              disabled={!editable}
              className="[color-scheme:dark]"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="story-program">
              {hasLivePlatform ? "Live show / Program (required)" : "Program (optional)"}
            </Label>
            <Input
              id="story-program"
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              placeholder={hasLivePlatform ? "Which show was it done for? e.g. Morning Show" : "e.g. Morning Show"}
              disabled={!editable}
            />
          </div>
          <div className="space-y-2">
            <Label>File to</Label>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2">
              {(["tv", "live_tv", "radio", "live_radio", "website", "social"] as const).map((p) => (
                <label key={p} className="flex items-center gap-2 text-sm text-white/80">
                  <Checkbox
                    checked={platforms.includes(p)}
                    onCheckedChange={() => togglePlatform(p)}
                    disabled={!editable}
                  />
                  {PLATFORM_LABEL[p]}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="story-summary">Summary (optional)</Label>
          <Textarea
            id="story-summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="One-line summary for the editor"
            disabled={!editable}
            rows={2}
          />
        </div>

        {hasLivePlatform && (
          <div className="space-y-2">
            <Label htmlFor="story-brief">Brief / Notes</Label>
            <Textarea
              id="story-brief"
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="Brief / notes from the pitch"
              disabled={!editable}
              rows={4}
            />
          </div>
        )}

        {showScriptField && (
          <div className="space-y-2">
            <Label>Script</Label>
            {editable ? (
              <RichTextEditor value={script} onChange={setScript} />
            ) : (
              <RichTextEditor value={script} onChange={() => {}} readOnly />
            )}
          </div>
        )}

        {hasWebsitePlatform && (
          <div className="space-y-2">
            <Label>Articles (Website)</Label>
            <p className="text-xs text-white/40">
              Paste the news article body Joomla will publish. Use Script for TV, Radio and Socials.
            </p>
            {editable ? (
              <RichTextEditor value={webArticle} onChange={setWebArticle} />
            ) : (
              <RichTextEditor value={webArticle} onChange={() => {}} readOnly />
            )}
          </div>
        )}
      </div>

      <div className="frosted-glass space-y-4 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Media</h2>
            {hasLivePlatform && !needsRecordedMedia ? (
              <p className="text-xs text-white/50">
                Live TV and Live Radio are broadcast live—no video or audio file is required. Record which show it was
                done for under Live show / Program.
              </p>
            ) : (
              <p className="text-xs text-white/50">
                Upload the mp4 video or mp3 audio, or paste a public link and let the server fetch it.
              </p>
            )}
          </div>
        </div>

        <input
          ref={resumeInputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0] || null
            e.target.value = ""
            void handleResumeFile(file)
          }}
        />

        {media.length > 0 && (
          <div className="space-y-3">
            {media.map((m) => {
              const ready = m.status === "ready"
              const canCleanup =
                editable || (!ready && (m.status === "failed" || m.status === "uploading"))
              const statusLabel =
                m.status === "uploading"
                  ? "Upload incomplete"
                  : m.status === "failed"
                    ? "Failed"
                    : m.status === "downloading"
                      ? "Downloading"
                      : m.status === "processing"
                        ? "Processing"
                        : ""
              const statusClass =
                m.status === "failed"
                  ? "border-red-500/30 bg-red-500/15 text-red-300"
                  : "border-yellow-500/30 bg-yellow-500/15 text-yellow-300"
              return (
                <div key={m.id} className="rounded-md border border-white/10 bg-white/5 p-3">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-white/80">
                    {m.kind === "video" ? (
                      <Film size={16} />
                    ) : m.kind === "audio" ? (
                      <Music size={16} />
                    ) : m.kind === "image" ? (
                      <ImageIcon size={16} />
                    ) : (
                      <Paperclip size={16} />
                    )}
                    <span className="truncate">{m.original_filename || mediaName(m)}</span>
                    <span className="text-xs text-white/40">{formatBytes(m.size_bytes)}</span>
                    {!ready && (
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-medium ${statusClass}`}>
                        {statusLabel}
                      </span>
                    )}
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
                    {ready && canDownloadMedia && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCopyMediaLink(m)}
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
                    )}
                    {ready && !canDownloadMedia && (
                      <span className="inline-flex items-center gap-1 text-xs text-white/40">
                        <Lock size={12} />
                        Download after approval
                      </span>
                    )}
                    {canCleanup && !ready && (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => handleRemoveMedia(m)}
                        disabled={removingMediaId === m.id}
                        className="border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20"
                      >
                        {removingMediaId === m.id ? (
                          <Loader2 className="animate-spin" size={12} />
                        ) : (
                          <Trash2 size={12} />
                        )}
                        Remove
                      </Button>
                    )}
                  </div>
                  {!ready && (
                    <p className="mb-2 text-xs text-red-300/80">
                      {m.upload_error ||
                        m.download_error ||
                        (m.status === "uploading"
                          ? "This upload did not finish. Select the same file to resume, or remove it and upload again."
                          : "This media file is not ready.")}
                    </p>
                  )}
                  {editable && !ready && (
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => chooseResumeFile(m)}
                        disabled={resumingMediaId === m.id || removingMediaId === m.id}
                        className="border-white/25 bg-white/10 text-white hover:bg-white/20"
                      >
                        {resumingMediaId === m.id ? <Loader2 className="animate-spin" size={12} /> : <Upload size={12} />}
                        Resume upload
                      </Button>
                      {resumingMediaId === m.id && resumeProgress !== null && (
                        <span className="text-xs text-white/50">Resuming… {resumeProgress}%</span>
                      )}
                    </div>
                  )}
                  {ready && m.kind === "video" && (
                    <video controls preload="metadata" src={mediaUrl(m.id)} className="max-h-72 w-full rounded bg-black" />
                  )}
                  {ready && m.kind === "image" && (
                    <img src={mediaUrl(m.id)} alt={m.original_filename || "Story image"} className="max-h-72 w-full rounded object-contain bg-black/40" />
                  )}
                  {ready && m.kind === "audio" && (
                    <audio controls preload="metadata" src={mediaUrl(m.id)} className="w-full" />
                  )}
                </div>
              )
            })}
          </div>
        )}

        {downloadJobs.length > 0 && (
          <div className="space-y-2">
            {downloadJobs.map((j) => {
              const pct = Math.max(0, Math.min(100, j.progress || 0))
              const known = (j.bytes_total || 0) > 0
              return (
                <div key={j.id} className="rounded-md border border-white/10 bg-white/5 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded border px-2 py-0.5 text-xs ${JOB_CLASS[j.status]}`}>{JOB_LABEL[j.status]}</span>
                    <span className="text-xs uppercase tracking-wide text-white/40">{j.provider.replace("_", " ")}</span>
                    <a
                      href={j.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-w-0 items-center gap-1 text-xs text-white/60 hover:text-white"
                    >
                      <Link2 size={12} />
                      <span className="max-w-[24rem] truncate">{j.source_url}</span>
                    </a>
                    {(j.status === "queued" || j.status === "downloading") && (
                      <Loader2 className="ml-auto animate-spin text-yellow-300" size={14} />
                    )}
                  </div>
                  {j.status === "downloading" && (
                    <div className="mt-2 space-y-1">
                      <div className="h-2 w-full overflow-hidden rounded bg-white/10">
                        <div
                          className={`h-full bg-yellow-300 transition-all ${known ? "" : "animate-pulse"}`}
                          style={{ width: known ? `${pct}%` : "35%" }}
                        />
                      </div>
                      <p className="text-xs text-white/50">
                        {known
                          ? `${pct}% · ${formatBytes(j.bytes_downloaded)} of ${formatBytes(j.bytes_total)}`
                          : `Downloading… ${formatBytes(j.bytes_downloaded)}`}
                      </p>
                    </div>
                  )}
                  {j.status === "queued" && <p className="mt-2 text-xs text-white/40">Waiting for a download worker…</p>}
                  {j.error && <p className="mt-2 text-xs text-red-400">{j.error}</p>}
                </div>
              )
            })}
          </div>
        )}

        {editable && showMediaUploader && (
          <div className="space-y-2 rounded-md border border-dashed border-white/25 bg-white/[0.03] p-3">
            <Label htmlFor="media-link">Paste a public media link</Label>
            <div className="flex flex-wrap gap-2">
              <Input
                id="media-link"
                value={mediaLink}
                onChange={(e) => setMediaLink(e.target.value)}
                placeholder="https://… (MP4, MP3, Google Drive, Dropbox, WeTransfer, TransferNow)"
                disabled={saving || fetchLink.isPending}
                autoComplete="off"
                className="min-w-[16rem] flex-1"
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleFetchLink}
                disabled={saving || fetchLink.isPending || !mediaLink.trim()}
                className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
              >
                {saving || fetchLink.isPending ? <Loader2 className="animate-spin" size={15} /> : <Link2 size={15} />}
                Fetch link
              </Button>
            </div>
            <p className="text-xs text-white/40">
              {storyId
                ? "The server downloads the file and attaches it below."
                : "For a new story this saves a draft first, then downloads the file."}{" "}
              Public links only, up to 2 GB. WeTransfer and TransferNow work on a best-effort basis — if either cannot
              resolve, upload the file manually.
            </p>
          </div>
        )}

        {editable && showMediaUploader && (
          <div className="space-y-3">
            <Input
              type="file"
              accept={ACCEPT}
              multiple
              onChange={(e) => {
                const selected = Array.from(e.target.files || [])
                if (selected.length) {
                  setFiles((prev) => {
                    const merged = [...prev]
                    for (const f of selected) {
                      if (!merged.some((x) => x.name === f.name && x.size === f.size && x.lastModified === f.lastModified)) {
                        merged.push(f)
                      }
                    }
                    return merged
                  })
                }
                e.target.value = ""
              }}
              disabled={saving}
              className="text-white/70 [color-scheme:dark] file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-white/10 file:px-2.5 file:py-1 file:text-xs file:text-white"
            />
            <p className="text-xs text-white/40">
              Add one or more images, videos or audio files only when your platforms need recorded media (TV, Radio,
              Socials). They are uploaded while this tab stays open after you save. Keep the tab open until uploads
              finish; server-side media links and WhatsApp media continue in the background.
            </p>
            {files.length > 0 && (
              <div className="space-y-1">
                {files.map((f) => (
                  <div
                    key={`${f.name}-${f.size}-${f.lastModified}`}
                    className="flex items-center gap-2 rounded border border-white/10 bg-white/5 px-2 py-1 text-xs text-white/70"
                  >
                    <span className="min-w-0 flex-1 truncate">{f.name}</span>
                    <span className="shrink-0 text-white/40">{formatBytes(f.size)}</span>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((x) => x !== f))}
                      disabled={saving}
                      className="shrink-0 text-white/40 hover:text-white disabled:opacity-40"
                      title="Remove from selection"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {uploadingFile && progress !== null && (
              <div className="space-y-1">
                <div className="h-2 w-full overflow-hidden rounded bg-white/10">
                  <div className="h-full bg-yellow-300 transition-all" style={{ width: `${progress}%` }} />
                </div>
                <p className="text-xs text-white/50">
                  Uploading {uploadingFile.index}/{uploadingFile.total}: {uploadingFile.name} — {progress}%
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {(editable || (isAuthor && isOwner && existing?.status === "submitted")) && (
        <div className="flex flex-wrap items-center gap-3">
          {platforms.length > 0 && skippedPlatforms.length > 0 && (
            <p className="w-full text-xs text-yellow-200/80">
              {readyPlatformsForSubmit.length > 0
                ? `${skippedLabels} will remain unsubmitted for now. You can add the missing media/content and submit ${skippedPlatforms.length === 1 ? "it" : "them"} later.`
                : `${skippedLabels}: add the required media/content before submitting. You can still save the draft.`}
            </p>
          )}
          {editable && (
            <>
              <Button
                variant="outline"
                onClick={() => handleSave(false)}
                disabled={saving}
                className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
              >
                {saving ? <Loader2 className="animate-spin" size={15} /> : <Save size={15} />}
                Save draft
              </Button>
              <Button onClick={() => handleSave(true)} disabled={saving || submitBlocked}>
                {saving ? <Loader2 className="animate-spin" size={15} /> : <Send size={15} />}
                {existing?.status === "withdrawn" ? "Resubmit for review" : "Submit for review"}
              </Button>
              {storyId && (
                <Button
                  variant="destructive"
                  onClick={handleDeleteStory}
                  disabled={deletingStory || saving}
                >
                  {deletingStory ? <Loader2 className="animate-spin" size={15} /> : <Trash2 size={15} />}
                  Delete story
                </Button>
              )}
            </>
          )}
          {storyId && existing?.status === "submitted" && (
            <Button variant="destructive" onClick={handleWithdraw} disabled={saving}>
              <Undo2 size={15} />
              Withdraw
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
