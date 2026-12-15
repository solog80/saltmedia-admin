"use client"

import { AlertCircle, Check, Loader2, Scale, X } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useAppeals, useResolveAppeal, type Appeal } from "@/lib/api/appeals"

const PLATFORM_LABEL: Record<string, string> = {
  tv: "TV",
  radio: "Radio",
  website: "Website",
  social: "Social",
}

const REASON_LABEL: Record<string, string> = {
  quality: "Editorial quality",
  factual: "Factual error",
  technical: "Technical quality",
  duplication: "Duplication",
  not_newsworthy: "Not newsworthy",
  legal_rights: "Legal / rights",
  platform_format: "Platform format",
  scheduling_no_slot: "Scheduling / no slot",
  not_used: "Not used",
  not_resubmitted: "Not resubmitted by cut-off",
  other: "Other",
}

export default function AppealsPage() {
  const { data: appeals = [], isLoading, isError, error } = useAppeals("open")
  const resolve = useResolveAppeal()

  async function handleResolve(appeal: Appeal, outcome: "upheld" | "overturned") {
    const note = window.prompt(
      outcome === "overturned"
        ? "Why is the rejection being overturned?"
        : "Why is the rejection upheld?",
      "",
    )
    if (note === null) return
    try {
      await resolve.mutateAsync({ id: appeal.id, outcome, note })
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Could not resolve appeal")
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-white sm:text-3xl">
          <Scale size={26} className="text-yellow-300" />
          Appeals
        </h1>
        <p className="mt-1 text-xs text-white/60 sm:text-sm">
          Editor-in-chief review of disputed quality rejections. Overturning a rejection restores
          the filing&apos;s credit and marks that month&apos;s statement stale.
        </p>
      </div>

      {isLoading && <p className="text-sm text-white/50">Loading appeals…</p>}

      {isError && (
        <div className="flex items-center gap-2 rounded-md border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <AlertCircle size={16} />
          {String(error)}
        </div>
      )}

      {!isLoading && !isError && appeals.length === 0 && (
        <div className="frosted-glass py-12 text-center">
          <Scale className="mx-auto mb-3 text-white/30" size={28} />
          <p className="text-sm text-white/50">No open appeals.</p>
        </div>
      )}

      {!isLoading && !isError && appeals.length > 0 && (
        <div className="space-y-3">
          {appeals.map((appeal) => {
            const filing = appeal.story_filings
            const story = filing?.stories
            const reporter = story?.reporters?.full_name || story?.reporter_id || appeal.reporter_id
            return (
              <div key={appeal.id} className="frosted-glass space-y-3 rounded-lg p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">
                    {story?.title || "Story"}
                  </h2>
                  <Badge className="bg-orange-500/15 text-orange-300 border-orange-500/30">
                    Open appeal
                  </Badge>
                  {filing?.platform && (
                    <Badge className="bg-white/10 text-white/70 border-white/20">
                      {PLATFORM_LABEL[filing.platform] || filing.platform}
                    </Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/50">
                  <span>{reporter}</span>
                  {story?.story_date && <span>{story.story_date}</span>}
                  <span>Requested {new Date(appeal.requested_at).toLocaleString()}</span>
                </div>
                {filing?.review_reason_code && (
                  <p className="text-xs text-white/60">
                    Original reason:{" "}
                    <span className="text-white/80">
                      {REASON_LABEL[filing.review_reason_code] || filing.review_reason_code}
                    </span>
                  </p>
                )}
                {filing?.review_note && (
                  <p className="text-xs text-white/60">Editor note: {filing.review_note}</p>
                )}
                <p className="text-sm text-white/80">
                  <span className="text-white/50">Reporter&apos;s appeal: </span>
                  {appeal.reason}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleResolve(appeal, "upheld")}
                    disabled={resolve.isPending}
                  >
                    {resolve.isPending && resolve.variables?.id === appeal.id ? (
                      <Loader2 className="animate-spin" size={14} />
                    ) : (
                      <X size={14} />
                    )}
                    Uphold rejection
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleResolve(appeal, "overturned")}
                    disabled={resolve.isPending}
                  >
                    <Check size={14} />
                    Overturn & count
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
