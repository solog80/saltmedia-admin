import { NextRequest, NextResponse } from "next/server"
import { MESH_API_BASE, MESH_SERVICE_KEY } from "@/lib/meshServer"

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token")?.trim()
  if (!token) return NextResponse.json({ error: "token is required" }, { status: 400 })
  try {
    const res = await fetch(
      `${MESH_API_BASE}/validateReporterInvite?token=${encodeURIComponent(token)}`,
      {
        headers: { apikey: MESH_SERVICE_KEY, Authorization: `Bearer ${MESH_SERVICE_KEY}` },
        cache: "no-store",
      },
    )
    const data = await res.json().catch(() => ({}))
    return NextResponse.json(data, { status: res.status })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}
