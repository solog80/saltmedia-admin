import type { NextRequest } from "next/server"
import type { SessionUser } from "@/lib/firebaseAdmin"
import { verifySession } from "@/lib/firebaseAdmin"

export const MESH_API_BASE = (process.env.API_BASE_URL || "").replace(/\/$/, "")
export const MESH_SERVICE_KEY = process.env.SERVICE_ROLE_KEY || ""

export function meshConfigured(): boolean {
  return Boolean(MESH_API_BASE && MESH_SERVICE_KEY)
}

export async function meshSession(request: NextRequest): Promise<SessionUser | null> {
  return verifySession(request.cookies.get("firebaseToken")?.value)
}

export async function meshFetch(
  session: SessionUser,
  fn: string,
  init: RequestInit = {},
): Promise<Response> {
  if (!meshConfigured()) {
    throw new Error("mesh is not configured")
  }
  const headers = new Headers(init.headers)
  headers.set("Authorization", `Bearer ${MESH_SERVICE_KEY}`)
  headers.set("apikey", MESH_SERVICE_KEY)
  headers.set("X-Actor-Id", session.uid)
  headers.set("X-Actor-Role", session.role || "")
  if (session.email) headers.set("X-Actor-Email", session.email)
  if (typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }
  return fetch(`${MESH_API_BASE}/${fn}`, {
    ...init,
    headers,
    cache: "no-store",
  })
}

export async function proxyJson(res: Response) {
  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text ? { error: text } : null
  }
  return { data, status: res.status }
}
