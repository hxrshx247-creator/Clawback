import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { findPack } from '@/packs';
import {
  claimFactsSchema,
  minorAmountSchema,
  proofRequestSchema,
  reportTotalsSchema,
  resultSchema,
  type ClaimFacts,
  type CountryPack,
  type Fact,
  type Rule,
  type RuleVersion,
} from '@/schemas';

const expectedSchema = z.strictObject({
  packId: z.string(),
  factsFrom: z.string(),
  deductions: z.array(
    z.strictObject({
      id: z.string(),
      result: resultSchema,
      payableMinor: minorAmountSchema.nullable(),
      validMinor: minorAmountSchema,
      questionableMinor: minorAmountSchema,
      needsProofMinor: minorAmountSchema,
      proofRequest: proofRequestSchema.nullable(),
    }),
  ),
  findings: z.array(
    z.strictObject({
      ruleId: z.string(),
      outcome: z.enum(['questionable', 'needs-proof', 'question-for-insurer']),
    }),
  ),
  totals: reportTotalsSchema.nullable(),
  supersededShown: z.array(z.strictObject({ deductionId: z.string(), ruleId: z.string() })),
  canDispute: z.boolean(),
});

export function readCaseFile(caseId: string, file: string): unknown {
  const url = new URL(`../../fixtures/cases/${caseId}/${file}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8'));
}

export function readFacts(caseId: string): ClaimFacts {
  return claimFactsSchema.parse(readCaseFile(caseId, 'facts'));
}

export function readExpected(caseId: string) {
  return expectedSchema.parse(readCaseFile(caseId, 'expected'));
}

export function known<T>(fact: Fact<T>): T {
  if (fact.value === null) throw new Error('This fact should have a value');
  return fact.value;
}

/** A fact as the user would leave it after confirming or typing it. */
export function answered<T>(value: T): Fact<T> & { value: T } {
  return { value, status: 'edited', source: null };
}

export const unknown = { value: null, status: 'unknown', source: null } as const;

const testApproval = { by: 'Test only', on: '2026-12-24', fingerprint: '0'.repeat(64) };

export function approved(version: RuleVersion): RuleVersion {
  return version.verification.verified ? { ...version, approval: testApproval } : version;
}

/**
 * A pack as it will be once every verified version is approved. The approvals exist in memory for
 * the test only. The real packs hold only approvals that a person gave.
 */
export function packAsApproved(id: string): CountryPack {
  const pack = structuredClone(findPack(id));
  if (!pack) throw new Error(`No pack ${id}`);
  pack.rules = pack.rules.map((rule) => ({ ...rule, versions: rule.versions.map(approved) }));
  return pack;
}

export function ruleIn(pack: CountryPack, id: string): Rule {
  const rule = pack.rules.find((item) => item.id === id);
  if (!rule) throw new Error(`No rule ${id}`);
  return rule;
}
