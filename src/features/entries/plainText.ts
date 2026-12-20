import type { JSONContent } from '@tiptap/react'

// The database and the editor hold the same entry in different shapes:
//   database (entries.content): one plain string, lines separated by "\n"
//   TipTap:                     a document of paragraphs, one per line
// These two functions translate between them. Decided (ARCHITECTURE.md §6):
// plain text only, so a paragraph holds text and nothing else (no bold,
// no italic). The word count, the edit trigger and the AI matching all read
// the plain string, so they keep working unchanged.

// "Je suis allé.\nJ'ai mangé." -> two paragraphs. An empty line becomes an
// empty paragraph, so blank lines survive the round trip. Windows line
// endings (\r\n, e.g. in pasted text) count as one line break.
export function textToDoc(text: string): JSONContent {
  return {
    type: 'doc',
    content: text
      .split(/\r\n|\r|\n/)
      .map((line) =>
        line === ''
          ? { type: 'paragraph' }
          : { type: 'paragraph', content: [{ type: 'text', text: line }] },
      ),
  }
}

// The reverse: each paragraph's text, joined with "\n".
export function docToText(doc: JSONContent): string {
  return (doc.content ?? [])
    .map((paragraph) =>
      (paragraph.content ?? []).map((node) => node.text ?? '').join(''),
    )
    .join('\n')
}
