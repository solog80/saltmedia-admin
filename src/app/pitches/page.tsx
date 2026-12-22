"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, Check, Copy, Loader2, Megaphone, MessageCircle, Pencil, Plus, X } from "lucide-react"

import { Badge } from "@/components/ui/badge"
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
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/context/AuthContext"
import UserAvatar from "@/app/components/UserAvatar"
import { useEditorialRealtime } from "@/lib/hooks/useEditorialRealtime"
import {
  usePitchAction,
  usePitches,
  useSavePitch,
  type Pitch,
  type PitchInput,
  type PitchPriority,
} from "@/lib/api/pitches"
import { useReporters, type Platform } from "@/lib/api/stories"

const WHATSAPP_PITCH_TEMPLATE = `@pitch TV, Website: Story title

Summary: One sentence
Brief: What happened, who, when, where, and why it matters
Priority: normal`

const WHATSAPP_PITCH_URL = `https://wa.me/256772846163?text=${encodeURIComponent("@pitch")}`

const PLATFORM_LABEL: Record<Platform, string> = {
  tv: "TV",
  live_tv: "Live TV",
  radio: "Radio",
  live_radio: "Live Radio",
  website: "Website",
  social: "Social",
}

const STATUS_CLASS: Record<Pitch["status"], string> = {
  pending: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  approved: "bg-green-500/15 text-green-300 border-green-500/30",
  rejected: "bg-red-500/15 text-red-300 border-red-500/30",
  changes_requested: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  converted: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  cancelled: "bg-white/10 text-white/50 border-white/15",
  open: "bg-white/10 text-white/70 border-white/20",
  assigned: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  accepted: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  declined: "bg-red-500/15 text-red-300 border-red-500/30",
}

const PRIORITY_CLASS: Record<PitchPriority, string> = {
  low: "bg-white/10 text-white/50 border-white/15",
  normal: "bg-white/10 text-white/70 border-white/20",
  high: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  urgent: "bg-red-500/15 text-red-300 border-red-500/30",
}

interface FormState {
  title: string
  summary: string
  brief: string
  platforms: Platform[]
  reporterId: string
  dueDate: string
  priority: PitchPriority
}

function todayLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const EMPTY: FormState = {
  title: "",
  summary: "",
  brief: "",
  platforms: [],
  reporterId: "",
  dueDate: "",
  priority: "normal",
}

export default function PitchesPage() {
  const { role, uid } = useAuth()
  const isReporter = role === "reporter"
  const canManage = role === "editor" || role === "admin"

  const [date, setDate] = useState(todayLocal())
  useEditorialRealtime("pitch")
  const { data: pitches = [], isLoading, isError, error } = usePitches({ date: date || undefined })
  const { data: reporters = [] } = useReporters(canManage)
  const savePitch = useSavePitch()
  const pitchAction = usePitchAction()

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Pitch | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [rejectTarget, setRejectTarget] = useState<Pitch | null>(null)
  const [templateCopied, setTemplateCopied] = useState(false)
  const [reporterSearch, setReporterSearch] = useState("")
  const [reporterPickerOpen, setReporterPickerOpen] = useState(false)
  const reporterPickerRef = useRef<HTMLDivElement>(null)
  const [rejectReason, setRejectReason] = useState("")
  const [rejectError, setRejectError] = useState<string | null>(null)

  function openCreate() {
    setEditing(null)
    setForm(EMPTY)
    setReporterSearch("")
    setReporterPickerOpen(false)
    setFormError(null)
    setOpen(true)
  }

  function openEdit(p: Pitch) {
    setEditing(p)
    setForm({
      title: p.title,
      summary: p.summary || "",
      brief: p.brief || "",
      platforms: p.platforms || [],
      reporterId: p.reporter_id || "",
      dueDate: p.due_date ? p.due_date.slice(0, 10) : "",
      priority: p.priority || "normal",
    })
    setReporterSearch("")
    setReporterPickerOpen(false)
    setFormError(null)
    setOpen(true)
  }

  function togglePlatform(p: Platform) {
    setForm((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(p)
        ? prev.platforms.filter((x) => x !== p)
        : [...prev.platforms, p],
    }))
  }

  async function handleSave() {
    setFormError(null)
    if (!form.title.trim()) {
      setFormError("Title is required")
      return
    }
    if (form.platforms.length === 0) {
      setFormError("Choose at least one platform")
      return
    }
    setSaving(true)
    try {
      const input: PitchInput = {
        id: editing?.id,
        title: form.title.trim(),
        summary: form.summary.trim(),
        brief: form.brief.trim(),
        platforms: form.platforms,
        reporterId: form.reporterId || undefined,
        dueDate: form.dueDate || undefined,
        priority: form.priority,
      }
      await savePitch.mutateAsync({ mode: editing ? "update" : "create", pitch: input })
      setOpen(false)
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not save pitch")
    } finally {
      setSaving(false)
    }
  }

  async function handleReview(p: Pitch, action: "approve" | "reject") {
    if (action === "reject") {
      setRejectTarget(p)
      setRejectReason("")
      setRejectError(null)
      return
    }
    try {
      await pitchAction.mutateAsync({ id: p.id, action, reason: "" })
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Could not review pitch")
    }
  }

  async function submitReject() {
    if (!rejectTarget) return
    const reason = rejectReason.trim()
    if (!reason) {
      setRejectError("A rejection reason is required.")
      return
    }
    setRejectError(null)
    try {
      await pitchAction.mutateAsync({ id: rejectTarget.id, action: "reject", reason })
      setRejectTarget(null)
      setRejectReason("")
    } catch (e) {
      setRejectError(e instanceof Error ? e.message : "Could not reject the pitch")
    }
  }

  async function handleCancel(p: Pitch) {
    if (!window.confirm(`Cancel "${p.title}"?`)) return
    try {
      await pitchAction.mutateAsync({ id: p.id, action: "cancel" })
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Could not cancel pitch")
    }
  }

  useEffect(() => {
    if (!reporterPickerOpen) return
    function onPointerDown(event: PointerEvent) {
      if (!reporterPickerRef.current?.contains(event.target as Node)) {
        setReporterPickerOpen(false)
      }
    }
    document.addEventListener("pointerdown", onPointerDown)
    return () => document.removeEventListener("pointerdown", onPointerDown)
  }, [reporterPickerOpen])

  const selectedReporter = reporters.find((r) => r.id === form.reporterId)
  const reporterOptions = (() => {
    const q = reporterSearch.trim().toLowerCase()
    if (!q) return reporters
    return reporters.filter((r) =>
      `${r.full_name || ""} ${r.email || ""} ${r.employee_code || ""}`.toLowerCase().includes(q),
    )
  })()

  function openWhatsAppPitch() {
    window.open(WHATSAPP_PITCH_URL, "_blank", "noopener,noreferrer")
  }

  async function copyWhatsAppPitchTemplate() {
    try {
      await navigator.clipboard.writeText(WHATSAPP_PITCH_TEMPLATE)
      setTemplateCopied(true)
      setTimeout(() => setTemplateCopied(false), 2000)
    } catch {
      window.alert("Could not copy the template. Select and copy it manually.")
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-white sm:text-3xl">
            <Megaphone size={26} className="text-yellow-300" />
            Pitch (Story Idea)
          </h1>
          <p className="mt-1 text-xs text-white/60 sm:text-sm">
            {isReporter
              ? "Pitch a story idea to the editors. Once approved, start the story in My Stories."
              : "Review reporter pitches, or assign a story directly to a reporter."}
          </p>
          {isReporter && (
            <p className="mt-1 text-[11px] text-white/40">
              The WhatsApp button walks you through title, platforms and brief.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isReporter && (
            <>
              <Button variant="outline" onClick={openWhatsAppPitch}>
                <MessageCircle size={16} />
                Pitch via WhatsApp
              </Button>
              <Button variant="outline" onClick={copyWhatsAppPitchTemplate}>
                {templateCopied ? <Check size={16} /> : <Copy size={16} />}
                {templateCopied ? "Copied" : "Copy template"}
              </Button>
            </>
          )}
          <Button onClick={openCreate}>
            <Plus size={16} />
            New Pitch
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="pitches-date" className="text-xs text-white/50">
          Pitch day
        </Label>
        <Input
          id="pitches-date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-8 w-40 border-white/20 bg-white/5 text-white"
        />
        {date && (
          <Button variant="ghost" size="sm" onClick={() => setDate("")} className="h-8 text-white/60">
            All days
          </Button>
        )}
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      )}

      {isError && (
        <div className="frosted-glass p-4 text-sm text-red-300">Failed to load pitches: {String(error)}</div>
      )}

      {!isLoading && !isError && pitches.length === 0 && (
        <div className="frosted-glass py-12 text-center">
          <Megaphone className="mx-auto mb-3 text-white/30" size={28} />
          <p className="text-sm text-white/50">
            {date
              ? `No pitches for ${date}.`
              : canManage
                ? "No pitches yet."
                : "No assignments yet."}
          </p>
        </div>
      )}

      {!isLoading && !isError && pitches.length > 0 && (
        <div className="space-y-3">
          {pitches.map((p) => {
            const reporter = p.reporters?.full_name || p.reporters?.email || p.reporter_id
            const creator = p.created_by_name || p.created_by_email || p.created_by
            const assigned = Boolean(p.created_by && p.reporter_id && p.created_by !== p.reporter_id)
            const reviewerIsCreator = Boolean(assigned && p.reviewed_by && p.created_by === p.reviewed_by)
            const isOwnPitch = Boolean(uid && (p.reporter_id === uid || p.created_by === uid))
            return (
              <div key={p.id} className="frosted-glass rounded-lg p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-white">{p.title}</h2>
                      {p.source === "whatsapp" && (
                        <Badge className="border-emerald-400/30 bg-emerald-500/15 text-emerald-300">
                          WhatsApp
                        </Badge>
                      )}
                      <Badge className={STATUS_CLASS[p.status]}>{p.status}</Badge>
                      <Badge className={PRIORITY_CLASS[p.priority]}>{p.priority}</Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {(p.platforms || []).map((platform) => (
                        <Badge key={platform} className="bg-white/10 text-white/70 border-white/20">
                          {PLATFORM_LABEL[platform] || platform}
                        </Badge>
                      ))}
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-xs text-white/50">
                      <UserAvatar name={reporter} src={p.reporters?.profile_image_url} size={24} />
                      {reporter && <span>{assigned ? "Assigned to" : "Pitched by"} {reporter}</span>}
                      {assigned && creator && !reviewerIsCreator && (
                        <span>· Pitched by {creator}</span>
                      )}
                      {p.due_date && <span>· Due {p.due_date}</span>}
                    </div>
                    {p.summary && <p className="mt-2 text-sm text-white/70">{p.summary}</p>}
                    {p.brief && <p className="mt-1 text-xs text-white/50">{p.brief}</p>}
                    {(p.status === "approved" || p.status === "rejected" || p.status === "converted") &&
                      (p.reviewed_by_name || p.reviewed_by_email || p.reviewed_by) && (
                        <div className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/60">
                          <UserAvatar
                            name={p.reviewed_by_name || p.reviewed_by_email || p.reviewed_by}
                            src={p.reviewed_by_image}
                            size={20}
                          />
                          <span>
                            <span
                              className={
                                p.status === "rejected"
                                  ? "font-medium text-red-300"
                                  : "font-medium text-green-300"
                              }
                            >
                              {reviewerIsCreator
                                ? p.status === "rejected"
                                  ? "Pitched & rejected by"
                                  : "Pitched & approved by"
                                : p.status === "rejected"
                                  ? "Rejected by"
                                  : "Approved by"}
                            </span>{" "}
                            <span className="font-medium text-white">
                              {p.reviewed_by_name || p.reviewed_by_email || p.reviewed_by}
                            </span>
                            {p.reviewed_by_role ? ` (${p.reviewed_by_role})` : ""}
                            {p.reviewed_at ? ` · ${new Date(p.reviewed_at).toLocaleString()}` : ""}
                          </span>
                        </div>
                      )}
                    {(p.review_note || p.decline_reason) && (
                      <p className="mt-1 text-xs text-red-300/80">
                        Editor note: {p.review_note || p.decline_reason}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isReporter && (p.status === "pending" || p.status === "rejected") && (
                      <Button size="sm" variant="outline" onClick={() => openEdit(p)} disabled={saving}>
                        <Pencil size={14} />
                        {p.status === "rejected" ? "Edit & resubmit" : "Edit"}
                      </Button>
                    )}
                    {isReporter && p.status === "pending" && (
                      <Button size="sm" variant="outline" onClick={() => handleCancel(p)}>
                        Cancel
                      </Button>
                    )}
                    {isReporter &&
                      (p.status === "approved" || p.status === "accepted" || p.status === "assigned") && (
                        <Link href={`/stories/new?pitchId=${encodeURIComponent(p.id)}`}>
                          <Button size="sm">
                            Start story
                            <ArrowRight size={14} />
                          </Button>
                        </Link>
                      )}
                    {canManage && p.status === "pending" && (
                      isOwnPitch ? (
                        <span className="max-w-[15rem] text-right text-xs text-yellow-200/80">
                          Another editor must review this pitch — you cannot review your own.
                        </span>
                      ) : (
                        <>
                          <Button size="sm" onClick={() => handleReview(p, "approve")} disabled={pitchAction.isPending}>
                            <Check size={14} />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleReview(p, "reject")}
                            disabled={pitchAction.isPending}
                          >
                            <X size={14} />
                            Reject
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleCancel(p)}>
                            Cancel
                          </Button>
                        </>
                      )
                    )}
                    {p.story_id && (
                      <Link href={`/stories/${p.story_id}`}>
                        <Button size="sm" variant="outline">
                          Open story
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="border rounded-lg text-white sm:max-w-2xl"
          style={{
            backgroundColor: "rgba(255, 255, 255, 0.08)",
            borderColor: "rgba(255, 255, 255, 0.2)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 8px 32px rgba(0, 0, 0, 0.2)",
            maxHeight: "90vh",
            overflowY: "auto",
          }}
        >
          <DialogHeader>
            <DialogTitle className="text-white">
              {editing ? "Edit pitch" : "New pitch"}
            </DialogTitle>
            <DialogDescription className="text-white/60">
              {canManage
                ? "Create a pitch or assign it directly to a reporter. Direct assignments are pre-approved."
                : "Pitch a story to the editors for approval. It is automatically your pitch."}
            </DialogDescription>
          </DialogHeader>

          {formError && (
            <div className="rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {formError}
            </div>
          )}

          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="pitch-title">Title</Label>
              <Input
                id="pitch-title"
                className="border-white/20 bg-white/5 text-white placeholder:text-white/40"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="pitch-summary">Summary</Label>
              <Input
                id="pitch-summary"
                className="border-white/20 bg-white/5 text-white placeholder:text-white/40"
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="pitch-brief">Brief / notes</Label>
              <Textarea
                id="pitch-brief"
                rows={3}
                className="border-white/20 bg-white/5 text-white placeholder:text-white/40"
                value={form.brief}
                onChange={(e) => setForm({ ...form, brief: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label>Platforms</Label>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {(["tv", "live_tv", "radio", "live_radio", "website", "social"] as Platform[]).map((p) => (
                  <label key={p} className="flex items-center gap-2 text-sm text-white/80">
                    <Checkbox
                      checked={form.platforms.includes(p)}
                      onCheckedChange={() => togglePlatform(p)}
                    />
                    {PLATFORM_LABEL[p]}
                  </label>
                ))}
              </div>
            </div>
            {canManage && (
              <div className="grid gap-2">
                <Label htmlFor="pitch-reporter-search">Assign to reporter</Label>
                <div ref={reporterPickerRef} className="relative">
                  <Input
                    id="pitch-reporter-search"
                    value={reporterSearch}
                    onChange={(e) => {
                      setReporterSearch(e.target.value)
                      setReporterPickerOpen(true)
                    }}
                    onFocus={() => setReporterPickerOpen(true)}
                    placeholder={
                      selectedReporter
                        ? `${selectedReporter.full_name || selectedReporter.email || "Selected reporter"} (click to change)`
                        : "Search reporters by name or email…"
                    }
                    className="border-white/20 bg-white/5 text-white placeholder:text-white/40"
                    autoComplete="off"
                  />
                  {reporterPickerOpen && (
                    <div className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg">
                      <button
                        type="button"
                        onClick={() => {
                          setForm({ ...form, reporterId: "" })
                          setReporterSearch("")
                          setReporterPickerOpen(false)
                        }}
                        className={`flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent hover:text-accent-foreground ${
                          !form.reporterId ? "bg-accent/60 text-accent-foreground" : ""
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block font-medium">Assign to me</span>
                          <span className="block text-[11px] opacity-70">Leave unassigned</span>
                        </span>
                      </button>
                      {reporterOptions.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setForm({ ...form, reporterId: r.id })
                            setReporterSearch("")
                            setReporterPickerOpen(false)
                          }}
                          className={`flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent hover:text-accent-foreground ${
                            form.reporterId === r.id ? "bg-accent/60 text-accent-foreground" : ""
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block break-words font-medium">
                              {r.full_name || r.email || r.id}
                            </span>
                            {r.email && r.full_name && (
                              <span className="block break-all text-[11px] opacity-70">{r.email}</span>
                            )}
                          </span>
                        </button>
                      ))}
                      {reporterOptions.length === 0 && (
                        <p className="px-2 py-2 text-xs opacity-70">
                          {reporterSearch.trim() ? "No reporters match your search." : "No active reporters found."}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                <p className="text-xs text-white/40">
                  Editor assignments are approved automatically. Leave blank to assign the pitch to yourself—another
                  editor must approve it. Reporters create their own pitches, which you approve later.
                </p>
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Priority</Label>
                <Select
                  value={form.priority}
                  onValueChange={(v) => setForm({ ...form, priority: (v as PitchPriority) || "normal" })}
                >
                  <SelectTrigger className="border-white/20 bg-white/5 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-border bg-popover text-popover-foreground">
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="pitch-due">Due date</Label>
                <Input
                  id="pitch-due"
                  type="date"
                  className="border-white/20 bg-white/5 text-white placeholder:text-white/40"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="animate-spin" size={15} />}
              {editing ? "Save pitch" : "Create pitch"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(value) => {
          if (!value) {
            setRejectTarget(null)
            setRejectError(null)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject pitch</DialogTitle>
            <DialogDescription>
              Tell the reporter why this pitch is being rejected. The reason is required and will be emailed to them.
            </DialogDescription>
          </DialogHeader>
          {rejectTarget && (
            <p className="rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/80">
              {rejectTarget.title}
            </p>
          )}
          {rejectError && (
            <div className="rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {rejectError}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="pitch-reject-reason">Reason</Label>
            <Textarea
              id="pitch-reject-reason"
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain what needs to change or why this pitch cannot be used…"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTarget(null)} disabled={pitchAction.isPending}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={submitReject} disabled={pitchAction.isPending}>
              {pitchAction.isPending && <Loader2 className="animate-spin" size={15} />}
              Reject pitch
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
