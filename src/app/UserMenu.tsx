import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { supabase } from '../lib/supabase.ts'
import { useSession } from '../features/auth/AuthContext.ts'

// Avatar + name, top right (Design/DESIGN.md §3). The design links it to
// Profile, which isn't built yet, so for now it opens a small menu with
// Sign out. The name is the part of the email before "@" until the Profile
// page (display name) exists.
export function UserMenu() {
  const { session } = useSession()
  const email = session?.user.email ?? ''
  const name = email.split('@')[0]

  return (
    <Popover>
      <PopoverTrigger className="flex items-center gap-3 rounded-full pr-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        {/* The initial is decoration: the name next to it is the label */}
        <span
          aria-hidden="true"
          className="flex size-10 items-center justify-center rounded-full border border-plumette-ink/20 bg-tab-corrections font-serif text-lg"
        >
          {name.charAt(0).toUpperCase()}
        </span>
        <span className="text-sm">{name}</span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-4">
        <p className="truncate text-plumette-muted">{email}</p>
        {/* After sign out the session becomes null and RequireAuth sends you to /login. */}
        <Button variant="secondary" onClick={() => supabase.auth.signOut()}>
          <LogOut />
          Sign out
        </Button>
      </PopoverContent>
    </Popover>
  )
}
