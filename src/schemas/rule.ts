import { z } from 'zod';
import { documentKindSchema } from './claim-facts';
import { isoDateSchema, itemCategorySchema, minorAmountSchema, ruleIdSchema } from './primitives';

const durationSchema = z.strictObject({
  amount: z.int().positive(),
  unit: z.enum(['days', 'months']),
});

/** The fixed set of checks the engine knows. A pack configures these and cannot add one. */
export const checkConfigSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('room-rent-ratio'),
    /** Differences up to this amount count as rounding. */
    toleranceMinor: minorAmountSchema,
  }),
  z.strictObject({
    type: z.literal('ratio-ban'),
    bannedCategories: z.array(itemCategorySchema.exclude(['room'])).min(1),
  }),
  z.strictObject({
    type: z.literal('missing-documents'),
    hospitalHeld: z.array(documentKindSchema.exclude(['user-held', 'unnamed'])).min(1),
  }),
  z.strictObject({ type: z.literal('non-disclosure'), coverMonths: z.int().positive() }),
  z.strictObject({ type: z.literal('no-policy-clause') }),
  z.strictObject({ type: z.literal('committee-approval') }),
  z.strictObject({ type: z.literal('insurer-reply-target'), after: durationSchema }),
  z.strictObject({
    type: z.literal('escalation-window'),
    opensAfter: durationSchema,
    /** Counted from the opening date, not from sending. */
    closesAfter: durationSchema,
  }),
  z.strictObject({ type: z.literal('escalation-cap'), maximumAmountMinor: minorAmountSchema }),
]);

export const triggerDateSchema = z.enum([
  'policy-period-start',
  'admission',
  'insurer-decision',
  'complaint-sent',
]);

export const verificationSchema = z.strictObject({
  verified: z.boolean(),
  by: z.string().min(1),
  checkedOn: isoDateSchema,
  /** What was checked, and what is still open. Shown to the user. */
  note: z.string().min(1),
});

/** A person's approval of one exact text. The fingerprint stops matching if the text changes. */
export const approvalSchema = z.strictObject({
  by: z.string().min(1),
  on: isoDateSchema,
  fingerprint: z.string().regex(/^[0-9a-f]{64}$/),
});

const commonFields = {
  version: z.int().positive(),
  title: z.string().min(1),
  triggerDate: triggerDateSchema,
  changeNote: z.string().min(1),
  verification: verificationSchema,
  approval: approvalSchema.nullable(),
};

/** A published rule. Active from startDate, and inactive from endDate onwards. */
const publishedVersionSchema = z.strictObject({
  ...commonFields,
  change: z.enum(['introduced', 'updated', 'removed']),
  sourceType: z.enum(['official', 'copy']),
  sourceUrl: z.url({ protocol: /^https$/ }),
  citation: z.string().min(1),
  startDate: isoDateSchema,
  endDate: isoDateSchema.nullable(),
  /** The outside rule that took this one's place, when it is known. */
  replacedBy: z.string().min(1).nullable(),
  /** Null only for a removal, which leaves nothing to check from its start date. */
  check: checkConfigSchema.nullable(),
});

/** The user's own policy. Its source is the confirmed clause, and it runs with the policy. */
const policyWordingVersionSchema = z.strictObject({
  ...commonFields,
  change: z.enum(['introduced', 'updated']),
  sourceType: z.literal('policy-wording'),
  check: checkConfigSchema,
});

export const ruleVersionSchema = z
  .discriminatedUnion('sourceType', [publishedVersionSchema, policyWordingVersionSchema])
  .superRefine((version, ctx) => {
    const fail = (path: string, message: string) => {
      ctx.addIssue({ code: 'custom', path: [path], message });
    };
    if (version.sourceType === 'copy' && version.verification.verified) {
      fail('verification', 'A rule read only from an unofficial copy cannot be verified');
    }
    if (version.approval !== null && !version.verification.verified) {
      fail('approval', 'An unverified rule cannot be approved');
    }
    if (version.sourceType === 'policy-wording') return;
    if ((version.change === 'removed') !== (version.check === null)) {
      fail('check', 'A removal has no check, and every other version has one');
    }
    if (version.endDate !== null && version.endDate <= version.startDate) {
      fail('endDate', 'The end date must follow the start date');
    }
    if (version.replacedBy !== null && version.endDate === null) {
      fail('endDate', 'A replaced rule needs an end date');
    }
  });

/** One rule with every version it has had, oldest first. Versions are added, never edited. */
export const ruleSchema = z
  .strictObject({
    id: ruleIdSchema,
    country: z.string().regex(/^[A-Z]{2}$/),
    versions: z.array(ruleVersionSchema).min(1),
  })
  .superRefine((rule, ctx) => {
    if (rule.versions.some((version, index) => version.version !== index + 1)) {
      ctx.addIssue({
        code: 'custom',
        path: ['versions'],
        message: 'Versions must run 1, 2, 3 with no gap',
      });
    }
    if (rule.versions.some((v, index) => (v.change === 'introduced') !== (index === 0))) {
      ctx.addIssue({
        code: 'custom',
        path: ['versions'],
        message: 'Only the first version introduces a rule',
      });
    }
  });

export const ruleStatusSchema = z.enum([
  'in-force',
  'superseded',
  'removed',
  'not-yet-in-force',
  'awaiting-approval',
  'policy-wording-only',
  'date-unknown',
]);

export type Duration = z.infer<typeof durationSchema>;
export type CheckConfig = z.infer<typeof checkConfigSchema>;
export type TriggerDate = z.infer<typeof triggerDateSchema>;
export type RuleVersion = z.infer<typeof ruleVersionSchema>;
export type Rule = z.infer<typeof ruleSchema>;
export type RuleStatus = z.infer<typeof ruleStatusSchema>;
