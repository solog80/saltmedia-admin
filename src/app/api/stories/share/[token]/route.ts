import { NextRequest, NextResponse } from "next/server"
import { MESH_API_BASE, meshConfigured } from "@/lib/meshServer"

type RouteContext = { params: Promise<{ token: string }> }

export async function GET(request: NextRequest, { params }: RouteContext) {
  if (!meshConfigured()) {
    return NextResponse.json({ error: "mesh is not configured" }, { status: 501 })
  }
  const { token } = await params
  const download = request.nextUrl.searchParams.get("download")
  const directUrl = `${MESH_API_BASE}/getSharedStoryMedia?token=${encodeURIComponent(token)}${download === "1" ? "&download=1" : ""}`
  return NextResponse.redirect(directUrl, {
    status: 302,
    headers: { "Cache-Control": "private, no-store" },
  })
}
