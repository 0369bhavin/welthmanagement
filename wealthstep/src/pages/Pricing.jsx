import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  cancelDemoRenewal,
  createDemoPurchase,
  getDemoRefundEstimate,
  readBillingDemo,
  uploadCancellationEvidence,
} from '../utils/billingDemo'
import {
  demoCardDetailsSchema,
  formatCardExpiry,
  formatCardNumber,
} from '../utils/cardValidation'
import { getProfileCompletion } from '../utils/profileCompletion'
import useDialogAccessibility from '../hooks/useDialogAccessibility'
import SettingsLayout from './SettingsLayout'

const exchangeRateCacheTtl = 60 * 60 * 1000
let exchangeRateCache = null

function getFreshExchangeRateCache() {
  return exchangeRateCache && Date.now() - exchangeRateCache.fetchedAt < exchangeRateCacheTtl
    ? exchangeRateCache
    : null
}

const plans = [
  {
    id: 'starter',
    name: 'Starter',
    baseMonthlyUsd: 19,
    description: 'A practical starting point for tracking your financial profile.',
    features: ['Customer profile and cash-flow overview', 'Basic financial summaries', '14-day demo trial'],
    trialDays: 14,
  },
  {
    id: 'lite',
    name: 'Lite',
    baseMonthlyUsd: 39,
    description: 'More room for planning across your financial goals.',
    features: ['Everything in Starter', 'Health and retirement planning', 'Goal and renewal reminders'],
  },
  {
    id: 'pro',
    name: 'Pro',
    baseMonthlyUsd: 59,
    description: 'The full planning workspace for more complex profiles.',
    features: ['Everything in Lite', 'Family and education planning', 'Detailed planning summaries'],
  },
]

const insuranceCountries = [
  'India',
  'United States',
  'United Arab Emirates',
  'Germany',
  'Japan',
  'Other',
]

function readSavedCustomer(profile) {
  const rawCustomers = localStorage.getItem('wealthstep_customers') || '[]'
  let customers
  try {
    customers = JSON.parse(rawCustomers)
  } catch (error) {
    console.error('Unable to read the saved financial profile:', error)
    throw new Error('Your saved financial profile could not be read.')
  }
  if (!Array.isArray(customers)) {
    throw new Error('Your saved financial profile has an unexpected format.')
  }

  const email = profile?.email?.trim().toLowerCase()
  const uidCustomer = profile?.uid
    ? customers.find((customer) => customer.uid === profile.uid)
    : null
  const emailCustomer = email
    ? customers.find((customer) =>
        !customer.uid && customer.email?.trim().toLowerCase() === email,
      )
    : null

  if (!uidCustomer) return emailCustomer || null
  if (!emailCustomer || emailCustomer === uidCustomer) return uidCustomer

  const mergedCustomer = { ...emailCustomer, ...uidCustomer }
  for (const field of ['financialInformation', 'healthPlan', 'retirementPlan', 'familyPlan', 'educationPlan']) {
    const uidSection = uidCustomer[field]
    const emailSection = emailCustomer[field]
    if (!uidSection) {
      mergedCustomer[field] = emailSection
      continue
    }
    if (!emailSection) continue

    const uidSavedAt = Date.parse(uidSection.savedAt || '') || 0
    const emailSavedAt = Date.parse(emailSection.savedAt || '') || 0
    if (emailSavedAt > uidSavedAt) mergedCustomer[field] = emailSection
  }
  mergedCustomer.updatedAt = [uidCustomer.updatedAt, emailCustomer.updatedAt]
    .filter(Boolean)
    .sort((left, right) => (Date.parse(right) || 0) - (Date.parse(left) || 0))[0]
  return mergedCustomer
}

function monthlyTotal(rows = []) {
  return rows.reduce((total, row) => {
    const amount = Number(row.amount) || 0
    return total + (row.frequency === 'annual' ? amount / 12 : amount)
  }, 0)
}

function hasNumbers(record) {
  return Object.values(record || {}).some((value) =>
    value !== '' && value !== null && value !== undefined && Number.isFinite(Number(value)),
  )
}

function getPlanningDomainCount(customer) {
  if (!customer) return 0
  const financialRows = [
    ...(customer.financialInformation?.income || []),
    ...(customer.financialInformation?.expenses || []),
  ]
  const hasFinancialData = financialRows.some((row) => Number(row.amount) > 0)
  const hasHealthData = Boolean(
    customer.healthPlan?.hospital ||
    customer.healthPlan?.benefits?.length ||
    customer.healthPlan?.programs?.some((program) => program.selected),
  )
  const hasFamilyData = hasNumbers(customer.familyPlan)
  const hasRetirementData = hasNumbers(customer.retirementPlan)
  const hasEducationData = Boolean(
    customer.educationPlan?.children?.some((child) =>
      child.currentSavings || child.educationRows?.some((row) => row.selected),
    ),
  )
  return [hasFinancialData, hasHealthData, hasFamilyData, hasRetirementData, hasEducationData]
    .filter(Boolean).length
}

function currencyFormatter(currency) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  })
}

function toMonthlyDate(dateString) {
  if (!dateString) return 'Not scheduled'
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return 'Not scheduled'
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function normalizeCountry(value) {
  const normalized = String(value || '').trim().toLowerCase()
  const aliases = {
    us: 'United States',
    usa: 'United States',
    'united states of america': 'United States',
    uae: 'United Arab Emirates',
    germany: 'Germany',
    japan: 'Japan',
    india: 'India',
  }
  if (aliases[normalized]) return aliases[normalized]
  return insuranceCountries.find((country) => country.toLowerCase() === normalized) || String(value || '').trim()
}

function getInsuranceGuidance(customer, country, monthlySurplus) {
  if (!country) {
    return {
      health: 'Select your country to see general insurance-planning prompts.',
      life: 'Add family and dependent details to help identify possible income-protection questions.',
      budget: 'Record monthly income and expenses to review whether premiums fit your budget.',
    }
  }

  const hasHealthDetails = Boolean(
    customer?.healthPlan?.hospital ||
    customer?.healthPlan?.benefits?.length ||
    customer?.healthPlan?.programs?.some((program) => program.selected),
  )
  const hasDependents = Boolean(
    customer?.educationPlan?.children?.length > 0 ||
    hasNumbers(customer?.familyPlan),
  )
  const currencyContext = `For ${country}, compare products from insurers licensed in your local market and verify exclusions, waiting periods, deductibles, and claims procedures.`

  return {
    health: hasHealthDetails
      ? `Your saved profile includes health-planning details. Compare how local health coverage addresses those needs. ${currencyContext}`
      : `No health coverage details are saved yet. Review your public and private health coverage needs before comparing plans. ${currencyContext}`,
    life: hasDependents
      ? `Your profile includes family or education-planning details. Review how dependents, debt, and income replacement affect your life-cover needs. ${currencyContext}`
      : `Family or dependent details are limited. Add them before estimating whether life cover is appropriate. ${currencyContext}`,
    budget: monthlySurplus === null
      ? 'Add income and expense details to check premium affordability against your monthly cash flow.'
      : monthlySurplus <= 0
        ? 'Your recorded expenses meet or exceed income. Consider reviewing cash flow before taking on a new premium.'
        : 'Compare premiums with your recorded monthly surplus and preserve an emergency reserve.',
  }
}

export default function Pricing() {
  const navigate = useNavigate()
  const location = useLocation()
  const { profile } = useAuth()
  const currency = profile?.globalPreferences?.defaultCurrency || 'INR'
  const cachedRates = getFreshExchangeRateCache()
  const [annual, setAnnual] = useState(false)
  const [ratesResult, setRatesResult] = useState(() => ({
    currency,
    retry: 0,
    rates: cachedRates?.rates || null,
    updatedAt: cachedRates?.updatedAt || '',
    error: '',
  }))
  const [rateRetry, setRateRetry] = useState(0)
  const [profileSavedNotice, setProfileSavedNotice] = useState(
    () => Boolean(location.state?.profileSaved),
  )
  const [profileSyncPending, setProfileSyncPending] = useState(
    () => Boolean(location.state?.profileSyncPending),
  )
  const [profileSyncWarning, setProfileSyncWarning] = useState(
    () => Boolean(location.state?.profileSyncWarning),
  )
  const [profileSyncSection, setProfileSyncSection] = useState(
    () => location.state?.profileSyncSection || 'Profile details',
  )
  const [customerData] = useState(() => {
    try {
      return { customer: readSavedCustomer(profile), error: '' }
    } catch (error) {
      return { customer: null, error: error.message }
    }
  })
  const customer = customerData.customer
  const profileError = customerData.error
  const insuranceCountry = normalizeCountry(customer?.country)
  const [billingData, setBillingData] = useState(() => {
    try {
      return {
        state: readBillingDemo(profile),
        error: '',
      }
    } catch (error) {
      return {
        state: { subscription: null, transactions: [], messages: [] },
        error: error.message,
      }
    }
  })
  const billingState = billingData.state
  const billingError = billingData.error
  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('upi')
  const [checkoutError, setCheckoutError] = useState('')
  const [processing, setProcessing] = useState(false)
  const [cancelConfirmationOpen, setCancelConfirmationOpen] = useState(false)
  const [cancelProcessing, setCancelProcessing] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelDetails, setCancelDetails] = useState('')
  const [cancelPurchaseReference, setCancelPurchaseReference] = useState('')
  const [cancelPurchaseAmount, setCancelPurchaseAmount] = useState('')
  const [cancelEvidenceAttested, setCancelEvidenceAttested] = useState(false)
  const [cancelEvidenceFile, setCancelEvidenceFile] = useState(null)
  const [cancelFormError, setCancelFormError] = useState('')
  const [cancelNotice, setCancelNotice] = useState('')
  const [cancelNoticeIsWarning, setCancelNoticeIsWarning] = useState(false)
  const [paymentSuccess, setPaymentSuccess] = useState(null)
  const checkoutDialogRef = useRef(null)
  const cancellationDialogRef = useRef(null)
  const paymentSuccessDialogRef = useRef(null)

  useDialogAccessibility(Boolean(selectedPlanId), closeCheckout, checkoutDialogRef)
  useDialogAccessibility(cancelConfirmationOpen, () => setCancelConfirmationOpen(false), cancellationDialogRef)
  useDialogAccessibility(Boolean(paymentSuccess), () => setPaymentSuccess(null), paymentSuccessDialogRef)

  useEffect(() => {
    if (!location.state?.profileSaved) return
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
  }, [location.pathname, location.search, location.state, navigate])

  useEffect(() => {
    if (!location.state?.profileSaved) return
    setProfileSyncPending(Boolean(location.state.profileSyncPending))
    setProfileSyncWarning(Boolean(location.state.profileSyncWarning))
    setProfileSyncSection(location.state.profileSyncSection || 'Profile details')
    setProfileSavedNotice(true)
  }, [location.state])

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors: cardValidationErrors },
  } = useForm({
    resolver: zodResolver(paymentMethod === 'upi'
      ? z.object({ upiId: z.string().trim().regex(/^[\w.-]{2,}@[A-Za-z][A-Za-z0-9.-]{1,}$/, 'Enter a demo UPI ID, such as demo@bank.') })
      : demoCardDetailsSchema),
    defaultValues: {
      upiId: '',
      cardholderName: '',
      cardNumber: '',
      expiry: '',
      cvc: '',
    },
  })

  useEffect(() => {
    const controller = new AbortController()
    if (getFreshExchangeRateCache()) {
      return () => controller.abort()
    }

    fetch('https://open.er-api.com/v6/latest/USD', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Exchange-rate service returned ${response.status}.`)
        return response.json()
      })
      .then((data) => {
        if (data.result !== 'success' || !data.rates || !Number.isFinite(data.rates[currency])) {
          throw new Error(`A current exchange rate for ${currency} is unavailable.`)
        }
        exchangeRateCache = {
          rates: data.rates,
          updatedAt: data.time_last_update_utc || '',
          fetchedAt: Date.now(),
        }
        setRatesResult({
          currency,
          retry: rateRetry,
          rates: data.rates,
          updatedAt: data.time_last_update_utc || '',
          error: '',
        })
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          console.error('Unable to load current exchange rates:', error)
          setRatesResult({
            currency,
            retry: rateRetry,
            rates: null,
            updatedAt: '',
            error: error.message || 'Unable to load current exchange rates.',
          })
        }
      })

    return () => controller.abort()
  }, [currency, rateRetry])

  const ratesAreCurrent = ratesResult.currency === currency && ratesResult.retry === rateRetry
  const freshCachedRates = getFreshExchangeRateCache()
  const exchangeRates = ratesAreCurrent
    ? ratesResult.rates
    : freshCachedRates?.rates || null
  const ratesUpdatedAt = ratesAreCurrent
    ? ratesResult.updatedAt
    : freshCachedRates?.updatedAt || ''
  const ratesError = ratesAreCurrent ? ratesResult.error : ''

  const formattedPrice = useMemo(() => currencyFormatter(currency), [currency])
  const planPrices = useMemo(() => {
    if (!exchangeRates || !Number.isFinite(exchangeRates[currency])) return null
    return Object.fromEntries(plans.map((plan) => {
      const monthly = Math.round(plan.baseMonthlyUsd * exchangeRates[currency] * 100) / 100
      return [plan.id, {
        monthly,
        annual: Math.round(monthly * 10 * 100) / 100,
      }]
    }))
  }, [currency, exchangeRates])

  const financialSummary = useMemo(() => {
    const incomeRows = customer?.financialInformation?.income || []
    const expenseRows = customer?.financialInformation?.expenses || []
    const hasData = [...incomeRows, ...expenseRows].some((row) => Number(row.amount) > 0)
    if (!hasData) return { hasData: false, monthlySurplus: null }

    const financialCurrency = customer?.financialInformation?.currency || currency
    const surplusInFinancialCurrency = monthlyTotal(incomeRows) - monthlyTotal(expenseRows)
    if (financialCurrency === currency) {
      return { hasData: true, monthlySurplus: surplusInFinancialCurrency }
    }
    const financialRate = exchangeRates?.[financialCurrency]
    const displayRate = exchangeRates?.[currency]
    if (!financialRate || !displayRate) {
      return { hasData: true, monthlySurplus: null }
    }
    return {
      hasData: true,
      monthlySurplus: (surplusInFinancialCurrency / financialRate) * displayRate,
    }
  }, [customer, currency, exchangeRates])

  const profileCompletion = useMemo(
    () => getProfileCompletion(customer),
    [customer],
  )
  const planningDomains = getPlanningDomainCount(customer)
  const currentSubscription = billingState.subscription
  const selectedPlan = plans.find((plan) => plan.id === selectedPlanId)

  const recommendation = useMemo(() => {
    if (!profileCompletion.isComplete) {
      return {
        planId: '',
        title: 'Complete every profile form to unlock a plan suggestion',
        reason: 'Save personal information, the risk questionnaire, financial information, and each planning form before viewing a recommendation or starting checkout.',
      }
    }
    if (!customer || !financialSummary.hasData) {
      return {
        planId: 'starter',
        title: 'Complete your financial profile first',
        reason: 'There is not enough saved income and expense information for an affordability-based suggestion. Starter is shown only as a simple starting tier.',
      }
    }
    if (financialSummary.monthlySurplus === null) {
      return {
        planId: 'starter',
        title: 'Exchange rates are needed for a budget comparison',
        reason: 'Your profile uses a different currency. A plan suggestion will be available when current rates can convert both amounts.',
      }
    }
    if (!planPrices) {
      return {
        planId: 'starter',
        title: 'Plan pricing is not available yet',
        reason: 'Current exchange rates are needed to compare your saved surplus with the subscription prices.',
      }
    }
    const starterPrice = annual ? planPrices?.starter?.annual / 12 : planPrices?.starter?.monthly
    const litePrice = annual ? planPrices?.lite?.annual / 12 : planPrices?.lite?.monthly
    const proPrice = annual ? planPrices?.pro?.annual / 12 : planPrices?.pro?.monthly
    if ([starterPrice, litePrice, proPrice].some((price) => price === undefined)) {
      return {
        planId: 'starter',
        title: 'Complete your financial profile first',
        reason: 'Add financial and planning details to receive an informational subscription suggestion.',
      }
    }
    // Suggest a tier from the planning features the profile uses. Affordability
    // is shown as context so a low surplus doesn't hide the plan suggestion.
    let suggestedPlanId = 'starter'
    if (planningDomains >= 3) suggestedPlanId = 'pro'
    else if (planningDomains >= 2) suggestedPlanId = 'lite'

    const suggestedPlanPrice = suggestedPlanId === 'pro'
      ? proPrice
      : suggestedPlanId === 'lite'
        ? litePrice
        : starterPrice
    const suggestedPlanName = plans.find((plan) => plan.id === suggestedPlanId)?.name || 'Starter'
    const surplus = financialSummary.monthlySurplus

    if (surplus < suggestedPlanPrice) {
      const shortfall = suggestedPlanPrice - surplus
      return {
        planId: suggestedPlanId,
        title: `${suggestedPlanName} may fit your planning activity`,
        reason: `Your saved planning details point to ${suggestedPlanName}. Your recorded monthly surplus is ${formattedPrice.format(Math.max(0, surplus))}, about ${formattedPrice.format(shortfall)} below its illustrative monthly price. Review your budget before choosing a demo tier.`,
      }
    }
    if (suggestedPlanId === 'pro') {
      return {
        planId: 'pro',
        title: 'Pro may fit your planning activity',
        reason: 'Your profile has several completed planning areas, and the recorded monthly surplus covers the illustrative Pro demo price.',
      }
    }
    if (suggestedPlanId === 'lite') {
      return {
        planId: 'lite',
        title: 'Lite may fit your current profile',
        reason: 'Your profile has multiple planning areas, and the recorded monthly surplus covers the illustrative Lite demo price.',
      }
    }
    return {
      planId: 'starter',
      title: 'Starter may be a measured starting point',
      reason: 'Your saved planning activity aligns with Starter, and the recorded monthly surplus covers its illustrative demo price.',
    }
  }, [annual, customer, profileCompletion, financialSummary, formattedPrice, planPrices, planningDomains])

  const insuranceGuidance = useMemo(
    () => getInsuranceGuidance(customer, insuranceCountry, financialSummary.monthlySurplus),
    [customer, insuranceCountry, financialSummary.monthlySurplus],
  )

  function getPrice(plan) {
    const prices = planPrices?.[plan.id]
    if (!prices) return ''
    return formattedPrice.format(annual ? prices.annual : prices.monthly)
  }

  function openCheckout(plan) {
    if (!profileCompletion.isComplete) {
      setCheckoutError('Please fill and save all required details before choosing a payment option.')
      return
    }
    setCheckoutError('')
    setPaymentSuccess(null)
    reset()
    setPaymentMethod('upi')
    setSelectedPlanId(plan.id)
  }

  function closeCheckout() {
    if (processing) return
    setSelectedPlanId('')
    setCheckoutError('')
    reset()
  }

  async function simulatePaymentSuccess() {
    if (!profileCompletion.isComplete) {
      setCheckoutError('Complete and save every profile form before starting checkout.')
      return
    }
    if (!selectedPlan || !planPrices) {
      setCheckoutError('Current plan pricing is unavailable. Try again after exchange rates load.')
      return
    }
    setCheckoutError('')

    setProcessing(true)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 900))
      const monthlyAmount = planPrices[selectedPlan.id].monthly
      const amount = annual
        ? planPrices[selectedPlan.id].annual
        : monthlyAmount
      const nextState = await createDemoPurchase(profile, {
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        currency,
        amount,
        monthlyAmount,
        billingCycle: annual ? 'annual' : 'monthly',
        trialDays: selectedPlan.trialDays || 0,
        paymentMethod,
        phoneNumber: customer?.phoneNumber || '',
      })
      setBillingData({ state: nextState, error: '' })
      setSelectedPlanId('')
      reset()
      setPaymentSuccess({
        planName: selectedPlan.name,
        amount,
        currency,
        billingCycle: annual ? 'annual' : 'monthly',
        trialDays: selectedPlan.trialDays || 0,
        paymentMethod,
      })
    } catch (error) {
      console.error('Unable to complete demo checkout:', error)
      setCheckoutError(error.message || 'Unable to complete demo checkout.')
    } finally {
      setProcessing(false)
    }
  }

  function openCancelRequest() {
    setCancelReason('')
    setCancelDetails('')
    setCancelPurchaseReference('')
    setCancelPurchaseAmount('')
    setCancelEvidenceAttested(false)
    setCancelEvidenceFile(null)
    setCancelFormError('')
    setCancelConfirmationOpen(true)
  }

  async function handleCancelRenewal() {
    if (!cancelReason) {
      setCancelFormError('Choose a reason before submitting your cancellation request.')
      return
    }
    if (cancelReason === 'Other' && !cancelDetails.trim()) {
      setCancelFormError('Describe your reason so the cancellation request can be reviewed.')
      return
    }
    if (cancelPurchaseReference.trim().length < 4) {
      setCancelFormError('Enter the purchase or transaction reference shown on the receipt.')
      return
    }
    if (cancelPurchaseReference.trim().toUpperCase() !== currentSubscription.id.toUpperCase()) {
      setCancelFormError(`The reference must match this plan's saved purchase ID: ${currentSubscription.id}.`)
      return
    }
    const expectedPurchaseAmount = getDemoRefundEstimate(currentSubscription).paidAmount
    const enteredPurchaseAmount = Number(cancelPurchaseAmount)
    if (
      String(cancelPurchaseAmount).trim() === '' ||
      !Number.isFinite(enteredPurchaseAmount) ||
      Math.abs(enteredPurchaseAmount - expectedPurchaseAmount) > 0.01
    ) {
      setCancelFormError(`Enter the amount shown on the receipt. It must match the saved purchase amount (${currencyFormatter(currentSubscription.currency).format(expectedPurchaseAmount)}).`)
      return
    }
    if (!cancelEvidenceFile) {
      setCancelFormError('Upload a purchase receipt or payment screenshot to continue.')
      return
    }
    if (!cancelEvidenceAttested) {
      setCancelFormError('Confirm that the screenshot shows the purchase date, amount, and transaction reference.')
      return
    }

    setCancelProcessing(true)
    setCancelNotice('')
    setCancelFormError('')
    try {
      const evidence = await uploadCancellationEvidence(
        profile,
        currentSubscription.id,
        cancelEvidenceFile,
      )
      const refundEstimate = getDemoRefundEstimate(currentSubscription)
      const { state: nextState, syncPromise } = cancelDemoRenewal(profile, {
        reason: cancelReason,
        details: cancelDetails.trim(),
        purchaseReference: cancelPurchaseReference.trim(),
        purchaseAmount: enteredPurchaseAmount,
        evidence,
        refundEstimate,
      })
      setBillingData({ state: nextState, error: '' })
      setCancelConfirmationOpen(false)
      setCancelReason('')
      setCancelDetails('')
      setCancelPurchaseReference('')
      setCancelPurchaseAmount('')
      setCancelEvidenceAttested(false)
      setCancelEvidenceFile(null)
      setCancelNoticeIsWarning(false)
      setCancelNotice(`Cancellation request saved. Syncing the ${nextState.subscription.planName} request…`)
      const { syncError } = await syncPromise
      setCancelNoticeIsWarning(Boolean(syncError))
      setCancelNotice(syncError
        ? `Cancellation is saved on this device, but inbox sync failed: ${syncError}`
        : `Your ${nextState.subscription.planName} demo plan is scheduled to end on ${toMonthlyDate(nextState.subscription.renewalAt)}.`)
    } catch (error) {
      console.error('Unable to cancel the demo renewal:', error)
      setCancelFormError(error.message || 'Unable to submit the cancellation request.')
    } finally {
      setCancelProcessing(false)
    }
  }

  return (
    <SettingsLayout
      eyebrow="Account"
      title="Pricing"
      description="Choose a plan to explore Wealthstep. This page uses demo checkout only."
    >
      {cancelNotice && (
        <div role="status" aria-live="polite" className={`fixed right-4 top-20 z-[60] flex max-w-md items-start gap-2 rounded-lg border px-4 py-3 text-sm shadow-lg ${cancelNoticeIsWarning ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
          <span aria-hidden="true" className="font-bold">{cancelNoticeIsWarning ? '!' : '✓'}</span>
          <span>{cancelNotice}</span>
          <button type="button" onClick={() => setCancelNotice('')} aria-label="Dismiss cancellation message" className="ml-2 rounded px-2 py-1 font-semibold text-current hover:bg-black/5">Close</button>
        </div>
      )}
      {profileSavedNotice && profileCompletion.isComplete && (
        <div role="status" aria-live="polite" className="fixed right-4 top-20 z-[60] flex max-w-sm items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 shadow-lg">
          <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/70">✓</span>
          <span>All required details are saved. Payment options are now available.</span>
          <button type="button" onClick={() => setProfileSavedNotice(false)} aria-label="Dismiss saved profile message" className="ml-2 rounded px-2 py-1 text-current hover:bg-black/5">Close</button>
        </div>
      )}
      <div className="space-y-5">
        {profileSyncPending && (
          <p role="status" className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
            Education Plan is saved in this browser. Syncing it to your account…
          </p>
        )}
        {profileSyncWarning && (
          <p role="alert" className="rounded-lg border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Your {profileSyncSection} was saved in this browser, but could not sync to your account. Check your connection and Firebase permissions. These demo payment options use the profile saved on this device.
          </p>
        )}
        <section className="rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-7">
          <div className="text-center">
            <h2 className="text-sm font-bold text-[#343b63]">PRICING PLANS</h2>
            <p className="mx-auto mt-2 max-w-2xl text-xs leading-5 text-[#596383]">
              Example plan prices use a USD base and display in your Global Settings currency. They are illustrative only; no purchase or renewal can be charged.
            </p>
            <p className="mt-1 text-[10px] font-medium text-[#68708f]">
              Currency: {currency} {ratesUpdatedAt && `· Rates updated ${ratesUpdatedAt}`}
            </p>
            <p className="mt-1 text-[9px] text-[#596383]">
              Reference exchange rates from{' '}
              <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer" className="font-medium text-[#4059e8] hover:underline">
                ExchangeRate-API
              </a>
              . Demo prices are not a real quote.
            </p>
            <div className="mt-4 inline-flex rounded-md border border-[#e4e7f0] p-1" role="group" aria-label="Billing period">
              <button
                type="button"
                aria-pressed={!annual}
                onClick={() => setAnnual(false)}
                className={`rounded px-4 py-2 text-xs ${!annual ? 'bg-[#eef1ff] font-semibold text-[#4059e8]' : 'text-[#68708f]'}`}
              >
                Monthly
              </button>
              <button
                type="button"
                aria-pressed={annual}
                onClick={() => setAnnual(true)}
                className={`rounded px-4 py-2 text-xs ${annual ? 'bg-[#eef1ff] font-semibold text-[#4059e8]' : 'text-[#68708f]'}`}
              >
                Annual demo · 2 months free
              </button>
            </div>
          </div>

          {!profileCompletion.isComplete && (
            <div id="profile-completion-message" role="alert" className="mx-auto mt-5 max-w-3xl rounded-lg border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <p className="font-semibold">Please fill and save all required details before choosing a payment option.</p>
              <p className="mt-1 text-xs leading-5">
                Still required: {profileCompletion.sections
                  .filter((section) => !section.complete)
                  .map((section) => section.label)
                  .join(', ')}.
              </p>
              {profileCompletion.nextSection && (
                <button
                  type="button"
                  onClick={() => navigate(`/basic-information?section=${profileCompletion.nextSection.section}`)}
                  className="mt-2 font-semibold text-[#4059e8] underline underline-offset-2"
                >
                  Continue with {profileCompletion.nextSection.label}
                </button>
              )}
            </div>
          )}

          {ratesError && (
            <div role="alert" className="mx-auto mt-5 max-w-2xl rounded-lg border border-amber-100 bg-amber-50 px-4 py-3 text-center text-xs text-amber-800">
              <p>{ratesError} Prices are not estimated while rates are unavailable.</p>
              <button type="button" onClick={() => setRateRetry((count) => count + 1)} className="mt-2 font-semibold underline">
                Retry exchange rates
              </button>
            </div>
          )}
          {!ratesError && !planPrices && (
            <p role="status" className="mt-4 text-center text-xs text-[#596383]">Loading current currency conversion…</p>
          )}

          {billingError && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-xs text-red-700">{billingError}</p>}

          {currentSubscription && (
            <section className="mx-auto mt-5 max-w-4xl rounded-lg border border-[#e5e9f8] bg-[#f8f9ff] p-4 text-left sm:flex sm:items-center sm:justify-between sm:gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#4059e8]">Current demo plan</p>
                <h3 className="mt-1 text-sm font-bold text-[#343b63]">
                  {currentSubscription.planName}
                  {currentSubscription.status === 'trialing' ? ' · Trial' : ''}
                </h3>
                <p className="mt-1 text-xs text-[#68708f]">
                  {currentSubscription.cancelAtRenewal
                    ? `Ends ${toMonthlyDate(currentSubscription.renewalAt)}`
                    : `Example renewal date ${toMonthlyDate(currentSubscription.renewalAt)}`}
                  {' · '}
                    {currentSubscription.status === 'trialing'
                      ? `then example price ${formattedPrice.format(currentSubscription.renewalAmount)} / ${currentSubscription.billingCycle}`
                      : `example price ${formattedPrice.format(currentSubscription.renewalAmount ?? currentSubscription.amount)} / ${currentSubscription.billingCycle}`}
                </p>
                {currentSubscription.cancellationRequest && (
                  <p className="mt-2 text-xs leading-5 text-[#596383]">
                    Cancellation reason: {currentSubscription.cancellationRequest.reason}. Refund request: {currentSubscription.cancellationRequest.refundEstimate.refundPercent}% estimate · review requested. Evidence: {currentSubscription.cancellationRequest.evidence.fileName}. No real refund is issued in demo mode.
                  </p>
                )}
              </div>
              {!currentSubscription.cancelAtRenewal && (
                <button type="button" onClick={openCancelRequest} className="mt-3 min-h-9 rounded-full border border-[#dfe3ef] px-4 text-xs font-semibold text-[#68708f] hover:border-[#526cff] hover:text-[#4059e8] sm:mt-0">
                  Cancel demo plan
                </button>
              )}
              {currentSubscription.cancelAtRenewal && (
                <p className="mt-2 text-xs font-semibold text-emerald-700 sm:mt-0">
                  Cancellation scheduled for {toMonthlyDate(currentSubscription.renewalAt)}
                </p>
              )}
            </section>
          )}

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {plans.map((plan) => {
              const isRecommended = recommendation.planId === plan.id
              const isCurrent = currentSubscription?.planId === plan.id && !currentSubscription.cancelAtRenewal
              const monthly = planPrices?.[plan.id]?.monthly
              return (
                <article key={plan.id} className={`relative flex min-w-0 flex-col rounded-lg border p-5 ${isRecommended ? 'border-[#526cff] shadow-[0_4px_18px_rgba(82,108,255,0.12)]' : 'border-[#e4e7f0]'}`}>
                  {isRecommended && <span className="absolute -top-3 right-3 rounded-sm bg-[#ffb13b] px-3 py-1 text-[9px] font-bold uppercase text-white">Suggested</span>}
                  <h3 className="text-xs font-bold uppercase text-[#343b63]">{plan.name}</h3>
                  <p className="mt-3 text-2xl font-bold tracking-tight text-[#343b63]">
                    {planPrices ? getPrice(plan) : '—'}
                    <span className="ml-1 text-xs font-normal text-[#596383]">{annual ? '/year' : '/month'}</span>
                  </p>
                  <p className="mt-1 min-h-8 text-[10px] text-[#596383]">
                    {plan.trialDays
                      ? `14-day demo trial, then example price ${annual ? 'annually' : 'monthly'}`
                      : annual
                        ? 'Example annual price · 2 months free'
                        : 'Example monthly price'}
                  </p>
                  <p className="mt-2 min-h-10 text-[10px] leading-4 text-[#596383]">{plan.description}</p>
                  <button
                    type="button"
                    disabled={!planPrices || !profileCompletion.isComplete || isCurrent}
                    aria-describedby={!profileCompletion.isComplete ? 'profile-completion-message' : undefined}
                    onClick={() => openCheckout(plan)}
                    className={`mt-4 min-h-9 w-full rounded-full border px-3 text-[10px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      isRecommended || plan.id === 'starter'
                        ? 'border-[#526cff] bg-[#4059e8] text-white hover:bg-[#4059e8]'
                        : 'border-[#526cff] text-[#4059e8] hover:bg-[#4059e8] hover:text-white'
                    }`}
                  >
                    {isCurrent ? 'Current demo plan' : plan.trialDays ? 'Try demo for 14 days' : 'Select demo plan'}
                  </button>
                  <ul className="mt-5 space-y-2 border-t border-[#f0f1f6] pt-4">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-[10px] leading-4 text-[#68708f]">
                        <span aria-hidden="true" className="text-[#4059e8]">✓</span>
                        {feature}
                      </li>
                    ))}
                  </ul>
                  {monthly !== undefined && annual && (
                    <p className="mt-3 text-[9px] text-[#596383]">
                      Equivalent to {formattedPrice.format(monthly * 10 / 12)} / month
                    </p>
                  )}
                </article>
              )
            })}
          </div>

          <section className="mt-5 rounded-lg border border-[#e5e9f8] bg-[#f8f9ff] p-4 sm:flex sm:items-center sm:justify-between sm:gap-4">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-wide text-[#4059e8]">Plan suggestion</p>
              <h3 className="mt-1 text-xs font-bold text-[#343b63]">{recommendation.title}</h3>
              <p className="mt-1 max-w-3xl text-[10px] leading-5 text-[#68708f]">{recommendation.reason}</p>
            </div>
          </section>

        </section>

        <section className="rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#343b63]">INSURANCE PLANNING INSIGHTS</h2>
              <p className="mt-2 max-w-3xl text-xs leading-5 text-[#596383]">
                Educational prompts based on saved profile details—not a quote, policy, or financial recommendation. No insurance provider is connected.
              </p>
            </div>
          </div>
          {profileError && <p role="alert" className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-xs text-amber-800">{profileError}</p>}
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {[
              { title: 'Health coverage', description: insuranceGuidance.health },
              { title: 'Family income protection', description: insuranceGuidance.life },
              { title: 'Premium affordability', description: insuranceGuidance.budget },
            ].map((item) => (
              <article key={item.title} className="rounded-lg bg-[#f7f8fc] p-4">
                <h3 className="text-xs font-semibold text-[#343b63]">{item.title}</h3>
                <p className="mt-2 text-[10px] leading-5 text-[#68708f]">{item.description}</p>
              </article>
            ))}
          </div>
          <p className="mt-4 text-[10px] leading-4 text-[#596383]">
            To make a real insurance application or compare insurer quotes, a licensed local provider and a secure provider integration must be configured first.
          </p>
        </section>
      </div>

      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#151a35]/50 p-4" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeCheckout()
        }}>
          <section ref={checkoutDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="demo-checkout-title" className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl focus:outline-none sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#4059e8]">Demo checkout</p>
                <h2 id="demo-checkout-title" className="mt-1 text-lg font-bold text-[#252a4a]">{selectedPlan.name}</h2>
              </div>
              <button type="button" disabled={processing} onClick={closeCheckout} className="rounded-md px-2 py-1 text-lg text-[#596383] hover:bg-[#f5f6fb]" aria-label="Close checkout">×</button>
            </div>
            <form className="mt-4" noValidate onSubmit={handleSubmit(simulatePaymentSuccess)}>
              <div className="rounded-lg bg-[#f7f8fc] p-4">
                <p className="text-xs font-semibold text-[#353b61]">
                  {selectedPlan.trialDays
                    ? `14-day demo trial · then ${getPrice(selectedPlan)} / ${annual ? 'year' : 'month'} (example price)`
                    : `Demo plan · ${formattedPrice.format(annual ? planPrices[selectedPlan.id].annual : planPrices[selectedPlan.id].monthly)} (example price)`}
                </p>
                <p className="mt-2 text-[10px] leading-5 text-[#596383]">
                  Demo-only format checks. Use fictional test data, never real card details. Values are not saved or sent; no bank verification or payment occurs.
                </p>
              </div>

              <fieldset className="mt-4">
                <legend className="text-[10px] font-semibold text-[#68708f]">Choose a demo payment method</legend>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {[
                    { id: 'upi', label: 'UPI' },
                    { id: 'credit_card', label: 'Credit card' },
                    { id: 'debit_card', label: 'Debit card' },
                  ].map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      disabled={processing}
                      aria-pressed={paymentMethod === method.id}
                      onClick={() => {
                        setPaymentMethod(method.id)
                        reset()
                        setCheckoutError('')
                      }}
                      className={`min-h-10 rounded-lg border px-2 text-[10px] font-semibold ${paymentMethod === method.id ? 'border-[#526cff] bg-[#eef1ff] text-[#4059e8]' : 'border-[#e4e7f0] text-[#68708f]'}`}
                    >
                      {method.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              {paymentMethod === 'upi' ? (
                <label className="mt-3 grid gap-1 text-[10px] font-semibold text-[#68708f]">
                  Demo UPI ID
                  <input
                    type="text"
                    autoComplete="off"
                    {...register('upiId')}
                    aria-invalid={Boolean(cardValidationErrors.upiId)}
                    aria-describedby={cardValidationErrors.upiId ? 'demo-upi-error' : undefined}
                    className={`min-h-10 rounded-lg border px-3 text-xs text-[#353b61] outline-none focus:border-[#526cff] ${cardValidationErrors.upiId ? 'border-red-400' : 'border-[#e4e7f0]'}`}
                    placeholder="demo@bank"
                  />
                  {cardValidationErrors.upiId && <span id="demo-upi-error" role="alert" className="text-[10px] text-red-600">{cardValidationErrors.upiId.message}</span>}
                </label>
              ) : (
                <div className="mt-3 grid gap-3">
                  <label className="grid gap-1 text-[10px] font-semibold text-[#68708f]">
                    Demo cardholder name
                    <input type="text" autoComplete="off" {...register('cardholderName')} aria-invalid={Boolean(cardValidationErrors.cardholderName)} aria-describedby={cardValidationErrors.cardholderName ? 'demo-cardholder-error' : undefined} className={`min-h-10 rounded-lg border px-3 text-xs text-[#353b61] outline-none focus:border-[#526cff] ${cardValidationErrors.cardholderName ? 'border-red-400' : 'border-[#e4e7f0]'}`} placeholder="Demo name" />
                    {cardValidationErrors.cardholderName && <span id="demo-cardholder-error" role="alert" className="text-[10px] text-red-600">{cardValidationErrors.cardholderName.message}</span>}
                  </label>
                  <label className="grid gap-1 text-[10px] font-semibold text-[#68708f]">
                    Demo card number
                    <input type="text" inputMode="numeric" autoComplete="off" maxLength={16} {...register('cardNumber')} aria-invalid={Boolean(cardValidationErrors.cardNumber)} aria-describedby={cardValidationErrors.cardNumber ? 'demo-card-number-error' : undefined} onChange={(event) => setValue('cardNumber', formatCardNumber(event.target.value), { shouldDirty: true, shouldValidate: Boolean(cardValidationErrors.cardNumber) })} className={`min-h-10 rounded-lg border px-3 text-xs text-[#353b61] outline-none focus:border-[#526cff] ${cardValidationErrors.cardNumber ? 'border-red-400' : 'border-[#e4e7f0]'}`} placeholder="13 demo digits" />
                    {cardValidationErrors.cardNumber && <span id="demo-card-number-error" role="alert" className="text-[10px] text-red-600">{cardValidationErrors.cardNumber.message}</span>}
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="grid gap-1 text-[10px] font-semibold text-[#68708f]">
                      Expiry
                      <input type="text" autoComplete="off" {...register('expiry')} aria-invalid={Boolean(cardValidationErrors.expiry)} aria-describedby={cardValidationErrors.expiry ? 'demo-expiry-error' : undefined} maxLength={7} onChange={(event) => setValue('expiry', formatCardExpiry(event.target.value), { shouldDirty: true, shouldValidate: Boolean(cardValidationErrors.expiry) })} className={`min-h-10 rounded-lg border px-3 text-xs text-[#353b61] outline-none focus:border-[#526cff] ${cardValidationErrors.expiry ? 'border-red-400' : 'border-[#e4e7f0]'}`} placeholder="MM/YY" />
                      {cardValidationErrors.expiry && <span id="demo-expiry-error" role="alert" className="text-[10px] text-red-600">{cardValidationErrors.expiry.message}</span>}
                    </label>
                    <label className="grid gap-1 text-[10px] font-semibold text-[#68708f]">
                      Demo CVC
                      <input type="text" inputMode="numeric" autoComplete="off" maxLength={3} {...register('cvc')} aria-invalid={Boolean(cardValidationErrors.cvc)} aria-describedby={cardValidationErrors.cvc ? 'demo-cvc-error' : undefined} onChange={(event) => setValue('cvc', event.target.value.replace(/\D/g, '').slice(0, 3), { shouldDirty: true, shouldValidate: Boolean(cardValidationErrors.cvc) })} className={`min-h-10 rounded-lg border px-3 text-xs text-[#353b61] outline-none focus:border-[#526cff] ${cardValidationErrors.cvc ? 'border-red-400' : 'border-[#e4e7f0]'}`} placeholder="3 digits" />
                      {cardValidationErrors.cvc && <span id="demo-cvc-error" role="alert" className="text-[10px] text-red-600">{cardValidationErrors.cvc.message}</span>}
                    </label>
                  </div>
                </div>
              )}

              {checkoutError && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{checkoutError}</p>}
              <div className="mt-5 grid gap-2">
                <button type="submit" disabled={processing} className="min-h-10 rounded-lg bg-[#4059e8] px-4 text-xs font-semibold text-white hover:bg-[#4059e8] disabled:opacity-60">
                  {processing
                    ? 'Processing demo…'
                    : selectedPlan.trialDays
                      ? 'Start demo trial'
                      : 'Activate demo plan'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {cancelConfirmationOpen && currentSubscription && (
        <div className="fixed inset-0 z-[55] flex items-center justify-center bg-[#151a35]/50 p-4">
          <section ref={cancellationDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="cancel-demo-plan-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl focus:outline-none sm:p-6">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#4059e8]">Cancellation and refund request</p>
            <h2 id="cancel-demo-plan-title" className="mt-1 text-lg font-bold text-[#252a4a]">Request cancellation of {currentSubscription.planName}</h2>
            <p className="mt-2 text-xs leading-5 text-[#68708f]">
              Review the plan dates, choose a reason, and attach purchase evidence. Submitting schedules the demo plan to end on its listed expiry date.
            </p>

            <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-[#f7f8fc] p-3 text-xs">
              <div>
                <dt className="text-[#596383]">Purchase date</dt>
                <dd className="mt-1 font-semibold text-[#353b61]">{toMonthlyDate(currentSubscription.purchasedAt)}</dd>
              </div>
              <div>
                <dt className="text-[#596383]">Plan expiry</dt>
                <dd className="mt-1 font-semibold text-[#353b61]">{toMonthlyDate(currentSubscription.renewalAt)}</dd>
              </div>
            </dl>

            {(() => {
              const estimate = getDemoRefundEstimate(currentSubscription)
              return (
                <div className="mt-3 rounded-lg border border-[#e5e9f8] px-3 py-3 text-xs">
                  <p className="font-semibold text-[#353b61]">Demo refund criteria</p>
                  <p className="mt-1 leading-5 text-[#68708f]">Within 30 days: 100%. Days 31–60: 50%. After 60 days: 0%.</p>
                  <p className="mt-2 font-semibold text-[#4059e8]">
                    Current estimate: {estimate.refundPercent}% · {currencyFormatter(estimate.currency).format(estimate.estimatedRefundAmount)}
                    {estimate.ageInDays !== null ? ` · ${estimate.ageInDays} days since purchase` : ''}
                  </p>
                  {currentSubscription.status === 'trialing' && (
                    <p className="mt-1 text-[#68708f]">No payment is recorded for this demo trial, so its estimated refund is zero.</p>
                  )}
                  <p className="mt-2 text-[10px] leading-4 text-amber-800">This is a demo checkout: no real payment was taken and no actual refund can be issued.</p>
                </div>
              )
            })()}

            <div className="mt-4 grid gap-3">
              <label className="grid gap-1 text-xs font-semibold text-[#68708f]">
                Why are you cancelling? <span className="text-[#4059e8]">Required</span>
                <select required value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} disabled={cancelProcessing} className="min-h-10 rounded-lg border border-[#e4e7f0] bg-white px-3 text-xs text-[#353b61] outline-none focus:border-[#526cff]">
                  <option value="">Choose a reason</option>
                  <option value="Too expensive">Too expensive</option>
                  <option value="Not using the plan">Not using the plan enough</option>
                  <option value="Missing features">Missing features</option>
                  <option value="Technical issues">Technical issues</option>
                  <option value="Found another provider">Found another provider</option>
                  <option value="Other">Other</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-semibold text-[#68708f]">
                Purchase or transaction reference <span className="text-[#4059e8]">Required</span>
                <input required type="text" value={cancelPurchaseReference} onChange={(event) => setCancelPurchaseReference(event.target.value)} disabled={cancelProcessing} minLength={4} maxLength={120} placeholder={currentSubscription.id} className="min-h-10 rounded-lg border border-[#e4e7f0] px-3 text-xs font-normal text-[#353b61] outline-none focus:border-[#526cff]" />
                <span className="text-[10px] font-normal text-[#596383]">Must match this saved purchase ID: {currentSubscription.id}</span>
              </label>
              <label className="grid gap-1 text-xs font-semibold text-[#68708f]">
                Purchase amount shown on the screenshot <span className="text-[#4059e8]">Required</span>
                <input required type="number" min="0" step="0.01" value={cancelPurchaseAmount} onChange={(event) => setCancelPurchaseAmount(event.target.value)} disabled={cancelProcessing} placeholder={`Saved amount: ${currencyFormatter(currentSubscription.currency).format(getDemoRefundEstimate(currentSubscription).paidAmount)}`} className="min-h-10 rounded-lg border border-[#e4e7f0] px-3 text-xs font-normal text-[#353b61] outline-none focus:border-[#526cff]" />
                <span className="text-[10px] font-normal text-[#596383]">This amount must match the saved purchase record. Demo trials have a paid amount of zero.</span>
              </label>
              <label className="grid gap-1 text-xs font-semibold text-[#68708f]">
                Additional details {cancelReason === 'Other' && <span className="text-[#4059e8]">Required for Other</span>}
                <textarea required={cancelReason === 'Other'} value={cancelDetails} onChange={(event) => setCancelDetails(event.target.value)} disabled={cancelProcessing} rows={3} maxLength={1000} placeholder="Tell us what could be improved or add context for the review." className="resize-y rounded-lg border border-[#e4e7f0] px-3 py-2 text-xs font-normal text-[#353b61] outline-none focus:border-[#526cff]" />
              </label>
              <label className="grid gap-1 text-xs font-semibold text-[#68708f]">
                Purchase screenshot <span className="text-[#4059e8]">Required · JPG, PNG, or WebP · up to 5 MB</span>
                <input required type="file" accept="image/jpeg,image/png,image/webp" disabled={cancelProcessing} onChange={(event) => setCancelEvidenceFile(event.target.files?.[0] || null)} className="min-h-10 rounded-lg border border-[#e4e7f0] px-2 py-2 text-xs font-normal file:mr-3 file:rounded file:border-0 file:bg-[#eef1ff] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#4059e8]" />
                <span className="text-[10px] font-normal leading-4 text-[#596383]">Use a clear screenshot of the purchase confirmation showing its date, amount, and reference. Redact full card numbers, passwords, and security codes. Evidence stays pending review until checked.</span>
                {cancelEvidenceFile && <span className="text-[10px] font-medium text-[#4059e8]">Selected: {cancelEvidenceFile.name}</span>}
              </label>
              <label className="flex items-start gap-2 text-[11px] leading-5 text-[#596383]">
                <input required type="checkbox" checked={cancelEvidenceAttested} onChange={(event) => setCancelEvidenceAttested(event.target.checked)} disabled={cancelProcessing} className="mt-1 accent-[#526cff]" />
                <span>I confirm this is a genuine purchase screenshot and it shows the purchase date, amount, and reference entered above.</span>
              </label>
            </div>

            {cancelFormError && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{cancelFormError}</p>}
            {billingError && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{billingError}</p>}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" disabled={cancelProcessing} onClick={() => setCancelConfirmationOpen(false)} className="min-h-10 rounded-lg border border-[#e4e7f0] px-4 text-xs font-semibold text-[#68708f] hover:bg-[#f8f9fc] disabled:opacity-60">Keep plan</button>
              <button type="button" disabled={cancelProcessing} onClick={handleCancelRenewal} className="min-h-10 rounded-lg bg-[#4059e8] px-4 text-xs font-semibold text-white hover:bg-[#4059e8] disabled:opacity-60">
                {cancelProcessing ? 'Uploading evidence and submitting…' : 'Submit cancellation request'}
              </button>
            </div>
          </section>
        </div>
      )}
      {paymentSuccess && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#151a35]/50 p-4">
          <section ref={paymentSuccessDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="payment-success-title" className="w-full max-w-sm rounded-xl bg-white p-6 text-center shadow-xl focus:outline-none sm:p-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="m5 12 4 4L19 6" />
              </svg>
            </div>
            <p className="mt-4 text-[10px] font-bold uppercase tracking-wider text-emerald-700">Demo transaction</p>
            <h2 id="payment-success-title" className="mt-1 text-lg font-bold text-[#252a4a]">
              {paymentSuccess.trialDays ? 'Demo trial started!' : 'Demo plan activated!'}
            </h2>
            <p className="mt-2 text-xs leading-5 text-[#68708f]">
              {paymentSuccess.trialDays
                ? `Your ${paymentSuccess.planName} demo trial is active.`
                : `Your ${paymentSuccess.planName} plan checkout is complete.`}
              {' '}No money was charged; this is only a simulation.
            </p>
            <p className="mt-3 rounded-lg bg-[#f7f8fc] px-3 py-2 text-xs font-semibold text-[#353b61]">
              {paymentSuccess.trialDays
                ? 'Demo trial started'
                : `${formattedPrice.format(paymentSuccess.amount)} · ${paymentSuccess.billingCycle}`}
            </p>
            <div className="mt-5 grid gap-2">
              <button
                type="button"
                onClick={() => {
                  setPaymentSuccess(null)
                  navigate('/inbox')
                }}
                className="min-h-10 rounded-lg bg-[#4059e8] px-4 text-xs font-semibold text-white hover:bg-[#4059e8]"
              >
                View receipt in Inbox
              </button>
              <button
                type="button"
                onClick={() => setPaymentSuccess(null)}
                className="min-h-10 rounded-lg border border-[#e4e7f0] px-4 text-xs font-semibold text-[#68708f] hover:bg-[#f8f9fc]"
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}
    </SettingsLayout>
  )
}
