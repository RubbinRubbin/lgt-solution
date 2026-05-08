import { z } from 'zod';

export const ListTypeEnum = z.enum(['REFERRAL', 'RIATTIVAZIONE', 'WIN_BACK']);
export type ListType = z.infer<typeof ListTypeEnum>;

// Numero italiano: accetta E.164 (+39…) o formati IT comuni; normalizziamo dopo
export const phoneRegex = /^(?:\+?39)?\s?[0-9\s.\-/()]{6,}$/;

export const contactCsvRowSchema = z.object({
  firstName: z.string().min(1).max(120),
  lastName: z.string().max(120).optional().or(z.literal('')),
  phone: z.string().regex(phoneRegex, 'Numero non valido'),
  email: z.string().email().optional().or(z.literal('')),
  taxCode: z
    .string()
    .regex(/^[A-Z0-9]{11,16}$/i)
    .optional()
    .or(z.literal('')),
  referrerName: z.string().max(120).optional().or(z.literal('')),
});
export type ContactCsvRow = z.infer<typeof contactCsvRowSchema>;

export const contactListUploadSchema = z.object({
  name: z.string().min(1).max(160),
  type: ListTypeEnum,
  description: z.string().max(500).optional(),
});
