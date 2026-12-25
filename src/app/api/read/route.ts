import { activeReaderVersion, demoWithPages, readClaim, readUpload } from '@/reader';
import type { ReadFailure } from '@/reader';
import { ApiProblem, respond } from '../../_server/respond';
import { sameSiteOnly, signedIn } from '../../_server/session';
import { liveReader } from '../../_server/live-reading';
import { describeUploadProblem } from '../../_server/upload-messages';

export const runtime = 'nodejs';
export const maxDuration = 100;

const documents = ['policy', 'bill', 'insurer-letter'] as const;
const typeItIn = 'You can type the facts in yourself, or try again later.';

const failures: Record<ReadFailure, { status: number; code: string; message: string }> = {
  refused: { status: 502, code: 'reading-failed', message: 'The documents could not be read.' },
  'cut-off': { status: 502, code: 'reading-failed', message: 'The reading was cut short.' },
  'schema-failed': {
    status: 502,
    code: 'reading-failed',
    message: 'The reading came back incomplete.',
  },
  'limit-reached': {
    status: 503,
    code: 'reading-limit-reached',
    message: 'The free reading limit has been reached for now.',
  },
  'service-failed': {
    status: 502,
    code: 'reading-failed',
    message: 'The reading service did not answer.',
  },
  'timed-out': { status: 504, code: 'reading-timed-out', message: 'The reading took too long.' },
};

export function POST(request: Request): Promise<Response> {
  return respond('read', async (requestId) => {
    sameSiteOnly(request);
    // A little room above 4 MB for the form itself. The exact limit is checked on the files.
    if (Number(request.headers.get('content-length') ?? 0) > 4.4 * 1024 * 1024) {
      const large = describeUploadProblem({ code: 'files-too-large', document: null, pages: [] });
      throw new ApiProblem(large.status, large.code, large.message, { files: [large] });
    }
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ApiProblem(400, 'invalid-request', 'The files did not arrive. Please try again.');
    }
    if (form.get('fictional') !== 'yes') {
      throw new ApiProblem(
        400,
        'not-marked-fictional',
        'Tick the box to say these documents are fictional. Do not upload real ones.',
      );
    }
    const files: Parameters<typeof readUpload>[0] = {};
    for (const document of documents) {
      const file = form.get(document);
      // A file field that was left alone arrives as a file with no name and nothing in it.
      const isChosen = file instanceof File && (file.name !== '' || file.size > 0);
      if (isChosen) files[document] = new Uint8Array(await file.arrayBuffer());
    }
    const upload = await readUpload(files);
    if (!upload.ok) {
      const found = upload.problems.map(describeUploadProblem);
      const [first] = found;
      if (!first) throw new Error('A refused upload must name a problem');
      throw new ApiProblem(first.status, first.code, first.message, { files: found });
    }

    // Set only when the files are the fictional demo documents.
    const demoId = demoWithPages(upload.pages) ?? null;
    const askModel = liveReader();
    if (!askModel) {
      throw new ApiProblem(
        503,
        'live-reading-off',
        demoId
          ? 'Live reading is off. These are demo documents, so you can open their saved reading.'
          : 'Live reading is off. You can type the facts in yourself.',
        { demoId },
      );
    }
    // Counted before the reading starts, so sending many at once does not get past the limit.
    const callDatabase = await signedIn().catch((problem: unknown) => {
      if (demoId && problem instanceof ApiProblem && problem.code === 'not-signed-in') {
        const message =
          'These are the sample documents, so you can open their saved reading without an account.';
        throw new ApiProblem(problem.status, problem.code, message, { demoId });
      }
      throw problem;
    });
    const { data: isAllowed, error } = await callDatabase('take_reading', {});
    if (error) throw new Error('The reading could not be counted');
    if (isAllowed !== true) {
      throw new ApiProblem(
        429,
        'daily-limit',
        `You have used your 10 readings for today. ${typeItIn}`,
        { demoId },
      );
    }
    const outcome = await readClaim(upload.pages, activeReaderVersion(), askModel, {
      requestId,
      timeoutMs: 90_000,
    });
    if (!outcome.ok) {
      const { status, code, message } = failures[outcome.reason];
      throw new ApiProblem(status, code, `${message} ${typeItIn}`, { demoId });
    }
    return outcome.reading;
  });
}
