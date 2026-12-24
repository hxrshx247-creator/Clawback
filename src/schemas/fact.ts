import { z } from 'zod';

export const sourceDocumentSchema = z.enum(['policy', 'bill', 'insurer-letter']);

export const factSourceSchema = z.strictObject({
  document: sourceDocumentSchema,
  page: z.int().positive(),
  quote: z.string().min(1),
  /** Clause number as printed, when the quote comes from a numbered clause. */
  clause: z.string().min(1).nullable(),
});

/**
 * `missing`: nobody has supplied a value yet, so the user must be asked.
 * `unknown`: the user was asked and answered "I don't know". It leads to needs proof.
 */
export const factStatusSchema = z.enum(['extracted', 'confirmed', 'edited', 'missing', 'unknown']);

/** Wraps a value with its status and the place it was read from. */
export function factOf<T extends z.ZodType>(value: T) {
  return z
    .strictObject({
      value: value.nullable(),
      status: factStatusSchema,
      source: factSourceSchema.nullable(),
    })
    .superRefine((parsed, ctx) => {
      // The generic hides the field types from the compiler, so state the two used here.
      const fact = parsed as unknown as {
        value: unknown;
        status: z.infer<typeof factStatusSchema>;
      };
      const hasNoValue = fact.status === 'missing' || fact.status === 'unknown';
      if (hasNoValue !== (fact.value === null)) {
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message: `A fact marked ${fact.status} must ${hasNoValue ? 'not ' : ''}have a value`,
        });
      }
    });
}

export type SourceDocument = z.infer<typeof sourceDocumentSchema>;
export type FactSource = z.infer<typeof factSourceSchema>;
export type FactStatus = z.infer<typeof factStatusSchema>;
export interface Fact<T> {
  value: T | null;
  status: FactStatus;
  source: FactSource | null;
}
