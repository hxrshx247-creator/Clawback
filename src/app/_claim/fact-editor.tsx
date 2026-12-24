'use client';

import { useId, useState, type ReactNode } from 'react';
import {
  amountToText,
  isoDateSchema,
  parseAmount,
  type BillLine,
  type ClaimFacts,
  type Currency,
  type Deduction,
  type ItemCategory,
} from '@/schemas';
import {
  categoryNames,
  decisionTypeNames,
  documentKindNames,
  reasonNames,
  rejectionKindNames,
  treatmentNames,
  type FactRow,
} from './fact-list';

interface Props {
  row: FactRow;
  facts: ClaimFacts;
  currency: Currency;
  onSave: (value: unknown) => string | null;
  onCancel: (() => void) | null;
}

type Read = { value: unknown } | { error: string };

function options(names: Record<string, string>): ReactNode {
  return [
    <option key="" value="">
      Choose one
    </option>,
    ...Object.entries(names).map(([value, name]) => (
      <option key={value} value={value}>
        {name}
      </option>
    )),
  ];
}

const pickOne = 'Choose an answer.';
const badAmount = 'Enter an amount in numbers, such as 5,000 or 5,000.50.';

/** A small form for one fact. Which fields it shows depends on the kind of fact. */
export function FactEditor({ row, facts, currency, onSave, onCancel }: Props) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const { kind, fact } = row;
  const value = fact.value;
  const money = (minor: number | undefined) =>
    minor === undefined ? '' : amountToText(minor, currency);
  const amount = (text: string) => parseAmount(text, currency.minorDigits);

  const field = (name: string, label: string, control: ReactNode) => (
    <div className="field" key={name}>
      <label htmlFor={`${id}-${name}`}>{label}</label>
      {control}
    </div>
  );
  const shared = (name: string) => ({
    id: `${id}-${name}`,
    name,
    'aria-describedby': error ? `${id}-error` : undefined,
    'aria-invalid': error ? true : undefined,
  });
  const input = (name: string, label: string, initial: string, extra: object = {}) =>
    field(name, label, <input {...shared(name)} defaultValue={initial} {...extra} />);
  const select = (name: string, label: string, names: Record<string, string>, initial: string) =>
    field(
      name,
      label,
      <select {...shared(name)} defaultValue={initial}>
        {options(names)}
      </select>,
    );
  const checks = (name: string, legend: string, names: [string, string][], on: string[]) => (
    <fieldset key={name}>
      <legend>{legend}</legend>
      {names.map(([key, label]) => (
        <label className="check" key={key}>
          <input type="checkbox" name={name} value={key} defaultChecked={on.includes(key)} />
          {label}
        </label>
      ))}
    </fieldset>
  );

  const line = kind === 'bill-line' ? (value as BillLine | null) : null;
  const cut = kind === 'deduction' ? (value as Deduction | null) : null;
  const text = typeof value === 'string' ? value : '';
  const part = (key: string) => {
    const found = value === null ? undefined : (value as Record<string, unknown>)[key];
    return typeof found === 'string' ? found : '';
  };

  let fields: ReactNode;
  switch (kind) {
    case 'date':
      fields = input('main', row.question, text, { type: 'date' });
      break;
    case 'money':
      fields = input(
        'main',
        `${row.question} (${currency.symbol})`,
        money((value as number | null) ?? undefined),
        { inputMode: 'decimal' },
      );
      break;
    case 'count':
      fields = input('main', row.question, typeof value === 'number' ? `${value}` : '', {
        inputMode: 'numeric',
      });
      break;
    case 'clause':
      fields = input('main', row.question, text);
      break;
    case 'yes-no':
      fields = select(
        'main',
        row.question,
        { yes: 'Yes', no: 'No' },
        value === null ? '' : value ? 'yes' : 'no',
      );
      break;
    case 'treatment':
      fields = select('main', row.question, treatmentNames, text);
      break;
    case 'decision-type':
      fields = select('main', row.question, decisionTypeNames, text);
      break;
    case 'bill-line':
      fields = [
        input('description', 'What the bill calls it', line?.description ?? ''),
        input('billed', `Amount billed (${currency.symbol})`, money(line?.billedMinor), {
          inputMode: 'decimal',
        }),
        checks(
          'categories',
          'Kind of charge. Tick more than one if they share this amount.',
          Object.entries(categoryNames),
          line?.categories ?? [],
        ),
      ];
      break;
    case 'deduction':
      fields = [
        checks(
          'lines',
          'Which bill lines does this cut cover?',
          facts.bill.lines.map(({ id: lineId, fact: item }) => [
            lineId,
            item.value?.description ?? 'Line not filled in yet',
          ]),
          cut?.billLineIds ?? [],
        ),
        input('deducted', `Amount cut (${currency.symbol})`, money(cut?.deductedMinor), {
          inputMode: 'decimal',
        }),
        input('paid', `Amount paid (${currency.symbol})`, money(cut?.paidMinor), {
          inputMode: 'decimal',
        }),
        select('reason', 'Reason the insurer gave', reasonNames, cut?.reason ?? ''),
        input('clause', 'Clause cited, if any', cut?.clauseCited ?? ''),
      ];
      break;
    case 'separate-limit':
      fields = [
        select('category', 'Kind of charge', categoryNames, part('category')),
        input('description', 'What the limit is', part('description')),
      ];
      break;
    case 'rejection-reason':
      fields = [
        select('kind', 'Kind of reason', rejectionKindNames, part('kind')),
        input('text', "The reason in the letter's words", part('text')),
      ];
      break;
    case 'missing-document':
      fields = [
        select('kind', 'Kind of document', documentKindNames, part('kind')),
        input('name', 'What the letter calls it', part('name')),
      ];
      break;
  }

  function read(form: FormData): Read {
    const get = (name: string) => {
      const found = form.get(name);
      return typeof found === 'string' ? found.trim() : '';
    };
    const main = get('main');
    switch (kind) {
      case 'date':
        return isoDateSchema.safeParse(main).success
          ? { value: main }
          : { error: 'Enter a full date.' };
      case 'money': {
        const minor = amount(main);
        return minor === null ? { error: badAmount } : { value: minor };
      }
      case 'count':
        return /^[1-9]\d{0,3}$/.test(main)
          ? { value: Number(main) }
          : { error: 'Enter a whole number, 1 or more.' };
      case 'clause':
        return main ? { value: main } : { error: 'Enter the clause number.' };
      case 'yes-no':
        return main ? { value: main === 'yes' } : { error: pickOne };
      case 'treatment':
      case 'decision-type':
        return main ? { value: main } : { error: pickOne };
      case 'bill-line': {
        const billedMinor = amount(get('billed'));
        const description = get('description');
        const categories = form.getAll('categories') as ItemCategory[];
        if (!description) return { error: 'Enter what the bill calls this charge.' };
        if (billedMinor === null) return { error: badAmount };
        return {
          value: { description, categories, billedMinor, itemised: categories.length === 1 },
        };
      }
      case 'deduction': {
        const billLineIds = form.getAll('lines') as string[];
        const deductedMinor = amount(get('deducted'));
        const paidMinor = amount(get('paid'));
        const reason = get('reason');
        if (billLineIds.length === 0) return { error: 'Tick at least one bill line.' };
        if (deductedMinor === null || paidMinor === null) return { error: badAmount };
        if (!reason) return { error: 'Choose the reason the insurer gave.' };
        return {
          value: {
            billLineIds,
            deductedMinor,
            paidMinor,
            reason,
            reasonText: cut?.reasonText ?? null,
            clauseCited: get('clause') || null,
          },
        };
      }
      case 'separate-limit': {
        const next = { category: get('category'), description: get('description') };
        return next.category && next.description ? { value: next } : { error: 'Fill in both.' };
      }
      case 'rejection-reason': {
        const next = { kind: get('kind'), text: get('text') };
        return next.kind && next.text ? { value: next } : { error: 'Fill in both.' };
      }
      case 'missing-document': {
        const next = { kind: get('kind'), name: get('name') };
        return next.kind && next.name ? { value: next } : { error: 'Fill in both.' };
      }
    }
  }

  return (
    <form
      className="editor"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const result = read(new FormData(event.currentTarget));
        setError('error' in result ? result.error : onSave(result.value));
      }}
    >
      {fields}
      {error && (
        <p className="error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="submit">Save</button>
        {onCancel && (
          <button type="button" className="quiet" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
