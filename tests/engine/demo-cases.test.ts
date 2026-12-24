import { describe, expect, it } from 'vitest';
import { checkClaim } from '@/engine';
import { findPack } from '@/packs';
import { checkReportSchema, type CheckReport } from '@/schemas';
import { packAsApproved, readExpected, readFacts } from '../support/demo-cases';

const caseIds = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'];

function reportFor(caseId: string): CheckReport {
  const { factsFrom, packId } = readExpected(caseId);
  const outcome = checkClaim(readFacts(factsFrom), packAsApproved(packId));
  if (!outcome.ok) throw new Error(outcome.code);
  return outcome.report;
}

describe.each(caseIds)('P1 hand-worked case %s', (caseId) => {
  const report = reportFor(caseId);

  it('matches the hand-worked answer exactly', () => {
    const { packId, factsFrom, ...expected } = readExpected(caseId);
    expect(factsFrom).toBeTruthy();
    expect(report.packId).toBe(packId);
    expect({
      deductions: report.deductions.map((item) => ({
        id: item.deductionId,
        result: item.result,
        payableMinor: item.payableMinor,
        validMinor: item.validMinor,
        questionableMinor: item.questionableMinor,
        needsProofMinor: item.needsProofMinor,
        proofRequest: item.proofRequest,
      })),
      findings: report.findings.map(({ ruleId, outcome }) => ({ ruleId, outcome })),
      totals: report.totals,
      supersededShown: report.deductions.flatMap((item) =>
        item.rules
          .filter((rule) => rule.status === 'superseded')
          .map(({ ruleId }) => ({ deductionId: item.deductionId, ruleId })),
      ),
      canDispute: report.canDispute,
    }).toEqual(expected);
  });

  it('is a valid report, uses only active rules, and repeats exactly (NFR-1)', () => {
    expect(checkReportSchema.parse(report)).toEqual(report);
    for (const rule of report.deductions.flatMap((item) => item.rules)) {
      if (rule.used) expect(['in-force', 'policy-wording-only']).toContain(rule.status);
    }
    expect(reportFor(caseId)).toEqual(report);
  });
});

describe('approval and speed', () => {
  it('F13.1 gives no result from the real packs while their rules are unapproved', () => {
    const pack = structuredClone(findPack('india'));
    if (!pack) throw new Error('No pack');
    for (const version of pack.rules.flatMap((rule) => rule.versions)) version.approval = null;
    for (const caseId of ['d1', 'd6']) {
      const outcome = checkClaim(readFacts(caseId), pack);
      if (!outcome.ok) throw new Error(outcome.code);
      expect(outcome.report.canDispute).toBe(false);
      expect(outcome.report.findings).toEqual([]);
      expect(outcome.report.deductions.every((item) => item.result === 'needs-proof')).toBe(true);
    }
  });

  it('NFR-2 finishes a check well within one second', () => {
    const facts = readFacts('d1');
    const pack = packAsApproved('india');
    const start = performance.now();
    for (let run = 0; run < 20; run += 1) checkClaim(facts, pack);
    expect((performance.now() - start) / 20).toBeLessThan(1000);
  });
});
