import { useEffect } from 'react'
import { Link } from 'react-router-dom'

export default function AuthPageLayout({
  children,
  pageTitle = 'Sign in',
  headerMessage,
  headerLinkLabel,
  headerLinkTo,
  containerClassName = 'flex min-h-screen w-full flex-col p-4 sm:p-8 lg:px-16 lg:py-8',
  headerClassName = 'flex items-center justify-end gap-3 text-sm',
  contentClassName = 'mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-4',
}) {
  useEffect(() => {
    document.title = `${pageTitle} | Wealthstep`
  }, [pageTitle])

  return (
    <div className="flex min-h-screen w-full bg-white font-sans">
      <a href="#auth-main" className="sr-only z-50 rounded-md bg-white px-4 py-3 font-semibold text-slate-900 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to main content
      </a>
      <div className={containerClassName}>
        <header className={headerClassName}>
          <span className="text-slate-500">{headerMessage}</span>
          <Link
            to={headerLinkTo}
            className="rounded-full border border-indigo-500 px-5 py-2 font-medium text-indigo-600 transition hover:bg-indigo-50"
          >
            {headerLinkLabel}
          </Link>
        </header>
        <main id="auth-main" tabIndex={-1} className={contentClassName}>{children}</main>
      </div>
    </div>
  )
}
