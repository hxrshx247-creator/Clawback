'use client';

import { useEffect, useState } from 'react';
import { z } from 'zod';
import { caseStateSchema, formatDate, isoDateSchema } from '@/schemas';
import { AccountForm } from './account-form';
import { call, withBody } from './api';
import { stateNames } from './case-text';

const listSchema = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    state: caseStateSchema,
    deadlines: z
      .object({
        replyTarget: z.object({ date: isoDateSchema }).nullable(),
        escalation: z.object({ opensOn: isoDateSchema, closesOn: isoDateSchema }).nullable(),
      })
      .nullable(),
  }),
);
type Row = z.infer<typeof listSchema>[number];

function nextDate({ state, deadlines }: Row): string | null {
  if (state === 'sent' && deadlines?.replyTarget) {
    return `Reply due by ${formatDate(deadlines.replyTarget.date)}`;
  }
  if (['replied', 'no-reply'].includes(state) && deadlines?.escalation) {
    return `Can go further from ${formatDate(deadlines.escalation.opensOn)}`;
  }
  if (state === 'escalation-ready' && deadlines?.escalation) {
    return `Submit by ${formatDate(deadlines.escalation.closesOn)}`;
  }
  return null;
}

/** Asks a second time, because nothing deleted can be brought back. */
function DeleteButton({
  label,
  question,
  onDelete,
}: {
  label: string;
  question: string;
  onDelete: () => void;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button
        type="button"
        className="quiet"
        aria-label={label}
        onClick={() => {
          setAsking(true);
        }}
      >
        {label.startsWith('Delete my') ? label : 'Delete'}
      </button>
    );
  }
  return (
    <span className="actions" role="group" aria-label={question}>
      <span>{question}</span>
      <button type="button" autoFocus onClick={onDelete}>
        Delete for good
      </button>
      <button
        type="button"
        className="quiet"
        onClick={() => {
          setAsking(false);
        }}
      >
        Keep
      </button>
    </span>
  );
}

interface Props {
  email: string | null;
  busy: boolean;
  onEmail: (email: string | null) => void;
  /** Gives a message when the case could not be opened. */
  onOpen: (id: string) => Promise<string | null>;
}

/** The user's account on the start screen: sign in, open a saved case, delete it, or leave. */
export function SavedCases({ email, busy, onEmail, onOpen }: Props) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!email) return;
    let isOpen = true;
    void call('/api/cases', listSchema).then((answer) => {
      if (!isOpen) return;
      if (answer.ok) setRows(answer.value);
      else if (answer.error.code === 'not-signed-in') onEmail(null);
      else setError(answer.error.message);
    });
    return () => {
      isOpen = false;
    };
  }, [email, onEmail]);

  const remove = async (id: string) => {
    setError(null);
    const answer = await call(`/api/cases/${id}`, z.unknown(), withBody('DELETE'));
    if (answer.ok) setRows((all) => all?.filter((row) => row.id !== id) ?? null);
    else setError(answer.error.message);
  };
  const leave = async (url: '/api/session' | '/api/account') => {
    setError(null);
    const answer = await call(url, z.unknown(), withBody('DELETE'));
    if (!answer.ok) {
      setError(answer.error.message);
      return;
    }
    setRows(null);
    onEmail(null);
  };

  return (
    <section aria-labelledby="title-saved">
      <h2 id="title-saved" tabIndex={-1}>
        Your saved cases
      </h2>
      {!email && (
        <>
          <p>
            Sign in to open a case you saved. You need an account only to save cases and to have
            your own documents read.
          </p>
          <AccountForm onSignedIn={onEmail} />
        </>
      )}
      {email && (
        <>
          {rows?.length === 0 && (
            <p>Nothing saved yet. Open a claim, then choose “Save this case”.</p>
          )}
          {!rows && !error && <p role="status">Getting your cases…</p>}
          {rows && rows.length > 0 && (
            <ul className="demos">
              {rows.map((row) => (
                <li key={row.id}>
                  <div>
                    <h3>{row.title}</h3>
                    <p>{[stateNames[row.state], nextDate(row)].filter(Boolean).join('. ')}</p>
                    <DeleteButton
                      label={`Delete: ${row.title}`}
                      question="Delete this case?"
                      onDelete={() => void remove(row.id)}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Open: ${row.title}`}
                    onClick={() => {
                      void onOpen(row.id).then(setError);
                    }}
                  >
                    Open
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="actions section-actions">
            <p className="tag">Signed in as {email}</p>
            <button type="button" className="quiet" onClick={() => void leave('/api/session')}>
              Sign out
            </button>
            <DeleteButton
              label="Delete my account"
              question="Delete your account and every saved case?"
              onDelete={() => void leave('/api/account')}
            />
          </div>
        </>
      )}
      <div role="alert">{error && <p className="error">{error}</p>}</div>
    </section>
  );
}
