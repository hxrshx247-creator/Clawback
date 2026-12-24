import { z } from 'zod';

const oneLine = z
  .string()
  .trim()
  .max(100)
  .regex(/^[^\r\n]*$/);

/** The only things the user adds to a letter. Any of them may be blank. */
export const letterDetailsSchema = z.strictObject({
  userName: oneLine,
  policyNumber: oneLine,
  claimNumber: oneLine,
});

export const letterSchema = z.strictObject({ text: z.string().min(1) });

export type LetterDetails = z.infer<typeof letterDetailsSchema>;
export type Letter = z.infer<typeof letterSchema>;
