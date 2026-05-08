import { NextResponse, type NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { randomUUID } from 'node:crypto';
import { prisma } from '@lgt/shared/db';

/**
 * Endpoint TEMPORANEO per testare la dashboard senza fare login Google/email.
 *
 * Attivato SOLO se env `DEV_LOGIN_ENABLED=true` (fail-secure: se la var manca o
 * è qualsiasi altro valore, ritorna 403).
 *
 * Cosa fa:
 *   1. upsert di un utente "demo@lgt-solutions.local" con role ADMIN
 *   2. crea una nuova Session con token random valida 30 giorni
 *   3. setta il cookie di Auth.js (authjs.session-token + __Secure-authjs.session-token)
 *   4. redirect a /dashboard
 *
 * Per disattivarlo: setta `DEV_LOGIN_ENABLED=false` (o cancella) su Railway.
 *
 * NB: questo è un trapdoor di test. Va rimosso PRIMA del go-live al cliente reale.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  if (process.env.DEV_LOGIN_ENABLED !== 'true') {
    return NextResponse.json(
      { error: 'dev-login disabled. Set DEV_LOGIN_ENABLED=true to enable.' },
      { status: 403 },
    );
  }

  // Upsert demo user
  const user = await prisma.user.upsert({
    where: { email: 'demo@lgt-solutions.local' },
    update: { role: 'ADMIN', active: true },
    create: {
      email: 'demo@lgt-solutions.local',
      name: 'Demo Admin',
      role: 'ADMIN',
      active: true,
      emailVerified: new Date(),
    },
  });

  // Crea sessione (30 giorni)
  const sessionToken = randomUUID();
  const expires = new Date(Date.now() + 30 * 86_400_000);
  await prisma.session.create({
    data: { sessionToken, userId: user.id, expires },
  });

  // Setta cookie Auth.js v5 (sia secure su HTTPS prod sia plain per dev locale)
  const cookieStore = await cookies();
  const isHttps = request.nextUrl.protocol === 'https:';
  const cookieName = isHttps ? '__Secure-authjs.session-token' : 'authjs.session-token';
  cookieStore.set(cookieName, sessionToken, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    path: '/',
    expires,
  });

  // Redirect a dashboard usando AUTH_URL/PUBLIC_DASHBOARD_URL (pubblico) invece di
  // request.url (che dietro proxy Railway sarebbe l'IP interno 0.0.0.0:8080)
  const baseUrl =
    process.env.PUBLIC_DASHBOARD_URL ?? process.env.AUTH_URL ?? request.url;
  const target = new URL('/dashboard', baseUrl);
  return NextResponse.redirect(target);
}
