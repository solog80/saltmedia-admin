import { NextRequest, NextResponse } from 'next/server';
import { verifySession } from '@/lib/firebaseAdmin';

const API_BASE = process.env.API_BASE_URL || '';
const SERVICE_ROLE_KEY = process.env.SERVICE_ROLE_KEY || '';

/**
 * Proxies user-management ops to the mesh Go service (Supabase master,
 * Firebase Auth + Firestore mirror). Service-role key server-side.
 */

async function requireAdmin(request: NextRequest) {
  const session = await verifySession(request.cookies.get('firebaseToken')?.value);
  return session?.role === 'admin' ? session : null;
}

async function proxy(path: string, init: RequestInit = {}) {
  const res = await fetch(`${API_BASE}/${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      ...init.headers,
    },
    cache: 'no-store',
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    return NextResponse.json(data || { error: `users ${res.status}` }, { status: res.status });
  }
  return NextResponse.json(data);
}

export async function GET(request: NextRequest) {
  if (!(await requireAdmin(request))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const q = new URLSearchParams();
  const lastVisibleId = searchParams.get('lastVisibleId');
  const searchTerm = searchParams.get('searchTerm');
  const hasEmail = searchParams.get('hasEmail');
  const page = searchParams.get('page');
  const limit = searchParams.get('limit');
  if (lastVisibleId) q.set('lastVisibleId', lastVisibleId);
  if (searchTerm) q.set('searchTerm', searchTerm);
  if (hasEmail) q.set('hasEmail', hasEmail);
  if (page) q.set('page', page);
  if (limit) q.set('limit', limit);
  const qs = q.toString();
  return proxy(`getUsersPaginated${qs ? '?' + qs : ''}`);
}

export async function POST(request: NextRequest) {
  const session = await requireAdmin(request);
  if (!session) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const body = await request.json();
  const action = body?.action;
  delete body?.action;

  // Page tags can only be changed by a full-access admin, so a restricted admin
  // with user-management access cannot grant themselves more pages.
  if (body && Object.prototype.hasOwnProperty.call(body, 'tags')) {
    const callerTags = session.tags;
    const restricted =
      Array.isArray(callerTags) &&
      callerTags.length > 0 &&
      !callerTags.includes('all');
    if (restricted) {
      return NextResponse.json(
        { error: 'Only a full-access admin can change page tags' },
        { status: 403 },
      );
    }
  }

  switch (action) {
    case 'createUser':
      return proxy('createUser', { method: 'POST', body: JSON.stringify(body) });
    case 'updateUserRole':
      return proxy('updateUserRole', { method: 'POST', body: JSON.stringify(body) });
    case 'deleteUser':
      return proxy('deleteUser', { method: 'POST', body: JSON.stringify(body) });
    default:
      return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  }
}