import { NextRequest, NextResponse } from "next/server"
import { meshConfigured, meshFetch, meshSession } from "@/lib/meshServer"

export async function GET(request: NextRequest) {
  const session = await meshSession(request)
  if (!session) {
    return NextResponse.json({ role: null, uid: null, tags: null, isReporter: null, isPermanent: null })
  }

  let isReporter: boolean | null = null
  let isPermanent: boolean | null = null
  if (meshConfigured()) {
    try {
      const res = await meshFetch(session, `getReporter?id=${encodeURIComponent(session.uid)}`)
      if (res.ok) {
        const data = await res.json().catch(() => ({}))
        if (typeof data?.reporter?.is_reporter === "boolean") {
          isReporter = data.reporter.is_reporter
        }
        if (data?.reporter?.compensation_plans?.plan_type) {
          isPermanent = data.reporter.compensation_plans.plan_type === "permanent"
        }
      } else if (res.status === 404) {
        isReporter = false
      }
    } catch {
      // Leave unknown; the sidebar falls back to showing earnings.
    }
  }

  return NextResponse.json({
    role: session.role || null,
    uid: session.uid || null,
    tags: Array.isArray(session.tags) ? session.tags : null,
    isReporter,
    isPermanent,
  })
}
