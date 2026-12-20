import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'

type Tab = {
  label: string
  color: string // Tailwind class from the tab tokens in index.css
  to?: string // no `to` = its page isn't built yet
}

// Design/DESIGN.md §3. Only Entries has a page so far. The others are drawn,
// so the sidebar matches the design, but they are not links until their page
// exists: a link to an empty page is a dead end. Corrections is not in v1.
const TABS: Tab[] = [
  { label: 'Entries', to: '/entries', color: 'bg-tab-entries' },
  { label: 'Vocab', color: 'bg-tab-vocab' },
  { label: 'Profile', color: 'bg-tab-profile' },
  { label: 'Settings', color: 'bg-tab-settings' },
]

const tabShape =
  'flex min-h-[112px] items-center justify-center rounded-l-[12px] py-5 text-[15px] font-medium'
// Vertical text that reads bottom to top, like the tabs in the design.
// writing-mode keeps it real text, so screen readers read it normally.
const verticalText = '[writing-mode:vertical-rl] rotate-180'

export function SideTabs() {
  return (
    // Navigation, not an ARIA tablist: these are links to pages.
    <nav aria-label="Main" className="w-[62px] shrink-0">
      <ul className="flex flex-col items-end gap-1">
        {TABS.map((tab) => (
          <li key={tab.label}>
            {tab.to ? (
              // NavLink sets aria-current="page" itself, and stays active on
              // /entries/:id because it matches the start of the path.
              <NavLink
                to={tab.to}
                className={({ isActive }) =>
                  cn(
                    tabShape,
                    'outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                    isActive
                      ? // Active: sheet colour, wider, overlaps the sheet edge
                        'relative z-10 -mr-px w-[61px] bg-plumette-sheet/95'
                      : cn(
                          'w-[52px] shadow-[-2px_2px_0_rgba(42,31,23,0.12)]',
                          tab.color,
                        ),
                  )
                }
              >
                <span className={verticalText}>{tab.label}</span>
              </NavLink>
            ) : (
              // Not a link and not a focus stop until the page exists.
              <span
                aria-disabled="true"
                className={cn(
                  tabShape,
                  'w-[52px] cursor-not-allowed text-plumette-muted shadow-[-2px_2px_0_rgba(42,31,23,0.12)]',
                  tab.color,
                )}
              >
                <span className={verticalText}>{tab.label}</span>
                <span className="sr-only"> (coming soon)</span>
              </span>
            )}
          </li>
        ))}
        <li>
          {/* Assistant · soon: drawn disabled with a dashed border (DESIGN.md §3) */}
          <span
            aria-disabled="true"
            className={cn(
              tabShape,
              'w-[52px] cursor-not-allowed border border-dashed border-plumette-ink/40 bg-tab-assistant text-plumette-muted',
            )}
          >
            <span className={verticalText}>Assistant · soon</span>
          </span>
        </li>
      </ul>
    </nav>
  )
}
