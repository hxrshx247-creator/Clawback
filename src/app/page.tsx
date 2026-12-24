import { listPacks } from '@/packs';
import { demos } from '@/reader';
import { ClaimFlow } from './_claim/claim-flow';

export default function HomePage() {
  const packs = listPacks().map(({ id, name, fictional, currency, rules }) => ({
    id,
    name,
    fictional,
    currency,
    rules,
  }));
  return <ClaimFlow demos={[...demos]} packs={packs} />;
}
