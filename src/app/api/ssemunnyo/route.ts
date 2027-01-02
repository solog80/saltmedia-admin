import { NextRequest, NextResponse } from "next/server"
import { meshConfigured, meshFetch, meshSession, proxyJson } from "@/lib/meshServer"

export async function GET(request: NextRequest) {
  if (!meshConfigured()) return NextResponse.json({ error: "mesh is not configured" }, { status: 501 })
  const session = await meshSession(request)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!["admin", "editor", "moderator"].includes(session.role || "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  const category = request.nextUrl.searchParams.get("category") || ""
  try {
    const res = await meshFetch(session, `listPromoEntries?category=${encodeURIComponent(category)}`)
    const { data, status } = await proxyJson(res)
    return NextResponse.json(data, { status })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}
