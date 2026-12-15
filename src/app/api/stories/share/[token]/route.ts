import { NextRequest } from "next/server"
import { MESH_API_BASE, MESH_SERVICE_KEY, meshConfigured } from "@/lib/meshServer"

type RouteContext = { params: Promise<{ token: string }> }

export async function GET(request: NextRequest, { params }: RouteContext) {
  if (!meshConfigured()) {
    return new Response(JSON.stringify({ error: "mesh is not configured" }), { status: 501, headers: { "content-type": "application/json" } })
  }
  const { token } = await params
  const download = request.nextUrl.searchParams.get("download")
  const range = request.headers.get("range")
  try {
    const res = await fetch(
      `${MESH_API_BASE}/getSharedStoryMedia?token=${encodeURIComponent(token)}${download ? "&download=1" : ""}`,
      {
        headers: {
          Authorization: `Bearer ${MESH_SERVICE_KEY}`,
          apikey: MESH_SERVICE_KEY,
          ...(range ? { Range: range } : {}),
        },
        cache: "no-store",
      },
    )
    if (!res.ok) {
      const body = await res.text()
      return new Response(body, { status: res.status, headers: { "content-type": "application/json" } })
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
    return new Response(JSON.stringify({ error: String(e) }), { status: 502, headers: { "content-type": "application/json" } })
  }
}
