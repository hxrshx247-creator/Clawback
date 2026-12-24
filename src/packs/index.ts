import type { CountryPack } from '@/schemas';
import indiaPack from './data/india.json';
import meridiaPack from './data/meridia.json';
import { loadPack } from './load-pack.ts';

// Loading here means an invalid pack stops the build, not a user's session.
const loaded = [indiaPack, meridiaPack].map(loadPack);

export function listPacks(): readonly CountryPack[] {
  return loaded.map(({ pack }) => pack);
}

export function findPack(id: string): CountryPack | undefined {
  return listPacks().find((pack) => pack.id === id);
}

/** Rule versions edited after a person approved them. The tests fail while this is not empty. */
export function cancelledApprovals(): string[] {
  return loaded.flatMap((item) => item.cancelledApprovals);
}
