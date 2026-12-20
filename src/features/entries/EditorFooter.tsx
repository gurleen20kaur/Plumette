import type { Editor } from '@tiptap/react'
import { Bookmark, PenLine } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

type Props = {
  // For the accent keys (step 3): they insert a character at the caret
  // with editor.chain().focus().insertContent('é').run()
  editor: Editor | null
  wordCount: number
  statusText: string
  canSave: boolean
  onSave: () => void
}

// Under the editor (Design/DESIGN.md §4 "Footer", PDF board "Main"):
// word count, save status and the Autosave switch on top; accents and the
// two buttons below.
export function EditorFooter({
  wordCount,
  statusText,
  canSave,
  onSave,
}: Props) {
  return (
    <footer className="mt-6 border-t border-dashed border-plumette-ink/25 pt-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-plumette-muted">
          <strong className="font-bold text-plumette-ink">{wordCount}</strong>{' '}
          {wordCount === 1 ? 'word' : 'words'}
        </p>
        <div className="flex items-center gap-3 text-sm">
          {/* Live region: always in the page, only its text changes, so
              screen readers announce "Saving…", "Saved just now"… */}
          <p role="status" className="text-plumette-muted">
            {statusText}
          </p>
          <Label htmlFor="autosave">Autosave</Label>
          {/* Disabled until the autosave timing is built (step 5), so it
              never pretends to work. */}
          <Switch id="autosave" checked={false} disabled />
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between gap-6">
        {/* Step 3 (you write it): the ACCENTS label and <AccentKeys editor={editor} /> go here. */}
        <div />
        <div className="flex w-[176px] flex-col gap-2.5">
          <Button variant="secondary" onClick={onSave} disabled={!canSave}>
            <Bookmark />
            Save entry
          </Button>
          <Button disabled aria-describedby="check-coming-soon">
            <PenLine />
            Check writing
          </Button>
          <p id="check-coming-soon" className="text-xs text-plumette-muted">
            Check writing is coming soon.
          </p>
        </div>
      </div>
    </footer>
  )
}
