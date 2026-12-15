"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { Story } from "@/lib/api/stories"

export interface DailyAudit {
  id: string
  reporter_id: string
  audit_date: string
  status: "open" | "closed"
  verified_count: number
  verified_weight: number
  closed_by?: string | null
  closed_by_name?: string | null
  closed_by_email?: string | null
  closed_at?: string | null
  notes?: string | null
}

export interface AuditTotals {
  verified_count: number
  verified_weight: number
  pending: number
  changes_requested: number
  rejected: number
}

export interface AuditQueueResponse {
  date: string
  stories: Story[]
}

export interface DailyAuditResponse {
  reporterId: string
  date: string
  audit: DailyAudit | null
  stories: Story[]
  totals: AuditTotals
}

async function jsonOrThrow(res: Response, fallback: string) {
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body?.error || `${fallback} (${res.status})`)
  return body
}

export function useAuditQueue(date: string, reporterId?: string) {
  const qs = new URLSearchParams({ date })
  if (reporterId) qs.set("reporterId", reporterId)
  return useQuery({
    queryKey: ["story-audit", "queue", date, reporterId || ""],
    queryFn: async () => {
      const res = await fetch(`/api/story-audit?${qs}`, { cache: "no-store" })
      const body = await jsonOrThrow(res, "Failed to load audit queue")
      return body as AuditQueueResponse
    },
  })
}

export function useDailyAudit(reporterId: string, date: string, enabled = true) {
  return useQuery({
    queryKey: ["story-audit", "day", reporterId, date],
    queryFn: async () => {
      const qs = new URLSearchParams({ reporterId, date })
      const res = await fetch(`/api/story-audit/audit?${qs}`, { cache: "no-store" })
      const body = await jsonOrThrow(res, "Failed to load daily audit")
      return body as DailyAuditResponse
    },
    enabled: enabled && Boolean(reporterId) && Boolean(date),
  })
}

export interface ReviewFilingInput {
  filingId: string
  action:
    | "verify"
    | "reject"
    | "changes_requested"
    | "not_aired"
    | "confirm_reject"
    | "overturn_reject"
  reasonCode?: string
  note?: string
  weight?: number
}

export function useReviewFiling() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: ReviewFilingInput) => {
      const res = await fetch("/api/story-audit/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      })
      return jsonOrThrow(res, "Failed to review filing")
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["story-audit"] })
      qc.invalidateQueries({ queryKey: ["stories"] })
    },
  })
}

export function useCloseDailyAudit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { reporterId: string; date: string; notes?: string }) => {
      const res = await fetch("/api/story-audit/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      })
      return jsonOrThrow(res, "Failed to close the day")
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["story-audit"] })
      qc.invalidateQueries({ queryKey: ["stories"] })
    },
  })
}

export function useReopenDailyAudit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { reporterId: string; date: string; reason: string }) => {
      const res = await fetch("/api/story-audit/audit", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      })
      return jsonOrThrow(res, "Failed to reopen the day")
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["story-audit"] })
      qc.invalidateQueries({ queryKey: ["stories"] })
    },
  })
}
