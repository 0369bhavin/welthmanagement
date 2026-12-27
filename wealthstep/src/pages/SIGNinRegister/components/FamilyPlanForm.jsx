import { memo } from 'react'

const familyPlanFields = [
  { key: 'householdExpenses', label: 'Household expenses' },
  { key: 'outstandingDebt', label: 'Outstanding debt' },
  { key: 'annualIncome', label: 'Your annual income' },
  { key: 'incomeYears', label: 'How many years should income be provided?' },
  { key: 'currentSavingsInvestments', label: 'Your current savings and investments' },
  { key: 'currentRetirementSavings', label: 'Your current retirement savings' },
  { key: 'lifeInsuranceInForce', label: 'The value of the life insurance in force on your life' },
  { key: 'inflationRate', label: 'Inflation rate' },
  { key: 'spouseAnnualIncome', label: "Your spouse's annual income" },
  { key: 'spouseWorkYears', label: 'How many years does your spouse expect to work?' },
]

function FamilyPlanForm({
  onSubmit,
  saveMessage,
  saveError,
  familyPlan,
  updateFamilyPlan,
  lifeInsuranceNeed,
  financialCurrency,
  formatMoney,
  getCurrencySymbol,
}) {
  return (
    <form id="family-plan-form" onSubmit={onSubmit} className="min-w-0 space-y-4">
      {saveMessage && (
        <p role="status" className="rounded-lg border border-[#bcefe4] bg-[#edfbf8] px-4 py-3 text-sm text-[#08735f]">
          {saveMessage}
        </p>
      )}
      {saveError && (
        <p role="alert" className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
          {saveError}
        </p>
      )}

      <section className="rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#68708f]">Life insurance estimate</p>
        <h2 className="mt-2 text-sm font-bold text-[#343b63]">You’ll need for life insurance</h2>
        <p className="mt-3 text-3xl font-bold tracking-tight text-[#4059e8] tabular-nums">
          {formatMoney(lifeInsuranceNeed, financialCurrency)}
        </p>
        <p className="mt-3 text-xs leading-5 text-[#596383]">
          Estimate uses the larger of inflation-adjusted household expenses or income replacement,
          adds outstanding debt, and subtracts savings, existing life cover, and your spouse’s
          estimated earnings. This is an estimate, not financial advice.
        </p>
      </section>

      <section className="rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-7">
        <div className="mb-5 border-b border-[#f0f1f6] pb-4">
          <h2 className="text-sm font-bold tracking-wide text-[#343b63]">HOUSEHOLD EXPENSES</h2>
          <p className="mt-1 text-xs text-[#596383]">Enter annual amounts in {financialCurrency} unless noted.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {familyPlanFields.slice(0, 8).map(({ key, label }) => {
            const isRate = key === 'inflationRate'
            const isYears = key === 'incomeYears'
            const displayLabel = key === 'householdExpenses'
              ? 'Annual household expenses'
              : label

            return (
              <div key={key}>
                <label htmlFor={`family-${key}`} className="mb-1.5 block text-xs font-medium text-[#68708f]">
                  {displayLabel}
                </label>
                <div className="flex h-11 items-center rounded-lg border border-[#e4e7f0] bg-white px-3 focus-within:border-[#7188ff]">
                  {!isRate && !isYears && (
                    <span className="mr-2 text-xs text-[#596383]">{getCurrencySymbol(financialCurrency)}</span>
                  )}
                  <input
                    id={`family-${key}`}
                    type="number"
                    min="0"
                    max={isYears ? 120 : isRate ? 100 : undefined}
                    step={isYears ? '1' : 'any'}
                    value={familyPlan[key]}
                    onChange={(event) => updateFamilyPlan(key, event.target.value)}
                    placeholder={isYears ? 'Years' : isRate ? 'Percent' : '0.00'}
                    className="h-full w-full min-w-0 border-0 bg-transparent text-sm text-[#3d4568] outline-none"
                  />
                  {isRate && <span className="ml-2 text-xs text-[#596383]">%</span>}
                  {isYears && <span className="ml-2 text-xs text-[#596383]">years</span>}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-7">
        <div className="mb-5 border-b border-[#f0f1f6] pb-4">
          <h2 className="text-sm font-bold tracking-wide text-[#343b63]">SPOUSE’S WORK</h2>
          <p className="mt-1 text-xs text-[#596383]">Include expected earnings that may support household needs.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {familyPlanFields.slice(8).map(({ key, label }) => {
            const isYears = key === 'spouseWorkYears'
            return (
              <div key={key}>
                <label htmlFor={`family-${key}`} className="mb-1.5 block text-xs font-medium text-[#68708f]">{label}</label>
                <div className="flex h-11 items-center rounded-lg border border-[#e4e7f0] bg-white px-3 focus-within:border-[#7188ff]">
                  {!isYears && <span className="mr-2 text-xs text-[#596383]">{getCurrencySymbol(financialCurrency)}</span>}
                  <input
                    id={`family-${key}`}
                    type="number"
                    min="0"
                    max={isYears ? 120 : undefined}
                    step={isYears ? '1' : 'any'}
                    value={familyPlan[key]}
                    onChange={(event) => updateFamilyPlan(key, event.target.value)}
                    placeholder={isYears ? 'Years' : '0.00'}
                    className="h-full w-full min-w-0 border-0 bg-transparent text-sm text-[#3d4568] outline-none"
                  />
                  {isYears && <span className="ml-2 text-xs text-[#596383]">years</span>}
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </form>
  )
}

export default memo(FamilyPlanForm)
