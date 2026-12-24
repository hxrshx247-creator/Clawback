import {
  formatAmount,
  formatDate,
  type CheckReport,
  type ClaimFacts,
  type CountryPack,
  type DeductionResult,
  type Letter,
  type LetterDetails,
  type letterPlaceholders,
} from '@/schemas';

type Values = Partial<Record<(typeof letterPlaceholders)[number], string>>;

/** Fills a template once, so text the user typed is never treated as a template. */
function fill(template: string, values: Values): string {
  return template.replace(/\{\{(.*?)\}\}/g, (_, name: string) => {
    const value = values[name as keyof Values];
    if (value === undefined) throw new Error(`The letter has no value for ${name}`);
    return value;
  });
}

/** A rule's citation, only if it is published, verified and approved. */
function citationOf(pack: CountryPack, ruleId: string, ruleVersion: number): string {
  const version = pack.rules
    .find((rule) => rule.id === ruleId)
    ?.versions.find((item) => item.version === ruleVersion);
  if (!version || version.sourceType === 'policy-wording') {
    throw new Error(`Rule ${ruleId} has no published source to cite`);
  }
  if (!version.verification.verified || version.approval === null) {
    throw new Error(`Rule ${ruleId} is not verified and approved, so it cannot be cited`);
  }
  return version.citation;
}

function joinWords(words: readonly string[]): string {
  return words.length < 2
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1) ?? ''}`;
}

function deductionPoint(result: DeductionResult, facts: ClaimFacts, pack: CountryPack): string {
  const money = (minor: number) => formatAmount(minor, pack.currency);
  if (result.payableMinor === null) throw new Error('A disputed cut must have a payable amount');
  const cut = facts.decision.deductions.find(({ id }) => id === result.deductionId)?.fact.value;
  const names = (cut?.billLineIds ?? []).flatMap(
    (id) => facts.bill.lines.find((line) => line.id === id)?.fact.value?.description ?? [],
  );
  const values: Values = {
    itemDescriptions: names.join('; '),
    billedAmount: money(result.billedMinor),
    paidAmount: money(result.paidMinor),
    payableAmount: money(result.payableMinor),
    disputedAmount: money(result.questionableMinor),
  };
  const published = result.rules.filter(({ used, status }) => used && status === 'in-force');
  if (published.length > 0) {
    const ruleCitation = joinWords(
      published.map(({ ruleId, ruleVersion }) => citationOf(pack, ruleId, ruleVersion)),
    );
    return fill(pack.letter.ruleDeduction, { ...values, ruleCitation });
  }
  const numbered = result.clauses.flatMap(({ clause, quote }) =>
    clause === null ? [] : [{ clause, quote }],
  );
  if (numbered.length === 0) return fill(pack.letter.plainDeduction, values);
  return fill(pack.letter.policyDeduction, {
    ...values,
    clause: joinWords([...new Set(numbered.map(({ clause }) => clause))]),
    clauseQuote: numbered.map(({ quote }) => quote).join('" and "'),
  });
}

/**
 * Fills the pack's fixed template from a fresh report. No AI is used. Only questionable cuts and
 * findings are disputed. Returns null when there is nothing to dispute.
 */
export function buildLetter(
  facts: ClaimFacts,
  report: CheckReport,
  pack: CountryPack,
  details: LetterDetails,
): Letter | null {
  if (!report.canDispute) return null;
  const { letter } = pack;
  const decisionDate = facts.decision.decisionDate.value;
  const values: Values = {
    userName: details.userName || '[your name]',
    policyNumber: details.policyNumber || '[policy number]',
    claimNumber: details.claimNumber || '[claim number]',
    decisionDate: decisionDate ? formatDate(decisionDate) : '[date of the decision]',
  };
  const points = report.deductions
    .filter(({ result }) => result === 'questionable')
    .map((result) => deductionPoint(result, facts, pack));
  const questions: string[] = [];
  for (const { check, outcome, ruleId, ruleVersion } of report.findings) {
    if (outcome === 'needs-proof') continue;
    const ruleCitation = citationOf(pack, ruleId, ruleVersion);
    if (outcome === 'question-for-insurer') {
      if (letter.committeeQuestion)
        questions.push(fill(letter.committeeQuestion, { ruleCitation }));
      continue;
    }
    const template = check === 'committee-approval' ? undefined : letter.findings[check];
    if (!template) throw new Error(`The pack has no letter text for ${check}`);
    points.push(fill(template, { ruleCitation }));
  }
  const text = [
    `Subject: ${fill(letter.subject, values)}`,
    fill(letter.opening, values),
    ...points.map((point, index) => `${index + 1}. ${point}`),
    ...questions,
    letter.request,
    fill(letter.closing, values),
    letter.disclaimer,
  ].join('\n\n');
  return { text };
}
