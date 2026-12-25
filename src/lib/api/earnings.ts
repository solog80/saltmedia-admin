"use client"

import { useQuery } from "@tanstack/react-query"
import type { CompensationPlan, PayoutBreakdown, PayoutStatement } from "@/lib/api/payouts"

export interface EarningsProfile {
  id: string
  full_name?: string | null
  email?: string | null
  plan?: CompensationPlan | null
}

export interface EarningsLive {
  reporter_id: string
  period_start: string
  period_end: string
  base_stories: number
  verified_count: number
  verified_weight: number
  tv_count: number
  radio_count: number
  website_count: number
  social_count: number
  plan_type?: string | null
  quota_basis?: string | null
  quota_value: number
  threshold_met: boolean
  base_amount: number
  overage_amount: number
  total_amount: number
  currency: string
  plan_name?: string | null
  status: "estimate"
  breakdown?: PayoutBreakdown | null
}

export interface EarningsAccountability {
  stories?: Record<string, number>
  filings?: Record<string, number>
}

export interface MyPayoutResponse {
  month: string
  periodStart: string
  periodEnd: string
  profile: EarningsProfile
  live: EarningsLive
  statement: PayoutStatement | null
  accountability: EarningsAccountability
}

export function useMyPayout(month: string, enabled = true) {
  return useQuery({
    queryKey: ["earnings", month],
    queryFn: async () => {
      const res = await fetch(`/api/earnings?month=${encodeURIComponent(month)}`, { cache: "no-store" })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || `Failed to load earnings (${res.status})`)
      return body as MyPayoutResponse
    },
    enabled: Boolean(month) && enabled,
  })
}
