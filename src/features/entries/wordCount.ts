// Live word count for the editor. Must give the same number as the
// database's generated entries.word_count column (see the create_entries
// migration and ARCHITECTURE.md section 3). The database count is the
// official one; this one only shows progress while typing.
//
// Rule: split on spaces, tabs, newlines and the three spaces French
// typography uses (U+00A0 no-break, U+202F narrow no-break, U+2009 thin),
// keep only pieces containing at least one letter or digit (so standalone
// punctuation like "!", "?", "«", "»" is not counted), and count the rest.
// Both character lists are written out explicitly instead of \s or \p{L}
// because \s differs between JavaScript and Postgres, Postgres regexes do
// not support \p{L}, and [[:alnum:]] depends on server locale. Keep both
// lists identical to the SQL.
const WORD_SEPARATOR = /[ \t\n\r\f\v\u00a0\u202f\u2009]+/
const WORD_CHAR = /[0-9A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f]/

export function countWords(text: string): number {
  return text.split(WORD_SEPARATOR).filter((piece) => WORD_CHAR.test(piece))
    .length
}
