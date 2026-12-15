"use client"

import { useQuery } from "@tanstack/react-query"
import type { StoryFiling, StoryMedia, StoryStatus } from "@/lib/api/stories"

export interface LibraryMedia extends StoryMedia {
  archive_key?: string | null
  archived_at?: string | null
  original_filename?: string | null
}

export interface LibraryStory {
  id: string
  reporter_id: string
  title: string
  summary?: string | null
  story_date: string
  program?: string | null
  status: StoryStatus
  slug?: string | null
  archive_path?: string | null
  archived_at?: string | null
  reporters?: { full_name?: string | null; email?: string | null } | null
  story_filings?: StoryFiling[]
  story_media?: LibraryMedia[]
}

export interface LibraryFilters {
  q?: string
  from?: string
  to?: string
  reporterId?: string
  limit?: number
}

export function useLibrary(filters: LibraryFilters = {}) {
  const qs = new URLSearchParams()
  if (filters.q) qs.set("q", filters.q)
  if (filters.from) qs.set("from", filters.from)
  if (filters.to) qs.set("to", filters.to)
  if (filters.reporterId) qs.set("reporterId", filters.reporterId)
  if (filters.limit) qs.set("limit", String(filters.limit))
  return useQuery({
    queryKey: [
      "library",
      filters.q || "",
      filters.from || "",
      filters.to || "",
      filters.reporterId || "",
      filters.limit || 100,
    ],
    queryFn: async () => {
      const res = await fetch(`/api/library${qs.toString() ? `?${qs}` : ""}`, { cache: "no-store" })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || `Failed to load library (${res.status})`)
      return (body.stories || []) as LibraryStory[]
    },
  })
}
