import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { adminCanAccessApi, adminCanAccessPage, firstAdminLanding } from '@/lib/pageTags';

const publicPaths = ['/login', '/api/login', '/api/logout', '/register', '/api/register', '/invite', '/api/invite', '/api/hls', '/api/whep', '/api/hooks/mediamtx', '/api/stories/share', '/reader.js', '/_next', '/favicon.ico', '/Salt_Media_App_Logo.png', '/Dolmites.jpg', '/google.svg'];
const moderatorAllowed = ['/ondemand', '/api', '/home', '/login', '/news', '/chat'];
const editorAllowed = ['/news', '/story-audit', '/stories', '/pitches', '/earnings', '/library', '/ssemunnyo', '/api', '/login', '/chat'];
const reporterAllowed = ['/stories', '/api/stories', '/pitches', '/api/pitches', '/earnings', '/api/earnings', '/api/media', '/api/login', '/api/logout', '/login'];
const accountsAllowed = ['/payouts', '/api/payouts', '/api/session', '/api/login', '/api/logout', '/login'];

interface DecodedToken {
  exp?: number;
  role?: string;
  tags?: unknown;
  [key: string]: unknown;
}

function decodeToken(token: string): DecodedToken | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    return JSON.parse(atob(padded)) as DecodedToken;
  } catch {
    return null;
  }
}

function isTokenUnexpired(decoded: DecodedToken | null): boolean {
  if (!decoded || typeof decoded.exp !== 'number') return false;
  return decoded.exp * 1000 > Date.now();
}

function adminTagsFromDecoded(decoded: DecodedToken | null): string[] | undefined {
  if (!decoded || !Array.isArray(decoded.tags)) return undefined;
  return decoded.tags.filter((tag: unknown): tag is string => typeof tag === 'string');
}

function landingForDecoded(decoded: DecodedToken | null): string {
  if (decoded?.role === 'admin') return firstAdminLanding(adminTagsFromDecoded(decoded));
  if (decoded?.role === 'reporter') return '/pitches';
  if (decoded?.role === 'editor') return '/news';
  if (decoded?.role === 'accounts') return '/payouts';
  return '/home';
}

const assetPattern = /\.(?:png|jpe?g|gif|svg|webp|avif|ico|css|js|map|woff2?|ttf|otf|webmanifest)$/i;

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public static assets must load for every role (role redirects below are for pages).
  if (!pathname.startsWith('/api/') && assetPattern.test(pathname)) {
    return NextResponse.next();
  }

  if (publicPaths.some(p => pathname.startsWith(p))) {
    if (pathname.startsWith('/login')) {
      const token = request.cookies.get('firebaseToken');
      if (token) {
        const decoded = decodeToken(token.value);
        if (isTokenUnexpired(decoded)) {
          return NextResponse.redirect(new URL(landingForDecoded(decoded), request.url));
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

  if (!role || !['admin', 'moderator', 'editor', 'accounts', 'reporter'].includes(role)) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const response = NextResponse.redirect(new URL('/login', request.url));
    response.cookies.delete('firebaseToken');
    return response;
  }

  if (role === 'admin') {
    const tags = adminTagsFromDecoded(decoded);
    if (pathname.startsWith('/api/')) {
      if (!adminCanAccessApi(tags, pathname)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    } else if (!adminCanAccessPage(tags, pathname)) {
      return NextResponse.redirect(new URL(firstAdminLanding(tags), request.url));
    }
    return NextResponse.next();
  }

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

  if (role === 'accounts') {
    const allowed = accountsAllowed.some(p => pathname.startsWith(p));
    if (!allowed) {
      return NextResponse.redirect(new URL('/payouts', request.url));
    }
  }

  if (role === 'reporter') {
    const allowed = reporterAllowed.some(p => pathname.startsWith(p));
    if (!allowed) {
      return NextResponse.redirect(new URL('/pitches', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
