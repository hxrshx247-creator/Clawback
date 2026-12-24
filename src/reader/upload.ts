import { createHash } from 'node:crypto';
import { extractText, getDocumentProxy } from 'unpdf';
import type { SourceDocument } from '@/schemas';
import type { ClaimPages } from './quotes';

export const uploadLimits = { totalBytes: 4 * 1024 * 1024, totalPages: 60 } as const;

export type UploadProblemCode =
  | 'file-missing'
  | 'file-empty'
  | 'file-repeated'
  | 'not-a-pdf'
  | 'pdf-encrypted'
  | 'pdf-damaged'
  | 'files-too-large'
  | 'too-many-pages'
  | 'no-readable-text';

export interface UploadProblem {
  code: UploadProblemCode;
  /** Null when the problem is about all the files together. */
  document: SourceDocument | null;
  /** Pages with no text, when that is the problem. */
  pages: number[];
}

export type UploadOutcome =
  { ok: true; pages: ClaimPages } | { ok: false; problems: UploadProblem[] };

const documents = ['policy', 'bill', 'insurer-letter'] as const;

function problem(
  code: UploadProblemCode,
  document: SourceDocument | null,
  pages: number[] = [],
): UploadProblem {
  return { code, document, pages };
}

function isPdf(bytes: Uint8Array): boolean {
  // The marker may follow a few stray bytes, which readers allow within the first 1024.
  return Buffer.from(bytes.subarray(0, 1024)).includes('%PDF-');
}

async function readPages(
  bytes: Uint8Array,
  document: SourceDocument,
): Promise<{ text: string[] } | { problem: UploadProblem }> {
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>> | undefined;
  try {
    // The library takes over the bytes it is given, so it gets a copy. Verbosity 0 keeps it from
    // writing anything about the file to the logs.
    pdf = await getDocumentProxy(bytes.slice(), { verbosity: 0 });
    const { info } = await pdf.getMetadata();
    const { EncryptFilterName: filter } = info as { EncryptFilterName?: unknown };
    if (typeof filter === 'string') return { problem: problem('pdf-encrypted', document) };
    if (pdf.numPages > uploadLimits.totalPages) {
      return { problem: problem('too-many-pages', null) };
    }
    const { text } = await extractText(pdf, { mergePages: false });
    const blank = text.flatMap((page, index) => (/\S/.test(page) ? [] : [index + 1]));
    // A single scanned page could hide the clause that matters, so one is enough to refuse.
    if (blank.length > 0 || text.length === 0) {
      return { problem: problem('no-readable-text', document, blank) };
    }
    return { text };
  } catch (error) {
    const isLocked = error instanceof Error && error.name === 'PasswordException';
    return { problem: problem(isLocked ? 'pdf-encrypted' : 'pdf-damaged', document) };
  } finally {
    await pdf?.loadingTask.destroy();
  }
}

/** Checks the three files and returns their text. Everything stays in memory. */
export async function readUpload(
  files: Partial<Record<SourceDocument, Uint8Array>>,
): Promise<UploadOutcome> {
  const problems: UploadProblem[] = [];
  const seen = new Set<string>();
  const accepted: { document: SourceDocument; bytes: Uint8Array }[] = [];
  let totalBytes = 0;
  for (const document of documents) {
    const bytes = files[document];
    if (!bytes) {
      problems.push(problem('file-missing', document));
      continue;
    }
    totalBytes += bytes.length;
    const hash = createHash('sha256').update(bytes).digest('hex');
    if (bytes.length === 0) problems.push(problem('file-empty', document));
    else if (seen.has(hash)) problems.push(problem('file-repeated', document));
    else if (!isPdf(bytes)) problems.push(problem('not-a-pdf', document));
    else accepted.push({ document, bytes });
    seen.add(hash);
  }
  if (totalBytes > uploadLimits.totalBytes) {
    return { ok: false, problems: [problem('files-too-large', null)] };
  }

  const pages: Record<SourceDocument, string[]> = { policy: [], bill: [], 'insurer-letter': [] };
  for (const { document, bytes } of accepted) {
    const result = await readPages(bytes, document);
    if ('problem' in result) problems.push(result.problem);
    else pages[document] = result.text;
  }
  const pageCount = documents.reduce((sum, document) => sum + pages[document].length, 0);
  if (pageCount > uploadLimits.totalPages) problems.push(problem('too-many-pages', null));
  return problems.length > 0 ? { ok: false, problems } : { ok: true, pages };
}
