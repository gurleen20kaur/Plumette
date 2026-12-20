import { Outlet } from 'react-router'
import { SideTabs } from './SideTabs.tsx'
import { UserMenu } from './UserMenu.tsx'

/*
 * The frame around every signed-in page (Design/DESIGN.md §3, PDF boards
 * Entries and Main): the header (wordmark + avatar), the vertical index tabs
 * and the cream sheet. App.tsx uses it once as a layout route, so it stays
 * mounted while you move between pages; each page renders inside the sheet
 * through <Outlet />. No right-hand panel in v1 (decided): the sheet takes
 * the full width.
 */
export function AppShell() {
  return (
    <div className="flex min-h-svh flex-col pr-8 pb-8">
      <header className="flex h-24 shrink-0 items-center justify-between pl-[70px]">
        {/* Wordmark: Lora 28px. alt="" because the word right next to it
            already names it. */}
        <p className="flex items-center gap-2.5 font-serif text-[28px] leading-tight">
          <img src="/Plumette-logo.svg" alt="" className="h-7 w-auto" />
          Plumette
        </p>
        <UserMenu />
      </header>

      <div className="flex flex-1">
        <SideTabs />
        {/* The sheet: 3px left / 18px right radius, stacked-page shadow */}
        <main className="flex min-w-0 flex-1 flex-col rounded-l-[3px] rounded-r-[18px] bg-plumette-sheet/95 px-12 pt-[34px] pb-7 shadow-sheet">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
