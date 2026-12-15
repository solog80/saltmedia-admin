"use client"

import { cn } from "@/lib/utils"
import type { Platform } from "@/lib/api/stories"

const OPTIONS: { value: "" | Platform; label: string }[] = [
  { value: "", label: "All" },
  { value: "tv", label: "TV" },
  { value: "live_tv", label: "Live TV" },
  { value: "radio", label: "Radio" },
  { value: "live_radio", label: "Live Radio" },
  { value: "website", label: "Website" },
  { value: "social", label: "Social" },
]

export default function PlatformFilter({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value || "all"}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            "rounded-full border px-3 py-1 text-xs transition-colors",
            value === opt.value
              ? "border-yellow-300/40 bg-yellow-300/15 text-yellow-200"
              : "border-white/15 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
