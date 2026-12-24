import { describe, expect, it } from 'vitest';
import { checkClaim } from '@/engine';
import type { CheckConfig, ClaimFacts, DocumentKind } from '@/schemas';
import { answered, packAsApproved, readFacts, unknown } from '../support/demo-cases';

type Edit = (facts: ClaimFacts) => void;

/** D6 is a full rejection for non-disclosure. Each test changes one thing about it. */
function findings(edit: Edit, caseId = 'd6') {
  const facts = readFacts(caseId);
  edit(facts);
  const outcome = checkClaim(facts, packAsApproved('india'));
  if (!outcome.ok) throw new Error(JSON.stringify(outcome));
  return outcome.report;
}

function outcomeOf(check: CheckConfig['type'], edit: Edit, caseId?: string) {
  const found = findings(edit, caseId).findings.find((item) => item.check === check);
  return found ? [found.outcome, found.proofRequest] : null;
}

const reject =
  (
    kind: 'non-disclosure' | 'missing-documents' | 'exclusion',
    ...documents: DocumentKind[]
  ): Edit =>
  ({ decision }) => {
    decision.rejectionReasons = [answered({ kind, text: 'Reason' })];
    decision.missingDocuments = documents.map((item) => answered({ kind: item, name: item }));
  };

describe('F5 missing documents, para 17(c)', () => {
  const outcome = (edit: Edit, caseId?: string) => outcomeOf('missing-documents', edit, caseId);

  it('is questionable when the hospital holds every missing paper', () => {
    const edit = reject(
      'missing-documents',
      'bill',
      'discharge-summary',
      'test-report',
      'prescription',
    );
    expect(outcome(edit)).toEqual(['questionable', null]);
  });

  it('F5.3 never says such rejections are banned', () => {
    const report = findings(reject('missing-documents', 'bill'));
    const text = report.findings.map((item) => item.explanation).join(' ');
    expect(text).not.toMatch(/\bban|prohibit|illegal|breach|not allowed|cannot be rejected/i);
  });

  it('needs proof when the user holds a paper, or the letter does not name one', () => {
    expect(outcome(reject('missing-documents', 'bill', 'user-held'))).toEqual([
      'needs-proof',
      'user-held-documents',
    ]);
    for (const edit of [
      reject('missing-documents', 'bill', 'unnamed'),
      reject('missing-documents'),
    ]) {
      expect(outcome(edit)).toEqual(['needs-proof', 'missing-document-names']);
    }
    const unknownPaper: Edit = ({ decision }) => decision.missingDocuments.push(unknown);
    expect(outcome(unknownPaper)).toEqual(['needs-proof', 'missing-document-names']);
  });

  it('has no finding when the insurer only asked for documents', () => {
    const asked: Edit = (facts) => {
      reject('missing-documents', 'bill')(facts);
      facts.decision.type = answered('documents-requested');
      facts.decision.rejectionReasons = [];
    };
    const report = findings(asked);
    expect(report).toMatchObject({ findings: [], totals: null, canDispute: false });
  });

  it('needs proof when it is not known whether the claim was rejected', () => {
    const edit: Edit = (facts) => {
      reject('missing-documents', 'bill')(facts);
      facts.decision.type = unknown;
      facts.decision.totalDeductedMinor = unknown;
    };
    expect(outcome(edit)).toEqual(['needs-proof', 'decision-type']);
  });
});

describe('F5 non-disclosure, para 13', () => {
  const outcome = (edit: Edit) => outcomeOf('non-disclosure', edit);
  const dates =
    (coverStart: string, admission: string, decision: string): Edit =>
    (facts) => {
      facts.policy.continuousCoverStart = answered(coverStart);
      facts.decision.admissionDate = answered(admission);
      facts.decision.decisionDate = answered(decision);
    };

  it('F5.2 passes at exactly 60 months and not one day earlier', () => {
    expect(outcome(dates('2021-08-03', '2026-08-03', '2026-09-15'))).toEqual([
      'questionable',
      null,
    ]);
    expect(outcome(dates('2021-08-04', '2026-08-03', '2026-08-03'))).toBeNull();
  });

  it('needs proof when only one of the two dates passes 60 months', () => {
    expect(outcome(dates('2021-08-04', '2026-08-03', '2026-09-15'))).toEqual([
      'needs-proof',
      'cover-history',
    ]);
  });

  it('needs proof when a cover date is unknown, cover had a gap, or fraud is alleged', () => {
    const cases: [Edit, string][] = [
      [(facts) => (facts.policy.continuousCoverStart = unknown), 'cover-start-date'],
      [(facts) => (facts.policy.coverHadGap = answered(true)), 'cover-history'],
      [(facts) => (facts.policy.coverHadGap = unknown), 'cover-history'],
      [(facts) => (facts.decision.fraudAlleged = answered(true)), 'fraud-evidence'],
      [(facts) => (facts.decision.fraudAlleged = unknown), 'fraud-evidence'],
      [(facts) => (facts.decision.admissionDate = unknown), 'admission-date'],
      [(facts) => (facts.decision.decisionDate = unknown), 'decision-date'],
    ];
    for (const [edit, request] of cases) expect(outcome(edit)).toEqual(['needs-proof', request]);
  });

  it('has no finding when the reason is an exclusion', () => {
    expect(outcome(reject('exclusion'))).toBeNull();
  });
});

describe('F5 no policy clause, para 17(b)', () => {
  const outcome = (edit: Edit, caseId?: string) => outcomeOf('no-policy-clause', edit, caseId);
  const uncited: Edit = ({ decision }) => {
    for (const { fact } of decision.deductions) if (fact.value) fact.value.clauseCited = null;
    decision.noOtherLetter = answered(true);
  };

  it('is questionable for a rejection or a cut with no clause and no other letter', () => {
    expect(outcome(() => undefined)).toEqual(['questionable', null]);
    expect(outcome(uncited, 'd1')).toEqual(['questionable', null]);
  });

  it('needs proof when an annexure or another letter may hold the clause', () => {
    const edits: Edit[] = [
      ({ decision }) => (decision.mentionsAnnexure = answered(true)),
      ({ decision }) => (decision.mentionsAnnexure = unknown),
      ({ decision }) => (decision.noOtherLetter = answered(false)),
      ({ decision }) => (decision.noOtherLetter = unknown),
    ];
    for (const edit of edits) expect(outcome(edit)).toEqual(['needs-proof', 'annexure']);
  });

  it('has no finding when a clause is cited anywhere', () => {
    expect(outcome(({ decision }) => decision.clausesCited.push(answered('7.2')))).toBeNull();
    expect(outcome(() => undefined, 'd1')).toBeNull();
  });

  it('has no finding when nothing was cut', () => {
    const paidInFull: Edit = ({ decision }) => {
      decision.deductions = [];
      decision.totalPaidMinor = answered(23200000);
      decision.totalDeductedMinor = answered(0);
      decision.noOtherLetter = answered(true);
    };
    const report = findings(paidInFull, 'd1');
    expect(report).toMatchObject({ deductions: [], findings: [], canDispute: false });
  });
});

describe('F5 committee approval, para 17(a)', () => {
  it('F5.4 asks a question that never counts towards a dispute', () => {
    const report = findings((facts) => {
      reject('exclusion')(facts);
      facts.decision.clausesCited.push(answered('7.2'));
    });
    expect(report.findings.map((item) => item.outcome)).toEqual(['question-for-insurer']);
    expect(report.canDispute).toBe(false);
  });

  it('has no finding when approval is stated, or the claim was not rejected', () => {
    const stated: Edit = ({ decision }) => (decision.committeeApprovalStated = answered(true));
    expect(outcomeOf('committee-approval', stated)).toBeNull();
    expect(outcomeOf('committee-approval', () => undefined, 'd1')).toBeNull();
  });
});

describe('F5 decision date', () => {
  const decidedOn =
    (date: string): Edit =>
    (facts) => {
      facts.policy.continuousCoverStart = answered('2015-04-01');
      facts.decision.admissionDate = answered('2024-05-01');
      facts.decision.decisionDate = answered(date);
    };

  it('uses the 2024 circular from 29 May 2024, and needs proof before it', () => {
    const outcomes = (date: string) =>
      findings(decidedOn(date)).findings.map((item) => [item.outcome, item.proofRequest]);
    expect(outcomes('2024-05-29')).toEqual([
      ['questionable', null],
      ['questionable', null],
      ['question-for-insurer', null],
    ]);
    expect(outcomes('2024-05-28')).toEqual([
      ['needs-proof', 'earlier-rule'],
      ['needs-proof', 'earlier-rule'],
    ]);
  });
});
