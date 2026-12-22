"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

export type StoryStatus =
  | "draft"
  | "submitted"
  | "changes_requested"
  | "verified"
  | "partially_verified"
  | "rejected"
  | "not_aired"
  | "withdrawn"
export type FilingStatus =
  | "pending"
  | "verified"
  | "rejected"
  | "changes_requested"
  | "not_aired"
  | "disputed"
export type Platform = "tv" | "radio" | "website" | "social" | "live_tv" | "live_radio"

export interface StoryFiling {
  id: string
  story_id: string
  platform: Platform
  weight: number
  status: FilingStatus
  submitted_at?: string | null
  review_note?: string | null
  reviewed_at?: string | null
  reviewed_by?: string | null
  reviewed_by_name?: string | null
  reviewed_by_email?: string | null
  review_reason_code?: string | null
  rejection_state?: "none" | "provisional" | "confirmed" | "overturned"
  second_reviewer_id?: string | null
  second_reviewer_name?: string | null
  second_reviewed_at?: string | null
  review_escalated_at?: string | null
  daily_audit_id?: string | null
  appeals?: {
    id: string
    status: string
    reason?: string | null
    requested_at?: string | null
    resolved_at?: string | null
  }[]
}

export interface StoryMedia {
  id: string
  story_id: string
  kind: "video" | "audio" | "image" | "document"
  provider: string
  storage_key: string
  mime_type: string
  size_bytes: number
  duration_s?: number | null
  status: "uploading" | "downloading" | "processing" | "ready" | "failed"
  source_url?: string | null
  source_provider?: string | null
  download_error?: string | null
  upload_error?: string | null
  original_filename?: string | null
  created_at?: string
}

export type StoryDownloadStatus = "queued" | "downloading" | "ready" | "failed"

export interface StoryDownloadJob {
  id: string
  story_id: string
  source_url: string
  provider: "direct" | "dropbox" | "google_drive" | "wetransfer" | "transfernow" | "fromsmash"
  status: StoryDownloadStatus
  attempts: number
  progress: number
  bytes_downloaded: number
  bytes_total: number
  error?: string | null
  media_id?: string | null
  created_at?: string
  started_at?: string | null
  finished_at?: string | null
  stories?: { title?: string | null } | null
}

export interface Story {
  id: string
  reporter_id: string
  title: string
  summary?: string | null
  brief?: string | null
  script_html?: string | null
  web_article_html?: string | null
  story_date: string
  program?: string | null
  status: StoryStatus
  source?: string | null
  can_edit?: boolean
  can_download_media?: boolean
  submitted_at?: string | null
  created_at?: string
  updated_at?: string
  story_filings?: StoryFiling[]
  story_media?: StoryMedia[]
  story_download_jobs?: StoryDownloadJob[]
  reporters?: { full_name?: string | null; email?: string | null; profile_image_url?: string | null } | null
  audit_closed?: boolean
  audit_included?: boolean
  audit_closed_at?: string | null
  audit_closed_by?: string | null
  audit_closed_by_name?: string | null
  audit_closed_by_email?: string | null
  external_source?: string | null
  external_id?: string | null
  joomla_article_id?: string | null
  joomla_article_state?: number | null
}

export interface Reporter {
  id: string
  full_name: string
  email?: string | null
  phone?: string | null
  whatsapp_alerts?: boolean
  whatsapp_opted_out_at?: string | null
  employee_code?: string | null
  active: boolean
  default_tv_weight: number
  default_radio_weight: number
  default_website_weight: number
  default_social_weight: number
  default_live_tv_weight: number
  default_live_radio_weight: number
  is_reporter: boolean
  joomla_author_id?: string | null
  joomla_author_name?: string | null
  start_date?: string | null
  plan_id?: string | null
  compensation_plans?: {
    name?: string
    plan_type?: string
    tv_rate?: number
    radio_rate?: number
    monthly_base_stories?: number
    base_amount?: number
    currency?: string
    quota_basis?: string
    threshold_fallback?: boolean
  } | null
}

export interface ReporterInput {
  id?: string
  fullName: string
  email?: string
  phone?: string
  whatsappAlerts?: boolean
  role?: "reporter" | "editor"
  employeeCode?: string
  defaultTvWeight: number
  defaultRadioWeight: number
  defaultWebsiteWeight: number
  defaultSocialWeight: number
  defaultLiveTvWeight: number
  defaultLiveRadioWeight: number
  planId?: string
  isReporter?: boolean
  joomlaAuthorId?: string
  joomlaAuthorName?: string
  active?: boolean
}

export interface StoryInput {
  title: string
  summary?: string
  brief?: string
  scriptHtml?: string
  webArticleHtml?: string
  storyDate: string
  program?: string
  platforms: Platform[]
  pitchId?: string
}

const storiesKey = ["stories"]

async function jsonOrThrow(res: Response, fallback: string) {
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body?.error || `${fallback} (${res.status})`)
  return body
}

export function useStories(params: { status?: string; limit?: number; mine?: boolean; date?: string } = {}) {
  const qs = new URLSearchParams()
  if (params.status) qs.set("status", params.status)
  if (params.limit) qs.set("limit", String(params.limit))
  if (params.mine) qs.set("mine", "1")
  if (params.date) qs.set("date", params.date)
  return useQuery({
    queryKey: [...storiesKey, params.status || "", params.limit || 50, params.mine ? "mine" : "", params.date || ""],
    queryFn: async () => {
      const res = await fetch(`/api/stories${qs.toString() ? `?${qs}` : ""}`, { cache: "no-store" })
      const body = await jsonOrThrow(res, "Failed to load stories")
      return (body.stories || []) as Story[]
    },
  })
}

export function useStory(id: string, opts: { refetchInterval?: number | false } = {}) {
  return useQuery({
    queryKey: [...storiesKey, id],
    queryFn: async () => {
      const res = await fetch(`/api/stories/${encodeURIComponent(id)}`, { cache: "no-store" })
      const body = await jsonOrThrow(res, "Failed to load story")
      return body.story as Story
    },
    enabled: !!id,
    refetchInterval: opts.refetchInterval ?? false,
    refetchIntervalInBackground: false,
  })
}

export function useStoryDownloads(enabled = true) {
  return useQuery({
    queryKey: ["story-downloads"],
    queryFn: async () => {
      const res = await fetch("/api/stories/downloads", { cache: "no-store" })
      const body = await jsonOrThrow(res, "Failed to load downloads")
      return (body.jobs || []) as StoryDownloadJob[]
    },
    enabled,
    staleTime: 30_000,
    refetchInterval: (query) => {
      const jobs = query.state.data
      return jobs && jobs.length > 0 ? 5000 : false
    },
    refetchIntervalInBackground: false,
  })
}

export function useFetchStoryLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, url }: { id: string; url: string }) => {
      const res = await fetch(`/api/stories/${encodeURIComponent(id)}/fetch-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      })
      const body = await jsonOrThrow(res, "Failed to queue media link")
      return body.job as StoryDownloadJob
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: [...storiesKey, vars.id] })
      qc.invalidateQueries({ queryKey: ["story-downloads"] })
    },
  })
}

export function useCreateStory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: StoryInput) => {
      const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      })
      const body = await jsonOrThrow(res, "Failed to create story")
      return body.story as Story
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: storiesKey }),
  })
}

export function useUpdateStory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: StoryInput }) => {
      const res = await fetch(`/api/stories/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      })
      const body = await jsonOrThrow(res, "Failed to update story")
      return body.story as Story
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: storiesKey })
      qc.invalidateQueries({ queryKey: [...storiesKey, vars.id] })
    },
  })
}

export function useStoryAction(action: "submit" | "withdraw") {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: string | { id: string; platforms?: Platform[] }) => {
      const id = typeof input === "string" ? input : input.id
      const platforms = typeof input === "string" ? undefined : input.platforms
      const res = await fetch(`/api/stories/${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, platforms }),
      })
      return jsonOrThrow(res, `Failed to ${action} story`)
    },
    onSuccess: (_d, input) => {
      const id = typeof input === "string" ? input : input.id
      qc.invalidateQueries({ queryKey: storiesKey })
      qc.invalidateQueries({ queryKey: [...storiesKey, id] })
    },
  })
}

export function useReporters(enabled = true, includeInactive = false) {
  return useQuery({
    queryKey: ["reporters", includeInactive ? "all" : "active"],
    queryFn: async () => {
      const qs = includeInactive ? "?includeInactive=1" : ""
      const res = await fetch(`/api/reporters${qs}`, { cache: "no-store" })
      const body = await jsonOrThrow(res, "Failed to load reporters")
      return (body.reporters || []) as Reporter[]
    },
    enabled,
  })
}

export function useSaveReporter() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ mode, reporter }: { mode: "create" | "update"; reporter: ReporterInput }) => {
      const res = await fetch("/api/reporters", {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reporter),
      })
      return jsonOrThrow(res, "Failed to save reporter")
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reporters"] }),
  })
}

/** Chunked upload of a story media file (mp4/mp3/etc.) through the dashboard. */
export async function uploadStoryMedia(
  storyId: string,
  file: File,
  opts: { durationSeconds?: number; onProgress?: (pct: number) => void } = {},
): Promise<StoryMedia> {
  if (!file.size) throw new Error("File is empty")
  const initRes = await fetch("/api/stories/upload/init", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storyId,
      filename: file.name,
      mimeType: file.type || "",
      size: file.size,
    }),
  })
  const init = await jsonOrThrow(initRes, "Upload init failed")
  const chunkSize: number = init.chunkSize || 3 * 1024 * 1024
  const total = Math.max(1, Math.ceil(file.size / chunkSize))
  const directPartBase =
    typeof init.partUrl === "string" && init.partUrl && typeof init.uploadToken === "string" && init.uploadToken
      ? `${init.partUrl}?uploadId=${encodeURIComponent(init.uploadId)}&token=${encodeURIComponent(init.uploadToken)}`
      : null

  for (let i = 0; i < total; i++) {
    const start = i * chunkSize
    const end = Math.min(file.size, start + chunkSize)
    const chunk = file.slice(start, end)
    const partTarget = directPartBase
      ? `${directPartBase}&part=${i}`
      : `/api/stories/upload/part?uploadId=${encodeURIComponent(init.uploadId)}&part=${i}`
    const res = await fetch(partTarget, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: chunk,
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body?.error || `Chunk ${i + 1} of ${total} failed`)
    }
    opts.onProgress?.(Math.round(((i + 1) / total) * 95))
  }

  const compRes = await fetch("/api/stories/upload/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      uploadId: init.uploadId,
      durationSeconds: opts.durationSeconds || 0,
    }),
  })
  const comp = await jsonOrThrow(compRes, "Upload finalize failed")
  opts.onProgress?.(100)
  return comp.media as StoryMedia
}

export interface StoryUploadStatus {
  uploadId: string
  mediaId: string
  storyId: string
  filename: string
  size: number
  mimeType: string
  kind: string
  chunkSize: number
  expectedParts: number
  uploadedBytes: number
  uploadedParts: { part: number; bytes: number }[]
  complete: boolean
  uploadToken?: string
  partUrl?: string
}

export async function getStoryUploadStatus(mediaId: string): Promise<StoryUploadStatus> {
  const res = await fetch(`/api/stories/upload/status?mediaId=${encodeURIComponent(mediaId)}`, {
    cache: "no-store",
  })
  const body = await jsonOrThrow(res, "Could not load upload status")
  return body as StoryUploadStatus
}

export async function resumeStoryUpload(
  mediaId: string,
  file: File,
  opts: { durationSeconds?: number; onProgress?: (pct: number) => void } = {},
): Promise<StoryMedia> {
  const status = await getStoryUploadStatus(mediaId)
  if (!file.size) throw new Error("File is empty")
  if (file.size !== status.size) {
    throw new Error("Select the same file that was used for the original upload")
  }
  const chunkSize = status.chunkSize || 3 * 1024 * 1024
  const total = Math.max(1, Math.ceil(status.size / chunkSize))
  const existing = new Map(status.uploadedParts.map((p) => [p.part, p.bytes]))
  const directPartBase =
    status.partUrl && status.uploadToken
      ? `${status.partUrl}?uploadId=${encodeURIComponent(status.uploadId)}&token=${encodeURIComponent(status.uploadToken)}`
      : null

  for (let i = 0; i < total; i++) {
    const start = i * chunkSize
    const end = Math.min(status.size, start + chunkSize)
    const expectedBytes = end - start
    if (existing.get(i) === expectedBytes) continue
    const chunk = file.slice(start, end)
    const partTarget = directPartBase
      ? `${directPartBase}&part=${i}`
      : `/api/stories/upload/part?uploadId=${encodeURIComponent(status.uploadId)}&part=${i}`
    const res = await fetch(partTarget, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: chunk,
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body?.error || `Chunk ${i + 1} of ${total} failed`)
    }
    opts.onProgress?.(Math.round(((i + 1) / total) * 95))
  }

  const compRes = await fetch("/api/stories/upload/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      uploadId: status.uploadId,
      durationSeconds: opts.durationSeconds || 0,
    }),
  })
  const comp = await jsonOrThrow(compRes, "Upload finalize failed")
  opts.onProgress?.(100)
  return comp.media as StoryMedia
}

export async function deleteStory(id: string): Promise<void> {
  const res = await fetch(`/api/stories/${encodeURIComponent(id)}`, { method: "DELETE" })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body?.error || "Could not delete story")
}

export async function deleteStoryMedia(id: string): Promise<void> {
  const res = await fetch(`/api/stories/media/${encodeURIComponent(id)}`, { method: "DELETE" })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body?.error || "Could not remove media")
}

export async function createStoryMediaShareLink(id: string): Promise<{ url: string; expiresAt: string }> {
  const res = await fetch(`/api/stories/media/${encodeURIComponent(id)}/share`, { method: "POST" })
  return (await jsonOrThrow(res, "Could not create share link")) as { url: string; expiresAt: string }
}

export function mediaUrl(id: string): string {
  return `/api/stories/media/${encodeURIComponent(id)}`
}

export function downloadMediaUrl(id: string): string {
  return `/api/stories/media/${encodeURIComponent(id)}?download=1`
}

export function formatBytes(n?: number | null): string {
  if (!n || n <= 0) return "—"
  const units = ["B", "KB", "MB", "GB"]
  let v = n
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toFixed(v >= 10 || i === 0 ? 0 : 1)} ${units[i]}`
}
