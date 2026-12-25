import Anthropic from '@anthropic-ai/sdk';
import { activeReaderVersion, askClaude, askGemini, type AskModel } from '@/reader';

let ask: AskModel | undefined;

/** The AI service is the one named in the active Reader version, and only its own key is used. */
function connect(): AskModel | null {
  if (activeReaderVersion().provider === 'gemini') {
    const key = process.env['GEMINI_API_KEY'];
    return key ? askGemini(key) : null;
  }
  return process.env['ANTHROPIC_API_KEY'] ? askClaude(new Anthropic()) : null;
}

/**
 * Live reading is off unless it is switched on and a key is set. Deployed copies keep it off until
 * accounts and the daily limit exist, because the contract allows it for signed-in users only.
 */
export function liveReader(): AskModel | null {
  if (process.env['LIVE_READING'] !== 'on' || process.env.NODE_ENV === 'production') return null;
  ask ??= connect() ?? undefined;
  return ask ?? null;
}
