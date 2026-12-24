import { z } from 'zod';

/** Whole number of minor units, such as paise. Floating-point money is forbidden. */
export const minorAmountSchema = z.int().nonnegative();

function isRealDate(text: string): boolean {
  const parsed = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === text;
}

/** Calendar date as YYYY-MM-DD, with no time or time zone. */
export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine(isRealDate, 'Not a real calendar date');

/** Rule and passport ids, such as IN-ROOM-RATIO-01. */
export const ruleIdSchema = z.string().regex(/^[A-Z]{2}(-[A-Z0-9]+)+-\d{2}$/);

export const itemCategorySchema = z.enum([
  'room',
  'icu',
  'surgeon',
  'nursing',
  'theatre',
  'medicines-consumables',
  'implants-devices',
  'diagnostics',
  'other',
]);

export type MinorAmount = z.infer<typeof minorAmountSchema>;
export type IsoDate = z.infer<typeof isoDateSchema>;
export type ItemCategory = z.infer<typeof itemCategorySchema>;
