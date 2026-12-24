import type { CheckConfig, ClaimFacts, ClaimFinding, ProofRequest } from '@/schemas';
import type { ConfigOf } from '../pack-rules';

/** What a check says about the claim, before its rule's dates are considered. */
export type Opinion = Pick<ClaimFinding, 'outcome' | 'explanation' | 'proofRequest'>;

/** Returns null when the check has nothing to report. */
export type FindingCheck<T extends CheckConfig['type']> = (
  facts: ClaimFacts,
  config: ConfigOf<T>,
) => Opinion | null;

export function questionable(explanation: string): Opinion {
  return { outcome: 'questionable', explanation, proofRequest: null };
}

export function needsProof(proofRequest: ProofRequest, explanation: string): Opinion {
  return { outcome: 'needs-proof', explanation, proofRequest };
}
