'use client';

import { useState } from 'react';
import type { ClaimFacts, Currency, ReadingWarning } from '@/schemas';
import { FactEditor } from './fact-editor';
import { describeValue, type FactRow } from './fact-list';
import { Quote } from './quote';

const statusNames = {
  extracted: 'To check',
  confirmed: '✓ Confirmed',
  edited: '✓ Your answer',
  missing: '? Needs your answer',
  unknown: "✓ You don't know",
} as const;

const warningTexts: Record<ReadingWarning['code'], string> = {
  conflict: 'The document says different things here:',
  'quote-not-found': 'We could not find this in the document, so we did not use the reading.',
  'value-not-in-quote': 'The reading did not match the words in the document:',
  'not-usable': 'The document does not give a clear answer here:',
};

interface Props {
  row: FactRow;
  facts: ClaimFacts;
  currency: Currency;
  warnings: ReadingWarning[];
  onEdit: (value: unknown) => string | null;
  onUnknown: () => void;
  onRemove: (() => string | null) | null;
}

export function factElementId(path: string): string {
  return `fact-${path.replaceAll('.', '-')}`;
}

/** One fact and its state. Everything that changes it is behind one button. */
export function FactItem(props: Props) {
  const { row, facts, currency, warnings, onEdit, onUnknown, onRemove } = props;
  const { status, value } = row.fact;
  const [isEditing, setEditing] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const asks = status === 'missing';
  const showEditor = asks || isEditing;
  const id = factElementId(row.path);
  const labelId = `${id}-label`;
  // The button just used disappears, and the fact may move, so the keyboard is put back on it.
  const stay = () => {
    requestAnimationFrame(() => document.getElementById(id)?.focus({ preventScroll: true }));
  };

  return (
    <li className={`fact fact-${status}`} id={id} tabIndex={-1} aria-labelledby={labelId}>
      <div className="fact-text">
        <h3 id={labelId}>{row.label}</h3>
        {!showEditor && value !== null && <p className="value">{describeValue(row, currency)}</p>}
      </div>
      <span className="status">{statusNames[status]}</span>
      {!asks && (
        <button
          type="button"
          className="plain"
          aria-describedby={labelId}
          aria-expanded={isEditing}
          onClick={() => {
            setEditing(!isEditing);
          }}
        >
          {isEditing ? 'Close' : 'Change'}
        </button>
      )}
      {showEditor && (
        <div className="fact-edit">
          {asks &&
            warnings.map((warning, index) => (
              <div className="warning" key={index}>
                <p>{warningTexts[warning.code]}</p>
                {warning.passages.map((passage) => (
                  <Quote
                    key={`${passage.page}-${passage.quote}`}
                    source={{ ...passage, clause: null }}
                  />
                ))}
              </div>
            ))}
          <FactEditor
            row={row}
            facts={facts}
            currency={currency}
            onSave={(next) => {
              const error = onEdit(next);
              if (error === null) {
                setEditing(false);
                stay();
              }
              return error;
            }}
          />
          <div className="actions">
            {/* A cut has to have an amount, so "I don't know" cannot answer it. */}
            {status !== 'unknown' && row.kind !== 'deduction' && (
              <button
                type="button"
                className="plain"
                aria-describedby={labelId}
                onClick={() => {
                  setEditing(false);
                  onUnknown();
                  stay();
                }}
              >
                I don’t know
              </button>
            )}
            {onRemove && (
              <button
                type="button"
                className="plain"
                aria-describedby={labelId}
                onClick={() => {
                  setRemoveError(onRemove());
                }}
              >
                Remove
              </button>
            )}
          </div>
          {removeError && (
            <p className="error" role="alert">
              {removeError}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
