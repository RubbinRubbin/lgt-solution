import type { Job } from 'bullmq';
import type pino from 'pino';
import { google } from 'googleapis';
import { prisma } from '@lgt/shared/db';
import { decrypt } from '@lgt/shared/encryption';
import { config } from '../config.js';

export interface CalendarCreateEventJobData {
  appointmentId: string;
}

/**
 * Crea un evento Google Calendar per un Appointment.
 *
 * Flusso:
 *   1. Carica Appointment + Contact + admin user (con Google account)
 *   2. Inizializza OAuth2 client con tokens dell'admin
 *   3. Inserisce evento (auto-refresh del token se scaduto, salva il nuovo)
 *   4. Persiste googleEventId su Appointment
 *
 * Idempotente: se googleEventId è già presente, ritorna senza ri-creare.
 */
export async function processCalendarCreateEvent(
  job: Job<CalendarCreateEventJobData>,
  logger: pino.Logger,
): Promise<{ skipped?: boolean; eventId?: string }> {
  const { appointmentId } = job.data;

  if (!config.GOOGLE_CLIENT_ID || !config.GOOGLE_CLIENT_SECRET) {
    logger.warn({ appointmentId }, 'Google OAuth non configurato, skip evento calendar');
    return { skipped: true };
  }

  const appt = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { call: { include: { contact: true } } },
  });
  if (!appt) throw new Error(`appointment not found: ${appointmentId}`);
  if (appt.googleEventId) {
    logger.info({ appointmentId, eventId: appt.googleEventId }, 'event already exists, skipping');
    return { skipped: true, eventId: appt.googleEventId };
  }

  // Trova un admin con account Google connesso
  const admin = await prisma.user.findFirst({
    where: { role: 'ADMIN', active: true, accounts: { some: { provider: 'google' } } },
    include: { accounts: { where: { provider: 'google' }, take: 1 } },
  });
  if (!admin || admin.accounts.length === 0) {
    throw new Error('no admin user with Google account connected');
  }
  const account = admin.accounts[0];
  if (!account || !account.access_token) {
    throw new Error('admin Google account missing access_token');
  }

  const oauth2 = new google.auth.OAuth2(config.GOOGLE_CLIENT_ID, config.GOOGLE_CLIENT_SECRET);
  oauth2.setCredentials({
    access_token: account.access_token,
    refresh_token: account.refresh_token,
    expiry_date: account.expires_at ? account.expires_at * 1000 : undefined,
  });

  // Persisti il token aggiornato dopo refresh (refreshAccessToken_)
  oauth2.on('tokens', (tokens) => {
    prisma.account
      .update({
        where: { id: account.id },
        data: {
          access_token: tokens.access_token ?? account.access_token,
          ...(tokens.refresh_token ? { refresh_token: tokens.refresh_token } : {}),
          expires_at: tokens.expiry_date
            ? Math.floor(tokens.expiry_date / 1000)
            : account.expires_at,
        },
      })
      .catch((err: Error) =>
        logger.error(
          { accountId: account.id, err: err.message },
          'failed to persist refreshed Google token',
        ),
      );
  });

  const calendar = google.calendar({ version: 'v3', auth: oauth2 });

  const start = appt.scheduledAt;
  const end = new Date(start.getTime() + appt.durationMin * 60_000);

  const contactPhone = appt.call?.contact ? decrypt(appt.call.contact.phoneEnc) : undefined;
  const summary = appt.call?.contact
    ? `Appuntamento — ${appt.call.contact.firstName} ${appt.call.contact.lastName ?? ''}`.trim()
    : `Appuntamento ${appt.id}`;

  const description = [
    appt.notes ?? '',
    contactPhone ? `Telefono: ${contactPhone}` : '',
    appt.call?.id ? `Chiamata di origine: ${appt.call.id}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const res = await calendar.events.insert({
    calendarId: 'primary',
    requestBody: {
      summary,
      description,
      start: { dateTime: start.toISOString(), timeZone: 'Europe/Rome' },
      end: { dateTime: end.toISOString(), timeZone: 'Europe/Rome' },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 30 },
          { method: 'email', minutes: 60 },
        ],
      },
    },
  });

  const eventId = res.data.id;
  if (!eventId) {
    // Senza eventId non possiamo persistere l'idempotenza: meglio fallire e
    // far ritentare BullMQ (attempts:5) che chiudere "ok" e ricreare al retry.
    throw new Error(`Google Calendar did not return an eventId for appointment ${appt.id}`);
  }
  await prisma.appointment.update({
    where: { id: appt.id },
    data: { googleEventId: eventId, status: 'SCHEDULED' },
  });

  logger.info({ appointmentId, eventId }, 'calendar event created');
  return { eventId };
}
