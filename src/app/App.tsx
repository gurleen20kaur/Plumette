import { Navigate, Route, Routes } from 'react-router'
import { LoginPage } from '../features/auth/LoginPage.tsx'
import { RedirectIfSignedIn } from '../features/auth/RedirectIfSignedIn.tsx'
import { RequireAuth } from '../features/auth/RequireAuth.tsx'
import { HomePage } from './HomePage.tsx'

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
      {/* Unknown URLs go home (and from there to /login if signed out). */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
