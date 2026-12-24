import { z } from 'zod';
import { factOf } from './fact';
import { isoDateSchema, itemCategorySchema, minorAmountSchema } from './primitives';

export const ratioTreatmentSchema = z.enum(['included', 'exempt', 'silent']);

/** How the policy treats each category when the room is above the limit. Room has its own rule. */
export const ratioTreatmentsSchema = z.strictObject({
  icu: factOf(ratioTreatmentSchema),
  surgeon: factOf(ratioTreatmentSchema),
  nursing: factOf(ratioTreatmentSchema),
  theatre: factOf(ratioTreatmentSchema),
  'medicines-consumables': factOf(ratioTreatmentSchema),
  'implants-devices': factOf(ratioTreatmentSchema),
  diagnostics: factOf(ratioTreatmentSchema),
  other: factOf(ratioTreatmentSchema),
});

/** A limit of its own for a category. Detected so it can be shown, never calculated. */
export const separateLimitSchema = z.strictObject({
  category: itemCategorySchema,
  description: z.string().min(1),
});

export const policyFactsSchema = z.strictObject({
  /** Start of the policy period the claim falls in: first start, or latest renewal. */
  periodStart: factOf(isoDateSchema),
  continuousCoverStart: factOf(isoDateSchema),
  coverHadGap: factOf(z.boolean()),
  roomLimitPerDayMinor: factOf(minorAmountSchema),
  ratioTreatments: ratioTreatmentsSchema,
  separateLimits: z.array(factOf(separateLimitSchema)),
});

export const billLineSchema = z.strictObject({
  description: z.string().min(1),
  /** More than one category means a mixed line. None means the category is not known. */
  categories: z.array(itemCategorySchema),
  billedMinor: minorAmountSchema,
  itemised: z.boolean(),
});

export const billFactsSchema = z.strictObject({
  totalMinor: factOf(minorAmountSchema),
  roomRatePerDayMinor: factOf(minorAmountSchema),
  roomDays: factOf(z.int().positive()),
  lines: z.array(z.strictObject({ id: z.string().min(1), fact: factOf(billLineSchema) })),
});

export const deductionReasonSchema = z.enum([
  'room-rent-ratio',
  'co-pay',
  'deductible',
  'non-payable-item',
  'sum-insured-limit',
  'other',
  'not-stated',
]);

export const deductionSchema = z.strictObject({
  billLineIds: z.array(z.string().min(1)).min(1),
  paidMinor: minorAmountSchema,
  deductedMinor: minorAmountSchema,
  reason: deductionReasonSchema,
  reasonText: z.string().nullable(),
  clauseCited: z.string().min(1).nullable(),
});

export const decisionTypeSchema = z.enum(['settled-in-part', 'rejected', 'documents-requested']);

export const rejectionReasonSchema = z.strictObject({
  kind: z.enum(['non-disclosure', 'missing-documents', 'exclusion', 'other']),
  text: z.string().min(1),
});

/** `unnamed`: the letter says papers are missing without saying which. */
export const documentKindSchema = z.enum([
  'bill',
  'discharge-summary',
  'test-report',
  'prescription',
  'user-held',
  'unnamed',
]);

export const claimDecisionSchema = z.strictObject({
  type: factOf(decisionTypeSchema),
  decisionDate: factOf(isoDateSchema),
  admissionDate: factOf(isoDateSchema),
  totalPaidMinor: factOf(minorAmountSchema),
  totalDeductedMinor: factOf(minorAmountSchema),
  deductions: z.array(z.strictObject({ id: z.string().min(1), fact: factOf(deductionSchema) })),
  rejectionReasons: z.array(factOf(rejectionReasonSchema)),
  missingDocuments: z.array(
    factOf(z.strictObject({ kind: documentKindSchema, name: z.string().min(1) })),
  ),
  /** Clauses cited anywhere in the letter, outside the deduction rows. */
  clausesCited: z.array(factOf(z.string().min(1))),
  mentionsAnnexure: factOf(z.boolean()),
  /** The user confirms that no annexure or other letter came with the decision. */
  noOtherLetter: factOf(z.boolean()),
  fraudAlleged: factOf(z.boolean()),
  committeeApprovalStated: factOf(z.boolean()),
});

function hasDuplicates(ids: string[]): boolean {
  return new Set(ids).size !== ids.length;
}

export const claimFactsSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    policy: policyFactsSchema,
    bill: billFactsSchema,
    decision: claimDecisionSchema,
  })
  .superRefine((facts, ctx) => {
    const lineIds = facts.bill.lines.map((line) => line.id);
    if (hasDuplicates(lineIds)) {
      ctx.addIssue({ code: 'custom', path: ['bill', 'lines'], message: 'Bill line ids repeat' });
    }
    const { deductions } = facts.decision;
    if (hasDuplicates(deductions.map((deduction) => deduction.id))) {
      ctx.addIssue({
        code: 'custom',
        path: ['decision', 'deductions'],
        message: 'Deduction ids repeat',
      });
    }
    const type = facts.decision.type.value;
    if (deductions.length > 0 && (type === 'rejected' || type === 'documents-requested')) {
      ctx.addIssue({
        code: 'custom',
        path: ['decision', 'deductions'],
        message: 'Only a settled claim can have deductions',
      });
    }
    const usedLineIds = deductions.flatMap((deduction) => deduction.fact.value?.billLineIds ?? []);
    if (usedLineIds.some((id) => !lineIds.includes(id))) {
      ctx.addIssue({
        code: 'custom',
        path: ['decision', 'deductions'],
        message: 'A deduction names a bill line that does not exist',
      });
    }
    if (hasDuplicates(usedLineIds)) {
      ctx.addIssue({
        code: 'custom',
        path: ['decision', 'deductions'],
        message: 'A bill line belongs to more than one deduction',
      });
    }
  });

export type RatioTreatment = z.infer<typeof ratioTreatmentSchema>;
export type PolicyFacts = z.infer<typeof policyFactsSchema>;
export type BillLine = z.infer<typeof billLineSchema>;
export type BillFacts = z.infer<typeof billFactsSchema>;
export type Deduction = z.infer<typeof deductionSchema>;
export type ClaimDecision = z.infer<typeof claimDecisionSchema>;
export type DocumentKind = z.infer<typeof documentKindSchema>;
export type ClaimFacts = z.infer<typeof claimFactsSchema>;
