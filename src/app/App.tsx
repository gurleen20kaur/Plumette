import { Navigate, Route, Routes } from 'react-router'
import { LoginPage } from '../features/auth/LoginPage.tsx'
import { RedirectIfSignedIn } from '../features/auth/RedirectIfSignedIn.tsx'
import { RequireAuth } from '../features/auth/RequireAuth.tsx'
import { EntriesPage } from '../features/entries/EntriesPage.tsx'
import { EntryEditorPage } from '../features/entries/EntryEditorPage.tsx'
import { AppShell } from './AppShell.tsx'
import { StylePage } from './StylePage.tsx'

// Which URL shows which page. The router and AuthProvider wrap this in
// main.tsx, so tests can supply their own.
function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <RedirectIfSignedIn>
            <LoginPage />
          </RedirectIfSignedIn>
        }
      />
      {/* Layout route: every signed-in page renders inside AppShell's sheet.
          The guard is here once, not on each page. */}
      <Route
        path="/"
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/entries" replace />} />
        <Route path="entries" element={<EntriesPage />} />
        {/* A new entry has no id until its first save (ARCHITECTURE.md §6). */}
        <Route path="entries/new" element={<EntryEditorPage />} />
        <Route path="entries/:id" element={<EntryEditorPage />} />
      </Route>
      {/* Component reference page: dev server only, never in the Vercel build. */}
      {import.meta.env.DEV && <Route path="/style" element={<StylePage />} />}
      {/* Unknown URLs go home (and from there to /login if signed out). */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
