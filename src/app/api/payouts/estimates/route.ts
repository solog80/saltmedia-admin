import { NextRequest, NextResponse } from "next/server"
import { meshConfigured, meshFetch, meshSession, proxyJson } from "@/lib/meshServer"

export async function GET(request: NextRequest) {
  if (!meshConfigured()) return NextResponse.json({ error: "mesh is not configured" }, { status: 501 })
  const session = await meshSession(request)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!["admin", "accounts"].includes(session.role || "")) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  const month = request.nextUrl.searchParams.get("month") || ""
  try {
    const res = await meshFetch(
      session,
      `listPayoutEstimates${month ? `?month=${encodeURIComponent(month)}` : ""}`,
    )
    const { data, status } = await proxyJson(res)
    return NextResponse.json(data, { status })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}
