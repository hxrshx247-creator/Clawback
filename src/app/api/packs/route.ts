import { listPacks } from '@/packs';
import { respond } from '../../_server/respond';

export function GET(): Promise<Response> {
  return respond('packs', () =>
    listPacks().map(({ id, name, version, fictional }) => ({ id, name, version, fictional })),
  );
}
