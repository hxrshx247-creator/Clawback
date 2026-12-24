import type { FactSource } from '@/schemas';
import { documentNames } from './result-text';

/** The document's own words, marked, with where they are. */
export function Quote({ source }: { source: FactSource }) {
  return (
    <p className="source">
      <q>{source.quote}</q>{' '}
      <span>
        {documentNames[source.document]}, page {source.page}
        {source.clause && `, clause ${source.clause}`}
      </span>
    </p>
  );
}
