import { z } from 'zod';
import { modelOutputSchema } from './model-output';
import type { AskModel } from './read-claim';

const address = 'https://generativelanguage.googleapis.com/v1beta/models';

const responseSchema = z.object({
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
  candidates: z
    .array(
      z.object({
        finishReason: z.string().optional(),
        content: z
          .object({
            parts: z
              .array(z.object({ text: z.string().optional(), thought: z.boolean().optional() }))
              .optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

/** Google rejects a schema that is too complex, and number bounds add to that, so they are left out. */
export function geminiSchema(): unknown {
  const schema = z.toJSONSchema(modelOutputSchema, {
    override: ({ jsonSchema }) => {
      delete jsonSchema.minimum;
      delete jsonSchema.maximum;
    },
  });
  delete schema.$schema;
  return schema;
}

const refusals = ['SAFETY', 'RECITATION', 'LANGUAGE', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII'];

/**
 * Calls the Gemini API. The model gets no tools, and only a normal finish is accepted. The key goes
 * in a header, never in the address, so it cannot end up in a log of addresses.
 */
export function askGemini(apiKey: string, retryAfterMs = 2000): AskModel {
  const schema = geminiSchema();
  return async ({ model, effort, system, user, signal }) => {
    const send = () =>
      fetch(`${address}/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: {
            maxOutputTokens: 32_000,
            thinkingConfig: { thinkingLevel: effort.toUpperCase() },
            responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema } },
          },
        }),
        signal,
      });
    let response = await send();
    if (response.status === 429 || response.status >= 500) {
      await new Promise((resolve) => setTimeout(resolve, retryAfterMs));
      response = await send();
    }
    if (response.status === 429) return { kind: 'limit-reached' };
    // The reply body can repeat the request, so only the status is kept.
    if (!response.ok) throw new Error(`Gemini answered ${response.status}`);

    const reply = responseSchema.parse(await response.json());
    if (reply.promptFeedback?.blockReason) return { kind: 'refused' };
    const [candidate] = reply.candidates ?? [];
    const reason = candidate?.finishReason ?? '';
    if (refusals.includes(reason)) return { kind: 'refused' };
    if (reason !== 'STOP') return { kind: 'cut-off' };
    const text = (candidate?.content?.parts ?? [])
      .filter(({ thought }) => !thought)
      .map((part) => part.text ?? '')
      .join('');
    try {
      return { kind: 'completed', output: JSON.parse(text) as unknown };
    } catch {
      return { kind: 'schema-failed' };
    }
  };
}
