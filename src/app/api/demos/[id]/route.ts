import { openSavedDemo } from '@/reader';
import { ApiProblem, respond } from '../../../_server/respond';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await context.params;
  return respond('demos', () => {
    const saved = openSavedDemo(id);
    if (!saved) throw new ApiProblem(404, 'unknown-demo', 'There is no demo with that name.');
    return { packId: saved.demo.packId, preparedBy: saved.preparedBy, reading: saved.reading };
  });
}
