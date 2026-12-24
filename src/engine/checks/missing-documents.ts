import { needsProof, questionable, type FindingCheck } from './finding';

/** IN-MISSING-DOCS-01. Never says that such a rejection is not allowed. */
export const checkMissingDocuments: FindingCheck<'missing-documents'> = (facts, config) => {
  const { type, missingDocuments, rejectionReasons } = facts.decision;
  const raised =
    missingDocuments.length > 0 ||
    rejectionReasons.some(({ value }) => value?.kind === 'missing-documents');
  if (!raised) return null;
  if (type.value === null) {
    return needsProof('decision-type', 'It is not known whether the claim was rejected.');
  }
  if (type.value !== 'rejected') return null;

  const kinds = missingDocuments.map(({ value }) => value?.kind ?? 'unnamed');
  if (kinds.length === 0 || kinds.includes('unnamed')) {
    return needsProof('missing-document-names', 'The letter does not name the missing documents.');
  }
  const hospitalHeld: readonly string[] = config.hospitalHeld;
  if (!kinds.every((kind) => hospitalHeld.includes(kind))) {
    return needsProof('user-held-documents', 'At least one missing document is one only you hold.');
  }
  return questionable(
    'The claim was rejected for documents the hospital holds. The rule says the insurer or its administrator collects documents from the hospital.',
  );
};
