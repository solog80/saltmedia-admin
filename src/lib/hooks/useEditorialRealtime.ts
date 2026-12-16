"use client"

import { useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { mesh } from "@/lib/mesh"

/**
 * Subscribes to the lightweight public.editorial_events Realtime pulse table
 * so open admin/editor screens refresh immediately when another editor or
 * admin approves, rejects, or submits a pitch or story (from Web or WhatsApp).
 */
export function useEditorialRealtime(kind: "pitch" | "story") {
  const qc = useQueryClient()

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null

    const triggerRefresh = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        if (kind === "pitch") {
          void qc.invalidateQueries({ queryKey: ["pitches"] })
        } else {
          void qc.invalidateQueries({ queryKey: ["story-audit"] })
          void qc.invalidateQueries({ queryKey: ["stories"] })
        }
      }, 250)
    }

    const channel = mesh
      .channel(`editorial_events:${kind}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "editorial_events",
          filter: `kind=eq.${kind}`,
        },
        () => {
          triggerRefresh()
        },
      )
      .subscribe()

    const onVisible = () => {
      if (!document.hidden) triggerRefresh()
    }
    document.addEventListener("visibilitychange", onVisible)

    return () => {
      if (timer) clearTimeout(timer)
      document.removeEventListener("visibilitychange", onVisible)
      void mesh.removeChannel(channel)
    }
  }, [kind, qc])
}
