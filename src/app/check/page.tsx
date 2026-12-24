import type { Metadata } from 'next';
import { listPacks } from '@/packs';
import { demos } from '@/reader';
import { ClaimFlow } from '../_claim/claim-flow';
import { SiteFooter } from '../_site/site-footer';

export const metadata: Metadata = { title: 'Check a claim | Clawback' };

export default function CheckPage() {
  return (
    <>
      <ClaimFlow demos={[...demos]} packs={[...listPacks()]} />
      <SiteFooter />
    </>
  );
}
