import { getFinancialInformationReadiness } from './financialInformation.js'

const retirementFields = [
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
const familyFields = [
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

function hasSavedAt(record) {
  return Boolean(record?.savedAt && Number.isFinite(Date.parse(record.savedAt)))
}

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0
}

function hasPersonalInformation(customer) {
  return Boolean(
    hasText(customer?.firstName) &&
    hasText(customer?.lastName) &&
    hasText(customer?.email) &&
    hasText(customer?.status) &&
    hasText(customer?.dateOfBirth) &&
    Number.isFinite(Date.parse(customer.dateOfBirth)) &&
    hasText(customer?.phoneNumber) &&
    (hasText(customer?.addressLine) || hasText(customer?.address)) &&
    hasText(customer?.city) &&
    hasText(customer?.country) &&
    hasText(customer?.zipCode),
  )
}

function hasHealthPlan(plan) {
  const hasProgramDetails = Array.isArray(plan?.programs) && plan.programs.some((program) =>
    program?.selected ||
    (String(program?.need ?? '').trim() !== '' && Number.isFinite(Number(program.need))) ||
    (String(program?.have ?? '').trim() !== '' && Number.isFinite(Number(program.have))),
  )
  const hasPlanDetails = Boolean(
    hasText(plan?.hospital) ||
    (Array.isArray(plan?.benefits) && plan.benefits.length) ||
    hasProgramDetails,
  )
  return hasSavedAt(plan) && hasPlanDetails
}

function hasRetirementPlan(plan) {
  const hasPlanDetails = retirementFields.some((field) => {
    const value = plan?.[field]
    return String(value ?? '').trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0
  })
  return hasSavedAt(plan) && hasPlanDetails
}

function hasFamilyPlan(plan) {
  const hasPlanDetails = familyFields.some((field) => {
    const value = plan?.[field]
    return String(value ?? '').trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0
  })
  return hasSavedAt(plan) && hasPlanDetails
}

function hasEducationPlan(plan) {
  const hasEducationDetails = Array.isArray(plan?.children) && plan.children.some((child) => {
    const hasSavings = Number.isFinite(Number(child?.currentSavings)) && Number(child?.currentSavings) > 0
    const hasSelectedEducation = Array.isArray(child?.educationRows) && child.educationRows.some((row) =>
      row?.selected &&
      Boolean(row.schoolType) &&
      Number.isInteger(Number(row.period)) &&
      Number(row.period) >= 1 &&
      Number(row.period) <= 30 &&
      String(row.tuitionFee ?? '').trim() !== '' &&
      Number.isFinite(Number(row.tuitionFee)) &&
      Number(row.tuitionFee) >= 0 &&
      Number.isFinite(Number(row.inflation)) &&
      Number(row.inflation) >= 0 &&
      Number(row.inflation) <= 100,
    )
    return hasSavings || hasSelectedEducation
  })
  return hasSavedAt(plan) && Boolean(hasEducationDetails)
}

function hasCompleteRiskProfile(customer) {
  const answers = customer?.riskProfile
  return Array.isArray(answers) &&
    answers.length === 10 &&
    Array.from({ length: 10 }, (_, index) => answers[index]).every(
      (answer) => typeof answer === 'string' && answer.trim(),
    )
}

export function getProfileCompletion(customer) {
  const financialReadiness = getFinancialInformationReadiness(customer?.financialInformation)
  const sections = [
    {
      label: 'Personal information',
      section: 'personal',
      anchor: 'personal-details',
      complete: hasPersonalInformation(customer),
    },
    {
      label: 'Risk profile questionnaire',
      section: 'personal',
      anchor: 'risk-profile',
      complete: hasCompleteRiskProfile(customer),
    },
    {
      label: 'Financial information',
      section: 'financial',
      anchor: 'financial-info-form',
      complete: financialReadiness.isComplete,
    },
    {
      label: 'Health plan',
      section: 'health-plan',
      anchor: 'health-plan-form',
      complete: hasHealthPlan(customer?.healthPlan),
    },
    {
      label: 'Retirement plan',
      section: 'retirement-plan',
      anchor: 'retirement-plan-form',
      complete: hasRetirementPlan(customer?.retirementPlan),
    },
    {
      label: 'Family plan',
      section: 'family-plan',
      anchor: 'family-plan-form',
      complete: hasFamilyPlan(customer?.familyPlan),
    },
    {
      label: 'Education plan',
      section: 'education-plan',
      anchor: 'education-plan-form',
      complete: hasEducationPlan(customer?.educationPlan),
    },
  ]

  return {
    sections,
    isComplete: sections.every((section) => section.complete),
    nextSection: sections.find((section) => !section.complete) || null,
  }
}
