import { NextRequest, NextResponse } from "next/server"
import { meshConfigured, meshFetch, meshSession, proxyJson } from "@/lib/meshServer"

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(request: NextRequest, { params }: RouteContext) {
  if (!meshConfigured()) return NextResponse.json({ error: "mesh is not configured" }, { status: 501 })
  const session = await meshSession(request)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!["reporter", "editor", "admin"].includes(session.role || "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  const { id } = await params
  try {
    const download = request.nextUrl.searchParams.get("download")
    const fn = `signStoryMedia?id=${encodeURIComponent(id)}${download === "1" ? "&download=1" : ""}`
    const res = await meshFetch(session, fn)
    const { data, status } = await proxyJson(res)
    const signedUrl =
      data && typeof data === "object" && "url" in data && typeof (data as { url?: unknown }).url === "string"
        ? (data as { url: string }).url
        : ""
    if (!res.ok || !signedUrl) {
      return NextResponse.json(data || { error: "Could not sign media URL" }, { status: res.ok ? 502 : status })
    }
    return NextResponse.redirect(signedUrl, {
      status: 302,
      headers: { "Cache-Control": "private, no-store" },
    })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  if (!meshConfigured()) return NextResponse.json({ error: "mesh is not configured" }, { status: 501 })
  const session = await meshSession(request)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!["reporter", "editor", "admin"].includes(session.role || "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  const { id } = await params
  try {
    const res = await meshFetch(session, `deleteStoryMedia?id=${encodeURIComponent(id)}`, { method: "POST" })
    const { data, status } = await proxyJson(res)
    return NextResponse.json(data, { status })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}
