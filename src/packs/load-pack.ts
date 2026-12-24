import { countryPackSchema, type CountryPack } from '@/schemas';
import { fingerprintOf } from './fingerprint.ts';

export interface LoadedPack {
  pack: CountryPack;
  /** Versions whose text changed after approval, as `RULE-ID v2`. */
  cancelledApprovals: string[];
}

/** Validates a pack, and cancels any approval that no longer matches the text it was given for. */
export function loadPack(source: unknown): LoadedPack {
  const pack = countryPackSchema.parse(source);
  const cancelledApprovals: string[] = [];
  for (const rule of pack.rules) {
    for (const version of rule.versions) {
      if (version.approval === null) continue;
      if (version.approval.fingerprint !== fingerprintOf(rule.id, version)) {
        version.approval = null;
        cancelledApprovals.push(`${rule.id} v${version.version}`);
      }
    }
  }
  return { pack, cancelledApprovals };
}
