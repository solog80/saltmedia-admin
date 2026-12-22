"use client"

import { Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Plus } from "lucide-react"
import StoryForm from "@/app/components/stories/StoryForm"
import { usePitch } from "@/lib/api/pitches"
import { useStories } from "@/lib/api/stories"

function NewStoryContent() {
  const searchParams = useSearchParams()
  const pitchId = searchParams.get("pitchId") || ""
  const pitchQuery = usePitch(pitchId)
  const draftsQuery = useStories({ status: "draft", limit: 5, mine: true })
  const recentDrafts = draftsQuery.data || []

  if (pitchId && pitchQuery.isLoading) {
    return <p className="p-6 text-white/60">Loading assignment…</p>
  }
  if (pitchId && pitchQuery.isError) {
    return <p className="p-6 text-red-400">Failed to load assignment: {String(pitchQuery.error)}</p>
  }

  const pitch = pitchQuery.data
  const pitchPlatforms = pitch?.platforms || []
  const pitchLiveOnly =
    pitchPlatforms.length > 0 && pitchPlatforms.every((p) => p === "live_tv" || p === "live_radio")

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="flex items-center gap-3 text-2xl font-bold text-white sm:text-3xl">
          <Plus size={28} className="text-yellow-300" />
          New Story
        </h1>
        <p className="mt-1 text-xs text-white/60 sm:text-sm">
          {pitch
            ? pitchLiveOnly
              ? "This live assignment uses the pitch brief. Confirm the show/program, then submit."
              : "This story is linked to your assignment. Add the script and media, then submit."
            : "Write your script and attach the mp4 video or mp3 audio, then submit it for editorial review."}
        </p>
      </div>
      {!pitchId && recentDrafts.length > 0 && (
        <div className="frosted-glass space-y-3 p-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Continue a draft</h2>
            <p className="text-xs text-white/50">
              You have unfinished drafts. Open one instead of starting a duplicate.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {recentDrafts.map((draft) => (
              <Link
                key={draft.id}
                href={`/stories/${draft.id}`}
                className="flex items-center justify-between gap-3 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/80 transition-colors hover:bg-white/10"
              >
                <span className="min-w-0 truncate">{draft.title || "Untitled draft"}</span>
                <span className="shrink-0 text-xs text-white/40">{draft.story_date}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
      <StoryForm
        pitchId={pitchId || undefined}
        initial={
          pitch
            ? {
                title: pitch.title,
                summary: pitch.summary || "",
                brief: pitchLiveOnly ? pitch.brief || "" : "",
                platforms: pitch.platforms || [],
              }
            : undefined
        }
      />
    </div>
  )
}

export default function NewStoryPage() {
  return (
    <Suspense fallback={<p className="p-6 text-white/60">Loading…</p>}>
      <NewStoryContent />
    </Suspense>
  )
}
