import { z } from 'zod';
import active from './versions/active.json';
import v1 from './versions/1.0.0.json';
import v1_1 from './versions/1.1.0.json';

export const readerVersionSchema = z.strictObject({
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  provider: z.enum(['claude', 'gemini']),
  model: z.string().min(1),
  effort: z.enum(['low', 'medium', 'high']),
  instructions: z.array(z.string().min(1)).min(1),
});

export type ReaderVersion = z.infer<typeof readerVersionSchema>;

const versions = [v1, v1_1].map((version) => readerVersionSchema.parse(version));

/** Going back to an earlier version takes one change, in `versions/active.json`. */
export function activeReaderVersion(): ReaderVersion {
  const found = versions.find(({ version }) => version === active.active);
  if (!found) throw new Error(`Reader version ${active.active} does not exist`);
  return found;
}
