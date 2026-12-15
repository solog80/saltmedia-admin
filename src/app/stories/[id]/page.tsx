"use client"

import { use } from "react"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import StoryForm from "@/app/components/stories/StoryForm"

export default function EditStoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <Link href="/stories" className="mb-3 inline-flex items-center gap-2 text-xs text-white/50 hover:text-white">
          <ArrowLeft size={14} />
          Back to stories
        </Link>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Story</h1>
        <p className="mt-1 text-xs text-white/60 sm:text-sm">
          Edit the script or media while the story is a draft or needs changes.
        </p>
      </div>
      <StoryForm storyId={id} />
    </div>
  )
}
