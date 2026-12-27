import { Link } from 'react-router-dom'
import { useState } from 'react'
import AuthPageLayout from '../../components/AuthPageLayout'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleForgotPassword(event) {
    event.preventDefault()

    setEmailError('')
    setMessage('')

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!emailPattern.test(email)) {
      setEmailError('Please enter a valid email address.')
      return
    }

    try {
      setLoading(true)

      const [{ sendPasswordResetEmail }, { auth }] = await Promise.all([
        import('firebase/auth'),
        import('../../firebase'),
      ])
      await sendPasswordResetEmail(auth, email)

      setMessage(
        'Password reset instructions have been sent to your email address.'
      )

      setEmail('')

    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        setEmailError('No account found with this email address.')
      } else if (error.code === 'auth/invalid-email') {
        setEmailError('Please enter a valid email address.')
      } else {
        setEmailError(
          'Unable to send reset instructions. Please try again.'
        )
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthPageLayout
      pageTitle="Reset password"
      headerMessage="Don't have an account?"
      headerLinkLabel="Get started"
      headerLinkTo="/register"
    >

          {/* Heading */}
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            FORGOT PASSWORD?
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Don't worry! Enter your registered email address to get
            password reset instructions.
          </p>

          {/* Form */}
          <form
            onSubmit={handleForgotPassword}
            noValidate
            className="mt-8 space-y-5"
          >

            {/* Email */}
            <div>

              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                Email address
              </label>

              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="Sample@gmail.com"
                value={email}
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? 'reset-email-error' : undefined}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setEmailError('')
                  setMessage('')
                }}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
                required
              />

              {/* Error */}
              {emailError && (
                <p
                  id="reset-email-error"
                  className="mt-2 text-sm text-red-600"
                  role="alert"
                >
                  {emailError}
                </p>
              )}

              {/* Success */}
              {message && (
                <p
                  className="mt-2 text-sm text-green-600"
                  role="status"
                >
                  {message}
                </p>
              )}

            </div>

            {/* Send Button */}
            <button
              type="submit"
              disabled={loading}
              className="mt-5 w-70 rounded-full bg-[#4059e8] py-3.5 font-semibold text-white shadow-lg shadow-indigo-200 transition hover:bg-[#3d60d8]"
            >
              {loading ? 'Sending...' : 'Send'}
            </button>

          </form>

          {/* =================================================
              BACK TO LOGIN
          ================================================== */}
          <div className="mt-8">

            <p className="text-sm text-slate-500">
              Remember your password?
            </p>

            <Link
  to="/"
  className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-indigo-600"
>
  <span className="text-lg">←</span>
  <span>Sign in</span>
</Link>

          </div>

    </AuthPageLayout>
  )
}
