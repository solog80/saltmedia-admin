"use client"

import { useState } from "react"
import { Loader2, Pencil, Plus, UsersRound } from "lucide-react"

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
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  useReporters,
  useSaveReporter,
  type Reporter,
  type ReporterInput,
} from "@/lib/api/stories"
import { useCompensationPlans } from "@/lib/api/payouts"
import { useAuthors } from "@/lib/api/news"

interface FormState {
  fullName: string
  email: string
  password: string
  phone: string
  whatsappAlerts: boolean
  role: "reporter" | "editor"
  employeeCode: string
  defaultTvWeight: string
  defaultRadioWeight: string
  defaultWebsiteWeight: string
  defaultSocialWeight: string
  defaultLiveTvWeight: string
  defaultLiveRadioWeight: string
  planId: string
  isReporter: boolean
  joomlaAuthorId: string
  joomlaAuthorName: string
}

function planOptionLabel(p: { name: string; plan_type: string; monthly_base_stories?: number }): string {
  if (p.plan_type === "threshold") return `${p.name} (threshold ${p.monthly_base_stories ?? 60})`
  if (p.plan_type === "permanent") return `${p.name} (permanent — salaried)`
  return `${p.name} (per story)`
}

interface BulkInviteResult {
  sent: number
  failed: number
  errors: string[]
  links: string[]
}

function weight(value: string): number {
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : 1
}

const EMPTY: FormState = {
  fullName: "",
  email: "",
  password: "",
  phone: "",
  whatsappAlerts: false,
  role: "reporter",
  employeeCode: "",
  defaultTvWeight: "1",
  defaultRadioWeight: "1",
  defaultWebsiteWeight: "1",
  defaultSocialWeight: "1",
  defaultLiveTvWeight: "1",
  defaultLiveRadioWeight: "0.75",
  planId: "",
  isReporter: true,
  joomlaAuthorId: "",
  joomlaAuthorName: "",
}

export default function ReportersPage() {
  const [showInactive, setShowInactive] = useState(false)
  const { data: reporters = [], isLoading, refetch } = useReporters(true, showInactive)
  const plansQuery = useCompensationPlans()
  const authorsQuery = useAuthors()
  const saveReporter = useSaveReporter()

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Reporter | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [inviteMode, setInviteMode] = useState(true)
  const [inviteNotice, setInviteNotice] = useState<{
    link: string
    emailSent: boolean
    whatsappQueued: boolean
    email: string
  } | null>(null)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkText, setBulkText] = useState("")
  const [bulkRole, setBulkRole] = useState<"reporter" | "editor">("reporter")
  const [bulkPlanId, setBulkPlanId] = useState("")
  const [bulkWhatsApp, setBulkWhatsApp] = useState(true)
  const [bulkSaving, setBulkSaving] = useState(false)
  const [bulkResult, setBulkResult] = useState<BulkInviteResult | null>(null)

  function openCreate() {
    setEditing(null)
    setForm(EMPTY)
    setError(null)
    setInviteMode(true)
    setInviteNotice(null)
    setOpen(true)
  }

  function openEdit(r: Reporter) {
    setEditing(r)
    setInviteMode(false)
    setForm({
      fullName: r.full_name || "",
      email: r.email || "",
      password: "",
      phone: r.phone || "",
      whatsappAlerts: Boolean(r.whatsapp_alerts) && !r.whatsapp_opted_out_at,
      role: "reporter",
      employeeCode: r.employee_code || "",
      defaultTvWeight: String(r.default_tv_weight ?? 1),
      defaultRadioWeight: String(r.default_radio_weight ?? 1),
      defaultWebsiteWeight: String(r.default_website_weight ?? 1),
      defaultSocialWeight: String(r.default_social_weight ?? 1),
      defaultLiveTvWeight: String(r.default_live_tv_weight ?? 1),
      defaultLiveRadioWeight: String(r.default_live_radio_weight ?? 0.75),
      planId: r.plan_id || "",
      isReporter: r.is_reporter,
      joomlaAuthorId: r.joomla_author_id || "",
      joomlaAuthorName: r.joomla_author_name || "",
    })
    setError(null)
    setOpen(true)
  }

  async function handleSave() {
    setError(null)
    if (!form.fullName.trim()) {
      setError("Full name is required")
      return
    }
    if (!editing && !inviteMode && !form.email.trim()) {
      setError("Email is required when creating a login with a password")
      return
    }
    if (!editing && inviteMode && !form.email.trim() && !form.phone.trim()) {
      setError("Provide an email address or a WhatsApp phone number so the invite can be delivered")
      return
    }
    if (!editing && !inviteMode && !form.password) {
      setError("A temporary password is required")
      return
    }
    setSaving(true)
    try {
      const profile: ReporterInput = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        whatsappAlerts: form.whatsappAlerts,
        role: form.role,
        employeeCode: form.employeeCode.trim(),
        defaultTvWeight: weight(form.defaultTvWeight),
        defaultRadioWeight: weight(form.defaultRadioWeight),
        defaultWebsiteWeight: weight(form.defaultWebsiteWeight),
        defaultSocialWeight: weight(form.defaultSocialWeight),
        defaultLiveTvWeight: weight(form.defaultLiveTvWeight),
        defaultLiveRadioWeight: weight(form.defaultLiveRadioWeight),
        planId: form.planId || undefined,
        isReporter: form.role === "reporter" ? form.isReporter : false,
        joomlaAuthorId: form.joomlaAuthorId || undefined,
        joomlaAuthorName: form.joomlaAuthorName || undefined,
        active: true,
      }
      if (editing) {
        await saveReporter.mutateAsync({ mode: "update", reporter: { ...profile, id: editing.id } })
      } else if (inviteMode) {
        const inviteRes = await fetch("/api/reporters/invite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(profile),
        })
        const inviteData = await inviteRes.json().catch(() => ({}))
        if (!inviteRes.ok) {
          throw new Error(inviteData?.error || "Could not send the reporter invite")
        }
        setInviteNotice({
          link: String(inviteData.inviteLink || ""),
          emailSent: Boolean(inviteData.emailSent),
          whatsappQueued: Boolean(inviteData.whatsappQueued),
          email: form.email.trim(),
        })
        setOpen(false)
        return
      } else {
        const userRes = await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "createUser",
            email: form.email.trim(),
            password: form.password,
            role: form.role,
          }),
        })
        const userData = await userRes.json().catch(() => ({}))
        if (!userRes.ok) {
          throw new Error(userData?.error || userData?.message || "Could not create the reporter login")
        }
        if (!userData?.uid) {
          throw new Error("Login created but no uid returned; add the profile manually")
        }
        await saveReporter.mutateAsync({ mode: "create", reporter: { ...profile, id: userData.uid } })
      }
      setOpen(false)
      await refetch()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save reporter")
    } finally {
      setSaving(false)
    }
  }

  function openBulk() {
    setBulkText("")
    setBulkRole("reporter")
    setBulkPlanId("")
    setBulkWhatsApp(true)
    setBulkResult(null)
    setBulkOpen(true)
  }

  async function handleBulkInvite() {
    setBulkResult(null)
    const lines = bulkText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
    if (lines.length === 0) {
      setBulkResult({ sent: 0, failed: 0, errors: ["Paste at least one reporter line."], links: [] })
      return
    }
    const parsed = lines.map((line, index) => {
      const parts = (line.includes("\t") ? line.split("\t") : line.split(",")).map((part) => part.trim())
      const fullName = parts[0] || ""
      let email = parts[1] || ""
      let phone = parts[2] || ""
      let employeeCode = parts[3] || ""
      if (parts.length === 2 && email && !email.includes("@")) {
        phone = email
        email = ""
        employeeCode = ""
      }
      if (!fullName || (!email && !phone)) {
        return { line: index + 1, raw: line, error: "Use: Full name, email, phone, employee code (email or phone required)" }
      }
      if (email && !email.includes("@")) {
        return { line: index + 1, raw: line, error: "Email is not valid" }
      }
      return { line: index + 1, fullName, email, phone, employeeCode, error: "" }
    })
    const result: BulkInviteResult = { sent: 0, failed: 0, errors: [], links: [] }
    setBulkSaving(true)
    try {
      for (const row of parsed) {
        if (row.error) {
          result.failed++
          result.errors.push(`Line ${row.line}: ${row.error}`)
          continue
        }
        const profile: ReporterInput = {
          fullName: row.fullName || "",
          email: row.email || "",
          phone: row.phone || "",
          whatsappAlerts: bulkWhatsApp && Boolean(row.phone),
          role: bulkRole,
          employeeCode: row.employeeCode || "",
          defaultTvWeight: weight(EMPTY.defaultTvWeight),
          defaultRadioWeight: weight(EMPTY.defaultRadioWeight),
          defaultWebsiteWeight: weight(EMPTY.defaultWebsiteWeight),
          defaultSocialWeight: weight(EMPTY.defaultSocialWeight),
          defaultLiveTvWeight: weight(EMPTY.defaultLiveTvWeight),
          defaultLiveRadioWeight: weight(EMPTY.defaultLiveRadioWeight),
          planId: bulkPlanId || undefined,
          isReporter: bulkRole === "reporter",
          active: true,
        }
        try {
          const res = await fetch("/api/reporters/invite", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(profile),
          })
          const data = await res.json().catch(() => ({}))
          if (!res.ok) throw new Error(data?.error || "Could not send invite")
          result.sent++
          if (data?.inviteLink) result.links.push(String(data.inviteLink))
        } catch (e) {
          result.failed++
          result.errors.push(`${row.email}: ${e instanceof Error ? e.message : "Could not send invite"}`)
        }
      }
      setBulkResult(result)
      if (result.sent > 0) await refetch()
    } finally {
      setBulkSaving(false)
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">Reporters</h1>
          <p className="mt-1 text-xs text-white/60 sm:text-sm">
            Reporter logins, default platform weights, and profiles.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-white/60">
            <Checkbox
              checked={showInactive}
              onCheckedChange={(v) => setShowInactive(Boolean(v))}
            />
            Show non-reporting profiles
          </label>
          <Button variant="outline" onClick={openBulk}>
            <Plus size={16} />
            Bulk invite
          </Button>
          <Button onClick={openCreate}>
            <Plus size={16} />
            Add Reporter
          </Button>
        </div>
      </div>

      {inviteNotice && (
        <div className="rounded-md border border-green-400/30 bg-green-500/10 px-4 py-3 text-sm text-green-200">
          {inviteNotice.email
            ? inviteNotice.emailSent
              ? `Invite email sent to ${inviteNotice.email}.`
              : `Invite created for ${inviteNotice.email}, but the email could not be sent.`
            : "Invite link created for WhatsApp."}{" "}
          {inviteNotice.whatsappQueued
            ? "WhatsApp invite queued."
            : "No WhatsApp number was provided."}{" "}
          {inviteNotice.link && (
            <a href={inviteNotice.link} target="_blank" rel="noreferrer" className="underline">
              Open invite link
            </a>
          )}
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-white/50">Loading reporters…</p>
      ) : reporters.length === 0 ? (
        <div className="frosted-glass py-12 text-center">
          <UsersRound className="mx-auto mb-3 text-white/30" size={28} />
          <p className="text-sm text-white/50">No reporters yet.</p>
        </div>
      ) : (
        <div className="frosted-glass overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Name</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Joomla author</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>TV weight</TableHead>
                <TableHead>Radio weight</TableHead>
                <TableHead>Web weight</TableHead>
                <TableHead>Social weight</TableHead>
                <TableHead>Live TV weight</TableHead>
                <TableHead>Live Radio weight</TableHead>
                <TableHead>Reports</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reporters.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium text-white">{r.full_name || "—"}</TableCell>
                  <TableCell className="text-white/70">
                    {r.compensation_plans?.name || "—"}
                    {r.compensation_plans?.plan_type === "permanent" && (
                      <Badge className="ml-2 border-amber-400/30 bg-amber-500/15 text-amber-200">
                        Permanent
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-white/70">{r.email || "—"}</TableCell>
                  <TableCell className="text-white/70">{r.joomla_author_name || "—"}</TableCell>
                  <TableCell className="text-white/70">{r.employee_code || "—"}</TableCell>
                  <TableCell className="text-white/70">{r.default_tv_weight}</TableCell>
                  <TableCell className="text-white/70">{r.default_radio_weight}</TableCell>
                  <TableCell className="text-white/70">{r.default_website_weight}</TableCell>
                  <TableCell className="text-white/70">{r.default_social_weight}</TableCell>
                  <TableCell className="text-white/70">{r.default_live_tv_weight}</TableCell>
                  <TableCell className="text-white/70">{r.default_live_radio_weight}</TableCell>
                  <TableCell>
                    <Badge
                      className={
                        r.is_reporter
                          ? "bg-green-500/15 text-green-300 border-green-500/30"
                          : "bg-white/10 text-white/50 border-white/15"
                      }
                    >
                      {r.is_reporter ? "Active reporter" : "Not a reporter"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      className={
                        r.active
                          ? "bg-green-500/15 text-green-300 border-green-500/30"
                          : "bg-red-500/15 text-red-300 border-red-500/30"
                      }
                    >
                      {r.active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-white hover:text-black"
                      title="Edit reporter"
                      onClick={() => openEdit(r)}
                    >
                      <Pencil size={14} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit reporter" : "Add reporter or editor"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Update the reporter profile and default story weights."
                : inviteMode
                  ? "Send a Google sign-in invite by email and WhatsApp. The profile is created when they accept."
                  : "Create a Firebase login with a temporary password and the selected role."}
            </DialogDescription>
          </DialogHeader>

          {error && (
            <div className="rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </div>
          )}

          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="reporter-name">Full name</Label>
              <Input
                id="reporter-name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="reporter-email">
                Email {!editing && inviteMode ? "(optional when phone is provided)" : ""}
              </Label>
              <Input
                id="reporter-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                disabled={!!editing}
              />
              {!editing && inviteMode && (
                <p className="text-xs text-white/40">
                  Leave email empty to invite by WhatsApp only. They will use Google sign-in when accepting the link.
                </p>
              )}
            </div>
            {!editing && (
              <div className="space-y-2 rounded-md border border-white/10 bg-white/5 p-3">
                <label className="flex items-center gap-2 text-sm text-white/80">
                  <Checkbox checked={inviteMode} onCheckedChange={(v) => setInviteMode(Boolean(v))} />
                  Send Google sign-in invite
                </label>
                <p className="text-xs text-white/40">
                  They accept by signing in with Google using this email. No temporary password is needed.
                </p>
              </div>
            )}
            {!editing && (
              <div className="grid gap-2">
                <Label>Role</Label>
                <Select
                  value={form.role}
                  onValueChange={(v) =>
                    setForm({
                      ...form,
                      role: (v as "reporter" | "editor") || "reporter",
                      isReporter: v === "editor" ? false : form.isReporter,
                    })
                  }
                >
                  <SelectTrigger className="border-white/20 bg-zinc-900 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-white/20 bg-zinc-900 text-white">
                    <SelectItem value="reporter">Reporter</SelectItem>
                    <SelectItem value="editor">Editor</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-white/40">
                  Editors can review stories and pitches; reporters can file stories.
                </p>
              </div>
            )}
            {!editing && !inviteMode && (
              <div className="grid gap-2">
                <Label htmlFor="reporter-password">Temporary password</Label>
                <Input
                  id="reporter-password"
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="reporter-phone">Phone</Label>
                <Input
                  id="reporter-phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="reporter-code">Employee code</Label>
                <Input
                  id="reporter-code"
                  value={form.employeeCode}
                  onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-white/80">
              <Checkbox
                checked={form.whatsappAlerts}
                onCheckedChange={(v) => setForm({ ...form, whatsappAlerts: Boolean(v) })}
              />
              Send Story Desk WhatsApp alerts to this phone
            </label>
            <div className="grid gap-2">
              <Label>Compensation plan</Label>
              <Select
                value={form.planId}
                onValueChange={(v) => {
                  const plan = (plansQuery.data || []).find((p) => p.id === v)
                  setForm({
                    ...form,
                    planId: v || "",
                    isReporter:
                      plan?.plan_type === "permanent" && form.role === "reporter" ? true : form.isReporter,
                  })
                }}
              >
                <SelectTrigger className="w-full border-white/20 bg-zinc-900 text-white">
                  <SelectValue placeholder="Default (Standard per-story)" />
                </SelectTrigger>
                <SelectContent className="w-[24rem] max-w-[90vw] border-white/20 bg-zinc-900 text-white">
                  {(plansQuery.data || []).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {planOptionLabel(p)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {plansQuery.data?.find((p) => p.id === form.planId)?.plan_type === "permanent" && (
                <p className="text-xs text-amber-200/70">
                  Permanent staff are included in the reporters directory and can file stories, but
                  they receive a salary and are excluded from payouts and My Earnings.
                </p>
              )}
            </div>
            <div className="grid gap-2">
              <Label>Joomla author (for web story credit)</Label>
              <Select
                value={form.joomlaAuthorId || "none"}
                onValueChange={(v) => {
                  const id = v === "none" ? "" : (v || "")
                  const author = (authorsQuery.data || []).find((a) => a.id === id)
                  setForm({
                    ...form,
                    joomlaAuthorId: id,
                    joomlaAuthorName:
                      author?.attributes.name || author?.attributes.username || "",
                  })
                }}
              >
                <SelectTrigger className="w-full border-white/20 bg-zinc-900 text-white">
                  <SelectValue placeholder="Not mapped" />
                </SelectTrigger>
                <SelectContent className="border-white/20 bg-zinc-900 text-white">
                  <SelectItem value="none">Not mapped</SelectItem>
                  {(authorsQuery.data || []).map((a) => {
                    const name = a.attributes.name || a.attributes.username || a.id
                    const mappedElsewhere = reporters.some(
                      (r) => r.id !== editing?.id && r.joomla_author_id === a.id,
                    )
                    return (
                      <SelectItem key={a.id} value={a.id} disabled={mappedElsewhere}>
                        {name}
                        {mappedElsewhere ? " (already mapped)" : ""}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
              <p className="text-xs text-white/40">
                Used when a web article selects this Joomla author. If unmapped, the Story Desk
                falls back to a matching reporter name, then the logged-in publisher.
              </p>
            </div>
            {form.role === "reporter" && (
              <label className="flex items-center gap-2 text-sm text-white/80">
                <Checkbox
                  checked={form.isReporter}
                  onCheckedChange={(v) => setForm({ ...form, isReporter: Boolean(v) })}
                />
                Active reporter (included in the reporters directory and assignments)
              </label>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="reporter-tv">Default TV weight</Label>
                <Input
                  id="reporter-tv"
                  type="number"
                  step="0.25"
                  min="0"
                  value={form.defaultTvWeight}
                  onChange={(e) => setForm({ ...form, defaultTvWeight: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="reporter-radio">Default Radio weight</Label>
                <Input
                  id="reporter-radio"
                  type="number"
                  step="0.25"
                  min="0"
                  value={form.defaultRadioWeight}
                  onChange={(e) => setForm({ ...form, defaultRadioWeight: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="reporter-website">Default Website weight</Label>
                <Input
                  id="reporter-website"
                  type="number"
                  step="0.25"
                  min="0"
                  value={form.defaultWebsiteWeight}
                  onChange={(e) => setForm({ ...form, defaultWebsiteWeight: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="reporter-social">Default Social weight</Label>
                <Input
                  id="reporter-social"
                  type="number"
                  step="0.25"
                  min="0"
                  value={form.defaultSocialWeight}
                  onChange={(e) => setForm({ ...form, defaultSocialWeight: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="reporter-live-tv">Default Live TV weight</Label>
                <Input
                  id="reporter-live-tv"
                  type="number"
                  step="0.25"
                  min="0"
                  value={form.defaultLiveTvWeight}
                  onChange={(e) => setForm({ ...form, defaultLiveTvWeight: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="reporter-live-radio">Default Live Radio weight</Label>
                <Input
                  id="reporter-live-radio"
                  type="number"
                  step="0.25"
                  min="0"
                  value={form.defaultLiveRadioWeight}
                  onChange={(e) => setForm({ ...form, defaultLiveRadioWeight: e.target.value })}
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
              {editing ? "Save changes" : inviteMode ? "Send invite" : "Create reporter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Bulk invite reporters</DialogTitle>
            <DialogDescription>
              One person per line: <code>Full name, email, phone, employee code</code>. Email, phone, and employee
              code are optional individually, but each row needs an email or phone. Invites go by email when present and
              WhatsApp when a phone is provided.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Role</Label>
                <Select value={bulkRole} onValueChange={(v) => setBulkRole((v as "reporter" | "editor") || "reporter")}>
                  <SelectTrigger className="border-white/20 bg-zinc-900 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-border bg-popover text-popover-foreground">
                    <SelectItem value="reporter">Reporter</SelectItem>
                    <SelectItem value="editor">Editor</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Compensation plan</Label>
                <Select value={bulkPlanId || "default"} onValueChange={(v) => setBulkPlanId(v === "default" ? "" : v || "")}>
                  <SelectTrigger className="w-full border-white/20 bg-zinc-900 text-white">
                    <SelectValue placeholder="Default" />
                  </SelectTrigger>
                  <SelectContent className="w-[26rem] max-w-[90vw] border-border bg-popover text-popover-foreground">
                    <SelectItem value="default">Default (Standard per-story)</SelectItem>
                    {(plansQuery.data || []).map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {planOptionLabel(p)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-white/80">
              <Checkbox
                checked={bulkWhatsApp}
                onCheckedChange={(v) => setBulkWhatsApp(Boolean(v))}
              />
              Enable Story Desk WhatsApp alerts for rows with a phone number
            </label>
            <div className="grid gap-2">
              <Label htmlFor="bulk-invite-lines">Reporter list</Label>
              <Textarea
                id="bulk-invite-lines"
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                rows={8}
                placeholder={"Jane Doe, jane@example.com, +256700000001, EMP001\nJohn Doe, , +256700000002"}
                className="border-white/20 bg-white/5 font-mono text-xs text-white placeholder:text-white/30"
              />
            </div>
            {bulkResult && (
              <div className="space-y-2 rounded-md border border-white/15 bg-white/5 p-3 text-sm">
                <p className="text-white">
                  Sent {bulkResult.sent} invite{bulkResult.sent === 1 ? "" : "s"}
                  {bulkResult.failed > 0 ? `, ${bulkResult.failed} failed` : "."}
                </p>
                {bulkResult.errors.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-xs text-red-300">
                    {bulkResult.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}
                {bulkResult.links.length > 0 && (
                  <details className="text-xs text-white/60">
                    <summary className="cursor-pointer">Invite links ({bulkResult.links.length})</summary>
                    <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
                      {bulkResult.links.map((link, i) => (
                        <a key={i} href={link} target="_blank" rel="noreferrer" className="block break-all text-blue-300 underline">
                          {link}
                        </a>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkOpen(false)} disabled={bulkSaving}>
              Close
            </Button>
            <Button onClick={handleBulkInvite} disabled={bulkSaving}>
              {bulkSaving && <Loader2 className="animate-spin" size={15} />}
              Send bulk invites
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
