import { listPacks } from '@/packs';
import { demos } from '@/reader';
import { ClaimFlow } from './_claim/claim-flow';

export default function HomePage() {
  return <ClaimFlow demos={[...demos]} packs={[...listPacks()]} />;
}
