import type { CountryPack } from '@/schemas';

/** The part of a country pack the screens show. */
export type PackChoice = Pick<CountryPack, 'id' | 'name' | 'fictional' | 'currency' | 'rules'>;
