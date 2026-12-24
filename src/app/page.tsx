import { listPacks } from '@/packs';
import { demos } from '@/reader';
import { ClaimFlow } from './_claim/claim-flow';

export default function HomePage() {
  const packs = listPacks().map(({ id, name, currency }) => ({
    id,
    name,
    currency,
  }));
  return <ClaimFlow demos={[...demos]} packs={packs} />;
}
