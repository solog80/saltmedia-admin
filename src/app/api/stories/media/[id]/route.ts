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
    const range = request.headers.get("range") || ""
    const download = request.nextUrl.searchParams.get("download")
    const fn = `getStoryMedia?id=${encodeURIComponent(id)}${download ? `&download=${encodeURIComponent(download)}` : ""}`
    const res = await meshFetch(session, fn, {
      headers: range ? { Range: range } : undefined,
    })
    if (!res.ok && res.status !== 206) {
      const { data, status } = await proxyJson(res)
      return NextResponse.json(data, { status })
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
    ]) {
      const v = res.headers.get(h)
      if (v) headers.set(h, v)
    }
    return new Response(res.body, { status: res.status, headers })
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
