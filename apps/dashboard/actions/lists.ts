'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@lgt/shared/db';
import { encrypt, piiHash } from '@lgt/shared/encryption';
import { parseCsvText } from '@lgt/shared/csv-parser';
import { contactListUploadSchema } from '@lgt/shared/schemas';
import { auth } from '@/auth';
import { hasRole } from '@/lib/rbac';
import { enqueueBatchDial } from '@/lib/queue';

export interface UploadResult {
  ok: boolean;
  listId?: string;
  imported?: number;
  skipped?: number;
  errors?: { row: number; reason: string }[];
  message?: string;
}

export async function uploadListAction(formData: FormData): Promise<UploadResult> {
  const session = await auth();
  if (!session?.user) return { ok: false, message: 'Non autenticato' };
  if (!hasRole(session.user.role, 'OPERATORE')) {
    return { ok: false, message: 'Permesso negato' };
  }

  const meta = contactListUploadSchema.safeParse({
    name: formData.get('name'),
    type: formData.get('type'),
    description: formData.get('description') ?? undefined,
  });
  if (!meta.success) {
    return { ok: false, message: meta.error.errors[0]?.message ?? 'Dati lista invalidi' };
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: 'CSV mancante' };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { ok: false, message: 'File troppo grande (max 5MB)' };
  }

  const text = await file.text();
  const parsed = parseCsvText(text);

  if (parsed.ok.length === 0) {
    return {
      ok: false,
      message: 'Nessun contatto valido nel CSV',
      errors: parsed.errors.map((e) => ({ row: e.row, reason: e.reason })),
    };
  }

  // Crea la lista + contatti in una transazione, deduplicando per phoneHash dentro la stessa lista.
  const result = await prisma.$transaction(async (tx) => {
    const list = await tx.contactList.create({
      data: {
        name: meta.data.name,
        type: meta.data.type,
        description: meta.data.description,
        uploaderId: session.user.id,
      },
    });

    const seenHashes = new Set<string>();
    let imported = 0;
    let skipped = 0;
    for (const row of parsed.ok) {
      const phoneHash = piiHash(row.phoneE164);
      if (seenHashes.has(phoneHash)) {
        skipped++;
        continue;
      }
      seenHashes.add(phoneHash);

      await tx.contact.create({
        data: {
          listId: list.id,
          firstName: row.firstName,
          lastName: row.lastName || null,
          phoneEnc: encrypt(row.phoneE164),
          phoneHash,
          emailEnc: row.email ? encrypt(row.email) : null,
          emailHash: row.email ? piiHash(row.email) : null,
          taxCodeEnc: row.taxCode ? encrypt(row.taxCode) : null,
          referrerName: row.referrerName || null,
        },
      });
      imported++;
    }

    await tx.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'list.upload',
        entity: 'ContactList',
        entityId: list.id,
        payload: { imported, skipped, totalRows: parsed.totalRows, errors: parsed.errors.length },
      },
    });

    return { listId: list.id, imported, skipped };
  });

  revalidatePath('/dashboard/lists');

  return {
    ok: true,
    listId: result.listId,
    imported: result.imported,
    skipped: result.skipped,
    errors: parsed.errors.slice(0, 50).map((e) => ({ row: e.row, reason: e.reason })),
  };
}

export async function dispatchListAction(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user) throw new Error('Non autenticato');
  if (!hasRole(session.user.role, 'ADMIN')) throw new Error('Solo admin può lanciare campagne');

  const listId = String(formData.get('listId') ?? '');
  const callsPerMinute = Number(formData.get('callsPerMinute') ?? 30);
  if (!listId) throw new Error('listId mancante');

  const list = await prisma.contactList.findUnique({ where: { id: listId } });
  if (!list) throw new Error('Lista non trovata');

  const jobId = await enqueueBatchDial({
    listId: list.id,
    scriptType: list.type,
    callsPerMinute,
  });

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      action: 'list.dispatch',
      entity: 'ContactList',
      entityId: list.id,
      payload: { jobId, callsPerMinute },
    },
  });

  redirect(`/dashboard/lists/${list.id}`);
}
