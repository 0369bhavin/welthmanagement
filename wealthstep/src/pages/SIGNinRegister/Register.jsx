import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import AuthPageLayout from '../../components/AuthPageLayout'

export default function Register() {
  const navigate = useNavigate()
  const { setProfile } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [socialError, setSocialError] = useState('')
  const [registrationError, setRegistrationError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSocialLogin(providerName) {
    setSocialError('')

    try {
      const [
        { browserPopupRedirectResolver, FacebookAuthProvider, getAdditionalUserInfo, GoogleAuthProvider, signInWithPopup },
        { auth },
      ] =
        await Promise.all([
          import('firebase/auth'),
          import('../../firebase'),
        ])
      const provider = providerName === 'facebook'
        ? new FacebookAuthProvider()
        : new GoogleAuthProvider()
      const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver)
      const user = result.user

      setProfile({
        uid: user.uid,
        email: user.email,
        name: user.displayName || '',
        photoURL: user.photoURL,
      })

      navigate(
        providerName === 'google' || getAdditionalUserInfo(result)?.isNewUser
          ? '/basic-information'
          : '/dashboard',
        { replace: true },
      )
    } catch (error) {
      if (error.code !== 'auth/popup-closed-by-user') {
        setSocialError('Could not sign in. Please try again.')
      }
    }
  }

  async function handleRegister(event) {
    event.preventDefault()
    setRegistrationError('')

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    const passwordPattern = /^(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/

    const nextEmailError = emailPattern.test(email)
      ? ''
      : 'Please enter a valid email address.'
    const nextPasswordError = passwordPattern.test(password)
      ? ''
      : 'Password must be at least 6 characters and include a number and a special character.'

    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)

    if (nextEmailError || nextPasswordError) {
      return
    }

    try {
      setLoading(true)
      const [{ createUserWithEmailAndPassword, sendEmailVerification }, { auth }] = await Promise.all([
        import('firebase/auth'),
        import('../../firebase'),
      ])
      const credential = await createUserWithEmailAndPassword(auth, email, password)

      setProfile({
        uid: credential.user.uid,
        email,
        name: '',
      })
      try {
        await sendEmailVerification(credential.user)
        navigate('/otp-verification', { replace: true })
      } catch (error) {
        console.error('Account created, but verification email could not be sent:', error)
        navigate('/otp-verification', {
          replace: true,
          state: {
            verificationError: 'Your account was created, but the verification email could not be sent. Try resending it below.',
          },
        })
      }
    } catch (error) {
      if (error.code === 'auth/email-already-in-use') {
        setRegistrationError('An account with this email already exists.')
      } else if (error.code === 'auth/weak-password') {
        setRegistrationError('Please choose a stronger password.')
      } else {
        setRegistrationError('Unable to create your account. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthPageLayout
      pageTitle="Create account"
      headerMessage="Already have an account?"
      headerLinkLabel="Sign in"
      headerLinkTo="/login"
    >

          {/* Heading */}
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            CREATE AN ACCOUNT
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Create your account to start managing your wealth.
          </p>

          {/* Form */}
          <form
            onSubmit={handleRegister}
            noValidate
            className="mt-6 space-y-4"
          >

            {/* =================================================
                EMAIL
            ================================================== */}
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
                aria-describedby={emailError ? 'register-email-error' : undefined}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setEmailError('')
                }}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
                required
              />

              {emailError && (
                <p id="register-email-error" className="mt-2 text-sm text-red-600" role="alert">
                  {emailError}
                </p>
              )}

            </div>

            {/* =================================================
                PASSWORD
            ================================================== */}
            <div>

              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                Password
              </label>

              <div className="relative">

                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby={passwordError ? 'register-password-error' : undefined}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    setPasswordError('')
                  }}
                  minLength={6}
                  pattern="(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}"
                  title="Use at least 6 characters, including at least one number and one special character."
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-20 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
                  required
                />

                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() =>
                    setShowPassword((visible) => !visible)
                  }
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500 hover:text-slate-700"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>

              </div>

              {passwordError && (
                <p id="register-password-error" className="mt-2 text-sm text-red-600" role="alert">
                  {passwordError}
                </p>
              )}

            </div>

            {/* =================================================
                REMEMBER ME
            ================================================== */}
            <p className="text-xs leading-5 text-slate-500" role="note">
              Terms and privacy information have not been published yet. This preview does not request agreement to unpublished terms.
            </p>

            {/* =================================================
                SIGN IN BUTTON
            ================================================== */}
            <button
              type="submit"
              disabled={loading}
              className="mt-5 w-70 rounded-full bg-[#4059e8] py-3.5 font-semibold text-white shadow-lg shadow-indigo-200 transition hover:bg-[#3d60d8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? 'Creating account...' : 'Create an account'}
            </button>

          </form>

          {registrationError && (
            <p className="mt-3 text-sm text-red-600" role="alert">
              {registrationError}
            </p>
          )}

          {/* =================================================
              SOCIAL LOGIN DIVIDER
          ================================================== */}
          <div className="mt-6 flex items-center">

            <span className="mr-4 whitespace-nowrap text-sm font-medium text-slate-400">
            Or create an account using:
            </span>

            <div className="flex-1 border-t border-slate-100" />

          </div>

          {/* =================================================
              SOCIAL LOGIN
          ================================================== */}
          <div className="mt-4 flex gap-4">

            {/* Facebook */}
            <button
              type="button"
              onClick={() => handleSocialLogin('facebook')}
              className="flex flex-1 items-center justify-center gap-2 rounded-full border border-slate-100 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:shadow"
            >
              <span className="text-lg font-bold text-blue-600">
                f
              </span>

              <span>
                Facebook
              </span>
            </button>

            {/* Google */}
            <button
              type="button"
              onClick={() => handleSocialLogin('google')}
              className="flex flex-1 items-center justify-center gap-2 rounded-full border border-slate-100 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:shadow"
            >
              <span className="text-lg font-bold">

                <span className="text-blue-500">G</span>
                <span className="text-red-500">o</span>
                <span className="text-yellow-500">o</span>
                <span className="text-blue-500">g</span>
                <span className="text-green-500">l</span>
                <span className="text-red-500">e</span>

              </span>
            </button>

          </div>

          {socialError && (
            <p className="mt-3 text-center text-sm text-red-600" role="alert">
              {socialError}
            </p>
          )}

    </AuthPageLayout>
  )
}
