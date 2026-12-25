"use client"

import { useState } from "react"
import Link from "next/link"
import { CheckCircle2, Clock, Wallet } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { useMyPayout } from "@/lib/api/earnings"
import { useAuth } from "@/context/AuthContext"

function currentMonth(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

function money(n: number | undefined | null, currency = "UGX"): string {
  return new Intl.NumberFormat("en-UG", {
    style: "currency",
    currency: currency || "UGX",
    maximumFractionDigits: 0,
  }).format(Number(n || 0))
}

function num(n: number | undefined | null, digits = 0): string {
  return Number(n || 0).toFixed(digits)
}

const STATUS_CLASS: Record<string, string> = {
  estimate: "bg-white/10 text-white/70 border-white/20",
  draft: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  stale: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  approved: "bg-green-500/15 text-green-300 border-green-500/30",
  paid: "bg-teal-500/15 text-teal-300 border-teal-500/30",
}

const STATUS_LABEL: Record<string, string> = {
  estimate: "Live estimate",
  draft: "Draft statement",
  stale: "Needs refresh",
  approved: "Approved statement",
  paid: "Paid",
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="frosted-glass p-4">
      <p className="text-xs text-white/50">{label}</p>
      <p className="mt-1 text-2xl font-bold text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-white/40">{hint}</p>}
    </div>
  )
}

export default function MyEarningsPage() {
  const { isPermanent } = useAuth()
  const [month, setMonth] = useState(currentMonth())
  const { data, isLoading, isError, error } = useMyPayout(month, isPermanent !== true)

  const live = data?.live
  const statement = data?.statement
  const official =
    statement && (statement.status === "approved" || statement.status === "paid")
      ? statement
      : null
  const totalEarnings = Number(live?.total_amount ?? statement?.total_amount ?? 0)
  const displayStatus = official?.status ?? statement?.status ?? "estimate"
  const stories = data?.accountability?.stories || {}
  const filings = data?.accountability?.filings || {}
  const plan = data?.profile?.plan
  const approvedStories =
    Number(stories.verified || 0) + Number(stories.partially_verified || 0)
  const quotaPct =
    plan && live && live.base_stories > 0
      ? Math.min(100, Math.round((live.quota_value / live.base_stories) * 100))
      : 0

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-white sm:text-3xl">
            <Wallet size={26} className="text-yellow-300" />
            My Earnings
          </h1>
          <p className="mt-1 text-xs text-white/60 sm:text-sm">
            Your own submissions, approvals and payout for the month. Only you and the
            editor-in-chief can see this.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-40">
            <Label htmlFor="earnings-month" className="text-white/60">
              Month
            </Label>
            <Input
              id="earnings-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value || currentMonth())}
            />
          </div>
          <Link href="/stories">
            <Button variant="outline">My Stories</Button>
          </Link>
        </div>
      </div>

      {isPermanent && (
        <div className="frosted-glass p-6">
          <h2 className="text-lg font-semibold text-white">Permanent staff</h2>
          <p className="mt-1 text-sm text-white/60">
            You are on the Permanent staff compensation plan and receive a salary, so there is no
            per-story earnings statement for your account.
          </p>
        </div>
      )}

      {!isPermanent && isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      )}

      {!isPermanent && isError && (
        <div className="frosted-glass p-4 text-sm text-red-300">
          {String(error)}
        </div>
      )}

      {!isPermanent && !isLoading && !isError && data && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="frosted-glass p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-white/50">Total earnings</p>
                <Badge className={STATUS_CLASS[displayStatus] || STATUS_CLASS.estimate}>
                  {STATUS_LABEL[displayStatus] || displayStatus}
                </Badge>
              </div>
              <p className="mt-1 text-2xl font-bold text-white">
                {money(totalEarnings, live?.currency)}
              </p>
              <p className="mt-1 text-xs text-white/40">
                {statement
                  ? `Official statement: ${money(statement.total_amount, statement.currency)} (${STATUS_LABEL[statement.status] || statement.status})`
                  : "Live total from approved filings for this month."}
              </p>
            </div>
            <Stat
              label="Stories counted"
              value={approvedStories}
              hint={`${live?.verified_count ?? 0} approved filings`}
            />
            <Stat
              label={`Quota (${live?.quota_basis === "weight" ? "weighted" : "stories"})`}
              value={`${num(live?.quota_value, 2)} / ${live?.base_stories ?? 60}`}
              hint={live?.threshold_met ? "Base mark met" : "Base mark not yet met"}
            />
            <Stat
              label="Pending review"
              value={Number(filings.pending || 0)}
              hint={`${Number(stories.total || 0)} stories this month`}
            />
          </div>

          <div className="frosted-glass space-y-3 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">Quota progress</h2>
              {live?.threshold_met ? (
                <span className="inline-flex items-center gap-1 text-xs text-green-300">
                  <CheckCircle2 size={14} /> Base mark met
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs text-white/50">
                  <Clock size={14} /> {num(Math.max(0, (live?.base_stories ?? 60) - (live?.quota_value ?? 0)), 2)} to go
                </span>
              )}
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-yellow-300/80 transition-all"
                style={{ width: `${quotaPct}%` }}
              />
            </div>
            <p className="text-xs text-white/50">
              {live?.plan_name || plan?.name || "No plan assigned"} ·{" "}
              {live?.plan_type === "threshold" ? "threshold plan" : "per-story plan"} ·{" "}
              {live?.quota_basis === "weight" ? "weighted quota" : "story count"}.
            </p>
          </div>

          <div className="frosted-glass space-y-3 p-6">
            <h2 className="text-sm font-semibold text-white">Platform breakdown</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="rounded-md border border-white/10 bg-white/5 p-3">
                <p className="text-xs text-white/50">TV</p>
                <p className="text-lg font-bold text-white">{live?.tv_count ?? 0}</p>
                <p className="text-xs text-white/40">{money(Number(live?.tv_count || 0) * Number(live?.breakdown?.tv_rate || 0), live?.currency)}</p>
              </div>
              <div className="rounded-md border border-white/10 bg-white/5 p-3">
                <p className="text-xs text-white/50">Radio</p>
                <p className="text-lg font-bold text-white">{live?.radio_count ?? 0}</p>
                <p className="text-xs text-white/40">{money(Number(live?.radio_count || 0) * Number(live?.breakdown?.radio_rate || 0), live?.currency)}</p>
              </div>
              <div className="rounded-md border border-white/10 bg-white/5 p-3">
                <p className="text-xs text-white/50">Website</p>
                <p className="text-lg font-bold text-white">{live?.website_count ?? 0}</p>
                <p className="text-xs text-white/40">{money(Number(live?.website_count || 0) * Number(live?.breakdown?.website_rate || 0), live?.currency)}</p>
              </div>
              <div className="rounded-md border border-white/10 bg-white/5 p-3">
                <p className="text-xs text-white/50">Social</p>
                <p className="text-lg font-bold text-white">{live?.social_count ?? 0}</p>
                <p className="text-xs text-white/40">{money(Number(live?.social_count || 0) * Number(live?.breakdown?.social_rate || 0), live?.currency)}</p>
              </div>
            </div>
          </div>

          <div className="frosted-glass space-y-4 p-6">
            <h2 className="text-sm font-semibold text-white">Accountability this month</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              <Stat label="Stories" value={stories.total ?? 0} />
              <Stat label="Submitted" value={stories.submitted ?? 0} />
              <Stat label="Fully approved" value={stories.verified ?? 0} />
              <Stat label="Partially approved" value={stories.partially_verified ?? 0} />
              <Stat label="Changes" value={stories.changes_requested ?? 0} />
              <Stat label="Rejected" value={stories.rejected ?? 0} />
              <Stat label="Not aired" value={stories.not_aired ?? 0} />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <Stat label="Approved filings" value={filings.verified ?? 0} />
              <Stat label="Pending" value={filings.pending ?? 0} />
              <Stat label="Changes" value={filings.changes_requested ?? 0} />
              <Stat label="Rejected" value={filings.rejected ?? 0} />
              <Stat label="Not aired" value={filings.not_aired ?? 0} />
              <Stat label="Disputed" value={filings.disputed ?? 0} />
            </div>
            <p className="text-xs text-white/40">
              Counts are based on stories with a story date in this month. Pay counts approved
              filings immediately; closing a day only archives and locks it.
            </p>
          </div>

          {statement && (statement.status === "draft" || statement.status === "stale") && (
            <div className="rounded-md border border-blue-400/30 bg-blue-500/10 px-4 py-3 text-sm text-blue-200">
              This statement is {statement.status}. The amount may change until the
              editor-in-chief approves it.
            </div>
          )}
        </>
      )}
    </div>
  )
}
