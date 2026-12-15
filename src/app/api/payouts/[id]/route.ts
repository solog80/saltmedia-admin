import { NextRequest, NextResponse } from "next/server"
import { meshConfigured, meshFetch, meshSession, proxyJson } from "@/lib/meshServer"

type RouteContext = { params: Promise<{ id: string }> }

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  if (!meshConfigured()) return NextResponse.json({ error: "mesh is not configured" }, { status: 501 })
  const session = await meshSession(request)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!["admin", "accounts"].includes(session.role || "")) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const action = String(body?.action || "")
  const fn = action === "approve" ? "approveStatement" : action === "paid" ? "markPaid" : ""
  if (!fn) return NextResponse.json({ error: "unknown action" }, { status: 400 })
  try {
    const res = await meshFetch(session, fn, {
      method: "POST",
      body: JSON.stringify({ id }),
    })
    const { data, status } = await proxyJson(res)
    return NextResponse.json(data, { status })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}
