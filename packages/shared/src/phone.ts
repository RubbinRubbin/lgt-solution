import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';

export const DEFAULT_REGION: CountryCode = 'IT';

export interface NormalizedPhone {
  /** E.164 (+39...) */
  e164: string;
  /** Cifre nazionali senza prefisso (per display) */
  national: string;
  /** Country code (IT/CH/SM/...) */
  country: CountryCode;
  /** true se è mobile (richiesto per SMS, alcuni transfer) */
  isMobile: boolean;
}

export class InvalidPhoneError extends Error {
  constructor(input: string) {
    super(`Phone number not valid: ${input}`);
  }
}

/**
 * Normalizza un numero italiano (o E.164) in formato E.164.
 * Gestisce input come "333 1234567", "+393331234567", "0039 333 1234567",
 * "+39-333-1234-567", ecc.
 */
export function normalizePhone(raw: string, region: CountryCode = DEFAULT_REGION): NormalizedPhone {
  const cleaned = raw.replace(/[^\d+]/g, '');
  const parsed = parsePhoneNumberFromString(cleaned, region);
  if (!parsed || !parsed.isValid()) {
    throw new InvalidPhoneError(raw);
  }
  return {
    e164: parsed.number,
    national: parsed.nationalNumber,
    country: parsed.country ?? region,
    isMobile: parsed.getType() === 'MOBILE' || parsed.getType() === 'FIXED_LINE_OR_MOBILE',
  };
}

/** Returns null instead of throwing — utile per filtraggio CSV. */
export function tryNormalizePhone(
  raw: string,
  region: CountryCode = DEFAULT_REGION,
): NormalizedPhone | null {
  try {
    return normalizePhone(raw, region);
  } catch {
    return null;
  }
}

/** True se numero italiano (per lista DNC italiana, orario chiamate, ecc.) */
export function isItalian(e164: string): boolean {
  return e164.startsWith('+39');
}
