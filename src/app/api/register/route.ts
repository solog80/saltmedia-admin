import { NextRequest, NextResponse } from "next/server"
import { firebaseAdmin } from "@/lib/firebaseAdmin"
import { MESH_API_BASE, MESH_SERVICE_KEY, meshConfigured } from "@/lib/meshServer"

export async function POST(request: NextRequest) {
  if (!meshConfigured()) return NextResponse.json({ error: "Registration is not configured" }, { status: 501 })
  const body = await request.json().catch(() => ({}))
  const idToken = String(body?.idToken || "").trim()
  if (!idToken) return NextResponse.json({ error: "Sign in with Google to create your account" }, { status: 400 })
  try {
    const decoded = await firebaseAdmin.auth().verifyIdToken(idToken)
    if (!decoded.email) {
      return NextResponse.json({ error: "Google account has no email address" }, { status: 400 })
    }
    const res = await fetch(`${MESH_API_BASE}/registerGoogleUser`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: MESH_SERVICE_KEY,
        Authorization: `Bearer ${MESH_SERVICE_KEY}`,
      },
      body: JSON.stringify({
        uid: decoded.uid,
        email: decoded.email,
        name: decoded.name || "",
        photoUrl: decoded.picture || "",
      }),
      cache: "no-store",
    })
    const data = await res.json().catch(() => ({}))
    return NextResponse.json(data, { status: res.status })
  } catch (e) {
    return NextResponse.json({ error: "Could not create your account. Please try again." }, { status: 502 })
  }
}
