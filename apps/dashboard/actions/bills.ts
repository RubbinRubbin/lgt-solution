'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@lgt/shared/db';
import { saveBillPdf } from '@lgt/shared/storage';
import { auth } from '@/auth';
import { hasRole } from '@/lib/rbac';
import { enqueueBillParse } from '@/lib/queue';

export interface UploadBillResult {
  ok: boolean;
  billId?: string;
  message?: string;
}

export async function uploadBillAction(formData: FormData): Promise<UploadBillResult> {
  const session = await auth();
  if (!session?.user) return { ok: false, message: 'Non autenticato' };
  if (!hasRole(session.user.role, 'OPERATORE')) {
    return { ok: false, message: 'Permesso negato' };
  }

  const file = formData.get('file');
  const contactIdRaw = formData.get('contactId');
  const contactId = typeof contactIdRaw === 'string' && contactIdRaw.length > 0 ? contactIdRaw : null;

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: 'PDF mancante' };
  }
  if (!file.type.includes('pdf') && !file.name.toLowerCase().endsWith('.pdf')) {
    return { ok: false, message: 'File deve essere PDF' };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { ok: false, message: 'File troppo grande (max 10MB)' };
  }

  const buf = new Uint8Array(await file.arrayBuffer());

  const bill = await prisma.bill.create({
    data: {
      contactId,
      fileUrl: '', // valorizzato dopo
      status: 'UPLOADED',
    },
  });

  const path = await saveBillPdf(bill.id, buf);
  await prisma.bill.update({
    where: { id: bill.id },
    data: { fileUrl: path },
  });

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      action: 'bill.upload',
      entity: 'Bill',
      entityId: bill.id,
      payload: { fileSize: file.size, fileName: file.name },
    },
  });

  await enqueueBillParse({ billId: bill.id });

  revalidatePath('/dashboard/bills');
  return { ok: true, billId: bill.id };
}
