'use client';

import { useState } from 'react';
import { z } from 'zod';
import { call, withBody } from './api';

/** Signs in or creates an account without leaving the page, so open work is never lost. */
export function AccountForm({ onSignedIn }: { onSignedIn: (email: string) => void }) {
  const [isNew, setNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (form: FormData) => {
    setBusy(true);
    setError(null);
    const answer = await call(
      isNew ? '/api/account' : '/api/session',
      z.object({ email: z.string() }),
      withBody('POST', { email: form.get('email'), password: form.get('password') }),
    );
    setBusy(false);
    if (answer.ok) onSignedIn(answer.value.email);
    else if (answer.error.code === 'invalid-request') {
      setError('Enter a full email address, and a password of 8 to 72 characters.');
    } else setError(answer.error.message);
  };

  return (
    <form
      className="upload"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit(new FormData(event.currentTarget));
      }}
    >
      <div className="field">
        <label htmlFor="account-email">Email</label>
        <input id="account-email" name="email" type="email" autoComplete="email" />
      </div>
      <div className="field">
        <label htmlFor="account-password">
          {isNew ? 'Choose a password, at least 8 characters' : 'Password'}
        </label>
        <input
          id="account-password"
          name="password"
          type="password"
          autoComplete={isNew ? 'new-password' : 'current-password'}
        />
      </div>
      <div role="alert">{error && <p className="error">{error}</p>}</div>
      <div className="actions">
        <button type="submit" disabled={busy}>
          {isNew ? 'Create account' : 'Sign in'}
        </button>
        <button
          type="button"
          className="quiet"
          onClick={() => {
            setNew(!isNew);
            setError(null);
          }}
        >
          {isNew ? 'I already have an account' : 'Create an account instead'}
        </button>
      </div>
    </form>
  );
}
