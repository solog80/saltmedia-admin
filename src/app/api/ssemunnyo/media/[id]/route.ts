import { NextRequest, NextResponse } from "next/server"
import { meshConfigured, meshFetch, meshSession } from "@/lib/meshServer"

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(request: NextRequest, { params }: RouteContext) {
  if (!meshConfigured()) {
    return NextResponse.json({ error: "mesh is not configured" }, { status: 501 })
  }
  const session = await meshSession(request)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!["admin", "editor", "moderator"].includes(session.role || "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  const { id } = await params
  const download = request.nextUrl.searchParams.get("download") === "1"
  const range = request.headers.get("range")
  try {
    const res = await meshFetch(
      session,
      `getPromoMedia?id=${encodeURIComponent(id)}${download ? "&download=1" : ""}`,
      { headers: range ? { Range: range } : undefined },
    )
    if (!res.ok) {
      const body = await res.text()
      return new NextResponse(body, { status: res.status, headers: { "content-type": "application/json" } })
    }
    const headers = new Headers()
    for (const h of [
      "content-type",
      "content-length",
      "content-range",
      "accept-ranges",
      "last-modified",
      "etag",
      "content-disposition",
      "cache-control",
    ]) {
      const v = res.headers.get(h)
      if (v) headers.set(h, v)
    }
    return new Response(res.body, { status: res.status, headers })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}
