import { z } from 'zod';
import { ruleSchema } from './rule';

export const complaintStepSchema = z.strictObject({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  link: z.url({ protocol: /^https$/ }).nullable(),
});

/** The only values a letter may insert. All come from the facts, the report or the user. */
export const letterPlaceholders = [
  'userName',
  'policyNumber',
  'claimNumber',
  'decisionDate',
  'disputedTotal',
  'itemDescriptions',
  'billedAmount',
  'paidAmount',
  'payableAmount',
  'disputedAmount',
  'clause',
  'clauseQuote',
  'ruleCitation',
] as const;

const templateTextSchema = z
  .string()
  .min(1)
  .superRefine((text, ctx) => {
    const known: readonly string[] = letterPlaceholders;
    for (const [, name] of text.matchAll(/\{\{(.*?)\}\}/g)) {
      if (name === undefined || !known.includes(name)) {
        ctx.addIssue({ code: 'custom', message: `Unknown placeholder ${String(name)}` });
      }
    }
  });

export const letterTemplateSchema = z.strictObject({
  subject: templateTextSchema,
  opening: templateTextSchema,
  /** Used for a deduction that conflicts with the policy's own wording. */
  policyDeduction: templateTextSchema,
  /** Used when the user typed the policy facts, so there is no clause to quote. */
  plainDeduction: templateTextSchema,
  /** Used for a deduction that conflicts with a verified rule in force. */
  ruleDeduction: templateTextSchema,
  findings: z.partialRecord(
    z.enum(['missing-documents', 'non-disclosure', 'no-policy-clause']),
    templateTextSchema,
  ),
  committeeQuestion: templateTextSchema.nullable(),
  request: templateTextSchema,
  closing: templateTextSchema,
  disclaimer: templateTextSchema,
});

export const countryPackSchema = z
  .strictObject({
    id: z.string().regex(/^[a-z]+(-[a-z]+)*$/),
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    name: z.string().min(1),
    country: z.string().regex(/^[A-Z]{2}$/),
    /** True when the country, its rules and its links are invented for the demo. */
    fictional: z.boolean(),
    currency: z.strictObject({
      code: z.string().regex(/^[A-Z]{3}$/),
      symbol: z.string().min(1),
      minorDigits: z.int().min(0).max(3),
      /** `indian` groups as 1,20,000 and `thousands` as 120,000. */
      grouping: z.enum(['indian', 'thousands']),
    }),
    rules: z.array(ruleSchema).min(1),
    complaintSteps: z.array(complaintStepSchema).min(1),
    escalationAuthority: z.string().min(1),
    letter: letterTemplateSchema,
  })
  .superRefine((pack, ctx) => {
    const ids = pack.rules.map((rule) => rule.id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', path: ['rules'], message: 'Rule ids repeat' });
    }
    if (pack.rules.some((rule) => rule.country !== pack.country)) {
      ctx.addIssue({ code: 'custom', path: ['rules'], message: 'Rule country differs' });
    }
  });

export type LetterTemplate = z.infer<typeof letterTemplateSchema>;
export type CountryPack = z.infer<typeof countryPackSchema>;
