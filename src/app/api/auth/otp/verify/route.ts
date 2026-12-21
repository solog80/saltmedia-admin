import { NextRequest, NextResponse } from 'next/server';

const BFF_BASE = (
  process.env.BFF_BASE_URL ||
  process.env.RADIO_BFF_URL ||
  'https://edge.solofx.net'
).replace(/\/$/, '');

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const res = await fetch(`${BFF_BASE}/api/v1/bff/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: body?.email ?? '', code: body?.code ?? '' }),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.customToken) {
      return NextResponse.json(data, { status: res.status });
    }
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: 'proxy_error',
        message: error instanceof Error ? error.message : 'Could not verify the code',
      },
      { status: 502 }
    );
  }
}
