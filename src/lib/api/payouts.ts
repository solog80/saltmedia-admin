"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

export interface CompensationPlan {
  id: string
  name: string
  plan_type: "per_story" | "threshold" | "permanent"
  monthly_base_stories: number
  tv_rate: number
  radio_rate: number
  website_rate: number
  social_rate: number
  live_tv_rate: number
  live_radio_rate: number
  quota_basis: "count" | "weight"
  threshold_fallback: boolean
  base_amount: number
  currency: string
  effective_from?: string | null
  effective_to?: string | null
}

export interface CompensationPlanInput {
  id?: string
  name: string
  planType: "per_story" | "threshold" | "permanent"
  monthlyBaseStories: number
  tvRate: number
  radioRate: number
  websiteRate: number
  socialRate: number
  liveTvRate: number
  liveRadioRate: number
  quotaBasis: "count" | "weight"
  thresholdFallback: boolean
  baseAmount: number
  currency: string
  effectiveFrom?: string
  effectiveTo?: string
}

export interface PayoutBreakdown {
  tv_count?: number
  radio_count?: number
  website_count?: number
  social_count?: number
  live_tv_count?: number
  live_radio_count?: number
  tv_rate?: number
  radio_rate?: number
  website_rate?: number
  social_rate?: number
  live_tv_rate?: number
  live_radio_rate?: number
  verified_count?: number
  verified_weight?: number
  quota_basis?: string
  quota_value?: number
  threshold?: number
  threshold_met?: boolean
  plan_type?: string
  base_amount?: number
  per_story_amount?: number
  overage_amount?: number
  total_amount?: number
  currency?: string
}

export interface PayoutStatement {
  id: string
  reporter_id: string
  period_start: string
  period_end: string
  plan_id?: string | null
  plan_name?: string | null
  plan_type?: string | null
  base_stories: number
  verified_count: number
  verified_weight: number
  tv_count: number
  radio_count: number
  website_count: number
  social_count: number
  live_tv_count: number
  live_radio_count: number
  quota_basis?: string | null
  quota_value: number
  threshold_met: boolean
  base_amount: number
  overage_amount: number
  total_amount: number
  currency: string
  status: "draft" | "stale" | "approved" | "paid" | "estimate"
  approved_by?: string | null
  approved_at?: string | null
  generated_at?: string | null
  breakdown?: PayoutBreakdown | null
  reporters?: { full_name?: string | null; email?: string | null; employee_code?: string | null } | null
}

async function jsonOrThrow(res: Response, fallback: string) {
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body?.error || `${fallback} (${res.status})`)
  return body
}

export function useCompensationPlans(enabled = true) {
  return useQuery({
    queryKey: ["payout-plans"],
    queryFn: async () => {
      const res = await fetch("/api/payouts/plans", { cache: "no-store" })
      const body = await jsonOrThrow(res, "Failed to load compensation plans")
      return (body.plans || []) as CompensationPlan[]
    },
    enabled,
  })
}

export function useSaveCompensationPlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ mode, plan }: { mode: "create" | "update"; plan: CompensationPlanInput }) => {
      const res = await fetch("/api/payouts/plans", {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(plan),
      })
      return jsonOrThrow(res, "Failed to save compensation plan")
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payout-plans"] }),
  })
}

export function usePayoutEstimates(month: string) {
  return useQuery({
    queryKey: ["payout-estimates", month],
    queryFn: async () => {
      const res = await fetch(`/api/payouts/estimates?month=${encodeURIComponent(month)}`, {
        cache: "no-store",
      })
      const body = await jsonOrThrow(res, "Failed to load live earnings")
      return (body.estimates || []) as PayoutStatement[]
    },
    enabled: Boolean(month),
  })
}

export function useStatements(month: string) {
  return useQuery({
    queryKey: ["payouts", month],
    queryFn: async () => {
      const res = await fetch(`/api/payouts?month=${encodeURIComponent(month)}`, { cache: "no-store" })
      const body = await jsonOrThrow(res, "Failed to load statements")
      return (body.statements || []) as PayoutStatement[]
    },
    enabled: Boolean(month),
  })
}

export function useGenerateStatements() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (month: string) => {
      const res = await fetch("/api/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month }),
      })
      return jsonOrThrow(res, "Failed to generate statements")
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payouts"] })
      qc.invalidateQueries({ queryKey: ["payout-estimates"] })
    },
  })
}

export function useUpdateStatementStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "approve" | "paid" }) => {
      const res = await fetch(`/api/payouts/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      })
      return jsonOrThrow(res, "Failed to update statement")
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payouts"] }),
  })
}
