'use client';

import { useState } from 'react';
import { compareAmounts } from '@/letter';
import { formatAmount, type Currency, type LetterDetails } from '@/schemas';

export interface LetterWork {
  details: LetterDetails;
  /** As the check wrote it, so edits can be compared and undone. */
  original: string;
  text: string;
}

interface Props {
  letter: LetterWork | null;
  approved: boolean;
  currency: Currency;
  busy: boolean;
  error: string | null;
  onCreate: (details: LetterDetails) => void;
  onEdit: (text: string) => void;
  /** The user's date, and the earliest date the letter can have been sent. */
  today: string;
  earliest: string | null;
  onApprove: () => void;
  onSent: (on: string) => void;
}

const fields: { name: keyof LetterDetails; label: string }[] = [
  { name: 'userName', label: 'Your name' },
  { name: 'policyNumber', label: 'Policy number' },
  { name: 'claimNumber', label: 'Claim number' },
];

/** The user edits and approves the letter, then sends it from their own email. */
export function LetterScreen(props: Props) {
  const { letter, approved, currency, busy, error, today, earliest } = props;
  const { onCreate, onEdit, onApprove, onSent } = props;
  const [notice, setNotice] = useState('');
  const change = letter && compareAmounts(letter.original, letter.text, currency);
  const amountsDiffer = change !== null && change.added.length + change.removed.length > 0;
  const list = (amounts: number[]) =>
    amounts.map((minor) => formatAmount(minor, currency)).join(', ');

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('✓ Copied. Paste it into your own email.');
    } catch {
      setNotice('Your browser blocked copying. Select the text and copy it yourself.');
    }
  };

  return (
    <>
      <div className="letter-desk screen-only">
        <div>
          <h1 tabIndex={-1}>Your letter</h1>
          <p className="lead">
            It disputes only what the check found questionable. Clawback never sends it. You do,
            from your own email.
          </p>
          <form
            className="upload"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const read = (name: string) => {
                const value = form.get(name);
                return typeof value === 'string' ? value.trim() : '';
              };
              setNotice('');
              onCreate({
                userName: read('userName'),
                policyNumber: read('policyNumber'),
                claimNumber: read('claimNumber'),
              });
            }}
          >
            <p className="tag">
              Use made-up details. You can leave these blank and fill them in the letter.
            </p>
            {fields.map(({ name, label }) => (
              <div className="field" key={name}>
                <label htmlFor={`letter-${name}`}>{label}</label>
                <input
                  id={`letter-${name}`}
                  name={name}
                  maxLength={100}
                  autoComplete="off"
                  defaultValue={letter?.details[name] ?? ''}
                />
              </div>
            ))}
            <div>
              <button type="submit" className={letter ? 'quiet' : 'primary'} disabled={busy}>
                {letter ? 'Write it again with these details' : 'Write the letter'}
              </button>
            </div>
          </form>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
        {letter && (
          <section aria-labelledby="title-letter" className="letter-sheet">
            <h2 id="title-letter">Read it and make it yours</h2>
            <div className="field">
              <label htmlFor="letter-text">Letter</label>
              <textarea
                id="letter-text"
                rows={24}
                value={letter.text}
                aria-describedby="letter-warning"
                onChange={(event) => {
                  setNotice('');
                  onEdit(event.target.value);
                }}
              />
            </div>
            <div id="letter-warning" role="status">
              {amountsDiffer && (
                <p className="mismatch">
                  <strong>≠ An amount no longer matches the check.</strong>{' '}
                  {change.added.length > 0 && `Not in the check: ${list(change.added)}. `}
                  {change.removed.length > 0 && `Taken out: ${list(change.removed)}.`}
                </p>
              )}
              {/\[(your name|policy number|claim number|date of the decision)\]/.test(
                letter.text,
              ) && (
                <p>Some details are still in square brackets. Fill them in before you send it.</p>
              )}
            </div>
            <div className="actions">
              {approved ? (
                <>
                  <button type="button" onClick={() => void copy(letter.text)}>
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      window.print();
                    }}
                  >
                    Print
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="primary"
                  disabled={letter.text.trim() === ''}
                  onClick={() => {
                    onApprove();
                    setNotice('✓ Approved. You can copy or print it now.');
                    document.getElementById('letter-text')?.focus();
                  }}
                >
                  I have read it and approve it
                </button>
              )}
              {letter.text !== letter.original && (
                <button
                  type="button"
                  className="quiet"
                  onClick={() => {
                    onEdit(letter.original);
                    setNotice('The letter is back to how it was written.');
                    document.getElementById('letter-text')?.focus();
                  }}
                >
                  Undo my edits
                </button>
              )}
            </div>
            <p role="status">{notice}</p>
            {!approved && (
              <p className="tag">
                You can copy or print it after you approve it. Any edit after that needs a new
                approval.
              </p>
            )}
          </section>
        )}
        {!letter && <p className="letter-sheet letter-blank">Your letter will appear here.</p>}
        {letter && approved && (
          <section aria-labelledby="title-sent">
            <h2 id="title-sent">When you have sent it</h2>
            <form
              className="upload"
              onSubmit={(event) => {
                event.preventDefault();
                const on = new FormData(event.currentTarget).get('sentOn');
                if (typeof on === 'string') onSent(on);
              }}
            >
              <div className="field">
                <label htmlFor="sent-on">Date you sent it</label>
                <input
                  id="sent-on"
                  name="sentOn"
                  type="date"
                  min={earliest ?? undefined}
                  max={today}
                  required
                />
              </div>
              <p className="tag">
                Send it by email if you can, so you have proof of the date. Every deadline counts
                from it.
              </p>
              <div>
                <button type="submit">I sent it on this date</button>
              </div>
            </form>
          </section>
        )}
      </div>
      {letter && approved && <div className="print-only letter-print">{letter.text}</div>}
    </>
  );
}
