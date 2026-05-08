import type { Job } from 'bullmq';
import type pino from 'pino';
import { Resend } from 'resend';
import twilio from 'twilio';
import { prisma } from '@lgt/shared/db';
import { decrypt, maskEmail, maskPhone } from '@lgt/shared/encryption';
import type { ReminderTemplate } from '@lgt/shared/schemas';

export interface ReminderSendJobData {
  reminderId: string;
}

interface RenderedTemplate {
  subject: string;
  textBody: string;
  htmlBody?: string;
  smsBody: string;
}

const TEMPLATES: Record<ReminderTemplate, (vars: Record<string, string>) => RenderedTemplate> = {
  BILL_DUE_REMINDER_T7: (v) => ({
    subject: `Promemoria scadenza bolletta — ${v.supplier}`,
    textBody: `Ciao ${v.firstName},\nti ricordiamo che la bolletta ${v.supplier} di ${v.amount} scade tra 7 giorni (${v.dueDate}).\n\nLGT Solutions.`,
    smsBody: `LGT: Ciao ${v.firstName}, bolletta ${v.supplier} di ${v.amount} scade tra 7 giorni (${v.dueDate}).`,
  }),
  BILL_DUE_REMINDER_T1: (v) => ({
    subject: `Bolletta in scadenza domani — ${v.supplier}`,
    textBody: `Ciao ${v.firstName},\nla bolletta ${v.supplier} di ${v.amount} scade domani (${v.dueDate}).\n\nLGT Solutions.`,
    smsBody: `LGT: Ciao ${v.firstName}, bolletta ${v.supplier} di ${v.amount} scade DOMANI (${v.dueDate}).`,
  }),
  BILL_OVERDUE: (v) => ({
    subject: `Bolletta scaduta — ${v.supplier}`,
    textBody: `Ciao ${v.firstName},\nla bolletta ${v.supplier} di ${v.amount} risulta scaduta il ${v.dueDate}.\nSe l'hai già pagata ignora questo messaggio.\n\nLGT Solutions.`,
    smsBody: `LGT: Bolletta ${v.supplier} di ${v.amount} scaduta il ${v.dueDate}.`,
  }),
  SAVINGS_AVAILABLE: (v) => ({
    subject: `Possibile risparmio sulla tua bolletta`,
    textBody: `Ciao ${v.firstName},\ndall'analisi della tua bolletta ${v.supplier} abbiamo identificato un possibile risparmio di ${v.savings}/anno.\nVuoi un appuntamento gratuito di 30 minuti per il dettaglio?\n\nLGT Solutions.`,
    smsBody: `LGT: ${v.firstName}, possibile risparmio di ${v.savings}/anno sulla tua bolletta. Vuoi un check gratuito?`,
  }),
};

export interface ReminderSendConfig {
  resendApiKey?: string;
  resendFromEmail?: string;
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioPhoneNumber?: string;
}

export async function processReminderSend(
  job: Job<ReminderSendJobData>,
  cfg: ReminderSendConfig,
  logger: pino.Logger,
): Promise<{ sent: boolean; channel?: 'EMAIL' | 'SMS'; reason?: string }> {
  const { reminderId } = job.data;
  const reminder = await prisma.reminder.findUnique({
    where: { id: reminderId },
    include: { bill: true },
  });
  if (!reminder) return { sent: false, reason: 'not found' };
  if (reminder.status === 'SENT' || reminder.status === 'CANCELLED') {
    return { sent: false, reason: `status ${reminder.status}` };
  }

  // Recupera contact dal Bill (tramite contactId)
  const contact = reminder.bill?.contactId
    ? await prisma.contact.findUnique({ where: { id: reminder.bill.contactId } })
    : null;
  if (!contact) {
    await prisma.reminder.update({
      where: { id: reminderId },
      data: { status: 'FAILED', errorMsg: 'no contact' },
    });
    return { sent: false, reason: 'no contact' };
  }

  // GDPR: skip se DNC
  if (contact.doNotCall) {
    await prisma.reminder.update({
      where: { id: reminderId },
      data: { status: 'CANCELLED', errorMsg: 'contact opt-out' },
    });
    return { sent: false, reason: 'do-not-call' };
  }

  const tmpl = TEMPLATES[reminder.template as ReminderTemplate];
  if (!tmpl) {
    await prisma.reminder.update({
      where: { id: reminderId },
      data: { status: 'FAILED', errorMsg: 'unknown template' },
    });
    return { sent: false, reason: 'unknown template' };
  }
  const amountFormatted = reminder.bill?.amountCents
    ? new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(
        reminder.bill.amountCents / 100,
      )
    : '—';
  const rendered = tmpl({
    firstName: contact.firstName,
    supplier: reminder.bill?.supplier ?? '—',
    amount: amountFormatted,
    dueDate: reminder.bill?.dueDate
      ? new Intl.DateTimeFormat('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(
          reminder.bill.dueDate,
        )
      : '—',
    savings: '—',
  });

  // Routing canale: usa email se contact.emailEnc presente, altrimenti SMS
  const tryEmail = reminder.channel === 'EMAIL' && contact.emailEnc;

  if (tryEmail && cfg.resendApiKey && cfg.resendFromEmail) {
    const resend = new Resend(cfg.resendApiKey);
    const email = decrypt(contact.emailEnc!);
    await resend.emails.send({
      from: cfg.resendFromEmail,
      to: email,
      subject: rendered.subject,
      text: rendered.textBody,
    });
    await prisma.reminder.update({
      where: { id: reminderId },
      data: { status: 'SENT', sentAt: new Date(), recipient: maskEmail(email) },
    });
    logger.info({ reminderId, channel: 'EMAIL', recipient: maskEmail(email) }, 'reminder sent');
    return { sent: true, channel: 'EMAIL' };
  }

  if (cfg.twilioAccountSid && cfg.twilioAuthToken && cfg.twilioPhoneNumber) {
    const phone = decrypt(contact.phoneEnc);
    const client = twilio(cfg.twilioAccountSid, cfg.twilioAuthToken);
    await client.messages.create({
      from: cfg.twilioPhoneNumber,
      to: phone,
      body: rendered.smsBody,
    });
    await prisma.reminder.update({
      where: { id: reminderId },
      data: { status: 'SENT', sentAt: new Date(), recipient: maskPhone(phone), channel: 'SMS' },
    });
    logger.info({ reminderId, channel: 'SMS', recipient: maskPhone(phone) }, 'reminder sent');
    return { sent: true, channel: 'SMS' };
  }

  await prisma.reminder.update({
    where: { id: reminderId },
    data: { status: 'FAILED', errorMsg: 'no channel configured' },
  });
  return { sent: false, reason: 'no channel configured' };
}
