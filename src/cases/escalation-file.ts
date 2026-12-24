import { findDeadlines } from '@/engine';
import type { CheckReport, ClaimFacts, CountryPack, IsoDate, MinorAmount, Reply } from '@/schemas';
import type { CaseProgress } from './case-moves';

export type EscalationWarning = 'above-cap' | 'window-closed' | 'in-court';

export interface EscalationFile {
  authority: string;
  /** Null for a full rejection, where no amount was calculated. */
  disputedMinor: MinorAmount | null;
  billedMinor: MinorAmount | null;
  capMinor: MinorAmount | null;
  opensOn: IsoDate;
  closesOn: IsoDate;
  timeline: { on: IsoDate; event: 'admission' | 'decision' | 'letter-sent' | 'reply' | 'opens' }[];
  /** Copied from the check, never worked out again. */
  report: CheckReport;
  letterText: string;
  replies: Reply[];
  /** Files are not stored, so the user attaches them. */
  attachments: (
    'policy' | 'bill' | 'decision-letter' | 'complaint' | 'proof-of-sending' | 'reply'
  )[];
  warnings: EscalationWarning[];
}

export type EscalationOutcome =
  | { ok: true; file: EscalationFile }
  | { ok: false; code: 'route-not-open' }
  | { ok: false; code: 'incomplete'; missing: ('letter' | 'check' | 'court-answer')[] };

interface Input {
  progress: CaseProgress;
  facts: ClaimFacts;
  report: CheckReport | null;
  pack: CountryPack;
  today: IsoDate;
  /** Null until the user answers whether a court already has the dispute. */
  inCourt: boolean | null;
}

/** F10. Puts the case together for the outside authority, or lists what is missing. */
export function buildEscalationFile(input: Input): EscalationOutcome {
  const { progress, facts, report, pack, today, inCourt } = input;
  const { letterText, letterSentOn: sentOn, state } = progress;
  const deadlines = sentOn ? findDeadlines(sentOn, progress.replies, pack) : null;
  const route = deadlines?.escalation;
  if (state !== 'escalation-ready' || !sentOn || !route || today < route.opensOn) {
    return { ok: false, code: 'route-not-open' };
  }
  if (letterText === null || report === null || inCourt === null) {
    const missing: ('letter' | 'check' | 'court-answer')[] = [];
    if (letterText === null) missing.push('letter');
    if (report === null) missing.push('check');
    if (inCourt === null) missing.push('court-answer');
    return { ok: false, code: 'incomplete', missing };
  }

  const billedMinor = facts.bill.totalMinor.value;
  const disputedMinor = report.totals?.questionableMinor ?? null;
  const capMinor = deadlines.cap?.maximumMinor ?? null;
  const atStake = disputedMinor ?? billedMinor;
  const warnings: EscalationWarning[] = [];
  if (capMinor !== null && atStake !== null && atStake > capMinor) warnings.push('above-cap');
  if (today > route.closesOn) warnings.push('window-closed');
  if (inCourt) warnings.push('in-court');

  const { admissionDate, decisionDate } = facts.decision;
  const replies = progress.replies.filter(({ confirmedAt }) => confirmedAt !== null);
  const timeline: EscalationFile['timeline'] = [
    ...(admissionDate.value ? [{ on: admissionDate.value, event: 'admission' as const }] : []),
    ...(decisionDate.value ? [{ on: decisionDate.value, event: 'decision' as const }] : []),
    { on: sentOn, event: 'letter-sent' },
    ...replies.map(({ receivedOn }) => ({ on: receivedOn, event: 'reply' as const })),
    { on: route.opensOn, event: 'opens' },
  ];
  timeline.sort((a, b) => a.on.localeCompare(b.on));

  return {
    ok: true,
    file: {
      authority: pack.escalationAuthority,
      disputedMinor,
      billedMinor,
      capMinor,
      opensOn: route.opensOn,
      closesOn: route.closesOn,
      timeline,
      report,
      letterText,
      replies,
      attachments: [
        'policy',
        'bill',
        'decision-letter',
        'complaint',
        'proof-of-sending',
        ...(replies.length > 0 ? (['reply'] as const) : []),
      ],
      warnings,
    },
  };
}
