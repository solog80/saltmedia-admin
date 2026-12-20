import { NextRequest, NextResponse } from 'next/server';
import { verifySession } from '@/lib/firebaseAdmin';

export const dynamic = 'force-dynamic';

const MANAGER_URL = (process.env.BONDING_MANAGER_URL || 'https://live.salttvug.com/bond').replace(/\/$/, '');
const MANAGER_TOKEN = process.env.BONDING_MANAGER_TOKEN || '';

async function requireAdmin(request: NextRequest) {
  const session = await verifySession(request.cookies.get('firebaseToken')?.value);
  return session?.role === 'admin' ? session : null;
}

async function callManager(path: string, init?: RequestInit) {
  if (!MANAGER_TOKEN) {
    return NextResponse.json({ error: 'BONDING_MANAGER_TOKEN is not configured' }, { status: 500 });
  }
  try {
    const res = await fetch(`${MANAGER_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'X-Bond-Token': MANAGER_TOKEN,
        ...(init?.headers || {}),
      },
      cache: 'no-store',
    });
    const body = await res.text();
    return new NextResponse(body, {
      status: res.status,
      headers: { 'Content-Type': res.headers.get('content-type') || 'application/json' },
    });
  } catch (e) {
    return NextResponse.json({ error: `Bonding manager unavailable: ${e}` }, { status: 502 });
  }
}

export async function GET(request: NextRequest) {
  if (!(await requireAdmin(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  return callManager('/slots');
}

export async function POST(request: NextRequest) {
  if (!(await requireAdmin(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  let body: { action?: string; presenter?: string; slot?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }
  if (body.action === 'allocate') {
    return callManager('/allocate', {
      method: 'POST',
      body: JSON.stringify({ presenter: body.presenter }),
    });
  }
  if (body.action === 'release') {
    return callManager('/release', {
      method: 'POST',
      body: JSON.stringify({ slot: body.slot }),
    });
  }
  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
