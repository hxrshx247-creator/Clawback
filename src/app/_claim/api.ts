import { z } from 'zod';
import { sourceDocumentSchema } from '@/schemas';

const errorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z
    .object({
      demoId: z.string().nullable().optional(),
      files: z
        .array(z.object({ document: sourceDocumentSchema.nullable(), message: z.string() }))
        .optional(),
    })
    .optional(),
});

export type Answer<T> = { ok: true; value: T } | { ok: false; error: z.infer<typeof errorSchema> };

const offline = 'We could not reach Clawback. Check your connection and try again.';

/** Requests that change nothing on the server, so sending one twice does no harm. */
const repeatable = ['/api/check', '/api/letter'];

/** Requests that say nothing without the sign-in cookies. */
const needsAccount = (url: string) => url === '/api/session' || url.startsWith('/api/cases');

/**
 * A request sometimes gets no answer at all, which would leave the screen waiting for ever. The ones
 * that change nothing are sent once more. A reading, a save and a sign-in are never sent twice.
 *
 * The usual cause is a connection that has died without the browser noticing, and a second try would
 * wait on it too. Browsers keep requests without cookies on a connection of their own, so the second
 * try leaves the cookies out wherever they are not needed.
 */
async function send(url: string, init?: RequestInit): Promise<Response> {
  if (init && !repeatable.includes(url)) {
    const patience = url === '/api/read' ? 110_000 : 20_000;
    return fetch(url, { ...init, signal: AbortSignal.timeout(patience) });
  }
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(5000) });
  } catch {
    const credentials = needsAccount(url) ? 'same-origin' : 'omit';
    return fetch(url, { ...init, credentials, signal: AbortSignal.timeout(15_000) });
  }
}

export async function call<T>(
  url: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<Answer<T>> {
  try {
    const response = await send(url, init);
    const body: unknown = await response.json();
    if (!response.ok) return { ok: false, error: errorSchema.parse(body) };
    return { ok: true, value: schema.parse(body) };
  } catch {
    return { ok: false, error: { code: 'offline', message: offline } };
  }
}

export function withBody(method: 'POST' | 'PATCH' | 'DELETE', body: unknown = {}): RequestInit {
  return {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
}
