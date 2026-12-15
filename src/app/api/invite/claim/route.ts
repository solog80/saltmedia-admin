import { NextRequest, NextResponse } from "next/server"
import { firebaseAdmin } from "@/lib/firebaseAdmin"
import { meshConfigured, meshFetch, proxyJson } from "@/lib/meshServer"

export async function POST(request: NextRequest) {
  if (!meshConfigured()) return NextResponse.json({ error: "mesh is not configured" }, { status: 501 })
  const body = await request.json().catch(() => ({}))
  const token = String(body?.token || "").trim()
  const idToken = String(body?.idToken || "").trim()
  if (!token || !idToken) {
    return NextResponse.json({ error: "token and idToken are required" }, { status: 400 })
  }
  try {
    const decoded = await firebaseAdmin.auth().verifyIdToken(idToken)
    if (!decoded.email) {
      return NextResponse.json({ error: "Google account has no email" }, { status: 400 })
    }
    const session = {
      uid: decoded.uid,
      email: decoded.email,
      role: "reporter",
    }
    const res = await meshFetch(session, "claimReporterInvite", {
      method: "POST",
      body: JSON.stringify({
        token,
        uid: decoded.uid,
        email: decoded.email,
        photoUrl: decoded.picture || "",
      }),
    })
    const { data, status } = await proxyJson(res)
    return NextResponse.json(data, { status })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}
