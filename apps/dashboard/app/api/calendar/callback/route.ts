import { NextResponse, type NextRequest } from 'next/server';
import { google } from 'googleapis';
import { auth } from '@/auth';
import { prisma } from '@lgt/shared/db';
import { createOAuthClient } from '@/lib/google-calendar';

export const runtime = 'nodejs';

/**
 * Callback OAuth Google Calendar.
 *
 * Verifica state CSRF, scambia il code per tokens, recupera l'email del
 * Google account autorizzato (per providerAccountId stabile), upsert
 * nell'Account dell'admin loggato. Redirect a /dashboard con flag esito.
 */
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return redirectToDashboard('not-admin');
  }

  const { searchParams } = req.nextUrl;
  const code = searchParams.get('code');
  const stateFromQuery = searchParams.get('state');
  const errFromGoogle = searchParams.get('error');

  if (errFromGoogle) {
    return redirectToDashboard(`google-${errFromGoogle}`);
  }

  const stateCookie = req.cookies.get('lgt_calendar_oauth_state')?.value;
  if (!code || !stateFromQuery || !stateCookie || stateFromQuery !== stateCookie) {
    return redirectToDashboard('invalid-state');
  }

  let oauth;
  try {
    oauth = createOAuthClient();
  } catch {
    return redirectToDashboard('missing-config');
  }

  let tokens;
  try {
    ({ tokens } = await oauth.getToken(code));
  } catch {
    return redirectToDashboard('token-exchange-failed');
  }

  if (!tokens.access_token) {
    return redirectToDashboard('no-access-token');
  }

  // Recupera l'email del Google account autorizzato per usarla come
  // providerAccountId (stabile e leggibile in DB).
  oauth.setCredentials(tokens);
  let googleEmail: string | undefined;
  let googleSub: string | undefined;
  try {
    const userinfo = await google.oauth2({ version: 'v2', auth: oauth }).userinfo.get();
    googleEmail = userinfo.data.email ?? undefined;
    googleSub = userinfo.data.id ?? undefined;
  } catch {
    // non bloccante: se userinfo fallisce, usiamo un fallback deterministico
  }
  const providerAccountId = googleSub ?? googleEmail ?? `lgt-admin-${session.user.id}`;

  await prisma.account.upsert({
    where: {
      provider_providerAccountId: {
        provider: 'google',
        providerAccountId,
      },
    },
    update: {
      access_token: tokens.access_token,
      ...(tokens.refresh_token ? { refresh_token: tokens.refresh_token } : {}),
      expires_at: tokens.expiry_date
        ? Math.floor(tokens.expiry_date / 1000)
        : null,
      token_type: tokens.token_type ?? null,
      scope: tokens.scope ?? null,
      id_token: tokens.id_token ?? null,
      userId: session.user.id,
    },
    create: {
      userId: session.user.id,
      type: 'oauth',
      provider: 'google',
      providerAccountId,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token ?? null,
      expires_at: tokens.expiry_date
        ? Math.floor(tokens.expiry_date / 1000)
        : null,
      token_type: tokens.token_type ?? null,
      scope: tokens.scope ?? null,
      id_token: tokens.id_token ?? null,
    },
  });

  const res = redirectToDashboard('connected');
  res.cookies.delete('lgt_calendar_oauth_state');
  return res;
}

function redirectToDashboard(result: string) {
  const base =
    process.env.AUTH_URL ?? process.env.NEXTAUTH_URL ?? 'http://localhost:3000';
  return NextResponse.redirect(new URL(`/dashboard?calendar=${result}`, base));
}
