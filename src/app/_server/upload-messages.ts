import type { UploadProblem, UploadProblemCode } from '@/reader';

const names = { policy: 'policy', bill: 'hospital bill', 'insurer-letter': "insurer's letter" };

const problems: Record<
  UploadProblemCode,
  { status: number; message: (name: string, pages: string) => string }
> = {
  'file-missing': { status: 400, message: (name) => `Add the ${name}.` },
  'file-empty': { status: 400, message: (name) => `The ${name} file is empty. Choose it again.` },
  'file-repeated': {
    status: 400,
    message: (name) => `The ${name} is the same file as another one. Choose the right file.`,
  },
  'not-a-pdf': { status: 400, message: (name) => `The ${name} is not a PDF. Choose a PDF file.` },
  'pdf-encrypted': {
    status: 400,
    message: (name) => `The ${name} is locked. Save a copy without a password and add that.`,
  },
  'pdf-damaged': {
    status: 400,
    message: (name) => `The ${name} could not be opened. Download it again or choose another copy.`,
  },
  'files-too-large': {
    status: 413,
    message: () => 'The three files are over 4 MB together. Choose smaller files.',
  },
  'too-many-pages': {
    status: 413,
    message: () => 'The three files have more than 60 pages together. Choose shorter files.',
  },
  'no-readable-text': {
    status: 422,
    message: (name, pages) =>
      `The ${name} has no text we can read${pages}. It looks like a scan, and scans are not supported yet.`,
  },
};

export function describeUploadProblem({ code, document, pages }: UploadProblem) {
  const { status, message } = problems[code];
  const name = document ? names[document] : 'files';
  const where = pages.length > 0 ? ` on page ${pages.join(', ')}` : '';
  return { status, code, document, message: message(name, where) };
}
