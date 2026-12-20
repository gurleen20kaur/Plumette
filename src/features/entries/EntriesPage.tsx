import { PenLine } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

// The entries list (Design/DESIGN.md §4, PDF board "Entries"). For now only
// the header and "New entry". The list rows and delete are step 6, which
// you write: listEntries() and deleteEntry() in entriesApi.ts are ready.
export function EntriesPage() {
  return (
    <div className="flex items-start justify-between gap-6 border-b border-plumette-ink/15 pb-4">
      <div>
        <h1 className="font-serif text-[28px] leading-tight font-medium">
          Entries
        </h1>
        <p className="mt-1 text-sm text-plumette-muted">
          Your private journal. Newest first.
        </p>
      </div>
      <Button asChild>
        <Link to="/entries/new">
          <PenLine />
          New entry
        </Link>
      </Button>
    </div>
  )
}
