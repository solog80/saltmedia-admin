"use client"

import { useState } from "react"

function initials(name?: string | null): string {
  const parts = (name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
  return parts.map((p) => p[0]?.toUpperCase() || "").join("") || "?"
}

export default function UserAvatar({
  name,
  src,
  size = 28,
  className = "",
}: {
  name?: string | null
  src?: string | null
  size?: number
  className?: string
}) {
  const [broken, setBroken] = useState(false)
  const showImage = Boolean(src) && !broken
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-white/10 text-white/70 ${className}`}
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.36)) }}
      title={name || undefined}
    >
      {showImage ? (
        <img
          src={src || ""}
          alt={name || "User"}
          className="h-full w-full object-cover"
          onError={() => setBroken(true)}
          referrerPolicy="no-referrer"
        />
      ) : (
        <span className="font-semibold">{initials(name)}</span>
      )}
    </span>
  )
}
