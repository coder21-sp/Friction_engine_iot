import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth';

const PUBLIC_PATH_PREFIXES = [
  '/login',
  '/iot-login',
  '/health',
  '/api/health',
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/session',
];

function isPublicPath(pathname: string) {
  return (
    PUBLIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon.ico')
  );
}

export async function middleware(request: NextRequest) {
  if (isPublicPath(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  if (session) {
    const path = request.nextUrl.pathname;
    if (session.role === 'demo' && path !== '/iot-security' && !path.startsWith('/iot-security/') &&
        path !== '/api/iot/snapshot' && path !== '/api/iot/simulate') {
      return path.startsWith('/api/')
        ? NextResponse.json({ error: 'Admin access required.' }, { status: 403 })
        : NextResponse.redirect(new URL('/iot-security', request.url));
    }
    return NextResponse.next();
  }

  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const loginPath = request.nextUrl.pathname.startsWith('/iot') ? '/iot-login' : '/login';
  const loginUrl = new URL(loginPath, request.url);
  loginUrl.searchParams.set('next', request.nextUrl.pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
