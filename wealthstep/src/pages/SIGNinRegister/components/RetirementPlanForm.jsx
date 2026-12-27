import { memo } from 'react'

const retirementChartTicks = [1, 0.75, 0.5, 0.25]

function RetirementPlanForm({
  onSubmit,
  saveMessage,
  saveError,
  retirementPlan,
  updateRetirementPlan,
  retirementFields,
  financialCurrency,
  monthlyIncomeAtRetirement,
  yearsUntilRetirement,
  retirementSavingsNeeded,
  totalProjectedSavings,
  retirementChartMaximum,
  formatMoney,
  getCurrencySymbol,
}) {
  return (
    <form id="retirement-plan-form" onSubmit={onSubmit} className="min-w-0 space-y-4">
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

      <section className="rounded-xl border border-[#eceef5] bg-white p-4 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-6">
        <h2 className="mb-4 text-sm font-bold tracking-wide text-[#343b63]">RETIREMENT PLAN</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {retirementFields.map(({ key, label, icon }) => (
            <div key={key} className="rounded-lg bg-[#f5f6fb] p-3">
              <label htmlFor={`retirement-${key}`} className="flex items-center gap-2 text-xs font-medium text-[#68708f]">
                <span className="text-xl" aria-hidden="true">{icon}</span>
                {label}
              </label>
              <input
                id={`retirement-${key}`}
                type="number"
                min="0"
                max="120"
                step="1"
                value={retirementPlan[key]}
                onChange={(event) => updateRetirementPlan(key, event.target.value)}
                placeholder="Years"
                className="mt-2 h-9 w-full rounded-md border border-[#e4e7f0] bg-white px-3 text-sm font-semibold text-[#3d4568] outline-none focus:border-[#7188ff]"
              />
              <label htmlFor={`retirement-${key}-income`} className="mt-3 block text-[10px] text-[#68708f]">
                {key === 'currentAge'
                  ? 'Monthly Income (PV)'
                  : key === 'retirementAge'
                    ? 'Monthly Income (FV)'
                    : 'Inheritance Money'}
              </label>
              <div className="mt-1 flex h-9 items-center rounded-md border border-[#e4e7f0] bg-white px-2">
                <span className="mr-1 text-[10px] text-[#596383]">{getCurrencySymbol(financialCurrency)}</span>
                <input
                  id={`retirement-${key}-income`}
                  type="number"
                  min="0"
                  step="0.01"
                  value={
                    key === 'currentAge'
                      ? retirementPlan.monthlyIncome
                      : key === 'retirementAge'
                        ? monthlyIncomeAtRetirement
                          ? monthlyIncomeAtRetirement.toFixed(2)
                          : ''
                        : retirementPlan.inheritanceMoney
                  }
                  onChange={(event) => updateRetirementPlan(
                    key === 'currentAge'
                      ? 'monthlyIncome'
                      : key === 'retirementAge'
                        ? 'monthlyIncome'
                        : 'inheritanceMoney',
                    event.target.value,
                  )}
                  readOnly={key === 'retirementAge'}
                  placeholder="0.00"
                  className="h-full w-full min-w-0 border-0 bg-transparent text-xs text-[#596383] outline-none read-only:text-[#596383]"
                />
              </div>
              <p className="mt-1 text-[10px] text-[#596383]">
                {key === 'currentAge'
                  ? `${formatMoney(Number(retirementPlan.monthlyIncome) || 0, financialCurrency)} /year`
                  : key === 'retirementAge'
                    ? `${formatMoney(monthlyIncomeAtRetirement * 12, financialCurrency)} /year`
                    : `${formatMoney(Number(retirementPlan.inheritanceMoney) || 0, financialCurrency)} /year`}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-[#68708f]">
          Years until retirement:{' '}
          <strong className="text-[#343b63]">
            {retirementPlan.currentAge && retirementPlan.retirementAge
              ? yearsUntilRetirement
              : '—'}
          </strong>
        </p>
      </section>

      <section className="rounded-xl border border-[#eceef5] bg-white p-4 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-6">
        <h2 className="mb-4 text-xs font-bold tracking-wide text-[#343b63]">INFLATION RATE FOR EXPENSES</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            { key: 'preRetirementInflation', label: 'Inflation rate pre-retirement' },
            { key: 'postRetirementInflation', label: 'Inflation rate post-retirement' },
          ].map(({ key, label }) => (
            <div key={key}>
              <label htmlFor={`retirement-${key}`} className="mb-1.5 block text-xs text-[#68708f]">{label}</label>
              <div className="flex h-10 items-center rounded-md border border-[#e4e7f0] px-3 focus-within:border-[#7188ff]">
                <input
                  id={`retirement-${key}`}
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={retirementPlan[key]}
                  onChange={(event) => updateRetirementPlan(key, event.target.value)}
                  className="w-full border-0 bg-transparent text-xs text-[#3d4568] outline-none"
                />
                <span className="text-xs text-[#68708f]">%</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#eceef5] bg-white px-5 py-4 shadow-[0_2px_12px_rgba(42,49,86,0.04)]">
        <h2 className="text-xs font-bold text-[#343b63]">YOU'LL NEED RETIREMENT SAVINGS OF</h2>
        <p className="text-lg font-bold tabular-nums text-[#343b63]">
          {formatMoney(retirementSavingsNeeded, financialCurrency)}
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)]">
          <h2 className="mb-4 text-xs font-bold tracking-wide text-[#343b63]">INVESTMENT PLAN</h2>
          {[
            { key: 'currentSavings', label: 'Currently saving for retirement', type: 'money' },
            { key: 'monthlyInvestment', label: 'Monthly investment', type: 'money' },
            { key: 'expectedIncomeIncrease', label: 'Expected income increase', type: 'percent' },
            { key: 'expectedInterestRate', label: 'Expected interest rate', type: 'percent' },
          ].map(({ key, label, type }) => (
            <div key={key}>
              <label htmlFor={`retirement-${key}`} className="mb-1.5 block text-xs text-[#68708f]">{label}</label>
              <div className="flex h-10 items-center rounded-md border border-[#e4e7f0] px-3 focus-within:border-[#7188ff]">
                {type === 'money' && <span className="mr-2 text-xs text-[#596383]">{getCurrencySymbol(financialCurrency)}</span>}
                <input
                  id={`retirement-${key}`}
                  type="number"
                  min="0"
                  step="0.1"
                  value={retirementPlan[key]}
                  onChange={(event) => updateRetirementPlan(key, event.target.value)}
                  placeholder={type === 'percent' ? '%' : '0.00'}
                  className="w-full border-0 bg-transparent text-xs text-[#3d4568] outline-none"
                />
                {type === 'percent' && <span className="text-xs text-[#68708f]">%</span>}
              </div>
            </div>
          ))}
        </section>

        <section
          className="overflow-x-auto rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)]"
          aria-label="Retirement savings comparison"
        >
          <div className="h-[320px] min-w-[330px]">
            <div className="relative h-full">
              <div className="absolute bottom-12 left-[74px] right-0 top-12">
                {retirementChartTicks.map((tick) => {
                  const value = retirementChartMaximum * tick
                  return (
                    <div
                      key={tick}
                      className="absolute left-0 right-0 border-t border-dashed border-[#dce3f2]"
                      style={{ top: `${(1 - tick) * 100}%` }}
                    >
                      <span className="absolute right-[calc(100%+8px)] top-0 w-24 -translate-y-1/2 text-right text-xs tabular-nums text-[#596383]">
                        {formatMoney(value, financialCurrency)}
                      </span>
                    </div>
                  )
                })}
                <div className="absolute inset-x-0 bottom-0 border-t border-dashed border-[#dce3f2]" />
                {[
                  { label: 'What you may have', value: totalProjectedSavings, color: 'bg-[#10c6ad]' },
                  { label: 'What you may need', value: retirementSavingsNeeded, color: 'bg-[#4b50f5]' },
                ].map(({ label, value, color }, index) => {
                  const height = Math.min((value / retirementChartMaximum) * 100, 100)
                  return (
                    <div
                      key={label}
                      className="absolute bottom-0 h-full w-1/2"
                      style={{ left: `${index * 50}%` }}
                    >
                      <div
                        className={`absolute bottom-0 left-1/2 w-[60px] -translate-x-1/2 rounded-t-[5px] ${color}`}
                        style={{ height: `${height}%` }}
                      />
                      <span
                        className="absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-[4px] bg-[#30375e] px-3 py-2 text-xs font-semibold leading-none text-white shadow-sm after:absolute after:left-1/2 after:top-full after:-translate-x-1/2 after:border-[5px] after:border-transparent after:border-t-[#30375e] after:content-['']"
                        style={{ bottom: `calc(${height}% + 10px)` }}
                      >
                        {formatMoney(value, financialCurrency)}
                      </span>
                      <span className="absolute left-1/2 top-full mt-3 w-max -translate-x-1/2 text-center text-xs text-[#343b63]">
                        {label}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </section>
      </div>
    </form>
  )
}

export default memo(RetirementPlanForm)
