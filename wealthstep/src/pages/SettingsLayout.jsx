import { Link, useLocation } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import MainNavigation from '../components/MainNavigation'

function getProfileName(user, profile) {
  const accountEmail = user?.email || profile?.email || ''
  const emailName = accountEmail.split('@')[0]?.trim()
  const savedName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ')
  const storedName = (profile?.name || '').trim()
  const providerName = (user?.displayName || '').trim()

  return (
    savedName ||
    (storedName.toLowerCase() !== emailName?.toLowerCase() ? storedName : '') ||
    (providerName.toLowerCase() !== emailName?.toLowerCase() ? providerName : '')
  )
}

function SettingsLink({ to, active, children, onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`rounded-lg px-4 py-3 text-sm transition ${
        active
          ? 'bg-[#4059e8] font-medium text-white shadow-[0_4px_12px_rgba(82,108,255,0.3)]'
          : 'text-[#aeb5d2] hover:bg-white/10 hover:text-white'
      }`}
    >
      {children}
    </Link>
  )
}

export function AppHeader({ onMenuClick, menuExpanded = false, menuButtonRef }) {
  const { user, profile } = useAuth()
  const profileName = getProfileName(user, profile)

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-[#eceef5] bg-white px-4 sm:px-7">
      <Link
        to="/dashboard"
        className="text-lg font-extrabold tracking-tight text-[#343b63]"
        aria-label="Wealthstep home"
      >
        wealth<span className="text-[#4059e8]">step</span>
      </Link>
      <div className="flex items-center gap-3 sm:gap-5">
        {profileName && (
          <span className="hidden max-w-[220px] truncate text-sm font-medium text-[#68708f] sm:inline" title={profileName}>
            {profileName}
          </span>
        )}
        <div
          className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#4059e8] text-sm font-semibold text-white"
          role="img"
          aria-label={profileName ? `Account profile for ${profileName}` : 'Account profile'}
        >
          {user?.photoURL || profile?.photoURL
            ? <img src={user?.photoURL || profile?.photoURL} alt="" className="h-full w-full rounded-full object-cover" />
            : profileName
              ? profileName.charAt(0).toUpperCase()
              : (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M5 21a7 7 0 0 1 14 0" />
                  </svg>
                )}
        </div>
        {onMenuClick && (
          <button
            ref={menuButtonRef}
            type="button"
            onClick={onMenuClick}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#68708f] transition hover:bg-[#f5f6fb] lg:hidden"
            aria-label="Open navigation menu"
            aria-controls="mobile-site-navigation"
            aria-expanded={menuExpanded}
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        )}
      </div>
    </header>
  )
}

export function AppSidebar({ activePath, onNavigate }) {
  const resolvedActivePath =
    activePath === '/basic-information' ? '/customers-list' : activePath
  const isActive = (path) => resolvedActivePath === path
  const linkProps = (path) => ({
    to: path,
    active: isActive(path),
    onClick: onNavigate,
  })

  return (
    <div className="h-full overflow-y-auto bg-[#202653] px-3 py-6 text-[#aeb5d2]">
      <MainNavigation
        activePath={resolvedActivePath}
        onNavigate={onNavigate}
        className="flex flex-col gap-1"
      />
      <nav aria-label="Other information" className="mt-8 flex flex-col gap-1">
        <p className="mb-1 px-4 text-[10px] font-semibold uppercase tracking-wider text-[#aeb5d2]">
          Other Information
        </p>
        <SettingsLink {...linkProps('/knowledge')}>Knowledge</SettingsLink>
        <SettingsLink {...linkProps('/pricing')}>Pricing</SettingsLink>
        <SettingsLink {...linkProps('/help')}>Help</SettingsLink>
      </nav>
      <nav aria-label="Settings pages" className="mt-8 flex flex-col gap-1">
        <p className="mb-1 px-4 text-[10px] font-semibold uppercase tracking-wider text-[#aeb5d2]">
          Settings
        </p>
        <SettingsLink {...linkProps('/personal-settings')}>Personal Settings</SettingsLink>
        <SettingsLink {...linkProps('/global-settings')}>Global Settings</SettingsLink>
      </nav>
    </div>
  )
}

export default function SettingsLayout({
  eyebrow = 'Settings',
  title,
  description,
  contentWidthClassName = 'max-w-6xl',
  showPageHeading = true,
  children,
}) {
  const location = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const mobileMenuRef = useRef(null)
  const menuButtonRef = useRef(null)
  const pageHeadingRef = useRef(null)
  const wasMobileMenuOpen = useRef(false)

  useEffect(() => {
    document.title = title ? `${title} | Wealthstep` : 'Wealthstep'
    pageHeadingRef.current?.focus()
  }, [location.pathname, title])

  useEffect(() => {
    if (mobileMenuOpen) {
      wasMobileMenuOpen.current = true
      mobileMenuRef.current?.querySelector('button, a[href]')?.focus()
      return undefined
    }
    if (wasMobileMenuOpen.current) {
      wasMobileMenuOpen.current = false
      menuButtonRef.current?.focus()
    }
    return undefined
  }, [mobileMenuOpen])

  function handleMobileMenuKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      setMobileMenuOpen(false)
      return
    }
    if (event.key !== 'Tab') return
    const focusable = [...(mobileMenuRef.current?.querySelectorAll('a[href], button:not([disabled])') || [])]
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  useEffect(() => {
    if (!location.hash) return
    document.getElementById(location.hash.slice(1))?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    })
  }, [location.hash, location.pathname])

  return (
    <div className="min-h-screen bg-[#f7f8fc] text-[#252a4a]">
      <a href="#main-content" className="sr-only z-[60] rounded-md bg-white px-4 py-3 font-semibold text-[#252a4a] focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to main content
      </a>
      <AppHeader
        onMenuClick={() => setMobileMenuOpen(true)}
        menuExpanded={mobileMenuOpen}
        menuButtonRef={menuButtonRef}
      />

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <div
            id="mobile-site-navigation"
            ref={mobileMenuRef}
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
            onKeyDown={handleMobileMenuKeyDown}
            className="relative h-full w-56 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-2 top-2 z-10 rounded-md bg-white px-3 py-2 text-xs font-semibold text-[#252a4a]"
            >
              Close navigation
            </button>
            <AppSidebar
              activePath={location.pathname}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1440px]">
        <aside className="hidden w-56 shrink-0 lg:block">
          <AppSidebar activePath={location.pathname} />
        </aside>

        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 px-4 py-7 sm:px-7 lg:px-10 lg:py-9">
          <div className={`mx-auto w-full ${contentWidthClassName}`}>
            {showPageHeading && (
              <div className="mb-7">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#4059e8]">{eyebrow}</p>
                <h1 ref={pageHeadingRef} tabIndex={-1} className="mt-2 text-2xl font-bold tracking-tight text-[#252a4a] focus:outline-none sm:text-3xl">{title}</h1>
                {description && <p className="mt-2 text-sm text-[#596383]">{description}</p>}
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
