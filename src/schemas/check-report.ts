import { z } from 'zod';
import { factSourceSchema } from './fact';
import { minorAmountSchema, ruleIdSchema } from './primitives';
import { ruleStatusSchema } from './rule';

export const resultSchema = z.enum(['valid', 'questionable', 'needs-proof']);

/** The one document or detail to provide next. */
export const proofRequestSchema = z.enum([
  'deduction-reason',
  'itemised-bill',
  'separate-limit-terms',
  'full-policy-wording',
  'room-details',
  'cover-start-date',
  'cover-history',
  'fraud-evidence',
  'annexure',
  'missing-document-names',
  'user-held-documents',
  'decision-type',
  'decision-date',
  'admission-date',
  'earlier-rule',
]);

export const calculationStepSchema = z.strictObject({
  text: z.string().min(1),
  amountMinor: minorAmountSchema.nullable(),
});

/** How a rule was treated for this claim, so an unused rule can still be shown. */
export const ruleUseSchema = z.strictObject({
  ruleId: ruleIdSchema,
  ruleVersion: z.int().positive(),
  status: ruleStatusSchema,
  used: z.boolean(),
});

export const deductionResultSchema = z
  .strictObject({
    deductionId: z.string().min(1),
    result: resultSchema,
    billedMinor: minorAmountSchema,
    paidMinor: minorAmountSchema,
    deductedMinor: minorAmountSchema,
    /** Null when it could not be calculated. */
    payableMinor: minorAmountSchema.nullable(),
    validMinor: minorAmountSchema,
    questionableMinor: minorAmountSchema,
    needsProofMinor: minorAmountSchema,
    explanation: z.string().min(1),
    proofRequest: proofRequestSchema.nullable(),
    /** Every policy clause the result rests on, in the order the bill lines used them. */
    clauses: z.array(factSourceSchema),
    rules: z.array(ruleUseSchema),
    steps: z.array(calculationStepSchema).min(1),
  })
  .refine(
    (r) => r.validMinor + r.questionableMinor + r.needsProofMinor === r.deductedMinor,
    'Valid, questionable and needs-proof amounts must add up to the amount deducted',
  );

/** Whole-claim issue. It never carries an amount and is never called a breach. */
export const claimFindingSchema = z.strictObject({
  ruleId: ruleIdSchema,
  ruleVersion: z.int().positive(),
  /** The rule's status on the claim's own date. */
  status: ruleStatusSchema,
  check: z.enum(['missing-documents', 'non-disclosure', 'no-policy-clause', 'committee-approval']),
  outcome: z.enum(['questionable', 'needs-proof', 'question-for-insurer']),
  explanation: z.string().min(1),
  proofRequest: proofRequestSchema.nullable(),
});

export const reportTotalsSchema = z.strictObject({
  /** Null when the user does not know it. */
  billedMinor: minorAmountSchema.nullable(),
  paidMinor: minorAmountSchema.nullable(),
  deductedMinor: minorAmountSchema,
  validMinor: minorAmountSchema,
  questionableMinor: minorAmountSchema,
  needsProofMinor: minorAmountSchema,
});

export const checkReportSchema = z.strictObject({
  engineVersion: z.string().min(1),
  packId: z.string().min(1),
  packVersion: z.string().min(1),
  deductions: z.array(deductionResultSchema),
  findings: z.array(claimFindingSchema),
  /** Null when nothing was settled, so no amount is calculated. */
  totals: reportTotalsSchema.nullable(),
  /** True only when a deduction or a finding is questionable. */
  canDispute: z.boolean(),
});

export type RuleUse = z.infer<typeof ruleUseSchema>;
export type Result = z.infer<typeof resultSchema>;
export type ProofRequest = z.infer<typeof proofRequestSchema>;
export type CalculationStep = z.infer<typeof calculationStepSchema>;
export type DeductionResult = z.infer<typeof deductionResultSchema>;
export type ClaimFinding = z.infer<typeof claimFindingSchema>;
export type CheckReport = z.infer<typeof checkReportSchema>;
