
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import AuthPageLayout from '../../components/AuthPageLayout'

export default function Otpvarification() {
  const location = useLocation()
  const [message, setMessage] = useState('')
  const [error, setError] = useState(() => location.state?.verificationError || '')
  const [loading, setLoading] = useState(false)

  async function handleCheckVerification() {
    setMessage('')
    setError('')

    try {
      setLoading(true)
      const [{ reload }, { auth }] = await Promise.all([
        import('firebase/auth'),
        import('../../firebase'),
      ])
      if (!auth.currentUser) {
        setError('Your account session has expired. Please sign in again.')
        return
      }

      await reload(auth.currentUser)
      if (auth.currentUser.emailVerified) {
        window.location.href = '/basic-information'
      } else {
        setError('Your email is not verified yet. Click the link in your email first.')
      }
    } catch {
      setError('Unable to check verification. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleResend() {
    setMessage('')
    setError('')

    try {
      setLoading(true)
      const [{ sendEmailVerification }, { auth }] = await Promise.all([
        import('firebase/auth'),
        import('../../firebase'),
      ])
      if (!auth.currentUser) {
        setError('Your account session has expired. Please sign in again.')
        return
      }

      await sendEmailVerification(auth.currentUser)
      setMessage('A new verification email has been sent.')
    } catch {
      setError('Unable to resend the verification email. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthPageLayout
      pageTitle="Verify your account"
      headerMessage="Already have an account?"
      headerLinkLabel="Sign in"
      headerLinkTo="/"
      containerClassName="flex min-h-screen w-full flex-col"
      headerClassName="flex items-center justify-end gap-3 px-6 pt-6 text-xs sm:px-10 lg:px-12 lg:pt-7"
      contentClassName="flex flex-1 items-center justify-center px-6 py-10 sm:px-10 lg:px-16"
    >
      <div className="w-full max-w-xl">

            {/* Heading */}
            <div>

              <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">
                VERIFY YOUR EMAIL
              </h1>

              <p className="mt-2 text-sm text-slate-500">
                Click the verification link we sent to your email address, then return here.
              </p>

            </div>

            {/* =================================================
                OTP FORM
            ================================================== */}
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleCheckVerification}
                disabled={loading}
                className="rounded-full bg-[#4059e8] px-8 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:bg-[#3d60d8] disabled:opacity-60"
              >
                {loading ? 'Checking...' : 'I verified my email'}
              </button>

              <button
                type="button"
                onClick={handleResend}
                disabled={loading}
                className="rounded-full border border-slate-200 px-8 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Resend email
              </button>
            </div>

            {message && <p className="mt-4 text-sm text-green-600" role="status">{message}</p>}
            {error && <p className="mt-4 text-sm text-red-600" role="alert">{error}</p>}

      </div>
    </AuthPageLayout>
  )
}
