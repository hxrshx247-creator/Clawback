import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { modelOutputSchema } from './model-output';
import type { AskModel } from './read-claim';

/** Calls the Claude API. The model gets no tools, and only a normal finish is accepted. */
export function askClaude(client: Anthropic): AskModel {
  // Only the schema is sent. The reply is parsed and validated in `readClaim`.
  const { type, schema } = zodOutputFormat(modelOutputSchema);
  return async ({ model, effort, system, user, signal }) => {
    const message = await client.messages
      .stream(
        {
          model,
          max_tokens: 32_000,
          system,
          messages: [{ role: 'user', content: user }],
          output_config: { effort, format: { type, schema } },
        },
        { signal, maxRetries: 1 },
      )
      .finalMessage();
    const stop: string | null = message.stop_reason;
    if (stop === 'refusal') return { kind: 'refused' };
    if (stop === 'schema_enforcement_failed') return { kind: 'schema-failed' };
    if (stop !== 'end_turn') return { kind: 'cut-off' };
    const text = message.content.findLast((block) => block.type === 'text')?.text ?? '';
    try {
      return { kind: 'completed', output: JSON.parse(text) as unknown };
    } catch {
      return { kind: 'schema-failed' };
    }
  };
}
