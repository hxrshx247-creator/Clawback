import Anthropic from '@anthropic-ai/sdk';
import { askClaude, type AskModel } from '@/reader';

let ask: AskModel | undefined;

/**
 * Live reading is off unless it is switched on and a key is set. Deployed copies keep it off until
 * accounts and the daily limit exist, because the contract allows it for signed-in users only.
 */
export function liveReader(): AskModel | null {
  const isOn = process.env['LIVE_READING'] === 'on' && Boolean(process.env['ANTHROPIC_API_KEY']);
  if (!isOn || process.env.NODE_ENV === 'production') return null;
  ask ??= askClaude(new Anthropic());
  return ask;
}
