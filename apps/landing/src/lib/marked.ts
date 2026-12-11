/**
 * Dictionary strings mark highlighted words with `==double equals==` and
 * inline code with `backticks`, so translators can move both freely.
 */
export type Segment = { kind: 'text' | 'mark' | 'code'; text: string };

export function segments(input: string): Segment[] {
  return input
    .split(/(==[^=]+==|`[^`]+`)/)
    .filter(Boolean)
    .map((part) => {
      if (part.startsWith('==')) return { kind: 'mark', text: part.slice(2, -2) };
      if (part.startsWith('`')) return { kind: 'code', text: part.slice(1, -1) };
      return { kind: 'text', text: part };
    });
}

/** The string without its markers (for meta tags, image alt text). */
export const plain = (input: string) =>
  segments(input)
    .map((s) => s.text)
    .join('');
