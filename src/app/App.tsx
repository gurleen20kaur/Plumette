import { Navigate, Route, Routes } from 'react-router'
import { LoginPage } from '../features/auth/LoginPage.tsx'
import { RedirectIfSignedIn } from '../features/auth/RedirectIfSignedIn.tsx'
import { RequireAuth } from '../features/auth/RequireAuth.tsx'
import { HomePage } from './HomePage.tsx'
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
      <Route
        path="/"
        element={
          <RequireAuth>
            <HomePage />
          </RequireAuth>
        }
      />
      {/* Component reference page: dev server only, never in the Vercel build. */}
      {import.meta.env.DEV && <Route path="/style" element={<StylePage />} />}
      {/* Unknown URLs go home (and from there to /login if signed out). */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
