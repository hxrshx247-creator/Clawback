import { z } from 'zod';
import { caseSchema } from './case';

/** A case as the database gives it back. */
export const savedCaseSchema = caseSchema.extend({
  /** Sent back with every save, so an old copy cannot replace a newer one. */
  revision: z.int().positive(),
  /** Letter text the user has not approved yet. */
  letterDraft: z.string().nullable(),
});

export type SavedCase = z.infer<typeof savedCaseSchema>;
