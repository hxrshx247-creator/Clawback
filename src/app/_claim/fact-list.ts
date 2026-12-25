import { findRequiredFacts } from '@/engine';
import {
  formatAmount,
  formatDate,
  type BillLine,
  type ClaimFacts,
  type Currency,
  type Deduction,
  type Fact,
  type FactSource,
} from '@/schemas';

export type FactKind =
  | 'date'
  | 'money'
  | 'count'
  | 'yes-no'
  | 'treatment'
  | 'decision-type'
  | 'bill-line'
  | 'deduction'
  | 'separate-limit'
  | 'rejection-reason'
  | 'missing-document'
  | 'clause';
export type FactGroup = 'policy' | 'bill' | 'decision';

export interface FactRow {
  path: string;
  group: FactGroup;
  kind: FactKind;
  label: string;
  /** Asked when the document does not give an answer. */
  question: string;
  fact: Fact<unknown>;
}

export const categoryNames = {
  room: 'Room',
  icu: 'Intensive care',
  surgeon: "Surgeon's fees",
  nursing: 'Nursing',
  theatre: 'Operation theatre',
  'medicines-consumables': 'Medicines and consumables',
  'implants-devices': 'Implants and devices',
  diagnostics: 'Diagnostic tests',
  other: 'Other charges',
} as const;

export const treatmentNames = {
  included: 'Reduced in proportion to the room',
  exempt: 'Paid in full',
  silent: 'The policy does not say',
} as const;

export const decisionTypeNames = {
  'settled-in-part': 'Paid in part',
  rejected: 'Rejected in full',
  'documents-requested': 'Asked for more documents',
} as const;

export const reasonNames = {
  'room-rent-ratio': 'Room above the limit',
  'co-pay': 'Co-pay',
  deductible: 'Deductible',
  'non-payable-item': 'Item not payable',
  'sum-insured-limit': 'Sum insured used up',
  other: 'Another reason',
  'not-stated': 'No reason given',
} as const;

export const rejectionKindNames = {
  'non-disclosure': 'Something was not declared',
  'missing-documents': 'Documents are missing',
  exclusion: 'The policy excludes it',
  other: 'Another reason',
} as const;

export const documentKindNames = {
  bill: 'Hospital bill',
  'discharge-summary': 'Discharge summary',
  'test-report': 'Test report',
  prescription: 'Prescription',
  'user-held': 'A paper only you would have',
  unnamed: 'The letter does not say which',
} as const;

type Text = Pick<FactRow, 'kind' | 'label' | 'question'>;

const single: Record<string, Text> = {
  'policy.periodStart': {
    kind: 'date',
    label: 'Policy period starts',
    question: 'When did the current policy period start?',
  },
  'policy.continuousCoverStart': {
    kind: 'date',
    label: 'Insured since',
    question: 'Since when has the patient been insured without a break?',
  },
  'policy.coverHadGap': {
    kind: 'yes-no',
    label: 'Was there a break in cover?',
    question: 'Was there ever a break in cover since then?',
  },
  'policy.roomLimitPerDayMinor': {
    kind: 'money',
    label: 'Room limit per day',
    question: 'What is the most the policy pays for a room per day?',
  },
  'bill.totalMinor': {
    kind: 'money',
    label: 'Total billed',
    question: 'What is the total on the hospital bill?',
  },
  'bill.roomRatePerDayMinor': {
    kind: 'money',
    label: 'Room rate per day',
    question: 'What did the hospital charge for the room per day?',
  },
  'bill.roomDays': {
    kind: 'count',
    label: 'Days in the room',
    question: 'How many days was the room charged for?',
  },
  'decision.type': {
    kind: 'decision-type',
    label: "Insurer's decision",
    question: 'What did the insurer decide?',
  },
  'decision.decisionDate': {
    kind: 'date',
    label: 'Date of decision',
    question: "What date is on the insurer's decision?",
  },
  'decision.admissionDate': {
    kind: 'date',
    label: 'Date of admission',
    question: 'When was the patient admitted?',
  },
  'decision.totalPaidMinor': {
    kind: 'money',
    label: 'Total paid',
    question: 'How much did the insurer pay in total?',
  },
  'decision.totalDeductedMinor': {
    kind: 'money',
    label: 'Total not paid',
    question: 'How much did the insurer not pay in total?',
  },
  'decision.mentionsAnnexure': {
    kind: 'yes-no',
    label: 'Letter mentions an annexure',
    question: 'Does the letter mention an annexure or attachment?',
  },
  'decision.noOtherLetter': {
    kind: 'yes-no',
    label: 'This was the only letter',
    question: 'Is this letter all you received, with no annexure or other letter?',
  },
  'decision.fraudAlleged': {
    kind: 'yes-no',
    label: 'Letter alleges fraud',
    question: 'Does the letter allege fraud?',
  },
  'decision.committeeApprovalStated': {
    kind: 'yes-no',
    label: 'Letter says a committee approved it',
    question: 'Does the letter say a review committee approved the decision?',
  },
};

/** Finds the fact at a path such as `bill.lines.line-1` or `decision.clausesCited.0`. */
export function factAt(facts: ClaimFacts, path: string): Fact<unknown> {
  let at: unknown = facts;
  for (const key of path.split('.')) {
    if (Array.isArray(at)) {
      const list = at as unknown[];
      const item = list.find((entry) => (entry as { id?: string }).id === key);
      at = item === undefined ? list[Number(key)] : (item as { fact: unknown }).fact;
    } else at = (at as Record<string, unknown> | undefined)?.[key];
  }
  if (typeof at !== 'object' || at === null || !('status' in at)) {
    throw new Error(`No fact at ${path}`);
  }
  return at as Fact<unknown>;
}

function textFor(facts: ClaimFacts, path: string): Text {
  const known = single[path];
  if (known) return known;
  const [, list = '', key = ''] = path.split('.');
  if (list === 'ratioTreatments') {
    const name = categoryNames[key as keyof typeof categoryNames];
    return {
      kind: 'treatment',
      label: name,
      question: `If the room is above the limit, what does the policy do with this charge: ${name.toLowerCase()}?`,
    };
  }
  const rows: Record<string, Text> = {
    lines: {
      kind: 'bill-line',
      label: 'Bill line',
      question: 'What does this line of the bill say?',
    },
    deductions: {
      kind: 'deduction',
      label: 'Amount cut',
      question: 'What did the insurer cut here, and why?',
    },
    separateLimits: {
      kind: 'separate-limit',
      label: 'Another limit in the policy',
      question: 'Which charge has a limit of its own, and what is it?',
    },
    rejectionReasons: {
      kind: 'rejection-reason',
      label: 'Reason for rejection',
      question: 'What reason did the insurer give for rejecting the claim?',
    },
    missingDocuments: {
      kind: 'missing-document',
      label: 'Missing document',
      question: 'Which document does the insurer say is missing?',
    },
    clausesCited: {
      kind: 'clause',
      label: 'Clause cited in the letter',
      question: 'Which clause number does the letter cite?',
    },
  };
  const text = rows[list];
  if (!text) throw new Error(`No wording for ${path}`);
  const { value } = factAt(facts, path);
  if (list === 'lines' && value) return { ...text, label: (value as BillLine).description };
  if (list === 'deductions' && value) {
    const names = (value as Deduction).billLineIds.map(
      (id) => facts.bill.lines.find((line) => line.id === id)?.fact.value?.description ?? id,
    );
    return { ...text, label: `Cut on ${names.join(', ')}` };
  }
  return text;
}

/** Every fact the checks use for this claim, ready to show. */
export function listFactRows(facts: ClaimFacts): FactRow[] {
  return findRequiredFacts(facts).map((path) => ({
    path,
    group: path.split('.')[0] as FactGroup,
    fact: factAt(facts, path),
    ...textFor(facts, path),
  }));
}

/** The value in words, for reading. */
export function describeValue(
  { kind, fact: { value } }: Pick<FactRow, 'kind' | 'fact'>,
  currency: Currency,
): string {
  if (value === null) return '';
  const money = (minor: number) => formatAmount(minor, currency);
  switch (kind) {
    case 'date':
      return formatDate(value as string);
    case 'money':
      return money(value as number);
    case 'yes-no':
      return value ? 'Yes' : 'No';
    case 'treatment':
      return treatmentNames[value as keyof typeof treatmentNames];
    case 'decision-type':
      return decisionTypeNames[value as keyof typeof decisionTypeNames];
    case 'bill-line': {
      const line = value as BillLine;
      const names = line.categories.map((category) => categoryNames[category]).join(', ');
      const kindText = names || 'Kind of charge not known';
      return `${money(line.billedMinor)} · ${kindText}${line.itemised ? '' : ' · one amount for several items'}`;
    }
    case 'deduction': {
      const cut = value as Deduction;
      const clause = cut.clauseCited ? `, clause ${cut.clauseCited}` : ', no clause cited';
      return `${money(cut.deductedMinor)} cut, ${money(cut.paidMinor)} paid · ${reasonNames[cut.reason]}${clause}`;
    }
    case 'separate-limit': {
      const limit = value as { category: keyof typeof categoryNames; description: string };
      return `${categoryNames[limit.category]}: ${limit.description}`;
    }
    case 'rejection-reason':
      return rejectionKindNames[(value as { kind: keyof typeof rejectionKindNames }).kind];
    case 'missing-document':
      return (value as { name: string }).name;
    case 'count':
      return `${value as number}`;
    case 'clause':
      return value as string;
  }
}

/** Facts that rest on the same words, so the user reads each clause once. */
export interface FactCluster {
  key: string;
  source: FactSource | null;
  /** Read as absent: the document says nothing about these. */
  isUnmentioned: boolean;
  rows: FactRow[];
}

/** An answer typed over a clause has no source of its own. The clause that was read stays beside it. */
function wordsBeside({ path, fact }: FactRow, read: ClaimFacts): FactSource | null {
  const [, list = '', key] = path.split('.');
  const isFixed = key === undefined || list === 'ratioTreatments';
  return fact.source ?? (isFixed ? factAt(read, path).source : null);
}

/** Puts each fact with the others that were read from the same words. */
export function clusterRows(rows: FactRow[], read: ClaimFacts): FactCluster[] {
  const clusters = new Map<string, FactCluster>();
  for (const row of rows) {
    const { status } = row.fact;
    const source = wordsBeside(row, read);
    const isUnmentioned = !source && (status === 'extracted' || status === 'confirmed');
    let key = row.path;
    if (source) key = `${source.document}-${source.page}-${source.quote}`;
    if (isUnmentioned) key = 'unmentioned';
    const cluster = clusters.get(key);
    if (cluster) cluster.rows.push(row);
    else clusters.set(key, { key, source, isUnmentioned, rows: [row] });
  }
  return [...clusters.values()];
}
