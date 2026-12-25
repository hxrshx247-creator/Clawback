'use client';

import { useState } from 'react';
import { AccountForm } from './account-form';

interface Props {
  email: string | null;
  busy: boolean;
  /** Null for a case that is not in the account yet. */
  savedTitle: string | null;
  hasChanges: boolean;
  /** The user was signed out while working. */
  signInAgain: boolean;
  onEmail: (email: string) => void;
  onSaveNew: (title: string) => void;
  onSaveChanges: () => void;
}

/** Saving is offered at every step. Signing in happens here too, so nothing on the page is lost. */
export function SavePanel(props: Props) {
  const { email, busy, savedTitle, hasChanges, signInAgain } = props;
  const { onEmail, onSaveNew, onSaveChanges } = props;
  const [isOpen, setOpen] = useState(false);

  if (signInAgain) {
    return (
      <section className="panel" aria-labelledby="title-save">
        <h2 id="title-save">Please sign in again</h2>
        <p role="alert">You were signed out. Everything on this page is still here.</p>
        <AccountForm onSignedIn={onEmail} />
      </section>
    );
  }
  if (savedTitle !== null) {
    return (
      <div className="actions screen-only">
        <p className="tag" role="status">
          {hasChanges ? `Changes to “${savedTitle}” are not saved yet` : `Saved as “${savedTitle}”`}
        </p>
        {hasChanges && (
          <button type="button" className="quiet" disabled={busy} onClick={onSaveChanges}>
            Save changes
          </button>
        )}
      </div>
    );
  }
  if (!isOpen) {
    return (
      <div className="actions screen-only">
        <button
          type="button"
          className="quiet"
          onClick={() => {
            setOpen(true);
          }}
        >
          Save this case
        </button>
      </div>
    );
  }
  return (
    <section className="panel screen-only" aria-labelledby="title-save">
      <h2 id="title-save">Save this case</h2>
      {email ? (
        <form
          className="upload"
          onSubmit={(event) => {
            event.preventDefault();
            const title = new FormData(event.currentTarget).get('title');
            if (typeof title === 'string' && title.trim()) onSaveNew(title.trim());
          }}
        >
          <div className="field">
            <label htmlFor="case-title">A name for this case</label>
            <input id="case-title" name="title" maxLength={120} required autoFocus />
          </div>
          <div className="actions">
            <button type="submit" disabled={busy}>
              Save
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => {
                setOpen(false);
              }}
            >
              Not now
            </button>
          </div>
        </form>
      ) : (
        <>
          <p>Sign in or create an account first. Everything on this page stays as it is.</p>
          <AccountForm onSignedIn={onEmail} />
        </>
      )}
    </section>
  );
}
