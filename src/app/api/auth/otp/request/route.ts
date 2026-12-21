import { NextRequest, NextResponse } from 'next/server';

const BFF_BASE = (
  process.env.BFF_BASE_URL ||
  process.env.RADIO_BFF_URL ||
  'https://edge.solofx.net'
).replace(/\/$/, '');

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const res = await fetch(`${BFF_BASE}/api/v1/bff/auth/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: body?.email ?? '' }),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: 'proxy_error',
        message: error instanceof Error ? error.message : 'Could not request a sign-in code',
      },
      { status: 502 }
    );
  }
}
