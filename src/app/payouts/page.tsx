"use client"

import { useMemo, useState } from "react"
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Wallet,
} from "lucide-react"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"

import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/context/AuthContext"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  useCompensationPlans,
  useGenerateStatements,
  usePayoutEstimates,
  useSaveCompensationPlan,
  useStatements,
  useUpdateStatementStatus,
  type CompensationPlan,
  type CompensationPlanInput,
  type PayoutStatement,
} from "@/lib/api/payouts"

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

const EMPTY_PLAN: CompensationPlanInput = {
  name: "",
  planType: "per_story",
  monthlyBaseStories: 60,
  tvRate: 10000,
  radioRate: 5000,
  websiteRate: 0,
  socialRate: 0,
  liveTvRate: 0,
  liveRadioRate: 0,
  quotaBasis: "count",
  thresholdFallback: true,
  baseAmount: 0,
  currency: "UGX",
}

const STATUS_CLASS: Record<PayoutStatement["status"], string> = {
  estimate: "bg-white/10 text-white/70 border-white/20",
  draft: "bg-white/10 text-white/70 border-white/20",
  stale: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  approved: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  paid: "bg-green-500/15 text-green-300 border-green-500/30",
}

type PayoutRow = PayoutStatement & { statement?: PayoutStatement | null }

export default function PayoutsPage() {
  const { role } = useAuth()
  const isAdmin = role === "admin"
  const [month, setMonth] = useState(currentMonth())
  const [warning, setWarning] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const statementsQuery = useStatements(month)
  const estimatesQuery = usePayoutEstimates(month)
  const plansQuery = useCompensationPlans()
  const generate = useGenerateStatements()
  const updateStatus = useUpdateStatementStatus()
  const savePlan = useSaveCompensationPlan()

  const [planOpen, setPlanOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<CompensationPlan | null>(null)
  const [planForm, setPlanForm] = useState<CompensationPlanInput>(EMPTY_PLAN)
  const [planError, setPlanError] = useState<string | null>(null)

  const officialStatements = statementsQuery.data || []
  const estimates = estimatesQuery.data || []
  const statements = useMemo<PayoutRow[]>(() => {
    const officialByReporter = new Map(officialStatements.map((s) => [s.reporter_id, s]))
    const merged: PayoutRow[] = estimates.map((estimate) => ({
      ...estimate,
      statement: officialByReporter.get(estimate.reporter_id) || null,
    }))
    const estimateIds = new Set(estimates.map((e) => e.reporter_id))
    for (const statement of officialStatements) {
      if (!estimateIds.has(statement.reporter_id)) {
        merged.push({ ...statement, statement })
      }
    }
    return merged.sort((a, b) =>
      (a.reporters?.full_name || a.reporter_id).localeCompare(b.reporters?.full_name || b.reporter_id),
    )
  }, [officialStatements, estimates])
  const staleStatements = statements.filter(
    (s) => s.statement && Math.abs(Number(s.statement.total_amount) - Number(s.total_amount)) > 0.5,
  ).length
  const isLoading = statementsQuery.isLoading || estimatesQuery.isLoading
  const plans = plansQuery.data || []
  const total = statements.reduce((sum, s) => sum + Number(s.total_amount || 0), 0)
  const totalStories = statements.reduce((sum, s) => sum + Number(s.verified_count || 0), 0)
  const thresholdMet = statements.filter((s) => s.threshold_met).length

  async function handleGenerate() {
    setError(null)
    setWarning(null)
    try {
      const res = (await generate.mutateAsync(month)) as {
        errors?: Record<string, string>
      }
      const errs = res?.errors || {}
      const list = Object.values(errs)
      if (list.length) setWarning(`Some statements were skipped: ${list.join("; ")}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate statements")
    }
  }

  async function handleStatus(id: string, action: "approve" | "paid") {
    setError(null)
    try {
      await updateStatus.mutateAsync({ id, action })
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update statement")
    }
  }

  function openPlanDialog(plan?: CompensationPlan) {
    setEditingPlan(plan || null)
    setPlanForm(
      plan
        ? {
            id: plan.id,
            name: plan.name,
            planType: plan.plan_type,
            monthlyBaseStories: plan.monthly_base_stories,
            tvRate: plan.tv_rate,
            radioRate: plan.radio_rate,
            websiteRate: plan.website_rate,
            socialRate: plan.social_rate,
            liveTvRate: plan.live_tv_rate,
            liveRadioRate: plan.live_radio_rate,
            quotaBasis: plan.quota_basis,
            thresholdFallback: plan.threshold_fallback,
            baseAmount: plan.base_amount,
            currency: plan.currency,
          }
        : EMPTY_PLAN,
    )
    setPlanError(null)
    setPlanOpen(true)
  }

  async function handleSavePlan() {
    setPlanError(null)
    if (!planForm.name.trim()) {
      setPlanError("Plan name is required")
      return
    }
    try {
      await savePlan.mutateAsync({ mode: editingPlan ? "update" : "create", plan: planForm })
      setPlanOpen(false)
    } catch (e) {
      setPlanError(e instanceof Error ? e.message : "Could not save plan")
    }
  }

  function exportCsv() {
    const header = [
      "Reporter",
      "Plan",
      "TV",
      "Live TV",
      "Radio",
      "Live Radio",
      "Website",
      "Social",
      "Stories",
      "Weight",
      "Quota basis",
      "Quota value",
      "Threshold",
      "Threshold met",
      "Base",
      "Per-story",
      "Live total",
      "Statement total",
      "Statement status",
      "Currency",
    ]
    const rows = statements.map((s) => [
      s.reporters?.full_name || s.reporter_id,
      s.plan_name || "",
      s.tv_count,
      s.live_tv_count,
      s.radio_count,
      s.live_radio_count,
      s.website_count,
      s.social_count,
      s.verified_count,
      num(s.verified_weight, 2),
      s.quota_basis || "",
      num(s.quota_value, 2),
      s.base_stories,
      s.threshold_met ? "yes" : "no",
      num(s.base_amount),
      num(s.overage_amount),
      num(s.total_amount),
      s.statement ? num(s.statement.total_amount) : "",
      s.statement?.status || "",
      s.currency,
    ])
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `payouts-${month}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  function exportPdf() {
    const doc = new jsPDF({ orientation: "landscape" })
    doc.setFontSize(14)
    doc.text(`Reporter payouts - ${month}`, 14, 14)
    autoTable(doc, {
      startY: 20,
      head: [["Reporter", "Plan", "TV", "Live TV", "Radio", "Live Radio", "Web", "Social", "Stories", "Weight", "Quota", "Threshold", "Live earnings", "Statement", "Statement status"]],
      body: statements.map((s) => [
        s.reporters?.full_name || s.reporter_id,
        s.plan_name || "",
        s.tv_count,
        s.live_tv_count,
        s.radio_count,
        s.live_radio_count,
        s.website_count,
        s.social_count,
        s.verified_count,
        num(s.verified_weight, 2),
        `${num(s.quota_value, 2)} ${s.quota_basis || ""}`,
        s.threshold_met ? "met" : "no",
        money(s.total_amount, s.currency),
        s.statement ? money(s.statement.total_amount, s.statement.currency) : "—",
        s.statement?.status || "estimate",
      ]),
      styles: { fontSize: 8 },
    })
    doc.save(`payouts-${month}.pdf`)
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-white sm:text-3xl">
            <Wallet size={26} className="text-yellow-300" />
            Payouts
          </h1>
          <p className="mt-1 text-xs text-white/60 sm:text-sm">
            Approved stories count immediately, paid at TV 10,000 / Radio 5,000 UGX,
            with senior threshold plans. Closing a day only archives and locks it.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-40">
            <Label htmlFor="payout-month" className="text-white/60">
              Month
            </Label>
            <Input
              id="payout-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value || currentMonth())}
            />
          </div>
          <Button onClick={handleGenerate} disabled={generate.isPending}>
            {generate.isPending ? <Loader2 className="animate-spin" size={15} /> : <Plus size={15} />}
            Generate statements
          </Button>
          <Button variant="outline" onClick={exportCsv} disabled={statements.length === 0}>
            <Download size={15} />
            CSV
          </Button>
          <Button variant="outline" onClick={exportPdf} disabled={statements.length === 0}>
            <FileText size={15} />
            PDF
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <AlertCircle size={16} />
          {error}
        </div>
      )}
      {warning && (
        <div className="rounded-md border border-yellow-400/30 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-200">
          {warning}
        </div>
      )}
      {staleStatements > 0 && (
        <div className="rounded-md border border-yellow-400/30 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-200">
          {staleStatements} statement{staleStatements === 1 ? " is" : "s are"} out of date — live
          earnings differ from the generated statement. Use <strong>Generate statements</strong> to
          refresh the draft, then approve it again.
        </div>
      )}
      {plans.some((p) => p.plan_type === "threshold" && Number(p.base_amount) === 0) && (
        <div className="rounded-md border border-yellow-400/30 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-200">
          A threshold plan has a base amount of 0. Edit the Senior threshold plan to set the
          retainer before approving statements.
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div className="frosted-glass p-4">
          <p className="text-xs text-white/50">Total earnings</p>
          <p className="mt-1 text-2xl font-bold text-white">{money(total)}</p>
        </div>
        <div className="frosted-glass p-4">
          <p className="text-xs text-white/50">Reporters</p>
          <p className="mt-1 text-2xl font-bold text-white">{statements.length}</p>
        </div>
        <div className="frosted-glass p-4">
          <p className="text-xs text-white/50">Approved stories</p>
          <p className="mt-1 text-2xl font-bold text-white">{totalStories}</p>
        </div>
        <div className="frosted-glass p-4">
          <p className="text-xs text-white/50">Threshold met</p>
          <p className="mt-1 text-2xl font-bold text-white">{thresholdMet}</p>
        </div>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      )}

      {!isLoading && statements.length === 0 && (
        <div className="frosted-glass py-12 text-center">
          <Wallet className="mx-auto mb-3 text-white/30" size={28} />
          <p className="text-sm text-white/50">
            No reporter earnings for {month} yet. Approved filings appear here automatically.
          </p>
        </div>
      )}

      {!isLoading && statements.length > 0 && (
        <div className="frosted-glass overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Reporter</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>TV</TableHead>
                <TableHead>Live TV</TableHead>
                <TableHead>Radio</TableHead>
                <TableHead>Live Radio</TableHead>
                <TableHead>Web</TableHead>
                <TableHead>Social</TableHead>
                <TableHead>Stories</TableHead>
                <TableHead>Weight</TableHead>
                <TableHead>Quota</TableHead>
                <TableHead>Threshold</TableHead>
                <TableHead>Live earnings</TableHead>
                <TableHead>Statement</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {statements.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium text-white">
                    {s.reporters?.full_name || s.reporter_id}
                  </TableCell>
                  <TableCell className="text-white/70">{s.plan_name || "—"}</TableCell>
                  <TableCell className="text-white/70">{s.tv_count}</TableCell>
                  <TableCell className="text-white/70">{s.live_tv_count}</TableCell>
                  <TableCell className="text-white/70">{s.radio_count}</TableCell>
                  <TableCell className="text-white/70">{s.live_radio_count}</TableCell>
                  <TableCell className="text-white/70">{s.website_count}</TableCell>
                  <TableCell className="text-white/70">{s.social_count}</TableCell>
                  <TableCell className="text-white/70">{s.verified_count}</TableCell>
                  <TableCell className="text-white/70">{num(s.verified_weight, 2)}</TableCell>
                  <TableCell className="text-white/70">
                    {num(s.quota_value, 2)} {s.quota_basis || ""}
                  </TableCell>
                  <TableCell>
                    {s.threshold_met ? (
                      <Badge className="bg-green-500/15 text-green-300 border-green-500/30">met</Badge>
                    ) : (
                      <span className="text-white/40">—</span>
                    )}
                    {s.threshold_met && Number(s.base_amount) === 0 && (
                      <Badge className="ml-1 bg-yellow-500/15 text-yellow-300 border-yellow-500/30">
                        set base
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-semibold text-white">
                    {money(s.total_amount, s.currency)}
                  </TableCell>
                  <TableCell>
                    {s.statement ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-white/80">
                          {money(s.statement.total_amount, s.statement.currency)}
                        </span>
                        <Badge className={STATUS_CLASS[s.statement.status]}>{s.statement.status}</Badge>
                      </div>
                    ) : (
                      <span className="text-white/40">Not generated</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {s.statement?.status === "draft" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStatus(s.statement!.id, "approve")}
                          disabled={updateStatus.isPending}
                        >
                          <CheckCircle2 size={14} />
                          Approve
                        </Button>
                      )}
                      {s.statement?.status === "approved" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStatus(s.statement!.id, "paid")}
                          disabled={updateStatus.isPending}
                        >
                          Mark paid
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Compensation plans</h2>
            <p className="text-xs text-white/50">
              Per-story: TV {money(10000)} / Radio {money(5000)}. Threshold plans fall back to
              per-story when below the base mark.
            </p>
          </div>
          {isAdmin && (
            <Button variant="outline" onClick={() => openPlanDialog()}>
              <Plus size={15} />
              Add plan
            </Button>
          )}
        </div>

        {plansQuery.isLoading ? (
          <p className="text-sm text-white/50">Loading plans…</p>
        ) : (
          <div className="frosted-glass overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>TV rate</TableHead>
                  <TableHead>Live TV rate</TableHead>
                  <TableHead>Radio rate</TableHead>
                  <TableHead>Live Radio rate</TableHead>
                  <TableHead>Web rate</TableHead>
                  <TableHead>Social rate</TableHead>
                  <TableHead>Threshold</TableHead>
                  <TableHead>Base amount</TableHead>
                  <TableHead>Quota basis</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plans.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium text-white">
                      {p.name}
                      {p.plan_type === "threshold" && Number(p.base_amount) === 0 && (
                        <Badge className="ml-2 bg-yellow-500/15 text-yellow-300 border-yellow-500/30">
                          set base
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-white/70">{p.plan_type === "permanent" ? "permanent (salaried)" : p.plan_type}</TableCell>
                    <TableCell className="text-white/70">{money(p.tv_rate, p.currency)}</TableCell>
                    <TableCell className="text-white/70">{money(p.live_tv_rate, p.currency)}</TableCell>
                    <TableCell className="text-white/70">{money(p.radio_rate, p.currency)}</TableCell>
                    <TableCell className="text-white/70">{money(p.live_radio_rate, p.currency)}</TableCell>
                    <TableCell className="text-white/70">{money(p.website_rate, p.currency)}</TableCell>
                    <TableCell className="text-white/70">{money(p.social_rate, p.currency)}</TableCell>
                    <TableCell className="text-white/70">{p.monthly_base_stories}</TableCell>
                    <TableCell className="text-white/70">{money(p.base_amount, p.currency)}</TableCell>
                    <TableCell className="text-white/70">{p.quota_basis}</TableCell>
                    <TableCell className="text-right">
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-white hover:text-black"
                          title="Edit plan"
                          onClick={() => openPlanDialog(p)}
                        >
                          <Pencil size={14} />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <Dialog open={planOpen} onOpenChange={setPlanOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingPlan ? "Edit plan" : "Add plan"}</DialogTitle>
            <DialogDescription>
              Configure per-story rates, the senior threshold, and the fallback behaviour.
            </DialogDescription>
          </DialogHeader>

          {planError && (
            <div className="rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {planError}
            </div>
          )}

          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="plan-name">Name</Label>
              <Input
                id="plan-name"
                value={planForm.name}
                onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Plan type</Label>
                <Select
                  value={planForm.planType}
                  onValueChange={(v) => {
                    const planType = (v as "per_story" | "threshold" | "permanent") || "per_story"
                    setPlanForm({
                      ...planForm,
                      planType,
                      ...(planType === "permanent"
                        ? {
                            tvRate: 0,
                            radioRate: 0,
                            liveTvRate: 0,
                            liveRadioRate: 0,
                            websiteRate: 0,
                            socialRate: 0,
                            monthlyBaseStories: 0,
                            thresholdFallback: false,
                          }
                        : {}),
                    })
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="per_story">Per story</SelectItem>
                    <SelectItem value="threshold">Threshold</SelectItem>
                    <SelectItem value="permanent">Permanent (salaried)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Quota basis</Label>
                <Select
                  value={planForm.quotaBasis}
                  onValueChange={(v) =>
                    setPlanForm({ ...planForm, quotaBasis: (v as "count" | "weight") || "count" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="count">Stories (count)</SelectItem>
                    <SelectItem value="weight">Weighted</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="plan-tv">TV rate</Label>
                <Input
                  id="plan-tv"
                  type="number"
                  min="0"
                  value={planForm.tvRate}
                  onChange={(e) => setPlanForm({ ...planForm, tvRate: Number(e.target.value) })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="plan-radio">Radio rate</Label>
                <Input
                  id="plan-radio"
                  type="number"
                  min="0"
                  value={planForm.radioRate}
                  onChange={(e) => setPlanForm({ ...planForm, radioRate: Number(e.target.value) })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="plan-live-tv">Live TV rate</Label>
                <Input
                  id="plan-live-tv"
                  type="number"
                  min="0"
                  value={planForm.liveTvRate}
                  onChange={(e) => setPlanForm({ ...planForm, liveTvRate: Number(e.target.value) })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="plan-live-radio">Live Radio rate</Label>
                <Input
                  id="plan-live-radio"
                  type="number"
                  min="0"
                  value={planForm.liveRadioRate}
                  onChange={(e) => setPlanForm({ ...planForm, liveRadioRate: Number(e.target.value) })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="plan-website">Website rate</Label>
                <Input
                  id="plan-website"
                  type="number"
                  min="0"
                  value={planForm.websiteRate}
                  onChange={(e) => setPlanForm({ ...planForm, websiteRate: Number(e.target.value) })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="plan-social">Social rate</Label>
                <Input
                  id="plan-social"
                  type="number"
                  min="0"
                  value={planForm.socialRate}
                  onChange={(e) => setPlanForm({ ...planForm, socialRate: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="plan-threshold">Base mark</Label>
                <Input
                  id="plan-threshold"
                  type="number"
                  min="0"
                  value={planForm.monthlyBaseStories}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, monthlyBaseStories: Number(e.target.value) })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="plan-base">Base amount</Label>
                <Input
                  id="plan-base"
                  type="number"
                  min="0"
                  value={planForm.baseAmount}
                  onChange={(e) => setPlanForm({ ...planForm, baseAmount: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="plan-currency">Currency</Label>
                <Input
                  id="plan-currency"
                  value={planForm.currency}
                  onChange={(e) => setPlanForm({ ...planForm, currency: e.target.value })}
                />
              </div>
              <label className="flex items-end gap-2 pb-2 text-sm text-white/80">
                <Checkbox
                  checked={planForm.thresholdFallback}
                  onCheckedChange={(v) =>
                    setPlanForm({ ...planForm, thresholdFallback: Boolean(v) })
                  }
                />
                Fall back to per-story below the base mark
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPlanOpen(false)} disabled={savePlan.isPending}>
              Cancel
            </Button>
            <Button onClick={handleSavePlan} disabled={savePlan.isPending}>
              {savePlan.isPending && <Loader2 className="animate-spin" size={15} />}
              {editingPlan ? "Save plan" : "Create plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
