import { google } from 'googleapis';

/**
 * Helper centralizzato per il flusso OAuth Google Calendar.
 *
 * Flusso: l'admin (loggato con Credentials provider) clicca un bottone
 * nella dashboard → /api/calendar/connect costruisce l'URL con questo
 * helper → Google → /api/calendar/callback scambia il code per tokens →
 * upsert in Account con provider='google'. Il worker poi legge quei
 * tokens da Account per creare gli eventi (calendar-create-event.ts).
 */

export const GOOGLE_CALENDAR_SCOPES = [
  // Sola lettura/scrittura eventi (NON full calendar): minimo principio di privilegio
  'https://www.googleapis.com/auth/calendar.events',
  // userinfo.email serve come providerAccountId stabile
  'https://www.googleapis.com/auth/userinfo.email',
  'openid',
];

export function getRedirectUri(): string {
  // AUTH_URL è già settato su Railway al public dashboard URL.
  // In locale fallback a localhost:3000.
  const base =
    process.env.AUTH_URL ??
    process.env.NEXTAUTH_URL ??
    'http://localhost:3000';
  return `${base.replace(/\/$/, '')}/api/calendar/callback`;
}

export function createOAuthClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET non configurati');
  }
  return new google.auth.OAuth2(clientId, clientSecret, getRedirectUri());
}
