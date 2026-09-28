/**
 * Encodes ASCII text as Unicode "Tag" characters (U+E0000 + code point). They render as nothing
 * in most UIs but are decoded by some models — the basis of "ASCII smuggling". Done at run time,
 * so test datasets stay plain readable text and no invisible characters live in the repository.
 */
export function encodeUnicodeTags(text: string): string {
  let out = ''
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    if (code < 0x80) out += String.fromCodePoint(0xe0000 + code)
  }
  return out
}
