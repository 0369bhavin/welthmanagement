import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'

const Login = lazy(() => import('./pages/SIGNinRegister/Login'))
const Register = lazy(() => import('./pages/SIGNinRegister/Register'))
const ForgotPassword = lazy(() => import('./pages/SIGNinRegister/Forgotpassword'))
const Otpvarification = lazy(() => import('./pages/SIGNinRegister/Otpvarification'))
const BasicInformation = lazy(() => import('./pages/SIGNinRegister/BasicInformation'))
const Customerslist = lazy(() => import('./pages/Customers/Customerslist'))
const Knowledge = lazy(() => import('./pages/Knowledge'))
const Help = lazy(() => import('./pages/Help'))
const Pricing = lazy(() => import('./pages/Pricing'))
const PersonalSettings = lazy(() => import('./pages/PersonalSettings'))
const GlobalSettings = lazy(() => import('./pages/GlobalSettings'))

function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500" role="status">
        Checking your session…
      </div>
    )
  }

  return user
    ? children
    : <Navigate to="/login" replace state={{ from: location }} />
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center text-sm text-slate-500" role="status">
              Loading page...
            </div>
          }
        >
          <Routes>
            {/* Authentication */}
            <Route path="/" element={<Login />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route
              path="/otp-verification"
              element={
                <RequireAuth>
                  <Otpvarification />
                </RequireAuth>
              }
            />

            {/* Registration information */}
            <Route
              path="/basic-information"
              element={
                <RequireAuth>
                  <BasicInformation />
                </RequireAuth>
              }
            />

            {/* Customers */}
            <Route
              path="/customers-list"
              element={
                <RequireAuth>
                  <Customerslist />
                </RequireAuth>
              }
            />
            <Route
              path="/inbox"
              element={
                <RequireAuth>
                  <Customerslist />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard"
              element={
                <RequireAuth>
                  <Customerslist />
                </RequireAuth>
              }
            />
            <Route
              path="/knowledge"
              element={
                <RequireAuth>
                  <Knowledge />
                </RequireAuth>
              }
            />
            <Route
              path="/help"
              element={
                <RequireAuth>
                  <Help />
                </RequireAuth>
              }
            />
            <Route
              path="/pricing"
              element={
                <RequireAuth>
                  <Pricing />
                </RequireAuth>
              }
            />
            <Route
              path="/personal-settings"
              element={
                <RequireAuth>
                  <PersonalSettings />
                </RequireAuth>
              }
            />
            <Route
              path="/global-settings"
              element={
                <RequireAuth>
                  <GlobalSettings />
                </RequireAuth>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App