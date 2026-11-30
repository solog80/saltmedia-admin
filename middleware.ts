import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const publicPaths = ['/login', '/api/login', '/api/logout', '/api/hls', '/api/whep', '/api/hooks/mediamtx', '/reader.js', '/_next', '/favicon.ico', '/Salt_Media_App_Logo.png', '/Dolmites.jpg', '/google.svg'];
const moderatorAllowed = ['/ondemand', '/api', '/home', '/login', '/news', '/chat'];
const editorAllowed = ['/news', '/api', '/login', '/chat'];

function decodeToken(token: string) {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

function isTokenUnexpired(decoded: any): boolean {
  if (!decoded || typeof decoded.exp !== 'number') return false;
  return decoded.exp * 1000 > Date.now();
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (publicPaths.some(p => pathname.startsWith(p))) {
    if (pathname.startsWith('/login')) {
      const token = request.cookies.get('firebaseToken');
      if (token) {
        const decoded = decodeToken(token.value);
        if (isTokenUnexpired(decoded)) {
          return NextResponse.redirect(new URL(decoded?.role === 'editor' ? '/news' : '/home', request.url));
        }
      }
    }
    return NextResponse.next();
  }

  const tokenCookie = request.cookies.get('firebaseToken');
  const decoded = tokenCookie ? decodeToken(tokenCookie.value) : null;
  const valid = isTokenUnexpired(decoded);

  if (!tokenCookie || !valid) {
    // Return 401 JSON for API calls so the client fetch interceptor can silently
    // refresh the session cookie and replay the request instead of receiving HTML.
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const response = NextResponse.redirect(new URL('/login', request.url));
    if (tokenCookie) {
      response.cookies.delete('firebaseToken');
    }
    return response;
  }

  const role = decoded?.role;

  if (role === 'moderator') {
    const allowed = moderatorAllowed.some(p => pathname.startsWith(p));
    if (!allowed) {
      return NextResponse.redirect(new URL('/ondemand', request.url));
    }
  }

  if (role === 'editor') {
    const allowed = editorAllowed.some(p => pathname.startsWith(p));
    if (!allowed) {
      return NextResponse.redirect(new URL('/news', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
