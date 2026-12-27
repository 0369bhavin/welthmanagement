import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { syncCustomerPlanToFirestore, syncCustomerToFirestore } from '../../utils/customerSync'
import { hasFinancialEntries, isFinancialEntryComplete } from '../../utils/financialInformation'
import { getProfileCompletion } from '../../utils/profileCompletion'
import SettingsLayout from '../SettingsLayout'
import ProfileSectionNavigation from './components/ProfileSectionNavigation'
import PersonalInformationForm from './components/PersonalInformationForm'
import RiskQuestionnaireModal from './components/RiskQuestionnaireModal'
import FamilyPlanForm from './components/FamilyPlanForm'
import HealthPlanForm from './components/HealthPlanForm'
import FinancialInformationForm from './components/FinancialInformationForm'
import RetirementPlanForm from './components/RetirementPlanForm'
import EducationPlanForm from './components/EducationPlanForm'

const defaultIncomeRows = [
  { id: 'salary', name: 'Salary', amount: '', frequency: 'monthly' },
  { id: 'bonus', name: 'Bonus', amount: '', frequency: 'annual' },
  { id: 'commission', name: 'Commission', amount: '', frequency: 'monthly' },
  { id: 'interest', name: 'Interest Income', amount: '', frequency: 'monthly' },
  { id: 'dividends', name: 'Dividends', amount: '', frequency: 'annual' },
  { id: 'other-income', name: 'Other', amount: '', frequency: 'annual' },
]

const defaultExpenseRows = [
  { id: 'mortgage', name: 'Mortgage/Rent', amount: '', frequency: 'monthly' },
  { id: 'taxes', name: 'Property Taxes', amount: '', frequency: 'monthly' },
  { id: 'electricity', name: 'Electricity', amount: '', frequency: 'monthly' },
  { id: 'water', name: 'Water/Sewer/Trash', amount: '', frequency: 'monthly' },
  { id: 'transportation', name: 'Transportation', amount: '', frequency: 'monthly' },
  { id: 'phone', name: 'Phone', amount: '', frequency: 'monthly' },
  { id: 'internet', name: 'Internet', amount: '', frequency: 'monthly' },
  { id: 'home-supplies', name: 'Home Supplies', amount: '', frequency: 'monthly' },
  { id: 'personal-supplies', name: 'Personal Supplies', amount: '', frequency: 'monthly' },
  { id: 'insurance', name: 'Insurance', amount: '', frequency: 'annual' },
  { id: 'entertainments', name: 'Entertainments', amount: '', frequency: 'monthly' },
  { id: 'subscriptions', name: 'Subscriptions', amount: '', frequency: 'monthly' },
  { id: 'investment', name: 'Investment', amount: '', frequency: 'monthly' },
]

function normalizeExpenseRows(rows) {
  return rows.map((row) => row.id === 'investment' ? { ...row, name: 'Investment' } : row)
}

const defaultHealthPrograms = [
  "Doctor's fee and Medications",
  'Room and Services',
  'Surgeries and Operating room',
  'Serious Illnesses (e.g. cancers)',
  'Disability Compensation',
  'Daily Income Compensation',
].map((name, index) => ({
  id: `health-program-${index + 1}`,
  name,
  selected: false,
  need: '',
  have: '',
}))

const familyPlanInputKeys = [
  'householdExpenses',
  'outstandingDebt',
  'annualIncome',
  'incomeYears',
  'currentSavingsInvestments',
  'currentRetirementSavings',
  'lifeInsuranceInForce',
  'inflationRate',
  'spouseAnnualIncome',
  'spouseWorkYears',
]

const retirementFields = [
  { key: 'currentAge', label: 'Current age', icon: '👨🏻' },
  { key: 'retirementAge', label: 'Retirement age', icon: '👵🏻' },
  { key: 'lifeExpectancy', label: 'Life expectancy', icon: '💀' },
]

const defaultEducationRows = [
  'Pre Kindergarten',
  'Kindergarten',
  'Primary School',
  'Secondary School',
  "Bachelor's Degree",
  "Master's Degree",
].map((name, index) => ({
  id: `education-${index + 1}`,
  name,
  selected: false,
  schoolType: '',
  period: '',
  tuitionFee: '',
  inflation: '',
}))

function getEducationRows(child) {
  const normalizeRow = (row) => ({
    ...row,
    name: typeof row.name === 'string' ? row.name : '',
    schoolType: row.schoolType || '',
    period: row.period ?? '',
    tuitionFee: row.tuitionFee ?? '',
    inflation: row.inflation ?? '',
    selected: String(row.tuitionFee ?? '').trim() !== '',
  })
  const savedRows = Array.isArray(child.educationRows) ? child.educationRows : []
  if (child.educationRowsVersion === 1) {
    return savedRows.map(normalizeRow)
  }

  const defaultIds = new Set(defaultEducationRows.map((row) => row.id))
  const savedRowsById = new Map(savedRows.map((row) => [row.id, row]))
  const standardRows = defaultEducationRows.map((row) => ({
    ...row,
    ...savedRowsById.get(row.id),
  })).map(normalizeRow)
  const customRows = savedRows
    .filter((row) => !defaultIds.has(row.id))
    .map(normalizeRow)

  return [...standardRows, ...customRows]
}

const riskQuestions = [
  {
    question: 'How would you describe your investment experience?',
    answers: ['I have never invested before', 'I have some experience', 'I am an experienced investor'],
  },
  {
    question: 'When do you expect to need this investment?',
    answers: ['Within 2 years', 'In 2–5 years', 'After 5 years'],
  },
  {
    question: 'How would you react if your investments temporarily lost value?',
    answers: ['I would sell to avoid further losses', 'I would wait for recovery', 'I may invest more at lower prices'],
  },
  {
    question: 'What is your main investment objective?',
    answers: ['Protecting my savings', 'A balance of growth and stability', 'Growing my wealth over time'],
  },
  {
    question: 'What are your financial burdens and fixed expenses?',
    answers: ['More than 75% of total income', 'Between 50–75% of total income', 'Between 25–50% of total income', 'Less than 25% of total income'],
  },
  {
    question: 'How much of your income can you regularly save?',
    answers: ['Less than 10%', '10–20%', 'More than 20%'],
  },
  {
    question: 'How stable is your current income?',
    answers: ['It varies significantly', 'Mostly stable', 'Very stable'],
  },
  {
    question: 'Do you have an emergency fund?',
    answers: ['No', 'Yes, for a few months', 'Yes, for six months or more'],
  },
  {
    question: 'How important is it to have access to your investments quickly?',
    answers: ['Very important', 'Somewhat important', 'Not important for my long-term goals'],
  },
  {
    question: 'Which statement best reflects your comfort with investment risk?',
    answers: ['I prefer very little risk', 'I can accept some risk for moderate growth', 'I accept higher risk for potentially higher growth'],
  },
]

const moneyFormatters = new Map()
const currencySymbols = new Map()
const educationCostRowsCache = new WeakMap()

function calculateEducationCost(tuitionFee, inflation, period) {
  const fee = Number(tuitionFee) || 0
  const rate = (Number(inflation) || 0) / 100
  const years = Math.floor(Number(period) || 0)

  if (!fee || !years) return 0
  if (!rate) return fee * years

  return fee * ((Math.pow(1 + rate, years) - 1) / rate)
}

function getEducationCostRows(rows) {
  const cachedRows = educationCostRowsCache.get(rows)
  if (cachedRows) return cachedRows

  const calculatedRows = rows.map((row) => ({
    ...row,
    projectedCost: row.selected
      ? calculateEducationCost(row.tuitionFee, row.inflation, row.period)
      : 0,
  }))
  educationCostRowsCache.set(rows, calculatedRows)
  return calculatedRows
}

function calculateFutureValue(monthlyAmount, annualRate, years) {
  const months = Math.max(Math.round(years * 12), 0)
  const monthlyRate = annualRate / 100 / 12

  if (!months || !monthlyAmount) return 0
  if (!monthlyRate) return monthlyAmount * months

  return monthlyAmount * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate)
}

function calculateLumpSumFutureValue(amount, annualRate, years) {
  return amount * Math.pow(1 + annualRate / 100, years)
}

function calculateInflationAdjustedTotal(annualAmount, annualRate, years) {
  if (!annualAmount || !years) return 0
  if (!annualRate) return annualAmount * years

  return annualAmount * ((Math.pow(1 + annualRate, years) - 1) / annualRate)
}

function calculateRetirementNeed(monthlyIncome, yearsUntilRetirement, yearsInRetirement, preRetirementInflation, postRetirementInflation) {
  const incomeAtRetirement =
    monthlyIncome * Math.pow(1 + preRetirementInflation / 100, yearsUntilRetirement)
  const monthlyRate = Math.pow(1 + postRetirementInflation / 100, 1 / 12) - 1
  const retirementMonths = Math.max(Math.round(yearsInRetirement * 12), 0)

  if (!retirementMonths || !incomeAtRetirement) return 0
  if (!monthlyRate) return incomeAtRetirement * retirementMonths

  return incomeAtRetirement *
    ((Math.pow(1 + monthlyRate, retirementMonths) - 1) / monthlyRate)
}

function readSavedCustomer(profile) {
  if (!profile?.uid && !profile?.email) return null

  try {
    const customers = JSON.parse(
      localStorage.getItem('wealthstep_customers') || '[]',
    )
    if (!Array.isArray(customers)) return null
    return findSavedCustomer(customers, profile)
  } catch (error) {
    console.error('Unable to load saved customer information:', error)
    return null
  }
}

function findCustomerIndex(customers, profile) {
  if (!Array.isArray(customers)) return -1
  if (profile?.uid) {
    const uidIndex = customers.findIndex((customer) => customer.uid === profile.uid)
    if (uidIndex >= 0) return uidIndex
  }

  const email = profile?.email?.trim().toLowerCase()
  return customers.findIndex((customer) =>
    (!customer.uid && email && customer.email?.trim().toLowerCase() === email),
  )
}

function findSavedCustomer(customers, profile) {
  const email = profile?.email?.trim().toLowerCase()
  const uidCustomer = profile?.uid
    ? customers.find((customer) => customer.uid === profile.uid)
    : null
  const legacyCustomer = email
    ? customers.find((customer) =>
        !customer.uid && customer.email?.trim().toLowerCase() === email,
      )
    : null

  if (!uidCustomer) return legacyCustomer || null
  if (!legacyCustomer) return uidCustomer

  const mergedCustomer = { ...legacyCustomer, ...uidCustomer }
  for (const field of ['financialInformation', 'healthPlan', 'retirementPlan', 'familyPlan', 'educationPlan']) {
    const uidSection = uidCustomer[field]
    const legacySection = legacyCustomer[field]
    if (!uidSection) {
      mergedCustomer[field] = legacySection
      continue
    }
    if (!legacySection) continue

    const uidSavedAt = Date.parse(uidSection.savedAt || '') || 0
    const legacySavedAt = Date.parse(legacySection.savedAt || '') || 0
    if (legacySavedAt > uidSavedAt) mergedCustomer[field] = legacySection
  }
  mergedCustomer.updatedAt = [uidCustomer.updatedAt, legacyCustomer.updatedAt]
    .filter(Boolean)
    .sort((left, right) => (Date.parse(right) || 0) - (Date.parse(left) || 0))[0]
  return mergedCustomer
}

const profileSectionLabels = {
  personal: 'Personal information',
  financial: 'Financial information',
  'health-plan': 'Health plan',
  'retirement-plan': 'Retirement plan',
  'family-plan': 'Family plan',
  'education-plan': 'Education plan',
}
const profileSectionOrder = Object.keys(profileSectionLabels)

function isCompleteRiskProfile(answers) {
  return Array.isArray(answers) &&
    answers.length === riskQuestions.length &&
    answers.every((answer) => typeof answer === 'string' && answer.trim())
}

function getProfileSectionProgress(customer) {
  const completionSections = getProfileCompletion(customer).sections
  const completedSections = Object.fromEntries(
    Object.entries(profileSectionLabels).map(([section, label]) => [
      section,
      Boolean(completionSections.find((item) => item.label === label)?.complete),
    ]),
  )
  const riskProfileComplete = Boolean(
    completionSections.find((item) => item.label === 'Risk profile questionnaire')?.complete,
  )
  const canAccessFinancial = completedSections.personal && riskProfileComplete
  const canAccessHealthPlan = canAccessFinancial && completedSections.financial
  const canAccessRetirementPlan = canAccessHealthPlan && completedSections['health-plan']
  const canAccessFamilyPlan = canAccessRetirementPlan && completedSections['retirement-plan']

  return {
    completedSections,
    unlockedSections: {
      personal: true,
      financial: canAccessFinancial,
      'health-plan': canAccessHealthPlan,
      'retirement-plan': canAccessRetirementPlan,
      'family-plan': canAccessFamilyPlan,
      'education-plan': canAccessFamilyPlan && completedSections['family-plan'],
    },
  }
}

function getInitialProfileSection(customer, requestedSection) {
  const { completedSections, unlockedSections } = getProfileSectionProgress(customer)
  if (unlockedSections[requestedSection]) return requestedSection

  return profileSectionOrder.find((section) =>
    unlockedSections[section] && !completedSections[section],
  ) || 'personal'
}

function getAddressLine(customer) {
  if (customer?.addressLine) return customer.addressLine
  if (!customer?.address) return ''

  const suffix = [customer.city, customer.country, customer.zipCode]
    .filter(Boolean)
    .join(', ')
  if (suffix && customer.address.endsWith(suffix)) {
    return customer.address.slice(0, -suffix.length).replace(/,\s*$/, '').trim()
  }
  return customer.address
}

function formatMoney(value, currency) {
  let formatter = moneyFormatters.get(currency)
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
    })
    moneyFormatters.set(currency, formatter)
  }
  return formatter.format(value)
}

function getCurrencySymbol(currency) {
  let symbol = currencySymbols.get(currency)
  if (!symbol) {
    symbol = new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
      .formatToParts(0)
      .find((part) => part.type === 'currency')?.value || currency
    currencySymbols.set(currency, symbol)
  }
  return symbol
}

function hasFinancialInformation(income = [], expenses = []) {
  return hasFinancialEntries([...income, ...expenses])
}

async function syncSavedCustomer(profile, customer, section, setSyncError, planField = '') {
  try {
    if (planField) {
      await syncCustomerPlanToFirestore(
        profile,
        planField,
        customer[planField],
        customer.updatedAt,
      )
    } else {
      await syncCustomerToFirestore(profile, customer)
    }
    return true
  } catch (error) {
    console.error(`Unable to sync ${section}:`, error)
    const reason = error?.code === 'permission-denied'
      ? 'Firestore denied this write. Check that you are signed into the account that owns this profile and that the deployed Firestore rules are current.'
      : error?.code === 'unavailable' || error?.code === 'network-request-failed'
        ? 'Firestore is unavailable. Check your internet connection and retry.'
        : error?.message || 'Unknown Firestore error.'
    setSyncError?.(`${section} cloud sync failed${error?.code ? ` (${error.code})` : ''}: ${reason}`)
    return false
  }
}

export default function BasicInformation() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const [searchParams] = useSearchParams()

  const [savedCustomer, setSavedCustomer] = useState(() => readSavedCustomer(profile))
  const [loadedProfileUid, setLoadedProfileUid] = useState(null)
  const hasUserNavigatedRef = useRef(false)
  const profileLoading = Boolean(profile?.uid && loadedProfileUid !== profile.uid)
  const [profileSyncError, setProfileSyncError] = useState('')
  const [saveNotice, setSaveNotice] = useState('')
  const [continueAfterRiskCompletion, setContinueAfterRiskCompletion] = useState(false)
  const [pendingPersonalSave, setPendingPersonalSave] = useState(false)
  const [firstName, setFirstName] = useState(() => savedCustomer?.firstName || '')
  const [lastName, setLastName] = useState(() => savedCustomer?.lastName || '')
  const [phoneNumber, setPhoneNumber] = useState(() => {
    const storedPhone = savedCustomer?.phoneNumber || ''
    return storedPhone.replace(/^\+\d+\s*/, '').replace(/\D/g, '').slice(-10)
  })
  const [phoneCountryCode, setPhoneCountryCode] = useState(() => {
    const match = savedCustomer?.phoneNumber?.match(/^(\+\d+)/)
    return match?.[1] || '+91'
  })
  const [addressLine, setAddressLine] = useState(() => getAddressLine(savedCustomer))
  const [city, setCity] = useState(() => savedCustomer?.city || '')
  const [zipCode, setZipCode] = useState(() => savedCustomer?.zipCode || '')
  const [status, setStatus] = useState(() => savedCustomer?.status || '')
  const [birthDay, setBirthDay] = useState(() => savedCustomer?.dateOfBirth?.split('-')[2] || '')
  const [birthMonth, setBirthMonth] = useState(() => savedCustomer?.dateOfBirth?.split('-')[1] || '')
  const [birthYear, setBirthYear] = useState(() => savedCustomer?.dateOfBirth?.split('-')[0] || '')
  const [country, setCountry] = useState(() => savedCustomer?.country || '')
  const [notes, setNotes] = useState(() => savedCustomer?.notes || '')

  const [riskQuestionnaireOpen, setRiskQuestionnaireOpen] = useState(false)
  const [riskQuestionIndex, setRiskQuestionIndex] = useState(0)
  const [riskAnswers, setRiskAnswers] = useState(() => savedCustomer?.riskProfile || [])
  const [activeProfileSection, setActiveProfileSection] = useState('personal')
  const [incomeExpanded, setIncomeExpanded] = useState(true)
  const [expensesExpanded, setExpensesExpanded] = useState(true)
  const [financialSaveMessage, setFinancialSaveMessage] = useState('')
  const [financialSaveError, setFinancialSaveError] = useState('')
  const [financialCurrency, setFinancialCurrency] = useState(
    () =>
      savedCustomer?.financialInformation?.currency ||
      profile?.globalPreferences?.defaultCurrency ||
      'INR',
  )
  const [incomeRows, setIncomeRows] = useState(() =>
    savedCustomer?.financialInformation?.income || defaultIncomeRows,
  )
  const [expenseRows, setExpenseRows] = useState(() =>
    normalizeExpenseRows(savedCustomer?.financialInformation?.expenses || defaultExpenseRows),
  )
  const [healthHospital, setHealthHospital] = useState(
    () => savedCustomer?.healthPlan?.hospital || '',
  )
  const [selectedHealthBenefits, setSelectedHealthBenefits] = useState(
    () => savedCustomer?.healthPlan?.benefits || [],
  )
  const [healthPrograms, setHealthPrograms] = useState(
    () => savedCustomer?.healthPlan?.programs || defaultHealthPrograms,
  )
  const [healthPlanSaveMessage, setHealthPlanSaveMessage] = useState('')
  const [healthPlanSaveError, setHealthPlanSaveError] = useState('')
  const [retirementPlan, setRetirementPlan] = useState(() => ({
    currentAge: savedCustomer?.retirementPlan?.currentAge || '',
    retirementAge: savedCustomer?.retirementPlan?.retirementAge || '',
    lifeExpectancy: savedCustomer?.retirementPlan?.lifeExpectancy || '',
    monthlyIncome: savedCustomer?.retirementPlan?.monthlyIncome || '',
    inheritanceMoney: savedCustomer?.retirementPlan?.inheritanceMoney || '',
    preRetirementInflation: savedCustomer?.retirementPlan?.preRetirementInflation ?? '3',
    postRetirementInflation: savedCustomer?.retirementPlan?.postRetirementInflation ?? '3',
    currentSavings: savedCustomer?.retirementPlan?.currentSavings || '',
    monthlyInvestment: savedCustomer?.retirementPlan?.monthlyInvestment || '',
    expectedIncomeIncrease: savedCustomer?.retirementPlan?.expectedIncomeIncrease || '',
    expectedInterestRate: savedCustomer?.retirementPlan?.expectedInterestRate || '',
  }))
  const [retirementPlanSaveMessage, setRetirementPlanSaveMessage] = useState('')
  const [retirementPlanSaveError, setRetirementPlanSaveError] = useState('')
  const [familyPlan, setFamilyPlan] = useState(() => ({
    householdExpenses: savedCustomer?.familyPlan?.householdExpenses ?? '',
    outstandingDebt: savedCustomer?.familyPlan?.outstandingDebt ?? '',
    annualIncome: savedCustomer?.familyPlan?.annualIncome ?? '',
    incomeYears: savedCustomer?.familyPlan?.incomeYears ?? '',
    currentSavingsInvestments: savedCustomer?.familyPlan?.currentSavingsInvestments ?? '',
    currentRetirementSavings: savedCustomer?.familyPlan?.currentRetirementSavings ?? '',
    lifeInsuranceInForce: savedCustomer?.familyPlan?.lifeInsuranceInForce ?? '',
    inflationRate: savedCustomer?.familyPlan?.inflationRate ?? '',
    spouseAnnualIncome: savedCustomer?.familyPlan?.spouseAnnualIncome ?? '',
    spouseWorkYears: savedCustomer?.familyPlan?.spouseWorkYears ?? '',
  }))
  const [familyPlanSaveMessage, setFamilyPlanSaveMessage] = useState('')
  const [familyPlanSaveError, setFamilyPlanSaveError] = useState('')
  const [educationPlans, setEducationPlans] = useState(() => {
    const savedPlan = savedCustomer?.educationPlan || {}
    const savedChildren = Array.isArray(savedPlan.children)
      ? savedPlan.children
      : [savedPlan]
    return (savedChildren.length ? savedChildren : [{}]).map((child, index) => ({
      id: child.id || `child-${index + 1}`,
      childName: child.childName || '',
      dateOfBirth: child.dateOfBirth || '',
      currentSavings: child.currentSavings ?? '',
      educationRows: getEducationRows(child),
    }))
  })
  const [activeEducationChildId, setActiveEducationChildId] = useState(() => {
    const savedPlan = savedCustomer?.educationPlan || {}
    return savedPlan.children?.[0]?.id || 'child-1'
  })
  const [educationPlanSaveMessage, setEducationPlanSaveMessage] = useState('')
  const [educationPlanSaveError, setEducationPlanSaveError] = useState('')

  useEffect(() => {
    if (!saveNotice) return undefined

    const timeoutId = window.setTimeout(() => setSaveNotice(''), 3000)
    return () => window.clearTimeout(timeoutId)
  }, [saveNotice])

  useEffect(() => {
    if (!profile?.uid) {
      return undefined
    }

    let active = true
    async function loadCloudProfile() {
      try {
        const [{ collection, doc, getDoc, getDocs, query, where }, { db }] = await Promise.all([
          import('firebase/firestore'),
          import('../../firestore'),
        ])
        if (!active) return
        const canonicalSnapshot = await getDoc(doc(db, 'customers', profile.uid))
        const snapshot = canonicalSnapshot.exists()
          ? null
          : await getDocs(query(
              collection(db, 'customers'),
              where('uid', '==', profile.uid),
            ))
        if (!active) return

        const cloudDocument = canonicalSnapshot.exists()
          ? canonicalSnapshot
          : snapshot.docs.reduce((latest, document) => {
              if (!latest) return document
              const currentUpdatedAt = Date.parse(document.data().updatedAt || '') || 0
              const latestUpdatedAt = Date.parse(latest.data().updatedAt || '') || 0
              return currentUpdatedAt > latestUpdatedAt ? document : latest
            }, null)
        const cloudCustomer = cloudDocument
          ? {
              ...cloudDocument.data(),
              id: cloudDocument.id,
              firestoreId: cloudDocument.id,
            }
          : {}
        const localCustomers = JSON.parse(
          localStorage.getItem('wealthstep_customers') || '[]',
        )
        if (!Array.isArray(localCustomers)) {
          throw new Error('Saved customer data has an unexpected format.')
        }
        const localIndex = localCustomers.findIndex((customer) =>
          customer.uid === profile.uid ||
          (!customer.uid &&
            customer.email?.trim().toLowerCase() === profile.email?.trim().toLowerCase()),
        )
        const localCustomer = findSavedCustomer(localCustomers, profile)
        const hasCloudProfile = canonicalSnapshot.exists() || !snapshot.empty
        if (!hasCloudProfile && !localCustomer) {
          setProfileSyncError('')
          return
        }

        const cloudUpdatedAt = Date.parse(cloudCustomer.updatedAt || '') || 0
        const localUpdatedAt = Date.parse(localCustomer?.updatedAt || '') || 0
        const localIsNewer = Boolean(
          localCustomer && (!hasCloudProfile || localUpdatedAt > cloudUpdatedAt),
        )
        const loadedCustomer = {
          ...(localIsNewer ? cloudCustomer : localCustomer || {}),
          ...(localIsNewer ? localCustomer : cloudCustomer),
          uid: profile.uid,
        }
        for (const field of ['financialInformation', 'healthPlan', 'retirementPlan', 'familyPlan', 'educationPlan']) {
          const localSection = localCustomer?.[field]
          const cloudSection = cloudCustomer?.[field]
          if (!localSection) loadedCustomer[field] = cloudSection
          else if (!cloudSection) loadedCustomer[field] = localSection
          else {
            const localSavedAt = Date.parse(localSection.savedAt || '') || 0
            const cloudSavedAt = Date.parse(cloudSection.savedAt || '') || 0
            loadedCustomer[field] = localSavedAt > cloudSavedAt ? localSection : cloudSection
          }
        }
        if (!hasUserNavigatedRef.current) {
          setActiveProfileSection(
            getInitialProfileSection(loadedCustomer, searchParams.get('section')),
          )
        }
        const hasCanonicalCloudProfile = canonicalSnapshot.exists() || snapshot.docs.some(
          (document) => document.id === profile.uid,
        )
        const cloudProfileNeedsMigration = hasCloudProfile && (
          !hasCanonicalCloudProfile || cloudCustomer.uid !== profile.uid
        )
        if (
          (localCustomer && (!hasCloudProfile || localIsNewer)) ||
          cloudProfileNeedsMigration
        ) {
          void syncCustomerToFirestore(profile, loadedCustomer).catch((error) => {
            console.error('Unable to migrate the cloud customer profile:', error)
            if (active) {
              setProfileSyncError('Your profile loaded, but cloud sync could not be completed.')
            }
          })
        }
        if (!active) return

        if (localIndex >= 0) localCustomers[localIndex] = loadedCustomer
        else localCustomers.push(loadedCustomer)
        localStorage.setItem('wealthstep_customers', JSON.stringify(localCustomers))
        setProfileSyncError('')
        setSavedCustomer(loadedCustomer)
        setFirstName(loadedCustomer.firstName || '')
        setLastName(loadedCustomer.lastName || '')
        setPhoneNumber((loadedCustomer.phoneNumber || '')
          .replace(/^\+\d+\s*/, '').replace(/\D/g, '').slice(-10))
        setPhoneCountryCode(loadedCustomer.phoneNumber?.match(/^(\+\d+)/)?.[1] || '+91')
        setAddressLine(getAddressLine(loadedCustomer))
        setCity(loadedCustomer.city || '')
        setZipCode(loadedCustomer.zipCode || '')
        setStatus(loadedCustomer.status || '')
        setBirthDay(loadedCustomer.dateOfBirth?.split('-')[2] || '')
        setBirthMonth(loadedCustomer.dateOfBirth?.split('-')[1] || '')
        setBirthYear(loadedCustomer.dateOfBirth?.split('-')[0] || '')
        setCountry(loadedCustomer.country || '')
        setNotes(loadedCustomer.notes || '')
        setRiskAnswers(loadedCustomer.riskProfile || [])
        setFinancialCurrency(
          loadedCustomer.financialInformation?.currency ||
          profile.globalPreferences?.defaultCurrency ||
          'INR',
        )
        setIncomeRows(loadedCustomer.financialInformation?.income || defaultIncomeRows.map((row) => ({ ...row })))
        setExpenseRows(normalizeExpenseRows(loadedCustomer.financialInformation?.expenses || defaultExpenseRows))
        setHealthHospital(loadedCustomer.healthPlan?.hospital || '')
        setSelectedHealthBenefits(loadedCustomer.healthPlan?.benefits || [])
        setHealthPrograms(loadedCustomer.healthPlan?.programs || defaultHealthPrograms.map((program) => ({ ...program })))
        setRetirementPlan((current) => ({ ...current, ...(loadedCustomer.retirementPlan || {}) }))
        setFamilyPlan(Object.fromEntries(
          familyPlanInputKeys.map((key) => [
            key,
            loadedCustomer.familyPlan?.[key] ?? '',
          ]),
        ))

        const savedEducationPlan = loadedCustomer.educationPlan || {}
        const savedChildren = Array.isArray(savedEducationPlan.children)
          ? savedEducationPlan.children
          : [savedEducationPlan]
        const educationPlans = (savedChildren.length ? savedChildren : [{}]).map((child, index) => ({
          id: child.id || `child-${index + 1}`,
          childName: child.childName || '',
          dateOfBirth: child.dateOfBirth || '',
          currentSavings: child.currentSavings ?? '',
          educationRows: getEducationRows(child),
        }))
        setEducationPlans(educationPlans)
        setActiveEducationChildId(educationPlans[0].id)
      } catch (error) {
        console.error('Unable to load the cloud customer profile:', error)
        if (active) {
          setProfileSyncError('Cloud profile data could not be loaded. You can continue with browser-saved data.')
        }
      } finally {
        if (active) setLoadedProfileUid(profile.uid)
      }
    }

    void loadCloudProfile()
    return () => {
      active = false
    }
  }, [profile, searchParams])

  const hasSavedPersonalInformation = Boolean(
    savedCustomer?.email?.toLowerCase() === profile?.email?.toLowerCase() &&
    savedCustomer.firstName &&
    savedCustomer.lastName &&
    savedCustomer.phoneNumber &&
    savedCustomer.address &&
    savedCustomer.city &&
    savedCustomer.country &&
    savedCustomer.zipCode &&
    savedCustomer.dateOfBirth,
  )
  const { unlockedSections } = useMemo(
    () => getProfileSectionProgress(savedCustomer),
    [savedCustomer],
  )

  const advanceAfterSave = useCallback((customer, sectionLabel, cloudSyncSucceeded = true) => {
    hasUserNavigatedRef.current = true
    const completion = getProfileCompletion(customer)
    if (sectionLabel === 'Personal information') {
      const riskProfileComplete = completion.sections.find(
        (section) => section.label === 'Risk profile questionnaire',
      )?.complete
      setActiveProfileSection('financial')
      setSaveNotice(cloudSyncSucceeded
        ? `Personal information saved. Continue with financial information.${riskProfileComplete ? '' : ' Complete the Risk Profile questionnaire before Pricing.'}`
        : `Personal information saved on this device. Continue with financial information; cloud sync needs attention.${riskProfileComplete ? '' : ' Complete the Risk Profile questionnaire before Pricing.'}`)
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      })
      return
    }

    const nextSectionBySavedSection = {
      'Financial information': 'health-plan',
      'Health plan': 'retirement-plan',
      'Retirement plan': 'family-plan',
      'Family plan': 'education-plan',
      'Risk profile': 'financial',
    }
    const nextSection = nextSectionBySavedSection[sectionLabel]
    if (!nextSection && completion.isComplete) {
      navigate('/pricing', {
        state: {
          profileSaved: true,
          profileSyncWarning: !cloudSyncSucceeded,
          profileSyncSection: sectionLabel,
        },
      })
      return
    }

    const nextSectionId = nextSection || completion.nextSection?.section
    if (!nextSectionId) return

    setActiveProfileSection(nextSectionId)
    setSaveNotice(
      cloudSyncSucceeded
        ? `${sectionLabel} saved. Continue with ${profileSectionLabels[nextSectionId] || 'the next section'}.`
        : `${sectionLabel} saved on this device. Continue with ${profileSectionLabels[nextSectionId] || 'the next section'}; cloud sync needs attention.`,
    )
    if (nextSectionId === 'personal' && completion.nextSection?.anchor === 'risk-profile') {
      const firstUnansweredQuestion = riskAnswers.findIndex(
        (answer) => typeof answer !== 'string' || !answer.trim(),
      )
      setContinueAfterRiskCompletion(true)
      setRiskQuestionIndex(Math.max(firstUnansweredQuestion, 0))
      setRiskQuestionnaireOpen(true)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [navigate, riskAnswers])

  const changeActiveProfileSection = useCallback((section) => {
    hasUserNavigatedRef.current = true
    setActiveProfileSection(section)
  }, [])

  function exportCustomerInformation() {
    if (activeProfileSection === 'education-plan') {
      const educationRows = [
        ['Education plan', 'Value'],
        ['Total education expenses', totalEducationCost],
        ['Total current savings', educationSavings],
        ['Currency', financialCurrency],
        [],
        ['Child', 'Date of birth', 'Current savings', 'Education level', 'Selected', 'School type', 'Period (years)', 'Annual tuition fee', 'Inflation (%)', 'Projected total'],
        ...educationPlansWithCosts.flatMap((child, index) =>
          child.educationCosts
            .filter((row) => row.selected)
            .map((row) => [
              child.childName.trim() || `Kid ${index + 1}`,
              child.dateOfBirth,
              child.currentSavings,
              row.name,
              'Yes',
              row.schoolType,
              row.period,
              row.tuitionFee,
              row.inflation,
              row.projectedCost,
            ]),
        ),
      ]
      const csv = educationRows
        .map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(','))
        .join('\r\n')
      const file = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const downloadUrl = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = 'customer-education-plan.csv'
      link.click()
      URL.revokeObjectURL(downloadUrl)
      return
    }

    if (activeProfileSection === 'family-plan') {
      const familyRows = [
        ['Family plan field', 'Value'],
        ...Object.entries(familyPlan),
        ['Life insurance needed', lifeInsuranceNeed],
        ['Currency', financialCurrency],
      ]
      const csv = familyRows
        .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(','))
        .join('\r\n')
      const file = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const downloadUrl = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = 'customer-family-plan.csv'
      link.click()
      URL.revokeObjectURL(downloadUrl)
      return
    }

    if (activeProfileSection === 'retirement-plan') {
      const retirementRows = [
        ['Retirement plan field', 'Value'],
        ...Object.entries(retirementPlan),
        ['Monthly income at retirement', retirementCalculations.monthlyIncomeAtRetirement],
        ['Retirement savings needed', retirementCalculations.savingsNeeded],
        ['Projected savings', retirementCalculations.projectedSavings],
        ['Savings shortfall', retirementCalculations.shortfall],
        ['Currency', financialCurrency],
      ]
      const csv = retirementRows
        .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(','))
        .join('\r\n')
      const file = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const downloadUrl = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = 'customer-retirement-plan.csv'
      link.click()
      URL.revokeObjectURL(downloadUrl)
      return
    }

    if (activeProfileSection === 'health-plan') {
      const healthRows = [
        ['Section', 'Program', 'Selected', 'Need', 'Have', 'Difference', 'Currency'],
        ['Plan', 'Hospital', healthHospital ? 'Yes' : 'No', '', '', '', financialCurrency],
        ...healthBenefits.map((benefit) => [
          'Benefit',
          benefit,
          selectedHealthBenefits.includes(benefit) ? 'Yes' : 'No',
          '',
          '',
          '',
          financialCurrency,
        ]),
        ...healthPrograms.map((program) => [
          'Program',
          program.name,
          program.selected ? 'Yes' : 'No',
          program.need,
          program.have,
          Math.max((Number(program.need) || 0) - (Number(program.have) || 0), 0),
          financialCurrency,
        ]),
      ]
      healthRows[1][1] = healthHospital || 'Not selected'
      const csv = healthRows
        .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(','))
        .join('\r\n')
      const file = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const downloadUrl = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = 'customer-health-plan.csv'
      link.click()
      URL.revokeObjectURL(downloadUrl)
      return
    }

    if (activeProfileSection === 'financial') {
      const financialRows = [
        ['Section', 'Category', 'Amount', 'Currency', 'Frequency'],
        ...incomeRows.map((row) => ['Income', row.name, row.amount, financialCurrency, row.frequency]),
        ...expenseRows.map((row) => ['Expense', row.name, row.amount, financialCurrency, row.frequency]),
      ]
      const csv = financialRows
        .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(','))
        .join('\r\n')
      const file = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const downloadUrl = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = 'customer-financial-information.csv'
      link.click()
      URL.revokeObjectURL(downloadUrl)
      return
    }

    const values = [
      ['First name', firstName],
      ['Last name', lastName],
      ['Status', status],
      ['Date of birth', `${birthYear}-${birthMonth.padStart(2, '0')}-${birthDay.padStart(2, '0')}`],
      ['Email', profile?.email || ''],
      ['Phone', `${phoneCountryCode} ${phoneNumber}`],
      ['Address', [addressLine, city, country, zipCode].filter(Boolean).join(', ')],
      ['Notes', notes],
    ]
    const csv = values
      .map(([label, value]) => `"${label}","${String(value).replaceAll('"', '""')}"`)
      .join('\r\n')
    const file = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const downloadUrl = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = 'customer-information.csv'
    link.click()
    URL.revokeObjectURL(downloadUrl)
  }

  function getFinancialTotals(rows) {
    const monthly = rows.reduce((total, row) => {
      const amount = Number(row.amount) || 0
      return total + (row.frequency === 'annual' ? amount / 12 : amount)
    }, 0)

    return { monthly, annual: monthly * 12 }
  }

  const totalIncome = useMemo(() => getFinancialTotals(incomeRows), [incomeRows])
  const totalExpenses = useMemo(() => getFinancialTotals(expenseRows), [expenseRows])
  const netIncome = useMemo(() => ({
    monthly: totalIncome.monthly - totalExpenses.monthly,
    annual: totalIncome.annual - totalExpenses.annual,
  }), [totalIncome, totalExpenses])
  const retirementValues = useMemo(() => {
    const yearsUntilRetirement = Math.max(
      (Number(retirementPlan.retirementAge) || 0) -
        (Number(retirementPlan.currentAge) || 0),
      0,
    )
    const yearsInRetirement = Math.max(
      (Number(retirementPlan.lifeExpectancy) || 0) -
        (Number(retirementPlan.retirementAge) || 0),
      0,
    )
    const annualInterestRate = Number(retirementPlan.expectedInterestRate) || 0
    const annualIncomeIncrease = Number(retirementPlan.expectedIncomeIncrease) || 0
    const monthlyIncomeAtRetirement =
      (Number(retirementPlan.monthlyIncome) || 0) *
      Math.pow(
        1 + (Number(retirementPlan.preRetirementInflation) || 0) / 100,
        yearsUntilRetirement,
      )
    const retirementSavingsNeeded = calculateRetirementNeed(
      Number(retirementPlan.monthlyIncome) || 0,
      yearsUntilRetirement,
      yearsInRetirement,
      Number(retirementPlan.preRetirementInflation) || 0,
      Number(retirementPlan.postRetirementInflation) || 0,
    )
    const projectedSavings =
      calculateLumpSumFutureValue(
        Number(retirementPlan.currentSavings) || 0,
        annualInterestRate,
        yearsUntilRetirement,
      ) +
      Array.from({ length: Math.min(yearsUntilRetirement, 100) }, (_, year) => {
        const monthlyContribution =
          (Number(retirementPlan.monthlyInvestment) || 0) *
          Math.pow(1 + annualIncomeIncrease / 100, year)
        return calculateFutureValue(
          monthlyContribution,
          annualInterestRate,
          1,
        ) * Math.pow(1 + annualInterestRate / 100, yearsUntilRetirement - year - 1)
      }).reduce((total, value) => total + value, 0)
    const inheritanceAtRetirement =
      (Number(retirementPlan.inheritanceMoney) || 0) *
      Math.pow(1 + annualInterestRate / 100, yearsUntilRetirement)
    const totalProjectedSavings = projectedSavings + inheritanceAtRetirement
    const retirementSavingsShortfall = Math.max(
      retirementSavingsNeeded - totalProjectedSavings,
      0,
    )

    return {
      yearsUntilRetirement,
      annualInterestRate,
      annualIncomeIncrease,
      monthlyIncomeAtRetirement,
      retirementSavingsNeeded,
      totalProjectedSavings,
      retirementSavingsShortfall,
      retirementChartMaximum: Math.max(
        1000000,
        Math.ceil(Math.max(retirementSavingsNeeded, totalProjectedSavings) / 250000) * 250000,
      ),
      retirementCalculations: {
        monthlyIncomeAtRetirement,
        savingsNeeded: retirementSavingsNeeded,
        projectedSavings: totalProjectedSavings,
        shortfall: retirementSavingsShortfall,
      },
    }
  }, [retirementPlan])
  const {
    yearsUntilRetirement,
    annualInterestRate,
    annualIncomeIncrease,
    monthlyIncomeAtRetirement,
    retirementSavingsNeeded,
    totalProjectedSavings,
    retirementChartMaximum,
    retirementCalculations,
  } = retirementValues
  const familyInflation = (Number(familyPlan.inflationRate) || 0) / 100
  const householdExpensesNeed = calculateInflationAdjustedTotal(
    Number(familyPlan.householdExpenses) || 0,
    familyInflation,
    Number(familyPlan.incomeYears) || 0,
  )
  const spouseIncomeOffset = calculateInflationAdjustedTotal(
    Number(familyPlan.spouseAnnualIncome) || 0,
    familyInflation,
    Number(familyPlan.spouseWorkYears) || 0,
  )
  const lifeInsuranceNeed = Math.max(
    Math.max(
      householdExpensesNeed,
      (Number(familyPlan.annualIncome) || 0) * (Number(familyPlan.incomeYears) || 0),
    ) +
      (Number(familyPlan.outstandingDebt) || 0) +
      (Number(familyPlan.currentRetirementSavings) || 0) -
      (Number(familyPlan.currentSavingsInvestments) || 0) -
      (Number(familyPlan.lifeInsuranceInForce) || 0) -
      spouseIncomeOffset,
    0,
  )
  const educationValues = useMemo(() => {
    const educationPlansWithCosts = educationPlans.map((child) => {
      const educationCosts = getEducationCostRows(child.educationRows)
      return {
        ...child,
        educationCosts,
        totalEducationCost: educationCosts.reduce(
          (total, row) => total + row.projectedCost,
          0,
        ),
        educationSavings: Number(child.currentSavings) || 0,
      }
    })
    const activeEducationPlan =
      educationPlansWithCosts.find((child) => child.id === activeEducationChildId) ||
      educationPlansWithCosts[0]
    const totalEducationCost = educationPlansWithCosts.reduce(
      (total, child) => total + child.totalEducationCost,
      0,
    )
    const educationSavings = educationPlansWithCosts.reduce(
      (total, child) => total + child.educationSavings,
      0,
    )

    return {
      educationPlansWithCosts,
      activeEducationPlan,
      educationCosts: activeEducationPlan?.educationCosts || [],
      totalEducationCost,
      educationSavings,
      educationChartMaximum: Math.max(
        5000,
        Math.ceil(Math.max(totalEducationCost, educationSavings) / 5000) * 5000,
      ),
      educationChartRows: educationPlansWithCosts.map((child, index) => ({
        ...child,
        name: child.childName.trim() || `Kid ${index + 1}`,
        projectedCost: child.totalEducationCost,
        savings: child.educationSavings,
      })),
    }
  }, [educationPlans, activeEducationChildId])
  const {
    educationPlansWithCosts,
    activeEducationPlan,
    educationCosts,
    totalEducationCost,
    educationSavings,
    educationChartMaximum,
    educationChartRows,
  } = educationValues

  const updateFinancialRow = useCallback((setRows, id, key, value) => {
    if (id === 'investment' && key === 'name') return

    setRows((rows) =>
      rows.map((row) => row.id === id ? { ...row, [key]: value } : row),
    )
    setFinancialSaveMessage('')
  }, [])

  const addFinancialRow = useCallback((setRows, prefix) => {
    setRows((rows) => [
      ...rows,
      {
        id: (() => {
          let suffix = rows.length + 1
          while (rows.some((row) => row.id === `${prefix}-${suffix}`)) suffix += 1
          return `${prefix}-${suffix}`
        })(),
        name: prefix === 'income' ? 'Other Income' : 'Other Expense',
        amount: '',
        frequency: 'monthly',
      },
    ])
  }, [])

  const removeFinancialRow = useCallback((setRows, id) => {
    setRows((rows) => rows.filter((row) => row.id !== id))
    setFinancialSaveMessage('')
    setFinancialSaveError('')
  }, [])

  const saveFinancialInformation = useCallback(async (event) => {
    event.preventDefault()
    setFinancialSaveMessage('')
    setFinancialSaveError('')

    if (!hasFinancialEntries(incomeRows) || !hasFinancialEntries(expenseRows)) {
      setFinancialSaveError('Enter at least one income source and one expense, each with an amount greater than 0, before saving.')
      return
    }

    const savedIncomeRows = incomeRows.filter(isFinancialEntryComplete)
    const savedExpenseRows = expenseRows.filter(isFinancialEntryComplete)
    const customerEmail = profile?.email?.trim()

    if (!customerEmail) {
      setFinancialSaveError('Your account email is unavailable. Please sign in again before saving.')
      return
    }

    try {
      const storedCustomers = JSON.parse(
        localStorage.getItem('wealthstep_customers') || '[]',
      )
      const customerIndex = findCustomerIndex(storedCustomers, profile)
      const currentCustomer = customerIndex >= 0
        ? storedCustomers[customerIndex]
        : {
            id: Date.now(),
            email: customerEmail,
            name: profile?.name || customerEmail.split('@')[0],
            date: new Date().toLocaleDateString('en-IN'),
            status: 'Active',
          }
      const updatedCustomer = {
        ...currentCustomer,
        uid: profile.uid,
        updatedAt: new Date().toISOString(),
        financialInformation: {
          income: savedIncomeRows,
          expenses: savedExpenseRows,
          currency: financialCurrency,
          savedAt: new Date().toISOString(),
          totals: {
            income: totalIncome,
            expenses: totalExpenses,
            net: netIncome,
          },
        },
      }
      const updatedCustomers = [...storedCustomers]

      if (customerIndex >= 0) {
        updatedCustomers[customerIndex] = updatedCustomer
      } else {
        updatedCustomers.push(updatedCustomer)
      }

      localStorage.setItem(
        'wealthstep_customers',
        JSON.stringify(updatedCustomers),
      )
      setSavedCustomer(updatedCustomer)
      advanceAfterSave(updatedCustomer, 'Financial information', false)
      if (await syncSavedCustomer(profile, updatedCustomer, 'financial information')) {
        setProfileSyncError('')
        setFinancialSaveMessage('Financial information saved and synced.')
        advanceAfterSave(updatedCustomer, 'Financial information')
      } else {
        setFinancialSaveError('Saved on this device, but cloud sync failed. Please retry when online.')
      }
    } catch (error) {
      console.error('Unable to save financial information:', error)
      setFinancialSaveError('Unable to save financial information. Please try again.')
    }
  }, [
    expenseRows,
    financialCurrency,
    incomeRows,
    netIncome,
    profile,
    advanceAfterSave,
    totalExpenses,
    totalIncome,
  ])

  const updateHealthProgram = useCallback((id, key, value) => {
    setHealthPrograms((programs) =>
      programs.map((program) => {
        if (program.id !== id) return program

        const updatedProgram = { ...program, [key]: value }
        if (key === 'need' || key === 'have') {
          updatedProgram.selected = [updatedProgram.need, updatedProgram.have]
            .some((amount) => String(amount ?? '').trim() !== '')
        }
        return updatedProgram
      }),
    )
    setHealthPlanSaveMessage('')
  }, [])

  const addHealthProgram = useCallback(() => {
    setHealthPrograms((programs) => {
      let suffix = programs.length + 1
      while (programs.some((program) => program.id === `health-program-custom-${suffix}`)) suffix += 1

      return [
        ...programs,
        {
          id: `health-program-custom-${suffix}`,
          name: '',
          selected: false,
          need: '',
          have: '',
        },
      ]
    })
    setHealthPlanSaveMessage('')
    setHealthPlanSaveError('')
  }, [])

  const removeHealthProgram = useCallback((id) => {
    setHealthPrograms((programs) => programs.filter((program) => program.id !== id))
    setHealthPlanSaveMessage('')
    setHealthPlanSaveError('')
  }, [])

  const saveHealthPlan = useCallback(async (event) => {
    event.preventDefault()
    setHealthPlanSaveMessage('')
    setHealthPlanSaveError('')

    const unnamedCustomProgramWithAmounts = healthPrograms.some((program) =>
      program.id?.startsWith('health-program-custom-') &&
      !program.name?.trim() &&
      [program.need, program.have].some((amount) => String(amount ?? '').trim() !== ''),
    )
    if (unnamedCustomProgramWithAmounts) {
      setHealthPlanSaveError('Name each additional program with an amount, or remove the empty program row.')
      return
    }

    const savedPrograms = healthPrograms
      .filter((program) => {
        const hasNeed = program.need !== '' && Number.isFinite(Number(program.need))
        const hasHave = program.have !== '' && Number.isFinite(Number(program.have))
        const isNamedCustomProgram = program.id?.startsWith('health-program-custom-') && program.name?.trim()
        return program.selected || hasNeed || hasHave || isNamedCustomProgram
      })
      .map((program) => ({
        id: program.id,
        name: program.name,
        selected: program.selected,
        ...(program.need !== '' && Number.isFinite(Number(program.need))
          ? { need: Number(program.need) }
          : {}),
        ...(program.have !== '' && Number.isFinite(Number(program.have))
          ? { have: Number(program.have) }
          : {}),
      }))
    const hasPlanInformation = Boolean(
      healthHospital ||
      selectedHealthBenefits.length ||
      savedPrograms.length,
    )

    if (!hasPlanInformation) {
      setHealthPlanSaveError('Add a hospital, benefit, or program before saving the health plan.')
      return
    }

    const customerEmail = profile?.email?.trim()
    if (!customerEmail) {
      setHealthPlanSaveError('Your account email is unavailable. Please sign in again before saving.')
      return
    }

    try {
      const storedCustomers = JSON.parse(
        localStorage.getItem('wealthstep_customers') || '[]',
      )
      const customerIndex = findCustomerIndex(storedCustomers, profile)
      const currentCustomer = customerIndex >= 0
        ? storedCustomers[customerIndex]
        : {
            id: Date.now(),
            email: customerEmail,
            uid: profile?.uid || '',
            name: profile?.name || customerEmail.split('@')[0],
            date: new Date().toLocaleDateString('en-IN'),
            status: 'Active',
          }
      const updatedCustomer = {
        ...currentCustomer,
        uid: profile.uid,
        updatedAt: new Date().toISOString(),
        healthPlan: {
          ...(healthHospital ? { hospital: healthHospital } : {}),
          benefits: selectedHealthBenefits,
          programs: savedPrograms,
          ...(financialCurrency ? { currency: financialCurrency } : {}),
          savedAt: new Date().toISOString(),
        },
      }
      const updatedCustomers = [...storedCustomers]

      if (customerIndex >= 0) {
        updatedCustomers[customerIndex] = updatedCustomer
      } else {
        updatedCustomers.push(updatedCustomer)
      }

      localStorage.setItem('wealthstep_customers', JSON.stringify(updatedCustomers))
      setSavedCustomer(updatedCustomer)
      advanceAfterSave(updatedCustomer, 'Health plan', false)
      if (await syncSavedCustomer(profile, updatedCustomer, 'health plan')) {
        setProfileSyncError('')
        setHealthPlanSaveMessage('Health plan saved and synced.')
        advanceAfterSave(updatedCustomer, 'Health plan')
      } else {
        setHealthPlanSaveError('Saved on this device, but cloud sync failed. Please retry when online.')
      }
    } catch (error) {
      console.error('Unable to save health plan:', error)
      setHealthPlanSaveError('Unable to save the health plan. Please try again.')
    }
  }, [
    financialCurrency,
    healthHospital,
    healthPrograms,
    profile,
    advanceAfterSave,
    selectedHealthBenefits,
  ])

  const updateRetirementPlan = useCallback((key, value) => {
    setRetirementPlan((current) => ({ ...current, [key]: value }))
    setRetirementPlanSaveMessage('')
  }, [])

  const saveRetirementPlan = useCallback(async (event) => {
    event.preventDefault()
    setRetirementPlanSaveMessage('')
    setRetirementPlanSaveError('')

    const retirementInputKeys = [
      'currentAge',
      'retirementAge',
      'lifeExpectancy',
      'monthlyIncome',
      'inheritanceMoney',
      'currentSavings',
      'monthlyInvestment',
      'expectedIncomeIncrease',
      'expectedInterestRate',
    ]
    const hasPlanInformation = retirementInputKeys.some(
      (key) => String(retirementPlan[key]).trim() !== '',
    )

    if (!hasPlanInformation) {
      setRetirementPlanSaveError('Enter at least one retirement plan value before saving.')
      return
    }

    const numericValues = Object.entries(retirementPlan)
      .filter(([, value]) => String(value).trim() !== '')
      .map(([, value]) => Number(value))
    if (numericValues.some((value) => !Number.isFinite(value) || value < 0)) {
      setRetirementPlanSaveError('Retirement values must be valid non-negative numbers.')
      return
    }

    const currentAge = Number(retirementPlan.currentAge)
    const retirementAge = Number(retirementPlan.retirementAge)
    const lifeExpectancy = Number(retirementPlan.lifeExpectancy)
    if (
      [currentAge, retirementAge, lifeExpectancy]
        .some((age, index) => retirementPlan[retirementFields[index].key] && age > 120)
    ) {
      setRetirementPlanSaveError('Age values must be 120 or less.')
      return
    }
    if (
      Number(retirementPlan.preRetirementInflation) > 100 ||
      Number(retirementPlan.postRetirementInflation) > 100 ||
      annualInterestRate > 100 ||
      annualIncomeIncrease > 100
    ) {
      setRetirementPlanSaveError('Percentage values must be 100% or less.')
      return
    }
    if (
      retirementPlan.currentAge &&
      retirementPlan.retirementAge &&
      retirementAge < currentAge
    ) {
      setRetirementPlanSaveError('Retirement age must be at least your current age.')
      return
    }
    if (
      retirementPlan.retirementAge &&
      retirementPlan.lifeExpectancy &&
      lifeExpectancy <= retirementAge
    ) {
      setRetirementPlanSaveError('Life expectancy must be greater than retirement age.')
      return
    }

    const customerEmail = profile?.email?.trim()
    if (!customerEmail) {
      setRetirementPlanSaveError('Your account email is unavailable. Please sign in again before saving.')
      return
    }

    try {
      const storedCustomers = JSON.parse(
        localStorage.getItem('wealthstep_customers') || '[]',
      )
      const customerIndex = findCustomerIndex(storedCustomers, profile)
      const currentCustomer = customerIndex >= 0
        ? storedCustomers[customerIndex]
        : {
            id: Date.now(),
            email: customerEmail,
            uid: profile?.uid || '',
            name: profile?.name || customerEmail.split('@')[0],
            date: new Date().toLocaleDateString('en-IN'),
            status: 'Active',
          }
      const savedRetirementPlan = Object.fromEntries(
        Object.entries(retirementPlan)
          .filter(([, value]) => String(value).trim() !== '')
          .map(([key, value]) => [key, Number(value)]),
      )
      const updatedCustomer = {
        ...currentCustomer,
        uid: profile.uid,
        updatedAt: new Date().toISOString(),
        retirementPlan: {
          ...savedRetirementPlan,
          calculations: retirementCalculations,
          currency: financialCurrency,
          savedAt: new Date().toISOString(),
        },
      }
      const updatedCustomers = [...storedCustomers]

      if (customerIndex >= 0) {
        updatedCustomers[customerIndex] = updatedCustomer
      } else {
        updatedCustomers.push(updatedCustomer)
      }

      localStorage.setItem('wealthstep_customers', JSON.stringify(updatedCustomers))
      setSavedCustomer(updatedCustomer)
      advanceAfterSave(updatedCustomer, 'Retirement plan', false)
      if (await syncSavedCustomer(profile, updatedCustomer, 'retirement plan')) {
        setProfileSyncError('')
        setRetirementPlanSaveMessage('Retirement plan saved and synced.')
        advanceAfterSave(updatedCustomer, 'Retirement plan')
      } else {
        setRetirementPlanSaveError('Saved on this device, but cloud sync failed. Please retry when online.')
      }
    } catch (error) {
      console.error('Unable to save retirement plan:', error)
      setRetirementPlanSaveError('Unable to save the retirement plan. Please try again.')
    }
  }, [
    annualIncomeIncrease,
    annualInterestRate,
    financialCurrency,
    profile,
    advanceAfterSave,
    retirementCalculations,
    retirementPlan,
  ])

  const updateFamilyPlan = useCallback((key, value) => {
    setFamilyPlan((current) => ({ ...current, [key]: value }))
    setFamilyPlanSaveMessage('')
    setFamilyPlanSaveError('')
  }, [])

  const saveFamilyPlan = useCallback(async (event) => {
    event.preventDefault()
    setFamilyPlanSaveMessage('')
    setFamilyPlanSaveError('')

    const enteredValues = familyPlanInputKeys
      .map((key) => [key, familyPlan[key]])
      .filter(([, value]) => String(value).trim() !== '')
    if (!enteredValues.length) {
      setFamilyPlanSaveError('Enter at least one family plan value before saving.')
      return
    }

    const numericValues = enteredValues.map(([key, value]) => ({
      key,
      value: Number(value),
    }))
    if (numericValues.some(({ value }) => !Number.isFinite(value) || value < 0)) {
      setFamilyPlanSaveError('Family plan values must be valid non-negative numbers.')
      return
    }
    if (
      Number(familyPlan.incomeYears) > 120 ||
      Number(familyPlan.spouseWorkYears) > 120 ||
      !Number.isInteger(Number(familyPlan.incomeYears || 0)) ||
      !Number.isInteger(Number(familyPlan.spouseWorkYears || 0))
    ) {
      setFamilyPlanSaveError('Years must be whole numbers from 0 to 120.')
      return
    }
    if (Number(familyPlan.inflationRate) > 100) {
      setFamilyPlanSaveError('Inflation rate must be 100% or less.')
      return
    }
    if (!Number.isFinite(lifeInsuranceNeed)) {
      setFamilyPlanSaveError('The entered values are too large to calculate. Please review them.')
      return
    }

    const customerEmail = profile?.email?.trim()
    if (!customerEmail) {
      setFamilyPlanSaveError('Your account email is unavailable. Please sign in again before saving.')
      return
    }

    try {
      const storedCustomers = JSON.parse(
        localStorage.getItem('wealthstep_customers') || '[]',
      )
      const customerIndex = findCustomerIndex(storedCustomers, profile)
      const currentCustomer = customerIndex >= 0
        ? storedCustomers[customerIndex]
        : {
            id: Date.now(),
            email: customerEmail,
            uid: profile?.uid || '',
            name: profile?.name || customerEmail.split('@')[0],
            date: new Date().toLocaleDateString('en-IN'),
            status: 'Active',
          }
      const savedFamilyPlan = Object.fromEntries(
        enteredValues.map(([key, value]) => [key, Number(value)]),
      )
      const updatedCustomer = {
        ...currentCustomer,
        uid: profile.uid,
        updatedAt: new Date().toISOString(),
        familyPlan: {
          ...savedFamilyPlan,
          calculations: { lifeInsuranceNeed },
          currency: financialCurrency,
          savedAt: new Date().toISOString(),
        },
      }
      const updatedCustomers = [...storedCustomers]

      if (customerIndex >= 0) {
        updatedCustomers[customerIndex] = updatedCustomer
      } else {
        updatedCustomers.push(updatedCustomer)
      }

      localStorage.setItem('wealthstep_customers', JSON.stringify(updatedCustomers))
      setSavedCustomer(updatedCustomer)
      advanceAfterSave(updatedCustomer, 'Family plan', false)
      if (await syncSavedCustomer(profile, updatedCustomer, 'Family plan', setProfileSyncError, 'familyPlan')) {
        setProfileSyncError('')
        setFamilyPlanSaveMessage('Family plan saved and synced.')
        advanceAfterSave(updatedCustomer, 'Family plan')
      } else {
        setFamilyPlanSaveError('Family plan is saved on this device, but not in your account yet. See the cloud sync message above, fix that issue, then save again.')
      }
    } catch (error) {
      console.error('Unable to save family plan:', error)
      setFamilyPlanSaveError('Unable to save the family plan. Please try again.')
    }
  }, [advanceAfterSave, familyPlan, financialCurrency, lifeInsuranceNeed, profile])

  const updateEducationPlan = useCallback((childId, key, value) => {
    setEducationPlans((current) => current.map((child) =>
      child.id === childId ? { ...child, [key]: value } : child,
    ))
    setEducationPlanSaveMessage('')
    setEducationPlanSaveError('')
  }, [])

  const updateEducationRow = useCallback((childId, rowId, key, value) => {
    setEducationPlans((current) => current.map((child) =>
      child.id === childId
        ? {
            ...child,
            educationRows: child.educationRows.map((row) => {
              if (row.id !== rowId) return row
              const updatedRow = { ...row, [key]: value }
              return {
                ...updatedRow,
                selected: String(updatedRow.tuitionFee ?? '').trim() !== '',
              }
            }),
          }
        : child,
    ))
    setEducationPlanSaveMessage('')
    setEducationPlanSaveError('')
  }, [])

  const addEducationRow = useCallback((childId) => {
    setEducationPlans((current) => current.map((child) => {
      if (child.id !== childId) return child
      let rowNumber = 1
      while (child.educationRows.some((row) => row.id === `education-custom-${rowNumber}`)) {
        rowNumber += 1
      }
      const newRow = {
        id: `education-custom-${rowNumber}`,
        name: 'New education',
        selected: false,
        schoolType: '',
        period: '',
        tuitionFee: '',
        inflation: '',
      }

      return {
        ...child,
        educationRows: [...child.educationRows, newRow],
      }
    }))
    setEducationPlanSaveMessage('')
    setEducationPlanSaveError('')
  }, [])

  const removeEducationRow = useCallback((childId, rowId) => {
    setEducationPlans((current) => current.map((child) =>
      child.id === childId
        ? { ...child, educationRows: child.educationRows.filter((row) => row.id !== rowId) }
        : child,
    ))
    setEducationPlanSaveMessage('')
    setEducationPlanSaveError('')
  }, [])

  const addEducationChild = useCallback(() => {
    let childNumber = educationPlans.length + 1
    while (educationPlans.some((child) => child.id === `child-${childNumber}`)) {
      childNumber += 1
    }
    const childId = `child-${childNumber}`
    setEducationPlans((current) => [
      ...current,
      {
        id: childId,
        childName: '',
        dateOfBirth: '',
        currentSavings: '',
        educationRows: defaultEducationRows.map((row) => ({ ...row })),
      },
    ])
    setActiveEducationChildId(childId)
    setEducationPlanSaveMessage('')
    setEducationPlanSaveError('')
  }, [educationPlans])

  const removeEducationChild = useCallback((childId) => {
    if (educationPlans.length <= 1) return
    const remainingChildren = educationPlans.filter((child) => child.id !== childId)
    setEducationPlans(remainingChildren)
    if (activeEducationChildId === childId) {
      setActiveEducationChildId(remainingChildren[0].id)
    }
    setEducationPlanSaveMessage('')
  }, [activeEducationChildId, educationPlans])

  const saveEducationPlan = useCallback(async (event) => {
    event.preventDefault()
    setEducationPlanSaveMessage('')
    setEducationPlanSaveError('')

    const activeChildren = educationPlansWithCosts.filter((child) =>
      child.educationCosts.some((row) => row.selected) ||
      child.currentSavings !== '',
    )
    if (!activeChildren.some((child) =>
      child.educationCosts.some((row) => row.selected) ||
      child.educationSavings > 0,
    )) {
      setEducationPlanSaveError('Add education costs or current savings before saving the education plan.')
      return
    }

    for (const child of activeChildren) {
      for (const row of child.educationCosts.filter((educationRow) => educationRow.selected)) {
        const period = Number(row.period)
        const tuition = Number(row.tuitionFee)
        const inflation = row.inflation === '' ? 0 : Number(row.inflation)
        if (
          !row.name.trim() ||
          !row.schoolType ||
          !Number.isInteger(period) ||
          period < 1 ||
          period > 30 ||
          String(row.tuitionFee ?? '').trim() === '' ||
          !Number.isFinite(tuition) ||
          tuition < 0 ||
          !Number.isFinite(inflation) ||
          inflation < 0 ||
          inflation > 100
        ) {
          setEducationPlanSaveError(`For ${child.childName.trim() || 'each child'}, each selected education level needs a name, school type, duration (1–30 years), and annual tuition. Inflation must be between 0% and 100% if entered.`)
          return
        }
      }

      const currentSavings = child.currentSavings === '' ? 0 : Number(child.currentSavings)
      if (!Number.isFinite(currentSavings) || currentSavings < 0) {
        setEducationPlanSaveError(`Current education savings for ${child.childName.trim() || 'each child'} must be a valid non-negative amount.`)
        return
      }
      if (
        child.dateOfBirth &&
        child.dateOfBirth > new Date().toISOString().slice(0, 10)
      ) {
        setEducationPlanSaveError(`Date of birth for ${child.childName.trim() || 'a child'} cannot be in the future.`)
        return
      }
    }
    if (!Number.isFinite(totalEducationCost)) {
      setEducationPlanSaveError('The entered values are too large to calculate. Please review them.')
      return
    }

    const customerEmail = profile?.email?.trim()
    if (!customerEmail) {
      setEducationPlanSaveError('Your account email is unavailable. Please sign in again before saving.')
      return
    }

    try {
      const storedCustomers = JSON.parse(
        localStorage.getItem('wealthstep_customers') || '[]',
      )
      const customerIndex = findCustomerIndex(storedCustomers, profile)
      const currentCustomer = customerIndex >= 0
        ? storedCustomers[customerIndex]
        : {
            id: Date.now(),
            email: customerEmail,
            uid: profile?.uid || '',
            name: profile?.name || customerEmail.split('@')[0],
            date: new Date().toLocaleDateString('en-IN'),
            status: 'Active',
          }
      const savedChildren = educationPlansWithCosts.map((child, index) => {
        const currentSavings = Number(child.currentSavings) || 0
        return {
          id: child.id || `child-${index + 1}`,
          ...(child.childName.trim() ? { childName: child.childName.trim() } : {}),
          ...(child.dateOfBirth ? { dateOfBirth: child.dateOfBirth } : {}),
          ...(currentSavings > 0 ? { currentSavings } : {}),
          educationRowsVersion: 1,
          educationRows: child.educationCosts.map((row) => ({
            id: row.id,
            name: row.name.trim(),
            selected: row.selected,
            schoolType: row.schoolType,
            period: row.period,
            tuitionFee: row.tuitionFee,
            inflation: row.inflation,
          })),
          totalEducationCost: child.totalEducationCost,
        }
      })
      const updatedCustomer = {
        ...currentCustomer,
        uid: profile.uid,
        updatedAt: new Date().toISOString(),
        educationPlan: {
          children: savedChildren,
          totalEducationCost,
          currency: financialCurrency,
          savedAt: new Date().toISOString(),
        },
      }
      const updatedCustomers = [...storedCustomers]

      if (customerIndex >= 0) {
        updatedCustomers[customerIndex] = updatedCustomer
      } else {
        updatedCustomers.push(updatedCustomer)
      }

      localStorage.setItem('wealthstep_customers', JSON.stringify(updatedCustomers))
      setSavedCustomer(updatedCustomer)
      const cloudSyncPromise = syncSavedCustomer(
        profile,
        updatedCustomer,
        'Education plan',
        undefined,
        'educationPlan',
      )
      navigate('/pricing', {
        state: {
          profileSaved: true,
          profileSyncPending: true,
          profileSyncSection: 'Education plan',
        },
      })
      const cloudSyncSucceeded = await cloudSyncPromise
      navigate('/pricing', {
        replace: true,
        state: {
          profileSaved: true,
          profileSyncPending: false,
          profileSyncWarning: !cloudSyncSucceeded,
          profileSyncSection: 'Education plan',
        },
      })
    } catch (error) {
      console.error('Unable to save education plan:', error)
      setEducationPlanSaveError('Unable to save the education plan. Please try again.')
    }
  }, [
    educationPlansWithCosts,
    financialCurrency,
    profile,
    totalEducationCost,
    navigate,
  ])

  const savePersonalInformation = useCallback(async (riskProfile) => {
    setFinancialSaveError('')

    if (
      !firstName.trim() ||
      !lastName.trim() ||
      !phoneNumber.trim() ||
      !addressLine.trim() ||
      !city ||
      !country ||
      !zipCode ||
      !status ||
      !birthDay ||
      !birthMonth ||
      !birthYear
    ) {
      setFinancialSaveError('Please fill all required fields before continuing.')
      return
    }

    if (!/^\d{10}$/.test(phoneNumber)) {
      setFinancialSaveError('Please enter a valid 10-digit phone number.')
      return
    }

    if (!/^\d{6}$/.test(zipCode)) {
      setFinancialSaveError('Please enter a valid 6-digit PIN code.')
      return
    }

    const dateOfBirth = new Date(
      Number(birthYear),
      Number(birthMonth) - 1,
      Number(birthDay),
    )
    if (
      dateOfBirth.getFullYear() !== Number(birthYear) ||
      dateOfBirth.getMonth() !== Number(birthMonth) - 1 ||
      dateOfBirth.getDate() !== Number(birthDay) ||
      dateOfBirth > new Date()
    ) {
      setFinancialSaveError('Please enter a valid date of birth.')
      return
    }

    // Get registered user's email
    const registeredUser = profile || {}

    if (!registeredUser.email?.trim()) {
      setFinancialSaveError('Your account email is unavailable. Please sign in again before saving.')
      return
    }

    setPendingPersonalSave(false)
    const customer = {
      id: Date.now(),

      firstName,
      lastName,

      name: `${firstName} ${lastName}`,

      email: registeredUser.email.trim(),
      uid: registeredUser.uid || '',

      status,

      dateOfBirth: `${birthYear}-${birthMonth.padStart(2, '0')}-${birthDay.padStart(2, '0')}`,

      address: [addressLine.trim(), city, country, zipCode]
        .filter(Boolean)
        .join(', '),

      addressLine: addressLine.trim(),
      city,

      country,

      zipCode,

      phoneNumber: `${phoneCountryCode} ${phoneNumber}`,

      ...(notes.trim() ? { notes: notes.trim() } : {}),
      riskProfile,

      ...(hasFinancialInformation(
        savedCustomer?.financialInformation?.income,
        savedCustomer?.financialInformation?.expenses,
      ) ? { financialInformation: savedCustomer.financialInformation } : {}),

      date: new Date().toLocaleDateString('en-IN'),
      updatedAt: new Date().toISOString(),

    }

    try {
      const existingCustomers = JSON.parse(
        localStorage.getItem('wealthstep_customers') || '[]',
      )
      const existingIndex = findCustomerIndex(existingCustomers, registeredUser)
      const updatedCustomers = [...existingCustomers]
      let customerToSave = customer

      if (existingIndex >= 0) {
        customerToSave = {
          ...updatedCustomers[existingIndex],
          ...customer,
        }
      }

      if (!customerToSave.notes?.trim()) delete customerToSave.notes
      if (!customerToSave.riskProfile?.length) delete customerToSave.riskProfile

      if (existingIndex >= 0) {
        updatedCustomers[existingIndex] = customerToSave
      } else {
        updatedCustomers.push(customerToSave)
      }

      localStorage.setItem(
        'wealthstep_customers',
        JSON.stringify(updatedCustomers),
      )
      const savedCustomer = existingIndex >= 0
        ? updatedCustomers[existingIndex]
        : customerToSave
      setSavedCustomer(savedCustomer)
      advanceAfterSave(savedCustomer, 'Personal information', false)
      if (!await syncSavedCustomer(profile, savedCustomer, 'personal information')) {
        setFinancialSaveError('Saved on this device, but cloud sync failed. Please retry when online.')
        return
      }
      setProfileSyncError('')
      setFinancialSaveError('')
      setFinancialSaveMessage('Personal information saved and synced. Continue with financial information.')
      setSaveNotice('Personal information saved and synced. Continue with financial information.')
    } catch (error) {
      console.error('Unable to save personal information:', error)
      setFinancialSaveError('Unable to save personal information. Please try again.')
    }
  }, [
    addressLine,
    birthDay,
    birthMonth,
    birthYear,
    city,
    country,
    firstName,
    lastName,
    notes,
    phoneCountryCode,
    phoneNumber,
    profile,
    advanceAfterSave,
    savedCustomer,
    status,
    zipCode,
  ])

  const handleConfirm = useCallback(async (event) => {
    event.preventDefault()
    await savePersonalInformation(riskAnswers)
  }, [riskAnswers, savePersonalInformation])

  const handleRiskQuestionnaireComplete = useCallback(async (answers) => {
    setRiskQuestionnaireOpen(false)

    if (!isCompleteRiskProfile(answers)) {
      setFinancialSaveError('Please answer all risk profile questions before continuing.')
      return
    }

    setRiskAnswers(answers)

    if (pendingPersonalSave) {
      setPendingPersonalSave(false)
      setContinueAfterRiskCompletion(false)
      await savePersonalInformation(answers)
      return
    }

    if (!continueAfterRiskCompletion && !hasSavedPersonalInformation) {
      setSaveNotice('Risk profile completed. Save personal information to continue.')
      return
    }
    setContinueAfterRiskCompletion(false)

    try {
      const storedCustomers = JSON.parse(
        localStorage.getItem('wealthstep_customers') || '[]',
      )
      if (!Array.isArray(storedCustomers)) {
        throw new Error('Saved customer data has an unexpected format.')
      }
      const customerIndex = findCustomerIndex(storedCustomers, profile)
      if (customerIndex < 0) {
        throw new Error('Save your personal information before continuing.')
      }

      const updatedCustomer = {
        ...storedCustomers[customerIndex],
        uid: profile.uid,
        riskProfile: answers,
        updatedAt: new Date().toISOString(),
      }
      storedCustomers[customerIndex] = updatedCustomer
      localStorage.setItem('wealthstep_customers', JSON.stringify(storedCustomers))
      setSavedCustomer(updatedCustomer)

      if (!await syncSavedCustomer(profile, updatedCustomer, 'risk profile')) {
        setProfileSyncError('Risk profile saved on this device, but cloud sync failed. Please retry before continuing.')
        advanceAfterSave(updatedCustomer, 'Risk profile', false)
        return
      }

      setProfileSyncError('')
      setFinancialSaveError('')
      advanceAfterSave(updatedCustomer, 'Risk profile')
    } catch (error) {
      console.error('Unable to save the risk profile:', error)
      setFinancialSaveError(error.message || 'Unable to save the risk profile. Please try again.')
    }
  }, [
    advanceAfterSave,
    continueAfterRiskCompletion,
    hasSavedPersonalInformation,
    pendingPersonalSave,
    profile,
    savePersonalInformation,
  ])

  return (
    <SettingsLayout showPageHeading={false}>
      {profileLoading && (
        <p role="status" className="mb-4 rounded-lg bg-white px-4 py-3 text-sm text-[#68708f]">
          Refreshing saved account data in the background…
        </p>
      )}
      {saveNotice && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-4 top-20 z-[60] flex max-w-sm items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${saveNotice.includes('cloud sync needs attention') || saveNotice.includes('saved on this device') ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}
        >
          <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50">✓</span>
          <span>{saveNotice}</span>
          <button type="button" onClick={() => setSaveNotice('')} aria-label="Dismiss save message" className="ml-2 rounded px-2 py-1 text-current hover:bg-black/5">Close</button>
        </div>
      )}
      <div className="w-full pb-10">
            {profileSyncError && (
              <p role="status" className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-xs text-amber-800">
                {profileSyncError}
              </p>
            )}
            <p className="mb-4 text-xs leading-5 text-[#68708f]">
              Profile and planning details are saved to your account and kept in this browser for offline access.
            </p>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <Link to="/customers-list" className="mb-2 inline-flex items-center gap-2 text-xs font-medium text-[#596383] hover:text-[#4059e8]">
                  <span aria-hidden="true">←</span> Customers
                </Link>
                <h1 className="text-xl font-bold tracking-tight text-[#30375e] sm:text-2xl">
                  {activeProfileSection === 'financial'
                    ? 'Customer financial information'
                    : activeProfileSection === 'health-plan'
                      ? 'Customer health plan'
                      : activeProfileSection === 'retirement-plan'
                        ? 'Customer retirement plan'
                        : activeProfileSection === 'family-plan'
                          ? 'Customer family plan'
                          : activeProfileSection === 'education-plan'
                            ? 'Customer education plan'
                          : 'Customer information'}
                </h1>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={exportCustomerInformation} className="inline-flex h-10 items-center rounded-full border border-[#e4e7f0] bg-white px-5 text-xs font-semibold text-[#596383] shadow-sm transition hover:border-[#526cff] hover:text-[#4059e8]">
                  Export
                </button>
                <button
                  form={
                    activeProfileSection === 'financial'
                      ? 'financial-info-form'
                      : activeProfileSection === 'health-plan'
                        ? 'health-plan-form'
                        : activeProfileSection === 'retirement-plan'
                          ? 'retirement-plan-form'
                          : activeProfileSection === 'family-plan'
                            ? 'family-plan-form'
                            : activeProfileSection === 'education-plan'
                              ? 'education-plan-form'
                            : 'customer-info-form'
                  }
                  type="submit"
                  className="inline-flex h-10 items-center rounded-full bg-[#4059e8] px-6 text-xs font-semibold text-white shadow-[0_5px_13px_rgba(82,113,255,0.25)] transition hover:bg-[#354ecf]"
                >
                  Save
                </button>
              </div>
            </div>

            <div className="grid items-start gap-4 lg:grid-cols-[minmax(210px,0.36fr)_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)]">
              <ProfileSectionNavigation
                activeProfileSection={activeProfileSection}
                firstName={firstName}
                lastName={lastName}
                profile={profile}
                unlockedSections={unlockedSections}
                setActiveProfileSection={changeActiveProfileSection}
                setFinancialSaveMessage={setFinancialSaveMessage}
                setFinancialSaveError={setFinancialSaveError}
                setHealthPlanSaveMessage={setHealthPlanSaveMessage}
                setHealthPlanSaveError={setHealthPlanSaveError}
                setRetirementPlanSaveMessage={setRetirementPlanSaveMessage}
                setRetirementPlanSaveError={setRetirementPlanSaveError}
                setFamilyPlanSaveMessage={setFamilyPlanSaveMessage}
                setFamilyPlanSaveError={setFamilyPlanSaveError}
                setEducationPlanSaveMessage={setEducationPlanSaveMessage}
                setEducationPlanSaveError={setEducationPlanSaveError}
              />

              {activeProfileSection === 'financial' ? (
                <FinancialInformationForm
                  onSubmit={saveFinancialInformation}
                  saveMessage={financialSaveMessage}
                  saveError={financialSaveError}
                  financialCurrency={financialCurrency}
                  setFinancialCurrency={setFinancialCurrency}
                  setSaveMessage={setFinancialSaveMessage}
                  incomeRows={incomeRows}
                  setIncomeRows={setIncomeRows}
                  expenseRows={expenseRows}
                  setExpenseRows={setExpenseRows}
                  incomeExpanded={incomeExpanded}
                  setIncomeExpanded={setIncomeExpanded}
                  expensesExpanded={expensesExpanded}
                  setExpensesExpanded={setExpensesExpanded}
                  totalIncome={totalIncome}
                  totalExpenses={totalExpenses}
                  netIncome={netIncome}
                  updateFinancialRow={updateFinancialRow}
                  addFinancialRow={addFinancialRow}
                  removeFinancialRow={removeFinancialRow}
                  formatMoney={formatMoney}
                  getCurrencySymbol={getCurrencySymbol}
                />
              ) : activeProfileSection === 'health-plan' ? (
                <HealthPlanForm
                  onSubmit={saveHealthPlan}
                  saveMessage={healthPlanSaveMessage}
                  saveError={healthPlanSaveError}
                  healthHospital={healthHospital}
                  setHealthHospital={setHealthHospital}
                  selectedHealthBenefits={selectedHealthBenefits}
                  setSelectedHealthBenefits={setSelectedHealthBenefits}
                  setSaveMessage={setHealthPlanSaveMessage}
                  healthPrograms={healthPrograms}
                  updateHealthProgram={updateHealthProgram}
                  addHealthProgram={addHealthProgram}
                  removeHealthProgram={removeHealthProgram}
                  financialCurrency={financialCurrency}
                  getCurrencySymbol={getCurrencySymbol}
                  formatMoney={formatMoney}
                />
              ) : activeProfileSection === 'retirement-plan' ? (
                <RetirementPlanForm
                  onSubmit={saveRetirementPlan}
                  saveMessage={retirementPlanSaveMessage}
                  saveError={retirementPlanSaveError}
                  retirementPlan={retirementPlan}
                  updateRetirementPlan={updateRetirementPlan}
                  retirementFields={retirementFields}
                  financialCurrency={financialCurrency}
                  monthlyIncomeAtRetirement={monthlyIncomeAtRetirement}
                  yearsUntilRetirement={yearsUntilRetirement}
                  retirementSavingsNeeded={retirementSavingsNeeded}
                  totalProjectedSavings={totalProjectedSavings}
                  retirementChartMaximum={retirementChartMaximum}
                  formatMoney={formatMoney}
                  getCurrencySymbol={getCurrencySymbol}
                />
              ) : activeProfileSection === 'family-plan' ? (
                <FamilyPlanForm
                  onSubmit={saveFamilyPlan}
                  saveMessage={familyPlanSaveMessage}
                  saveError={familyPlanSaveError}
                  familyPlan={familyPlan}
                  updateFamilyPlan={updateFamilyPlan}
                  lifeInsuranceNeed={lifeInsuranceNeed}
                  financialCurrency={financialCurrency}
                  formatMoney={formatMoney}
                  getCurrencySymbol={getCurrencySymbol}
                />
              ) : activeProfileSection === 'education-plan' ? (
                <EducationPlanForm
                  onSubmit={saveEducationPlan}
                  saveMessage={educationPlanSaveMessage}
                  saveError={educationPlanSaveError}
                  educationPlans={educationPlans}
                  activeEducationPlan={activeEducationPlan}
                  setActiveEducationChildId={setActiveEducationChildId}
                  educationCosts={educationCosts}
                  updateEducationPlan={updateEducationPlan}
                  updateEducationRow={updateEducationRow}
                  addEducationRow={addEducationRow}
                  removeEducationRow={removeEducationRow}
                  addEducationChild={addEducationChild}
                  removeEducationChild={removeEducationChild}
                  totalEducationCost={totalEducationCost}
                  educationChartMaximum={educationChartMaximum}
                  educationChartRows={educationChartRows}
                  financialCurrency={financialCurrency}
                  formatMoney={formatMoney}
                  getCurrencySymbol={getCurrencySymbol}
                />
              ) : (
              <>
              {financialSaveError && <p role="alert" className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">{financialSaveError}</p>}
              <PersonalInformationForm
                onSubmit={handleConfirm}
                profile={profile}
                firstName={firstName}
                setFirstName={setFirstName}
                lastName={lastName}
                setLastName={setLastName}
                status={status}
                setStatus={setStatus}
                birthDay={birthDay}
                setBirthDay={setBirthDay}
                birthMonth={birthMonth}
                setBirthMonth={setBirthMonth}
                birthYear={birthYear}
                setBirthYear={setBirthYear}
                phoneCountryCode={phoneCountryCode}
                setPhoneCountryCode={setPhoneCountryCode}
                phoneNumber={phoneNumber}
                setPhoneNumber={setPhoneNumber}
                addressLine={addressLine}
                setAddressLine={setAddressLine}
                city={city}
                setCity={setCity}
                country={country}
                setCountry={setCountry}
                zipCode={zipCode}
                setZipCode={setZipCode}
                notes={notes}
                setNotes={setNotes}
                riskAnswers={riskAnswers}
                riskQuestions={riskQuestions}
                setRiskQuestionIndex={setRiskQuestionIndex}
                setRiskQuestionnaireOpen={setRiskQuestionnaireOpen}
              />
              </>
              )}
            </div>
      </div>

      {riskQuestionnaireOpen && (
        <RiskQuestionnaireModal
          questions={riskQuestions}
          riskAnswers={riskAnswers}
          riskQuestionIndex={riskQuestionIndex}
          setRiskAnswers={setRiskAnswers}
          setRiskQuestionIndex={setRiskQuestionIndex}
          setRiskQuestionnaireOpen={setRiskQuestionnaireOpen}
          onComplete={handleRiskQuestionnaireComplete}
        />
      )}
    </SettingsLayout>
  )
}
