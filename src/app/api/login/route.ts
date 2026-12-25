import { NextRequest, NextResponse } from 'next/server';
import {
  firebaseAdmin,
  SESSION_COOKIE_EXPIRES_IN_MS,
  SESSION_COOKIE_MAX_AGE_SECONDS,
} from '@/lib/firebaseAdmin';

export async function POST(req: NextRequest) {
  try {
    const { idToken } = await req.json();
    if (!idToken) {
      return NextResponse.json({ message: 'No token provided' }, { status: 400 });
    }

    const decoded = await firebaseAdmin.auth().verifyIdToken(idToken);
    const role = decoded.role as string | undefined;

    if (role !== 'admin' && role !== 'moderator' && role !== 'editor' && role !== 'reporter' && role !== 'accounts') {
      return NextResponse.json(
        { message: 'Unauthorized - user role is not admin, moderator, editor, reporter or accounts', role: role || 'none' },
        { status: 403 }
      );
    }

    // Mint a 14-day Firebase session cookie instead of storing the 1-hour ID token,
    // so long-open tabs and returning sessions do not hit Unauthorized after 60 minutes.
    let cookieValue = idToken;
    let maxAge = 60 * 60; // fallback to 1h if session cookie creation fails
    try {
      cookieValue = await firebaseAdmin
        .auth()
        .createSessionCookie(idToken, { expiresIn: SESSION_COOKIE_EXPIRES_IN_MS });
      maxAge = SESSION_COOKIE_MAX_AGE_SECONDS;
    } catch (sessionErr: any) {
      console.warn('API login: createSessionCookie failed, falling back to ID token:', sessionErr?.message);
    }

    const tags = Array.isArray(decoded.tags) ? (decoded.tags as string[]) : undefined;
    const response = NextResponse.json({ message: 'Login successful', role, tags });
    response.cookies.set('firebaseToken', cookieValue, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge,
      path: '/',
    });
    return response;
  } catch (error: any) {
    console.error('API login error:', error?.message);
    const status = error?.code?.startsWith?.('auth/') ? 401 : 500;
    return NextResponse.json({ message: error?.message || 'Login failed' }, { status });
  }
}
