import { useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import { Document } from '@tiptap/extension-document'
import { Paragraph } from '@tiptap/extension-paragraph'
import { Text } from '@tiptap/extension-text'
import { Placeholder, UndoRedo } from '@tiptap/extensions'
import { createEntry, updateEntry, type Entry } from './entriesApi.ts'
import { docToText, textToDoc } from './plainText.ts'
import { countWords } from './wordCount.ts'
import { EditorFooter } from './EditorFooter.tsx'

type Props = {
  // null = a new entry: nothing is stored until its first save
  entry: Entry | null
  // Called once, after a new entry's first save, with the stored row
  onCreated: (entry: Entry) => void
}

// "mardi 15 décembre 2026": the journal date in French (DESIGN.md §4)
const journalDate = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

// The editor sheet: title + date, the ruled TipTap body, and the footer.
// It keeps two copies of the entry:
//   title / text  what is on screen now
//   saved         what the database has (the row the last save returned)
// They differ exactly when there are unsaved changes.
export function EntryEditor({ entry, onCreated }: Props) {
  const [saved, setSaved] = useState({
    id: entry?.id ?? null,
    title: entry?.title ?? '',
    content: entry?.content ?? '',
  })
  const [title, setTitle] = useState(entry?.title ?? '')
  const [text, setText] = useState(entry?.content ?? '')
  const [phase, setPhase] = useState<'idle' | 'saving' | 'error'>('idle')
  const [savedThisVisit, setSavedThisVisit] = useState(false)
  // A new entry is dated today; an existing one keeps its creation date.
  const [date] = useState(() =>
    entry ? new Date(entry.created_at) : new Date(),
  )

  const editor = useEditor({
    // Plain text only (ARCHITECTURE.md §6): the three blocks plain text
    // needs, plus undo/redo and a placeholder. No bold, italic or lists, so
    // pasted formatting is dropped too.
    extensions: [
      Document,
      Paragraph,
      Text,
      UndoRedo,
      Placeholder.configure({ placeholder: 'Start writing in French…' }),
    ],
    content: textToDoc(entry?.content ?? ''),
    editorProps: {
      attributes: {
        // Ruled lines every 31.5px = the line-height (1.125rem × 1.75), so
        // the text sits on the lines. 14 lines tall even when empty.
        class:
          'ruled-lines mx-auto min-h-[441px] max-w-[65ch] font-serif text-[1.125rem] leading-[1.75] text-plumette-ink caret-plumette-oxblood outline-none',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Entry text',
      },
    },
    // Every keystroke: keep the plain-text copy in step with the editor.
    onUpdate: ({ editor }) => setText(docToText(editor.getJSON())),
  })

  // TODO(step 4, you write it): compare content with isSameContent() so
  // extra spaces and line breaks don't count (ARCHITECTURE.md §3).
  const hasChanges = text !== saved.content || title !== saved.title

  async function handleSave() {
    setPhase('saving')
    // An empty title is stored as null, never "" (title is nullable).
    const draft = { title: title === '' ? null : title, content: text }
    try {
      const row = saved.id
        ? await updateEntry(saved.id, draft)
        : await createEntry(draft)
      // Remember what the database now has, not what's on screen: if you
      // kept typing during the save, those newer words still count as
      // unsaved.
      setSaved({ id: row.id, title: row.title ?? '', content: row.content })
      setPhase('idle')
      setSavedThisVisit(true)
      if (!saved.id) onCreated(row)
    } catch {
      setPhase('error')
    }
  }

  const statusText =
    phase === 'saving'
      ? 'Saving…'
      : phase === 'error'
        ? "Couldn't save"
        : hasChanges
          ? 'Unsaved changes'
          : savedThisVisit
            ? 'Saved just now'
            : saved.id
              ? 'Saved'
              : ''

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-baseline justify-between gap-6 border-b border-plumette-ink/15 pb-3">
        <label htmlFor="entry-title" className="sr-only">
          Title
        </label>
        <input
          id="entry-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={200}
          placeholder="Untitled"
          className="min-w-0 flex-1 rounded-sm bg-transparent font-serif text-[28px] leading-tight font-medium text-plumette-ink caret-plumette-oxblood outline-none placeholder:text-plumette-muted focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <time
          dateTime={date.toISOString()}
          className="shrink-0 text-sm text-plumette-date"
        >
          {journalDate.format(date)}
        </time>
      </div>

      <EditorContent editor={editor} className="mt-6 flex-1" />

      <EditorFooter
        editor={editor}
        wordCount={countWords(text)}
        statusText={statusText}
        canSave={hasChanges && phase !== 'saving'}
        onSave={handleSave}
      />
    </div>
  )
}
