"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { Platform } from "@/lib/api/stories"

export type PitchStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "changes_requested"
  | "converted"
  | "cancelled"
  | "open"
  | "assigned"
  | "accepted"
  | "declined"
export type PitchPriority = "low" | "normal" | "high" | "urgent"

export interface Pitch {
  id: string
  title: string
  summary?: string | null
  brief?: string | null
  platforms: Platform[]
  reporter_id?: string | null
  created_by?: string | null
  created_by_name?: string | null
  created_by_email?: string | null
  created_by_role?: string | null
  created_by_image?: string | null
  status: PitchStatus
  priority: PitchPriority
  source?: string | null
  due_date?: string | null
  decline_reason?: string | null
  story_id?: string | null
  reviewed_by?: string | null
  reviewed_by_name?: string | null
  reviewed_by_email?: string | null
  reviewed_by_role?: string | null
  reviewed_by_image?: string | null
  reviewed_at?: string | null
  review_note?: string | null
  submitted_at?: string | null
  created_at?: string
  updated_at?: string
  reporters?: { full_name?: string | null; email?: string | null; profile_image_url?: string | null } | null
  stories?: { id: string; title?: string | null; status?: string | null } | null
}

export interface PitchInput {
  id?: string
  title: string
  summary?: string
  brief?: string
  platforms: Platform[]
  reporterId?: string
  dueDate?: string
  priority: PitchPriority
}

async function jsonOrThrow(res: Response, fallback: string) {
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body?.error || `${fallback} (${res.status})`)
  return body
}

export function usePitches(params: { status?: string; reporterId?: string; date?: string } = {}) {
  const qs = new URLSearchParams()
  if (params.status) qs.set("status", params.status)
  if (params.reporterId) qs.set("reporterId", params.reporterId)
  if (params.date) qs.set("date", params.date)
  return useQuery({
    queryKey: ["pitches", params.status || "", params.reporterId || "", params.date || ""],
    queryFn: async () => {
      const res = await fetch(`/api/pitches${qs.toString() ? `?${qs}` : ""}`, { cache: "no-store" })
      const body = await jsonOrThrow(res, "Failed to load pitches")
      return (body.pitches || []) as Pitch[]
    },
  })
}

export function usePitch(id: string) {
  return useQuery({
    queryKey: ["pitches", "one", id],
    queryFn: async () => {
      const res = await fetch(`/api/pitches/${encodeURIComponent(id)}`, { cache: "no-store" })
      const body = await jsonOrThrow(res, "Failed to load pitch")
      return body.pitch as Pitch
    },
    enabled: Boolean(id),
  })
}

export function useSavePitch() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ mode, pitch }: { mode: "create" | "update"; pitch: PitchInput }) => {
      const res = await fetch(
        mode === "create" ? "/api/pitches" : `/api/pitches/${encodeURIComponent(pitch.id || "")}`,
        {
          method: mode === "create" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pitch),
        },
      )
      return jsonOrThrow(res, "Failed to save pitch")
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pitches"] }),
  })
}

export function usePitchAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      action,
      reason,
    }: {
      id: string
      action: "approve" | "reject" | "resubmit" | "cancel" | "accept" | "decline"
      reason?: string
    }) => {
      const res = await fetch(`/api/pitches/${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      })
      return jsonOrThrow(res, "Failed to update pitch")
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pitches"] }),
  })
}
