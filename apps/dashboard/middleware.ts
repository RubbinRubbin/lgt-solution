import { NextResponse, type NextRequest } from 'next/server';

/**
 * Auth.js v5 con session strategy 'database' non funziona via middleware Edge
 * (il middleware non può fare query Prisma). Quindi qui controlliamo SOLO
 * la presenza del cookie di sessione. La validazione vera (lookup Session
 * in DB) avviene nei layout/page server-side via `auth()` da `@/auth`,
 * che gira in Node runtime e ha accesso al DB.
 *
 * Nota: questo è "presence-only auth" — un cookie forgiato passa il middleware
 * ma fallisce poi nel layout. È il pattern raccomandato da Auth.js v5 per
 * database sessions (vedi authjs.dev/getting-started/session-management).
 */
export default function middleware(req: NextRequest): NextResponse {
  const { pathname } = req.nextUrl;

  const isPublic =
    pathname === '/' ||
    pathname.startsWith('/signin') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/dev-login') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon.ico');

  if (isPublic) return NextResponse.next();

  // Cookie names usati da Auth.js v5 (secure prefix in https)
  const hasSession =
    req.cookies.has('__Secure-authjs.session-token') ||
    req.cookies.has('authjs.session-token');

  if (!hasSession) {
    const url = req.nextUrl.clone();
    url.pathname = '/signin';
    url.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|ico)).*)'],
};
