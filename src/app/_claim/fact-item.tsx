'use client';

import { useRef, useState } from 'react';
import type { ClaimFacts, Currency, ReadingWarning } from '@/schemas';
import { FactEditor } from './fact-editor';
import { describeValue, type FactRow } from './fact-list';

const documentNames = {
  policy: 'Policy',
  bill: 'Hospital bill',
  'insurer-letter': "Insurer's letter",
} as const;

const statusNames = {
  extracted: 'Please check',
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
  onConfirm: () => void;
  onEdit: (value: unknown) => string | null;
  onUnknown: () => void;
  onRemove: (() => string | null) | null;
}

export function factElementId(path: string): string {
  return `fact-${path.replaceAll('.', '-')}`;
}

/** One fact beside the words it was read from, with the ways to answer it. */
export function FactItem(props: Props) {
  const { row, facts, currency, warnings, onConfirm, onEdit, onUnknown, onRemove } = props;
  const { status, source, value } = row.fact;
  const [isEditing, setEditing] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const item = useRef<HTMLLIElement>(null);
  // The button just used may disappear, so keep the keyboard on this fact.
  const stay = () => item.current?.focus({ preventScroll: true });
  const asks = status === 'missing';
  const showEditor = asks || isEditing;
  const labelId = `${factElementId(row.path)}-label`;

  return (
    <li
      ref={item}
      className={`fact fact-${status}`}
      id={factElementId(row.path)}
      tabIndex={-1}
      aria-labelledby={labelId}
    >
      <div>
        <h3 id={labelId}>{row.label}</h3>
        {!showEditor && value !== null && <p className="value">{describeValue(row, currency)}</p>}
        <span className="status">{statusNames[status]}</span>
      </div>
      <div className="fact-proof">
        {asks &&
          warnings.map((warning, index) => (
            <div className="warning" key={index}>
              <p>{warningTexts[warning.code]}</p>
              {warning.passages.map(({ document, page, quote }) => (
                <p className="source" key={`${page}-${quote}`}>
                  <q>{quote}</q>{' '}
                  <span>
                    {documentNames[document]}, page {page}
                  </span>
                </p>
              ))}
            </div>
          ))}
        {source && (
          <p className="source">
            <q>{source.quote}</q>{' '}
            <span>
              {documentNames[source.document]}, page {source.page}
              {source.clause && `, clause ${source.clause}`}
            </span>
          </p>
        )}
        {!source && status === 'extracted' && (
          <p className="source">The document does not mention this.</p>
        )}
        {showEditor && (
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
            onCancel={
              asks
                ? null
                : () => {
                    setEditing(false);
                    stay();
                  }
            }
          />
        )}
      </div>
      <div className="actions">
        {status === 'extracted' && !isEditing && (
          <button
            type="button"
            aria-describedby={labelId}
            onClick={() => {
              onConfirm();
              stay();
            }}
          >
            Correct
          </button>
        )}
        {!showEditor && (
          <button
            type="button"
            className="quiet"
            aria-describedby={labelId}
            onClick={() => {
              setEditing(true);
            }}
          >
            Change
          </button>
        )}
        {/* A cut has to have an amount, so "I don't know" cannot answer it. */}
        {status !== 'unknown' && row.kind !== 'deduction' && (
          <button
            type="button"
            className="quiet"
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
            className="quiet"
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
    </li>
  );
}
