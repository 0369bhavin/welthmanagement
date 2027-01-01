import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import AuthPageLayout from '../../components/AuthPageLayout'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { setProfile } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [socialError, setSocialError] = useState('')
  const [signInError, setSignInError] = useState('')
  const [signingIn, setSigningIn] = useState(false)

  function getPostLoginDestination() {
    const from = location.state?.from
    if (!from?.pathname?.startsWith('/') || from.pathname.startsWith('//')) {
      return '/dashboard'
    }
    return {
      pathname: from.pathname,
      search: from.search || '',
      hash: from.hash || '',
    }
  }

  async function handleSocialLogin(providerName) {
    setSocialError('')

    try {
      const [
        {
          browserLocalPersistence,
          browserSessionPersistence,
          browserPopupRedirectResolver,
          FacebookAuthProvider,
          getAdditionalUserInfo,
          GoogleAuthProvider,
          setPersistence,
          signInWithPopup,
        },
        { auth },
      ] =
        await Promise.all([
          import('firebase/auth'),
          import('../../firebase'),
        ])
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence,
      )
      const provider = providerName === 'facebook'
        ? new FacebookAuthProvider()
        : new GoogleAuthProvider()
      const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver)
      const user = result.user

      setProfile({
        email: user.email,
        uid: user.uid,
        name: user.displayName || '',
        photoURL: user.photoURL,
      })

      const destination = providerName === 'google' ||
        getAdditionalUserInfo(result)?.isNewUser
        ? '/basic-information'
        : getPostLoginDestination()
      navigate(destination, { replace: true })
    } catch (error) {
      console.error(`${providerName} sign-in failed:`, error)
      if (error?.code !== 'auth/popup-closed-by-user') {
        const providerLabel = providerName === 'facebook' ? 'Facebook' : 'Google'
        const errorCode = error?.code
        const errorMessage = typeof error?.message === 'string' && error.message.trim()
          ? error.message.trim()
          : 'The browser did not provide more details.'
        setSocialError(`${providerLabel} sign-in failed${errorCode ? ` (${errorCode})` : ''}: ${errorMessage}`)
      }
    }
  }

  async function handleLogin(event) {
    event.preventDefault()
    setSignInError('')

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    const nextEmailError = emailPattern.test(email)
      ? ''
      : 'Please enter a valid email address.'
    const nextPasswordError = password
      ? ''
      : 'Please enter your password.'

    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)

    if (nextEmailError || nextPasswordError) {
      return
    }

    try {
      setSigningIn(true)
      const [
        {
          browserLocalPersistence,
          browserSessionPersistence,
          setPersistence,
          signInWithEmailAndPassword,
        },
        { auth },
      ] = await Promise.all([
        import('firebase/auth'),
        import('../../firebase'),
      ])
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence,
      )
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      )
      const user = credential.user

      setProfile({
        uid: user.uid,
        email: user.email,
        name: user.displayName || '',
      })

      navigate(getPostLoginDestination(), { replace: true })
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        setSignInError('No account was found with this email. Please create an account to continue.')
      } else if (error.code === 'auth/wrong-password') {
        setSignInError('The password is incorrect. Please try again.')
      } else if (error.code === 'auth/invalid-credential') {
        setSignInError('Email or password is incorrect. If you have not registered yet, please create an account.')
      } else if (error.code === 'auth/invalid-email') {
        setSignInError('Please enter a valid email address.')
      } else {
        setSignInError('Unable to sign in. Please try again.')
      }
    } finally {
      setSigningIn(false)
    }
  }

  return (
    <AuthPageLayout
      pageTitle="Sign in"
      headerMessage="Don't have an account?"
      headerLinkLabel="Get started"
      headerLinkTo="/register"
    >

          {/* Heading */}
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            WELCOME TO WEALTH!
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Sign in and start managing your wealth account.
          </p>

          {/* Form */}
          <form
            onSubmit={handleLogin}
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
                autoComplete="username"
                placeholder="Sample@gmail.com"
                value={email}
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? 'login-email-error' : undefined}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setEmailError('')
                  setSignInError('')
                }}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
                required
              />

              {emailError && (
                <p id="login-email-error" className="mt-2 text-sm text-red-600" role="alert">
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
                  autoComplete="current-password"
                  value={password}
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby={passwordError ? 'login-password-error' : undefined}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    setPasswordError('')
                    setSignInError('')
                  }}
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
                <p id="login-password-error" className="mt-2 text-sm text-red-600" role="alert">
                  {passwordError}
                </p>
              )}

            </div>

            {/* =================================================
                REMEMBER ME
            ================================================== */}
            <div className="flex items-center justify-between gap-4">

              <label className="flex cursor-pointer items-center gap-3 text-sm text-slate-600">

                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) =>
                    setRememberMe(event.target.checked)
                  }
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />

                <span>
                  Remember me on this device
                </span>

              </label>

              <Link
  to="/forgot-password"
  className="text-sm font-bold text-slate-700 hover:text-indigo-600"
>
  Forgot Password?
</Link>

            </div>

            {signInError && (
              <div className="space-y-1 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5" role="alert">
                <p className="text-sm text-red-700">{signInError}</p>
                {(signInError.startsWith('No account') ||
                  signInError.includes('If you have not registered')) && (
                  <Link to="/register" className="inline-block text-sm font-semibold text-indigo-600 underline underline-offset-2 hover:text-indigo-700">
                    Create an account
                  </Link>
                )}
              </div>
            )}

            {/* =================================================
                SIGN IN BUTTON
            ================================================== */}
            <button
              type="submit"
              disabled={signingIn}
              className="mt-5 w-70 rounded-full bg-[#4059e8] py-3.5 font-semibold text-white shadow-lg shadow-indigo-200 transition hover:bg-[#3d60d8]"
            >
              {signingIn ? 'Signing in...' : 'Sign in'}
            </button>

          </form>

          {/* =================================================
              SOCIAL LOGIN DIVIDER
          ================================================== */}
          <div className="mt-6 flex items-center">

            <span className="mr-4 whitespace-nowrap text-sm font-medium text-slate-400">
              Or sign in using:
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
