import { z } from 'zod';
import {
  decisionTypeSchema,
  deductionReasonSchema,
  documentKindSchema,
  itemCategorySchema,
  rejectionReasonSchema,
} from '@/schemas';

/**
 * What the model may return. Every value carries a page and a quote, and there is no place for a
 * result, an opinion or advice. A list holds one entry per different statement in the document, so
 * code can see when a document contradicts itself.
 */
const place = { page: z.int(), quote: z.string(), clause: z.string() };
const statements = <T extends z.ZodType>(value: T) => z.array(z.object({ value, ...place }));
const evidence = z.array(z.object(place));

const treatment = statements(z.enum(['included', 'exempt']));

export const modelOutputSchema = z.object({
  policy: z.object({
    periodStart: statements(z.string()),
    continuousCoverStart: statements(z.string()),
    coverHadGap: statements(z.boolean()),
    roomLimitPerDay: statements(z.string()),
    ratioTreatments: z.object({
      icu: treatment,
      surgeon: treatment,
      nursing: treatment,
      theatre: treatment,
      'medicines-consumables': treatment,
      'implants-devices': treatment,
      diagnostics: treatment,
      other: treatment,
    }),
    separateLimits: z.array(
      z.object({ category: itemCategorySchema, description: z.string(), ...place }),
    ),
  }),
  bill: z.object({
    total: statements(z.string()),
    roomRatePerDay: statements(z.string()),
    roomDays: statements(z.int()),
    lines: z.array(
      z.object({
        description: z.string(),
        categories: z.array(itemCategorySchema),
        billed: z.string(),
        itemised: z.boolean(),
        ...place,
      }),
    ),
  }),
  decision: z.object({
    type: statements(decisionTypeSchema),
    decisionDate: statements(z.string()),
    admissionDate: statements(z.string()),
    totalPaid: statements(z.string()),
    totalDeducted: statements(z.string()),
    deductions: z.array(
      z.object({
        /** Position in `bill.lines`, counting from 1. */
        billLines: z.array(z.int()),
        paid: z.string(),
        deducted: z.string(),
        reason: deductionReasonSchema,
        reasonText: z.string(),
        clauseCited: z.string(),
        ...place,
      }),
    ),
    rejectionReasons: z.array(
      z.object({ kind: rejectionReasonSchema.shape.kind, text: z.string(), ...place }),
    ),
    missingDocuments: z.array(z.object({ kind: documentKindSchema, name: z.string(), ...place })),
    clausesCited: statements(z.string()),
    mentionsAnnexure: evidence,
    fraudAlleged: evidence,
    committeeApprovalStated: evidence,
  }),
});

export type ModelOutput = z.infer<typeof modelOutputSchema>;
export type Place = z.infer<z.ZodObject<typeof place>>;
