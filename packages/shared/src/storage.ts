import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

/**
 * Storage astratto file PDF bollette.
 *
 * In dev: filesystem locale (default ./uploads/bills).
 * In prod (Railway): volume mount /data/bills (configurato via BILL_STORAGE_DIR).
 *
 * In futuro: swap a S3-compatible se serve scale.
 */
const DEFAULT_DIR = './uploads/bills';

function getDir(): string {
  return resolve(process.env.BILL_STORAGE_DIR ?? DEFAULT_DIR);
}

/** Path filesystem dove il PDF viene salvato (relativo a CWD o assoluto). */
export function billPath(billId: string): string {
  return join(getDir(), `${billId}.pdf`);
}

export async function saveBillPdf(billId: string, data: Uint8Array): Promise<string> {
  const path = billPath(billId);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, data);
  return path;
}

export async function readBillPdf(billId: string): Promise<Buffer> {
  return readFile(billPath(billId));
}
