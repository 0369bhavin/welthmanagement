import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { financialCurrencies } from '../constants/financialCurrencies'
import useDialogAccessibility from '../hooks/useDialogAccessibility'
import SettingsLayout from './SettingsLayout'

const cards = [
  {
    id: 'notifications',
    icon: '🔔',
    title: 'Notifications',
    description: 'Choose how you receive updates about your Wealthstep account.',
    action: 'Set your notifications',
  },
  {
    id: 'personalization',
    icon: '🎨',
    title: 'Personalization',
    description: 'Keep your personal profile and account information up to date.',
    action: 'Manage your personalization',
    to: '/personal-settings',
  },
  {
    id: 'subscriptions',
    icon: '💳',
    title: 'Subscriptions',
    description: 'Compare Wealthstep plans and review your demo subscription status.',
    action: 'View plans',
    to: '/pricing',
  },
  {
    id: 'privacy',
    icon: '🔐',
    title: 'Privacy & security',
    description: 'Manage your sign-in details and connected accounts.',
    action: 'Browse our security',
    to: '/personal-settings#privacy-security',
  },
  {
    id: 'terms',
    icon: '📋',
    title: 'Terms & policy',
    description: 'Find information about the terms and policies for this service.',
    action: 'Learn more about policy',
  },
  {
    id: 'preferences',
    icon: '⚙️',
    title: 'Global preferences',
    description: 'Set a default currency for new financial profiles.',
    action: 'Edit your default',
  },
]

const informationalDialogs = {
  notifications: {
    title: 'Notifications',
    description: 'Notification delivery is not configured for this application yet.',
  },
  terms: {
    title: 'Terms & policy',
    description: 'Terms and policy documents have not been published in this application yet.',
  },
}

const primaryButtonClassName =
  'inline-flex min-h-9 items-center justify-center rounded-full border border-[#526cff] px-4 text-xs font-semibold text-[#4059e8] transition hover:bg-[#4059e8] hover:text-white'
const fieldClassName =
  'h-11 w-full rounded-lg border border-[#e4e7f0] bg-white px-3.5 text-sm text-[#3d4568] outline-none transition focus:border-[#7188ff] focus:ring-2 focus:ring-[#526cff]/10'

export default function GlobalSettings() {
  const { profile, setProfile } = useAuth()
  const [activeDialog, setActiveDialog] = useState('')
  const [defaultCurrency, setDefaultCurrency] = useState(
    () => profile?.globalPreferences?.defaultCurrency || 'INR',
  )
  const [saveMessage, setSaveMessage] = useState('')
  const dialogRef = useRef(null)

  function closeDialog() {
    setDefaultCurrency(profile?.globalPreferences?.defaultCurrency || 'INR')
    setActiveDialog('')
  }

  function savePreferences(event) {
    event.preventDefault()
    setProfile({
      globalPreferences: {
        ...(profile?.globalPreferences || {}),
        defaultCurrency,
      },
    })
    setSaveMessage('Your default currency has been saved.')
    setActiveDialog('')
  }

  useDialogAccessibility(Boolean(activeDialog), closeDialog, dialogRef)

  const activeInfo = informationalDialogs[activeDialog]

  return (
    <SettingsLayout
      eyebrow="Settings"
      title="Global Settings"
      description="Manage your general account preferences and settings."
    >
      {saveMessage && (
        <p role="status" className="mb-4 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {saveMessage}
        </p>
      )}

      <section className="rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-7">
        <p className="mb-7 text-center text-sm text-[#596383]">
          Manage your personal information, privacy, and preferences to make Wealthstep work better for you.
        </p>
        <div className="grid gap-x-8 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(({ id, icon, title, description, action, to }) => (
            <article key={id} className="flex min-w-0 flex-col items-start">
              <div className="flex items-center gap-2">
                <span className="text-xl" aria-hidden="true">{icon}</span>
                <h2 className="text-xs font-bold uppercase tracking-wide text-[#343b63]">{title}</h2>
              </div>
              <p className="mt-3 min-h-12 text-xs leading-5 text-[#596383]">{description}</p>
              {to ? (
                <Link to={to} className={primaryButtonClassName}>{action}</Link>
              ) : (
                <button type="button" onClick={() => { setSaveMessage(''); setActiveDialog(id) }} className={primaryButtonClassName}>
                  {action}
                </button>
              )}
            </article>
          ))}
        </div>
      </section>

      {activeDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#151a35]/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDialog()
          }}
        >
          <section
            ref={dialogRef}
            tabIndex={-1}
            aria-labelledby="settings-dialog-title"
            aria-modal="true"
            className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl focus:outline-none sm:p-7"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="settings-dialog-title" className="text-lg font-bold text-[#252a4a]">
                  {activeDialog === 'preferences' ? 'Global preferences' : activeInfo?.title}
                </h2>
                {activeInfo && <p className="mt-2 text-sm leading-6 text-[#68708f]">{activeInfo.description}</p>}
              </div>
              <button type="button" onClick={closeDialog} className="rounded-md px-2 py-1 text-lg text-[#596383] hover:bg-[#f5f6fb]" aria-label="Close dialog">
                ×
              </button>
            </div>

            {activeDialog === 'preferences' ? (
              <form onSubmit={savePreferences} className="mt-5">
                <label htmlFor="default-currency" className="mb-1.5 block text-xs font-medium text-[#68708f]">
                  Default currency for new financial profiles
                </label>
                <select
                  id="default-currency"
                  value={defaultCurrency}
                  onChange={(event) => setDefaultCurrency(event.target.value)}
                  className={fieldClassName}
                >
                  {financialCurrencies.map(({ code, label }) => (
                    <option key={code} value={code}>{code} — {label}</option>
                  ))}
                </select>
                <div className="mt-5 flex justify-end gap-3">
                  <button type="button" onClick={closeDialog} className="min-h-10 rounded-lg border border-[#dfe3ef] px-4 text-sm font-medium text-[#68708f] hover:bg-[#f8f9fc]">
                    Cancel
                  </button>
                  <button type="submit" className="min-h-10 rounded-lg bg-[#4059e8] px-4 text-sm font-semibold text-white hover:bg-[#4059e8]">
                    Save preference
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-5 flex justify-end">
                <button type="button" onClick={closeDialog} className="min-h-10 rounded-lg bg-[#4059e8] px-4 text-sm font-semibold text-white hover:bg-[#4059e8]">
                  Close
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </SettingsLayout>
  )
}
