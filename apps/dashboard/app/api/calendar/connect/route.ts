import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import {
  GOOGLE_CALENDAR_SCOPES,
  createOAuthClient,
} from '@/lib/google-calendar';

export const runtime = 'nodejs';

/**
 * Avvia il flusso OAuth Google Calendar.
 *
 * Solo admin autenticati possono collegare un Calendar (i token finiscono
 * nel loro Account record, e il worker li userà per creare eventi).
 * State CSRF salvato in cookie httpOnly, verificato dal callback.
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.redirect(
      new URL('/signin?callbackUrl=/dashboard', getBaseUrl()),
    );
  }

  let oauth;
  try {
    oauth = createOAuthClient();
  } catch {
    return NextResponse.redirect(
      new URL('/dashboard?calendar=missing-config', getBaseUrl()),
    );
  }

  const state = randomBytes(16).toString('hex');
  const url = oauth.generateAuthUrl({
    access_type: 'offline',
    // forza il consent screen anche se l'utente ha già autorizzato in passato,
    // così Google ci ridà un refresh_token (altrimenti lo manda solo la prima volta)
    prompt: 'consent',
    scope: GOOGLE_CALENDAR_SCOPES,
    state,
    include_granted_scopes: true,
  });

  const res = NextResponse.redirect(url);
  res.cookies.set('lgt_calendar_oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/calendar',
    maxAge: 1800, // 30 minuti — margine se l'utente lascia il consent Google fermo
  });
  return res;
}

function getBaseUrl(): string {
  return (
    process.env.AUTH_URL ??
    process.env.NEXTAUTH_URL ??
    'http://localhost:3000'
  );
}
