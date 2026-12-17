/*
 * The blurred "editor" behind the auth card (Auth board in the design PDF).
 * Pure decoration: grey bars stand in for text, then the whole thing is
 * blurred. aria-hidden + pointer-events-none so screen readers and clicks
 * ignore it; the real page is the card on top.
 */
export function AuthBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 flex gap-6 p-6 pt-20 blur-[6px] select-none"
    >
      {/* Journal sheet, with a title bar and lines of "text" */}
      <div className="flex flex-[2.3] flex-col gap-6 rounded-r-[18px] rounded-l-[3px] bg-plumette-sheet/90 p-12 shadow-sheet">
        <div className="h-5 w-1/3 rounded-full bg-plumette-ink/40" />
        <div className="mt-10 flex flex-col gap-5">
          <div className="h-3 w-[85%] rounded-full bg-plumette-ink/20" />
          <div className="h-3 w-[70%] rounded-full bg-plumette-ink/20" />
          <div className="mt-6 h-3 w-[80%] rounded-full bg-plumette-ink/20" />
          <div className="h-3 w-[60%] rounded-full bg-spelling/30" />
          <div className="mt-6 h-3 w-[75%] rounded-full bg-phrasing/25" />
        </div>
      </div>
      {/* Assistant panel */}
      <div className="hidden flex-1 flex-col gap-4 rounded-2xl bg-plumette-panel/80 p-6 lg:flex">
        <div className="h-8 rounded-lg bg-plumette-track" />
        <div className="h-10 rounded-lg bg-plumette-raised/70" />
        <div className="h-10 rounded-lg bg-plumette-raised/70" />
      </div>
    </div>
  )
}
