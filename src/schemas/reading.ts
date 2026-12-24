import { z } from 'zod';
import { claimFactsSchema } from './claim-facts';
import { sourceDocumentSchema } from './fact';

export const readingWarningSchema = z.strictObject({
  code: z.enum([
    /** The quote is not on the page it was said to come from. */
    'quote-not-found',
    /** The quote is real but does not contain the amount, date or number read from it. */
    'value-not-in-quote',
    /** The document says two different things. */
    'conflict',
    /** The value could not be used, such as a date that does not exist. */
    'not-usable',
  ]),
  /** The fact this is about, such as `bill.totalMinor`. */
  path: z.string().min(1),
  /** The passages that disagree. Empty unless they were found in the document. */
  passages: z.array(
    z.strictObject({
      document: sourceDocumentSchema,
      page: z.int().positive(),
      quote: z.string().min(1),
    }),
  ),
});

export const readingSchema = z.strictObject({
  /** `saved` readings are stored in the repository and must be labelled wherever they appear. */
  origin: z.enum(['live', 'saved', 'manual']),
  readerVersion: z.string().nullable(),
  facts: claimFactsSchema,
  warnings: z.array(readingWarningSchema),
});

export type ReadingWarning = z.infer<typeof readingWarningSchema>;
export type Reading = z.infer<typeof readingSchema>;
