import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import SettingsLayout from './SettingsLayout'

const fieldClassName =
  'h-11 w-full rounded-lg border border-[#e4e7f0] bg-white px-3.5 text-sm text-[#3d4568] outline-none transition placeholder:text-[#68708f] focus:border-[#7188ff] focus:ring-2 focus:ring-[#526cff]/10'
const primaryButtonClassName =
  'inline-flex min-h-10 items-center justify-center rounded-lg bg-[#4059e8] px-5 text-sm font-semibold text-white transition hover:bg-[#4059e8] disabled:cursor-not-allowed disabled:opacity-60'
const secondaryButtonClassName =
  'inline-flex min-h-10 items-center justify-center rounded-lg border border-[#dfe3ef] bg-white px-5 text-sm font-medium text-[#68708f] transition hover:bg-[#f8f9fc] disabled:cursor-not-allowed disabled:opacity-60'
const passwordPattern = /^(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/

function getProfileFields(profile) {
  const savedName = (profile?.name || '').trim()
  const emailName = profile?.email?.split('@')[0]?.trim()
  const nameMatchesEmail = savedName.toLowerCase() === emailName?.toLowerCase()
  const nameParts = (nameMatchesEmail ? '' : savedName).split(/\s+/).filter(Boolean)

  return {
    firstName: profile?.firstName || nameParts[0] || '',
    lastName: profile?.lastName || nameParts.slice(1).join(' '),
    occupation: profile?.occupation || '',
    company: profile?.company || '',
    city: profile?.city || '',
    zipCode: profile?.zipCode || '',
  }
}

function getAuthErrorMessage(error) {
  switch (error?.code) {
    case 'auth/requires-recent-login':
      return 'For your security, sign out and sign back in before trying again.'
    case 'auth/email-already-in-use':
      return 'That email address is already associated with another account.'
    case 'auth/invalid-email':
      return 'Enter a valid email address.'
    case 'auth/weak-password':
      return 'Choose a stronger password.'
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'The password you entered is incorrect.'
    case 'auth/credential-already-in-use':
    case 'auth/provider-already-linked':
      return 'That sign-in method is already connected to an account.'
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.'
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled for this application.'
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Allow popups and try again.'
    case 'auth/network-request-failed':
      return 'A network error interrupted the request. Check your connection and try again.'
    default:
      return error?.message || 'Unable to complete this request. Please try again.'
  }
}

function SettingsField({ label, id, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-[#68708f]">
        {label}
      </label>
      {children}
    </div>
  )
}

function SecurityRow({ title, detail, action, children }) {
  return (
    <article className="rounded-xl border border-[#eceef5] bg-white p-4 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#343b63]">{title}</h3>
          {detail && <p className="mt-1 break-all text-sm text-[#596383]">{detail}</p>}
        </div>
        {action}
      </div>
      {children}
    </article>
  )
}

export default function PersonalSettings() {
  const { user, profile, setProfile } = useAuth()
  const navigate = useNavigate()
  const [fields, setFields] = useState(() => getProfileFields(profile))
  const [formStatus, setFormStatus] = useState({ type: '', message: '' })
  const [savingProfile, setSavingProfile] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [emailValue, setEmailValue] = useState(user?.email || profile?.email || '')
  const [emailPassword, setEmailPassword] = useState('')
  const [emailStatus, setEmailStatus] = useState({ type: '', message: '' })
  const [savingEmail, setSavingEmail] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordStatus, setPasswordStatus] = useState({ type: '', message: '' })
  const [savingPassword, setSavingPassword] = useState(false)
  const [providerIds, setProviderIds] = useState(
    () => user?.providerData?.map(({ providerId }) => providerId) || [],
  )
  const [providerBusy, setProviderBusy] = useState('')
  const [providerStatus, setProviderStatus] = useState({ type: '', message: '' })

  const hasPasswordProvider = useMemo(
    () => providerIds.includes('password'),
    [providerIds],
  )
  const accountEmail = user?.email || profile?.email || ''

  function updateField(key, value) {
    setFields((currentFields) => ({ ...currentFields, [key]: value }))
    setFormStatus({ type: '', message: '' })
  }

  function cancelProfileChanges() {
    setFields(getProfileFields(profile))
    setFormStatus({ type: '', message: '' })
  }

  async function saveProfile(event) {
    event.preventDefault()
    const firstName = fields.firstName.trim()
    const lastName = fields.lastName.trim()
    const zipCode = fields.zipCode.trim()

    if (!firstName || !lastName) {
      setFormStatus({ type: 'error', message: 'Enter both your first and last name.' })
      return
    }

    if (zipCode && !/^\d{4,10}$/.test(zipCode)) {
      setFormStatus({ type: 'error', message: 'Enter a valid ZIP or postal code.' })
      return
    }

    setSavingProfile(true)
    setFormStatus({ type: '', message: '' })

    try {
      const name = `${firstName} ${lastName}`.trim()
      if (user && user.displayName !== name) {
        const { updateProfile } = await import('firebase/auth')
        await updateProfile(user, { displayName: name })
      }

      setProfile({
        firstName,
        lastName,
        occupation: fields.occupation.trim(),
        company: fields.company.trim(),
        city: fields.city.trim(),
        zipCode,
        name: `${firstName} ${lastName}`,
      })
      setFormStatus({ type: 'success', message: 'Your profile details have been saved.' })
    } catch (error) {
      setFormStatus({ type: 'error', message: getAuthErrorMessage(error) })
    } finally {
      setSavingProfile(false)
    }
  }

  async function reauthenticate(currentPasswordValue) {
    const [
      {
        EmailAuthProvider,
        browserPopupRedirectResolver,
        FacebookAuthProvider,
        GoogleAuthProvider,
        reauthenticateWithCredential,
        reauthenticateWithPopup,
      },
      { auth },
    ] = await Promise.all([import('firebase/auth'), import('../firebase')])
    const currentUser = auth.currentUser

    if (!currentUser) {
      throw new Error('Your session has expired. Sign in again and retry.')
    }

    if (hasPasswordProvider) {
      if (!currentPasswordValue) {
        throw new Error('Enter your current password to confirm this change.')
      }

      await reauthenticateWithCredential(
        currentUser,
        EmailAuthProvider.credential(currentUser.email, currentPasswordValue),
      )
      return currentUser
    }

    const providerId = providerIds.find((id) => id === 'google.com' || id === 'facebook.com')
    if (providerId === 'google.com') {
      await reauthenticateWithPopup(currentUser, new GoogleAuthProvider(), browserPopupRedirectResolver)
    } else if (providerId === 'facebook.com') {
      await reauthenticateWithPopup(currentUser, new FacebookAuthProvider(), browserPopupRedirectResolver)
    } else {
      throw new Error('This account has no supported sign-in method for confirming the change.')
    }

    return currentUser
  }

  async function saveEmail(event) {
    event.preventDefault()
    const nextEmail = emailValue.trim()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      setEmailStatus({ type: 'error', message: 'Enter a valid email address.' })
      return
    }
    if (nextEmail.toLowerCase() === accountEmail.toLowerCase()) {
      setEmailStatus({ type: 'error', message: 'Enter an email address different from your current one.' })
      return
    }

    setSavingEmail(true)
    setEmailStatus({ type: '', message: '' })

    try {
      const { verifyBeforeUpdateEmail } = await import('firebase/auth')
      const currentUser = await reauthenticate(emailPassword)
      await verifyBeforeUpdateEmail(currentUser, nextEmail)
      setEmailStatus({
        type: 'success',
        message: `A verification link has been sent to ${nextEmail}. Your email changes after you verify it.`,
      })
      setEmailPassword('')
    } catch (error) {
      if (error?.code !== 'auth/popup-closed-by-user') {
        setEmailStatus({ type: 'error', message: getAuthErrorMessage(error) })
      }
    } finally {
      setSavingEmail(false)
    }
  }

  async function savePassword(event) {
    event.preventDefault()
    setPasswordStatus({ type: '', message: '' })

    if (!passwordPattern.test(newPassword)) {
      setPasswordStatus({
        type: 'error',
        message: 'Use at least 6 characters, including a number and a special character.',
      })
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus({ type: 'error', message: 'The new passwords do not match.' })
      return
    }

    setSavingPassword(true)
    try {
      const { EmailAuthProvider, linkWithCredential, updatePassword } =
        await import('firebase/auth')
      const currentUser = await reauthenticate(currentPassword)

      if (hasPasswordProvider) {
        await updatePassword(currentUser, newPassword)
      } else {
        if (!currentUser.email) {
          throw new Error('Add and verify an email address before creating a password.')
        }
        await linkWithCredential(
          currentUser,
          EmailAuthProvider.credential(currentUser.email, newPassword),
        )
        setProviderIds((currentIds) => [...currentIds, 'password'])
      }

      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordStatus({ type: 'success', message: 'Your password has been updated.' })
    } catch (error) {
      if (error?.code !== 'auth/popup-closed-by-user') {
        setPasswordStatus({ type: 'error', message: getAuthErrorMessage(error) })
      }
    } finally {
      setSavingPassword(false)
    }
  }

  async function connectProvider(providerName) {
    setProviderBusy(providerName)
    setProviderStatus({ type: '', message: '' })

    try {
      const [
        { browserPopupRedirectResolver, FacebookAuthProvider, GoogleAuthProvider, linkWithPopup },
        { auth },
      ] = await Promise.all([import('firebase/auth'), import('../firebase')])
      const currentUser = auth.currentUser

      if (!currentUser) {
        throw new Error('Your session has expired. Sign in again and retry.')
      }

      const provider = providerName === 'google'
        ? new GoogleAuthProvider()
        : new FacebookAuthProvider()
      const result = await linkWithPopup(currentUser, provider, browserPopupRedirectResolver)
      setProviderIds(result.user.providerData.map(({ providerId }) => providerId))
      setProviderStatus({
        type: 'success',
        message: `${providerName === 'google' ? 'Google' : 'Facebook'} is now connected to your account.`,
      })
    } catch (error) {
      if (error?.code !== 'auth/popup-closed-by-user') {
        setProviderStatus({ type: 'error', message: getAuthErrorMessage(error) })
      }
    } finally {
      setProviderBusy('')
    }
  }

  function closeEmailEditor() {
    setEmailOpen(false)
    setEmailValue(accountEmail)
    setEmailPassword('')
    setEmailStatus({ type: '', message: '' })
  }

  function openEmailEditor() {
    setEmailValue(accountEmail)
    setEmailOpen(true)
    setEmailStatus({ type: '', message: '' })
  }

  function closePasswordEditor() {
    setPasswordOpen(false)
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setPasswordStatus({ type: '', message: '' })
  }

  const renderStatus = (status) => status.message ? (
    <p
      className={`mt-3 rounded-lg px-3 py-2 text-sm ${
        status.type === 'success'
          ? 'bg-emerald-50 text-emerald-700'
          : 'bg-red-50 text-red-700'
      }`}
      role={status.type === 'error' ? 'alert' : 'status'}
    >
      {status.message}
    </p>
  ) : null

  return (
    <SettingsLayout
      eyebrow="Account"
      title="Personal Settings"
      description="Manage your profile and account security."
    >
      <form onSubmit={saveProfile} className="space-y-6">
              <section className="rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-7">
                <div className="mb-6 border-b border-[#f0f1f6] pb-4">
                  <h2 className="text-sm font-bold tracking-wide text-[#343b63]">PROFILE DETAILS</h2>
                  <p className="mt-1 text-xs leading-5 text-[#596383]">Update the information associated with your account.</p>
                </div>
                <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                  <SettingsField label="First name" id="settings-first-name">
                    <input id="settings-first-name" autoComplete="given-name" value={fields.firstName} onChange={(event) => updateField('firstName', event.target.value)} className={fieldClassName} required />
                  </SettingsField>
                  <SettingsField label="Last name" id="settings-last-name">
                    <input id="settings-last-name" autoComplete="family-name" value={fields.lastName} onChange={(event) => updateField('lastName', event.target.value)} className={fieldClassName} required />
                  </SettingsField>
                  <SettingsField label="Occupation" id="settings-occupation">
                    <input id="settings-occupation" autoComplete="organization-title" value={fields.occupation} onChange={(event) => updateField('occupation', event.target.value)} placeholder="e.g. Financial advisor" className={fieldClassName} />
                  </SettingsField>
                  <SettingsField label="Company" id="settings-company">
                    <input id="settings-company" autoComplete="organization" value={fields.company} onChange={(event) => updateField('company', event.target.value)} placeholder="Company name" className={fieldClassName} />
                  </SettingsField>
                  <SettingsField label="City" id="settings-city">
                    <input id="settings-city" autoComplete="address-level2" value={fields.city} onChange={(event) => updateField('city', event.target.value)} placeholder="City" className={fieldClassName} />
                  </SettingsField>
                  <SettingsField label="ZIP / postal code" id="settings-zip-code">
                    <input id="settings-zip-code" autoComplete="postal-code" inputMode="numeric" value={fields.zipCode} onChange={(event) => updateField('zipCode', event.target.value)} placeholder="ZIP / postal code" className={fieldClassName} />
                  </SettingsField>
                </div>
                {renderStatus(formStatus)}
                <div className="mt-6 flex flex-col-reverse justify-end gap-3 border-t border-[#f0f1f6] pt-5 sm:flex-row">
                  <button type="button" onClick={cancelProfileChanges} className={secondaryButtonClassName}>Cancel</button>
                  <button type="submit" disabled={savingProfile} className={primaryButtonClassName}>
                    {savingProfile ? 'Saving...' : 'Save changes'}
                  </button>
                </div>
              </section>
      </form>

            <section id="privacy-security" className="mt-6 scroll-mt-24">
              <div className="mb-4">
                <h2 className="text-sm font-bold tracking-wide text-[#343b63]">PRIVACY &amp; SECURITY</h2>
                <p className="mt-1 text-xs leading-5 text-[#596383]">Manage the credentials you use to sign in.</p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <SecurityRow
                  title="Email address"
                  detail={accountEmail || 'No email address is associated with this account'}
                  action={
                    <button type="button" onClick={() => (emailOpen ? closeEmailEditor() : openEmailEditor())} className={secondaryButtonClassName}>
                      {emailOpen ? 'Close' : 'Edit'}
                    </button>
                  }
                >
                  {emailOpen && (
                    <form onSubmit={saveEmail} className="mt-4">
                      <div className="space-y-4">
                        <SettingsField label="New email address" id="new-email">
                          <input id="new-email" type="email" autoComplete="email" value={emailValue} onChange={(event) => setEmailValue(event.target.value)} className={fieldClassName} required />
                        </SettingsField>
                        {hasPasswordProvider && (
                          <SettingsField label="Current password" id="email-current-password">
                            <input id="email-current-password" type="password" autoComplete="current-password" value={emailPassword} onChange={(event) => setEmailPassword(event.target.value)} className={fieldClassName} required />
                          </SettingsField>
                        )}
                      </div>
                      {!hasPasswordProvider && <p className="mt-3 text-xs leading-5 text-[#596383]">You will confirm this change in a sign-in popup.</p>}
                      {renderStatus(emailStatus)}
                      <div className="mt-4 flex flex-wrap gap-3">
                        <button type="submit" disabled={savingEmail} className={primaryButtonClassName}>
                          {savingEmail ? 'Sending...' : 'Send verification link'}
                        </button>
                        <button type="button" onClick={closeEmailEditor} className={secondaryButtonClassName}>Cancel</button>
                      </div>
                    </form>
                  )}
                </SecurityRow>

                <SecurityRow
                  title="Password"
                  detail={hasPasswordProvider ? '••••••••••••' : 'Managed by your connected sign-in provider'}
                  action={
                    <button type="button" onClick={() => { setPasswordOpen((open) => !open); setPasswordStatus({ type: '', message: '' }) }} className={secondaryButtonClassName}>
                      {passwordOpen ? 'Close' : hasPasswordProvider ? 'Edit' : 'Add password'}
                    </button>
                  }
                >
                  {passwordOpen && (
                    <form onSubmit={savePassword} className="mt-4">
                      <div className="space-y-4">
                        {hasPasswordProvider && (
                          <SettingsField label="Current password" id="current-password">
                            <input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={fieldClassName} required />
                          </SettingsField>
                        )}
                        <SettingsField label="New password" id="new-password">
                          <input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={fieldClassName} minLength={6} required />
                        </SettingsField>
                        <SettingsField label="Confirm new password" id="confirm-password">
                          <input id="confirm-password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={fieldClassName} minLength={6} required />
                        </SettingsField>
                      </div>
                      {!hasPasswordProvider && <p className="mt-3 text-xs leading-5 text-[#596383]">Confirm your identity in a sign-in popup to add a password to this account.</p>}
                      {renderStatus(passwordStatus)}
                      <div className="mt-4 flex flex-wrap gap-3">
                        <button type="submit" disabled={savingPassword} className={primaryButtonClassName}>
                          {savingPassword ? 'Saving...' : 'Update password'}
                        </button>
                        <button type="button" onClick={closePasswordEditor} className={secondaryButtonClassName}>Cancel</button>
                      </div>
                    </form>
                  )}
                </SecurityRow>
              </div>
            </section>

            <section className="mt-6">
              <div className="mb-4">
                <h2 className="text-sm font-bold tracking-wide text-[#343b63]">SOCIAL ACCOUNTS</h2>
                <p className="mt-1 text-xs leading-5 text-[#596383]">Connect a provider to make signing in easier.</p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {['facebook', 'google'].map((providerName) => {
                  const providerId = `${providerName}.com`
                  const connected = providerIds.includes(providerId)
                  const label = providerName === 'facebook' ? 'Facebook' : 'Google'

                  return (
                    <article key={providerName} className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eceef5] bg-white p-4 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-5">
                      <div className="flex items-center gap-3">
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold ${providerName === 'facebook' ? 'bg-[#edf3ff] text-[#1877f2]' : 'bg-[#f5f6fa] text-[#4285f4]'}`} aria-hidden="true">
                          {providerName === 'facebook' ? 'f' : 'G'}
                        </span>
                        <div>
                          <h3 className="text-sm font-semibold text-[#343b63]">{label}</h3>
                          <p className="mt-1 text-xs text-[#596383]">{connected ? 'Connected to your account' : 'Not connected'}</p>
                        </div>
                      </div>
                      {connected ? (
                        <span className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-50 px-4 text-sm font-medium text-emerald-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Connected
                        </span>
                      ) : (
                        <button type="button" onClick={() => connectProvider(providerName)} disabled={Boolean(providerBusy)} className={secondaryButtonClassName}>
                          {providerBusy === providerName ? 'Connecting...' : `Connect ${label}`}
                        </button>
                      )}
                    </article>
                  )
                })}
              </div>
              {renderStatus(providerStatus)}
            </section>

      <div className="mt-5 flex justify-end">
        <button type="button" onClick={() => navigate('/dashboard')} className="text-sm font-medium text-[#68708f] transition hover:text-[#4059e8]">
          Back to dashboard
        </button>
      </div>
    </SettingsLayout>
  )
}
