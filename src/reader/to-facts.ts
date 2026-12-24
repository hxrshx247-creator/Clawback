import {
  claimFactsSchema,
  isoDateSchema,
  parseAmount,
  type ClaimFacts,
  type Fact,
  type FactSource,
  type ReadingWarning,
  type SourceDocument,
} from '@/schemas';
import type { ModelOutput, Place } from './model-output';
import { isOnPage, quoteHasAmount, quoteHasDate, quoteHasNumber, type ClaimPages } from './quotes';

type Statement<T> = Place & { value: T };
/** Turns what the model wrote into a value, or says why it cannot be trusted. */
type Reader<In, Out> = (
  value: In,
  quote: string,
) => { value: Out } | { problem: 'value-not-in-quote' | 'not-usable' };

const missing = { value: null, status: 'missing', source: null } as const;

const readAmount: Reader<string, number> = (text, quote) => {
  const value = parseAmount(text);
  if (value === null) return { problem: 'not-usable' };
  return quoteHasAmount(quote, value) ? { value } : { problem: 'value-not-in-quote' };
};

const readDate: Reader<string, string> = (text, quote) => {
  if (!isoDateSchema.safeParse(text).success) return { problem: 'not-usable' };
  return quoteHasDate(quote, text) ? { value: text } : { problem: 'value-not-in-quote' };
};

const readCount: Reader<number, number> = (value, quote) => {
  if (value < 1) return { problem: 'not-usable' };
  return quoteHasNumber(quote, value) ? { value } : { problem: 'value-not-in-quote' };
};

function readAsIs<T>(value: T): { value: T } {
  return { value };
}

/**
 * Turns the model's answer into draft facts. Nothing is trusted because the model said it: a value
 * is kept only when its quote is on the stated page and contains the amount or date.
 */
export function toDraftFacts(
  output: ModelOutput,
  pages: ClaimPages,
): { facts: ClaimFacts; warnings: ReadingWarning[] } {
  const warnings: ReadingWarning[] = [];
  const warn = (
    code: ReadingWarning['code'],
    path: string,
    passages: ReadingWarning['passages'] = [],
  ) => {
    warnings.push({ code, path, passages });
  };

  const sourceOf = (document: SourceDocument, place: Place): FactSource => ({
    document,
    page: place.page,
    quote: place.quote,
    clause: place.clause.trim() || null,
  });
  const passageOf = (document: SourceDocument, { page, quote }: Place) => ({
    document,
    page,
    quote,
  });

  /** One fact from every statement the document makes about it. */
  function single<In, Out>(
    path: string,
    document: SourceDocument,
    statements: readonly Statement<In>[],
    read: Reader<In, Out>,
  ): Fact<Out> {
    const kept: { value: Out; place: Place }[] = [];
    for (const statement of statements) {
      if (!isOnPage(pages[document], statement.page, statement.quote)) {
        warn('quote-not-found', path);
        return missing;
      }
      const result = read(statement.value, statement.quote);
      if ('problem' in result) {
        warn(result.problem, path, [passageOf(document, statement)]);
        return missing;
      }
      kept.push({ value: result.value, place: statement });
    }
    const [first] = kept;
    if (!first) return missing;
    if (kept.some(({ value }) => value !== first.value)) {
      warn(
        'conflict',
        path,
        kept.map(({ place }) => passageOf(document, place)),
      );
      return missing;
    }
    return { value: first.value, status: 'extracted', source: sourceOf(document, first.place) };
  }

  /** One row of a list. A row that fails a check stays as a question instead of disappearing. */
  function row<T>(
    path: string,
    document: SourceDocument,
    place: Place,
    value: T | null,
    amounts: readonly (number | null)[] = [],
  ): Fact<T> {
    if (!isOnPage(pages[document], place.page, place.quote)) {
      warn('quote-not-found', path);
      return missing;
    }
    if (value === null || amounts.includes(null)) {
      warn('not-usable', path, [passageOf(document, place)]);
      return missing;
    }
    if (amounts.some((amount) => amount !== null && !quoteHasAmount(place.quote, amount))) {
      warn('value-not-in-quote', path, [passageOf(document, place)]);
      return missing;
    }
    return { value, status: 'extracted', source: sourceOf(document, place) };
  }

  /** "No" cannot be quoted, so an empty list means the letter does not say it. */
  function stated(path: string, places: readonly Place[]): Fact<boolean> {
    if (places.length === 0) return { value: false, status: 'extracted', source: null };
    return single(
      path,
      'insurer-letter',
      places.map((place) => ({ ...place, value: true })),
      readAsIs,
    );
  }

  function treatment(category: keyof ModelOutput['policy']['ratioTreatments']) {
    const statements = output.policy.ratioTreatments[category];
    if (statements.length === 0) {
      return { value: 'silent', status: 'extracted', source: null } as const;
    }
    return single(`policy.ratioTreatments.${category}`, 'policy', statements, readAsIs);
  }

  const { policy, bill, decision } = output;
  const letter = 'insurer-letter';
  const text = (value: string) => value.trim() || null;
  const type = single('decision.type', letter, decision.type, readAsIs);

  const lines = bill.lines.map((line, index) => {
    const id = `line-${index + 1}`;
    const billedMinor = parseAmount(line.billed);
    const description = text(line.description);
    const value =
      billedMinor === null || description === null
        ? null
        : { description, categories: line.categories, billedMinor, itemised: line.itemised };
    return { id, fact: row(`bill.lines.${id}`, 'bill', line, value, [billedMinor]) };
  });

  const usedLines = new Set<number>();
  // A rejected claim has no line-by-line cuts, so none are kept for it.
  const cuts = type.value === null || type.value === 'settled-in-part' ? decision.deductions : [];
  const deductions = cuts.map((cut, index) => {
    const id = `cut-${index + 1}`;
    const linesOk =
      cut.billLines.length > 0 &&
      new Set(cut.billLines).size === cut.billLines.length &&
      cut.billLines.every((n) => n >= 1 && n <= lines.length && !usedLines.has(n));
    const paidMinor = parseAmount(cut.paid);
    const deductedMinor = parseAmount(cut.deducted);
    if (linesOk) cut.billLines.forEach((n) => usedLines.add(n));
    const value =
      !linesOk || paidMinor === null || deductedMinor === null
        ? null
        : {
            billLineIds: cut.billLines.map((n) => `line-${n}`),
            paidMinor,
            deductedMinor,
            reason: cut.reason,
            reasonText: text(cut.reasonText),
            clauseCited: text(cut.clauseCited),
          };
    const amounts = [paidMinor, deductedMinor];
    return { id, fact: row(`decision.deductions.${id}`, letter, cut, value, amounts) };
  });

  const facts = claimFactsSchema.parse({
    schemaVersion: 1,
    policy: {
      periodStart: single('policy.periodStart', 'policy', policy.periodStart, readDate),
      continuousCoverStart: single(
        'policy.continuousCoverStart',
        'policy',
        policy.continuousCoverStart,
        readDate,
      ),
      coverHadGap: single('policy.coverHadGap', 'policy', policy.coverHadGap, readAsIs),
      roomLimitPerDayMinor: single(
        'policy.roomLimitPerDayMinor',
        'policy',
        policy.roomLimitPerDay,
        readAmount,
      ),
      ratioTreatments: {
        icu: treatment('icu'),
        surgeon: treatment('surgeon'),
        nursing: treatment('nursing'),
        theatre: treatment('theatre'),
        'medicines-consumables': treatment('medicines-consumables'),
        'implants-devices': treatment('implants-devices'),
        diagnostics: treatment('diagnostics'),
        other: treatment('other'),
      },
      separateLimits: policy.separateLimits.map((limit, index) => {
        const description = text(limit.description);
        const value = description === null ? null : { category: limit.category, description };
        return row(`policy.separateLimits.${index}`, 'policy', limit, value);
      }),
    },
    bill: {
      totalMinor: single('bill.totalMinor', 'bill', bill.total, readAmount),
      roomRatePerDayMinor: single(
        'bill.roomRatePerDayMinor',
        'bill',
        bill.roomRatePerDay,
        readAmount,
      ),
      roomDays: single('bill.roomDays', 'bill', bill.roomDays, readCount),
      lines,
    },
    decision: {
      type,
      decisionDate: single('decision.decisionDate', letter, decision.decisionDate, readDate),
      admissionDate: single('decision.admissionDate', letter, decision.admissionDate, readDate),
      totalPaidMinor: single('decision.totalPaidMinor', letter, decision.totalPaid, readAmount),
      totalDeductedMinor: single(
        'decision.totalDeductedMinor',
        letter,
        decision.totalDeducted,
        readAmount,
      ),
      deductions,
      rejectionReasons: decision.rejectionReasons.map((reason, index) => {
        const words = text(reason.text);
        const value = words === null ? null : { kind: reason.kind, text: words };
        return row(`decision.rejectionReasons.${index}`, letter, reason, value);
      }),
      missingDocuments: decision.missingDocuments.map((item, index) => {
        const name = text(item.name);
        const value = name === null ? null : { kind: item.kind, name };
        return row(`decision.missingDocuments.${index}`, letter, item, value);
      }),
      clausesCited: decision.clausesCited.map((clause, index) =>
        row(`decision.clausesCited.${index}`, letter, clause, text(clause.value)),
      ),
      mentionsAnnexure: stated('decision.mentionsAnnexure', decision.mentionsAnnexure),
      // Only the user can say whether another letter came with this one.
      noOtherLetter: missing,
      fraudAlleged: stated('decision.fraudAlleged', decision.fraudAlleged),
      committeeApprovalStated: stated(
        'decision.committeeApprovalStated',
        decision.committeeApprovalStated,
      ),
    },
  });
  return { facts, warnings };
}
