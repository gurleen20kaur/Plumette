import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { getEntry, type Entry } from './entriesApi.ts'
import { EntryEditor } from './EntryEditor.tsx'

// Route target for /entries/new and /entries/:id. It loads the entry, then
// hands it to <EntryEditor>.
//
// The tricky part is the `key` on <EntryEditor>. React keeps a component's
// state (the text, the caret, undo history) as long as its key stays the
// same, and starts over when the key changes. We want:
//   /entries/new → first save → /entries/:id   SAME editor (you're typing)
//   any entry → a different entry, or New entry  FRESH editor
// So after a first save we move to /entries/:id carrying the old key in the
// navigation state, and the editor isn't rebuilt under your fingers.
export function EntryEditorPage() {
  const { id } = useParams() // undefined on /entries/new
  const location = useLocation()
  const navigate = useNavigate()
  const [loaded, setLoaded] = useState<Entry | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const keyFromSave = (location.state as { editorKey?: string } | null)
    ?.editorKey
  const editorKey = keyFromSave ?? id ?? `new-${location.key}`

  useEffect(() => {
    // Nothing to load for a new entry, or if we already have this one
    // (it was just created here).
    if (!id || loaded?.id === id) return
    let cancelled = false
    getEntry(id).then(
      (entry) => {
        if (!cancelled) setLoaded(entry)
      },
      () => {
        if (!cancelled) setLoadError(id)
      },
    )
    // If you leave before the answer arrives, ignore it.
    return () => {
      cancelled = true
    }
  }, [id, loaded?.id])

  function handleCreated(entry: Entry) {
    setLoaded(entry)
    // replace: Back shouldn't return to an empty /entries/new
    navigate(`/entries/${entry.id}`, {
      replace: true,
      state: { editorKey },
    })
  }

  if (!id) {
    return (
      <EntryEditor key={editorKey} entry={null} onCreated={handleCreated} />
    )
  }

  if (loadError === id) {
    // RLS hides other people's entries, so "not yours" also lands here.
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="font-serif text-[28px] font-medium">
          This entry isn't here
        </h1>
        <p className="text-plumette-muted">
          It may have been deleted, or the link is wrong.
        </p>
        <Link to="/entries" className="underline underline-offset-4">
          Back to your entries
        </Link>
      </div>
    )
  }

  if (loaded?.id !== id) {
    return (
      <p role="status" className="text-plumette-muted">
        Loading…
      </p>
    )
  }

  return (
    <EntryEditor key={editorKey} entry={loaded} onCreated={handleCreated} />
  )
}
