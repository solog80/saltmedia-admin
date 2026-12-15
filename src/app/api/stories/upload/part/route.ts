import { NextRequest, NextResponse } from "next/server"
import { meshConfigured, meshFetch, meshSession, proxyJson } from "@/lib/meshServer"

export async function POST(request: NextRequest) {
  if (!meshConfigured()) return NextResponse.json({ error: "mesh is not configured" }, { status: 501 })
  const session = await meshSession(request)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!["reporter", "editor", "admin"].includes(session.role || "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  const uploadId = request.nextUrl.searchParams.get("uploadId") || ""
  const part = request.nextUrl.searchParams.get("part") || ""
  if (!uploadId || part === "") {
    return NextResponse.json({ error: "uploadId and part are required" }, { status: 400 })
  }
  try {
    const buf = await request.arrayBuffer()
    const qs = `uploadId=${encodeURIComponent(uploadId)}&part=${encodeURIComponent(part)}`
    const res = await meshFetch(session, `storyUploadPart?${qs}`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: buf,
    })
    const { data, status } = await proxyJson(res)
    return NextResponse.json(data, { status })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}
