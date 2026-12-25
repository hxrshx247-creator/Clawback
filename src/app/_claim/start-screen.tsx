'use client';

import { useState, useSyncExternalStore, type ReactNode } from 'react';
import type { SourceDocument } from '@/schemas';

export interface DemoCard {
  id: string;
  title: string;
  summary: string;
  documentsFrom: string;
}

interface FileProblem {
  document: SourceDocument | null;
  message: string;
}

export interface UploadFailure {
  message: string;
  files: FileProblem[];
  /** Set when the files are demo documents with a saved reading. */
  demoId: string | null;
}

const uploads: { document: SourceDocument; label: string }[] = [
  { document: 'policy', label: 'Your policy' },
  { document: 'bill', label: 'The itemised hospital bill' },
  { document: 'insurer-letter', label: "The insurer's settlement or rejection letter" },
];

interface Props {
  /** The account part, or null where accounts are not set up. */
  account: ReactNode;
  demos: DemoCard[];
  busy: boolean;
  failure: UploadFailure | null;
  onDemo: (id: string) => void;
  onUpload: (form: FormData) => void;
  onManual: () => void;
}

const neverChanges = () => () => undefined;

/** False until the page's code has loaded. A click before that would be lost without a trace. */
function useReady(): boolean {
  return useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
}

export function StartScreen({ account, demos, busy, failure, onDemo, onUpload, onManual }: Props) {
  const [isFictional, setFictional] = useState(false);
  const isReady = useReady();
  const general = failure && !failure.files.some(({ document }) => document !== null);

  return (
    <>
      <h1 tabIndex={-1}>Was the insurer’s cut right?</h1>
      <p className="lead">
        Clawback goes through an insurer’s decision line by line. It tells you which cuts hold up,
        which you can question, and which still need proof.
      </p>

      <div className="columns">
        <section aria-labelledby="title-demos">
          <h2 id="title-demos">Try a made-up claim</h2>
          <p>
            These use saved readings, so they work without the AI service. You still check every
            fact yourself.
          </p>
          <ul className="demos">
            {demos.map(({ id, title, summary, documentsFrom }) => (
              <li key={id}>
                <div>
                  <h3>{title}</h3>
                  <p>{summary}</p>
                  <span className="files">
                    PDFs:{' '}
                    {(['policy', 'bill', 'insurer-letter'] as const).map((name) => (
                      <a
                        key={name}
                        href={`/demos/${documentsFrom}/${name}.pdf`}
                        aria-label={`${name.replace('-', ' ')} PDF for: ${title}`}
                      >
                        {name === 'insurer-letter' ? 'letter' : name}
                      </a>
                    ))}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={busy || !isReady}
                  onClick={() => {
                    onDemo(id);
                  }}
                  aria-label={`Open: ${title}`}
                >
                  Open
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="sheet" aria-labelledby="title-upload">
          <h2 id="title-upload">Read three documents</h2>
          <p>
            PDFs with real text, up to 4 MB and 60 pages together. Scans are not supported yet.
            Files are read in memory and never stored by Clawback. To read them, Clawback sends
            their text to Google’s Gemini service. On its free plan, Google may use that text to
            improve its products.
          </p>
          <form
            className="upload"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              onUpload(new FormData(event.currentTarget));
            }}
          >
            {uploads.map(({ document, label }) => {
              const problem = failure?.files.find((item) => item.document === document);
              return (
                <div className="field" key={document}>
                  <label htmlFor={`file-${document}`}>{label}</label>
                  <input
                    id={`file-${document}`}
                    name={document}
                    type="file"
                    accept="application/pdf,.pdf"
                    aria-describedby={problem ? `file-${document}-error` : undefined}
                    aria-invalid={problem ? true : undefined}
                  />
                  {problem && (
                    <p className="error" id={`file-${document}-error`}>
                      {problem.message}
                    </p>
                  )}
                </div>
              );
            })}
            <label className="check">
              <input
                type="checkbox"
                name="fictional"
                value="yes"
                checked={isFictional}
                disabled={!isReady}
                onChange={(event) => {
                  setFictional(event.currentTarget.checked);
                }}
              />
              These documents are fictional. This prototype must not be used with real ones.
            </label>
            <div role="alert">
              {failure && (
                <p className="error">
                  {general ? failure.message : 'Some files need another look. See above.'}
                </p>
              )}
            </div>
            <div className="actions">
              <button type="submit" disabled={busy || !isFictional}>
                {busy ? 'Reading…' : 'Read the documents'}
              </button>
              {failure?.demoId && (
                <button
                  type="button"
                  onClick={() => {
                    if (failure.demoId) onDemo(failure.demoId);
                  }}
                >
                  Open the saved reading
                </button>
              )}
              <button type="button" className="quiet" disabled={!isReady} onClick={onManual}>
                Type the facts in instead
              </button>
            </div>
          </form>
        </section>
      </div>
      {account}
    </>
  );
}
