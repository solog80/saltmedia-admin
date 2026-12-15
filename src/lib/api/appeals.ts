"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

export interface AppealFiling {
  id: string
  platform: string
  status: string
  review_note?: string | null
  review_reason_code?: string | null
  reviewed_by?: string | null
  second_reviewer_id?: string | null
  weight?: number
  stories?: {
    id: string
    title: string
    story_date: string
    reporter_id: string
    reporters?: { full_name?: string | null; email?: string | null } | null
  } | null
}

export interface Appeal {
  id: string
  filing_id: string
  story_id: string
  reporter_id: string
  reason: string
  status: "open" | "upheld" | "overturned" | "withdrawn"
  requested_at: string
  resolved_by?: string | null
  resolved_at?: string | null
  resolution_note?: string | null
  story_filings?: AppealFiling | null
}

async function jsonOrThrow(res: Response, fallback: string) {
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body?.error || `${fallback} (${res.status})`)
  return body
}

export function useAppeals(status = "open") {
  return useQuery({
    queryKey: ["appeals", status],
    queryFn: async () => {
      const res = await fetch(`/api/appeals?status=${encodeURIComponent(status)}`, { cache: "no-store" })
      const body = await jsonOrThrow(res, "Failed to load appeals")
      return (body.appeals || []) as Appeal[]
    },
  })
}

export function useResolveAppeal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      outcome,
      note,
    }: {
      id: string
      outcome: "upheld" | "overturned"
      note: string
    }) => {
      const res = await fetch(`/api/appeals/${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outcome, note }),
      })
      return jsonOrThrow(res, "Failed to resolve appeal")
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["appeals"] })
      qc.invalidateQueries({ queryKey: ["payouts"] })
      qc.invalidateQueries({ queryKey: ["story-audit"] })
      qc.invalidateQueries({ queryKey: ["stories"] })
    },
  })
}
