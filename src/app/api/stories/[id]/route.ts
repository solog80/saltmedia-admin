import { NextRequest, NextResponse } from "next/server"
import { meshConfigured, meshFetch, meshSession, proxyJson } from "@/lib/meshServer"

type RouteContext = { params: Promise<{ id: string }> }
const VIEW_ROLES = ["reporter", "editor", "admin"]

export async function GET(request: NextRequest, { params }: RouteContext) {
  if (!meshConfigured()) return NextResponse.json({ error: "mesh is not configured" }, { status: 501 })
  const session = await meshSession(request)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!VIEW_ROLES.includes(session.role || "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  const { id } = await params
  try {
    const res = await meshFetch(session, `getStory?id=${encodeURIComponent(id)}`)
    const { data, status } = await proxyJson(res)
    return NextResponse.json(data, { status })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  if (!meshConfigured()) return NextResponse.json({ error: "mesh is not configured" }, { status: 501 })
  const session = await meshSession(request)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!["reporter", "editor", "admin"].includes(session.role || "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  const { id } = await params
  try {
    const body = await request.text()
    const res = await meshFetch(session, `updateStory?id=${encodeURIComponent(id)}`, {
      method: "PATCH",
      body,
    })
    const { data, status } = await proxyJson(res)
    return NextResponse.json(data, { status })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  if (!meshConfigured()) return NextResponse.json({ error: "mesh is not configured" }, { status: 501 })
  const session = await meshSession(request)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!["reporter", "editor", "admin"].includes(session.role || "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const action = String(body?.action || "")
  const fn = action === "submit" ? "submitStory" : action === "withdraw" ? "withdrawStory" : ""
  if (!fn) return NextResponse.json({ error: "unknown action" }, { status: 400 })
  try {
    const res = await meshFetch(session, `${fn}?id=${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platforms: Array.isArray(body?.platforms) ? body.platforms : undefined }),
    })
    const { data, status } = await proxyJson(res)
    return NextResponse.json(data, { status })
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
    const res = await meshFetch(session, `deleteStory?id=${encodeURIComponent(id)}`, { method: "POST" })
    const { data, status } = await proxyJson(res)
    return NextResponse.json(data, { status })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}
