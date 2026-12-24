import { claimFactsSchema, type ActionLogEntry, type ClaimFacts, type Fact } from '@/schemas';
import { factAt } from './fact-list';

const missing = { value: null, status: 'missing', source: null } as const;

/** Log entries hold ids only, and ids cannot contain a dot. */
export function logEntry(
  action: ActionLogEntry['action'],
  paths: readonly string[],
  at: string,
): ActionLogEntry {
  return { at, actor: 'user', action, affectedIds: paths.map((path) => path.replaceAll('.', '-')) };
}

function change(facts: ClaimFacts, path: string, apply: (fact: Fact<unknown>) => void): ClaimFacts {
  const copy = structuredClone(facts);
  apply(factAt(copy, path));
  return copy;
}

export function confirmFacts(facts: ClaimFacts, paths: readonly string[]): ClaimFacts {
  return paths.reduce(
    (current, path) =>
      change(current, path, (fact) => {
        if (fact.status === 'extracted') fact.status = 'confirmed';
      }),
    facts,
  );
}

/** Stores a corrected value, or returns null when the claim would no longer make sense. */
export function editFact(facts: ClaimFacts, path: string, value: unknown): ClaimFacts | null {
  const next = change(facts, path, (fact) => {
    // A clause that says something else must not be quoted as support for the user's own answer.
    if (path.startsWith('policy.') && JSON.stringify(value) !== JSON.stringify(fact.value)) {
      fact.source = null;
    }
    fact.value = value;
    fact.status = 'edited';
  });
  const parsed = claimFactsSchema.safeParse(next);
  return parsed.success ? parsed.data : null;
}

/** "I don't know" is an answer. It never becomes a default value. */
export function markUnknown(facts: ClaimFacts, path: string): ClaimFacts {
  return change(facts, path, (fact) => {
    fact.value = null;
    fact.status = 'unknown';
    fact.source = null;
  });
}

export type ListName =
  | 'bill.lines'
  | 'decision.deductions'
  | 'decision.rejectionReasons'
  | 'decision.missingDocuments'
  | 'decision.clausesCited'
  | 'policy.separateLimits';

/** Adds an empty row for the user to fill in. */
export function addRow(facts: ClaimFacts, list: ListName): ClaimFacts {
  const copy = structuredClone(facts);
  const nextId = (rows: readonly { id: string }[], prefix: string) => {
    let number = rows.length + 1;
    while (rows.some(({ id }) => id === `${prefix}-${number}`)) number += 1;
    return `${prefix}-${number}`;
  };
  const { bill, decision, policy } = copy;
  if (list === 'bill.lines') bill.lines.push({ id: nextId(bill.lines, 'line'), fact: missing });
  else if (list === 'decision.deductions') {
    decision.deductions.push({ id: nextId(decision.deductions, 'cut'), fact: missing });
  } else if (list === 'policy.separateLimits') policy.separateLimits.push(missing);
  else if (list === 'decision.rejectionReasons') decision.rejectionReasons.push(missing);
  else if (list === 'decision.missingDocuments') decision.missingDocuments.push(missing);
  else decision.clausesCited.push(missing);
  return copy;
}

/** Removes a row from a list. Returns null when a cut still uses that bill line. */
export function removeRow(facts: ClaimFacts, path: string): ClaimFacts | null {
  const [group = '', list = '', key = ''] = path.split('.');
  const copy = structuredClone(facts) as unknown as Record<string, Record<string, unknown[]>>;
  const rows = copy[group]?.[list];
  if (!Array.isArray(rows)) return null;
  const index = rows.findIndex((row) => (row as { id?: string }).id === key);
  rows.splice(index === -1 ? Number(key) : index, 1);
  const parsed = claimFactsSchema.safeParse(copy);
  return parsed.success ? parsed.data : null;
}

/** A claim with nothing filled in, for typing the facts by hand. */
export function blankFacts(): ClaimFacts {
  return claimFactsSchema.parse({
    schemaVersion: 1,
    policy: {
      periodStart: missing,
      continuousCoverStart: missing,
      coverHadGap: missing,
      roomLimitPerDayMinor: missing,
      ratioTreatments: {
        icu: missing,
        surgeon: missing,
        nursing: missing,
        theatre: missing,
        'medicines-consumables': missing,
        'implants-devices': missing,
        diagnostics: missing,
        other: missing,
      },
      separateLimits: [],
    },
    bill: {
      totalMinor: missing,
      roomRatePerDayMinor: missing,
      roomDays: missing,
      lines: [],
    },
    decision: {
      type: missing,
      decisionDate: missing,
      admissionDate: missing,
      totalPaidMinor: missing,
      totalDeductedMinor: missing,
      deductions: [],
      rejectionReasons: [],
      missingDocuments: [],
      clausesCited: [],
      mentionsAnnexure: missing,
      noOtherLetter: missing,
      fraudAlleged: missing,
      committeeApprovalStated: missing,
    },
  });
}
