import { memo } from 'react'

const chartFractions = [1, 0.75, 0.5, 0.25]

function EducationCostsChart({
  educationChartMaximum,
  educationChartRows,
  financialCurrency,
  formatMoney,
}) {
  return (
    <section className="rounded-xl border border-[#eceef5] bg-white p-4 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[10px] font-semibold text-[#596383]">
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#4059e8]" /> KID EDUCATION EXPENSES</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#10c6ad]" /> CURRENT SAVINGS</span>
      </div>
      <div className="relative h-52 border-b border-[#e9edf5]">
        {chartFractions.map((fraction) => (
          <div key={fraction} className="absolute inset-x-0 border-t border-dashed border-[#edf0f6]" style={{ bottom: `${fraction * 100}%` }}>
            <span className="absolute -top-2.5 left-0 bg-white pr-2 text-[9px] text-[#596383]">
              {formatMoney(educationChartMaximum * fraction, financialCurrency)}
            </span>
          </div>
        ))}
        <div className="absolute inset-y-0 left-20 right-0 flex items-end justify-around">
          {educationChartRows.map((row) => {
            const expenseHeight = Math.min(row.projectedCost / educationChartMaximum * 100, 100)
            const savingsHeight = Math.min(row.savings / educationChartMaximum * 100, 100)
            return (
              <div key={row.id} className="flex h-full min-w-0 flex-1 items-end justify-center gap-1">
                <div
                  className="w-2.5 rounded-t-sm bg-[#4059e8] sm:w-4"
                  style={{ height: `${expenseHeight}%` }}
                  title={`${row.name}: ${formatMoney(row.projectedCost, financialCurrency)}`}
                />
                <div
                  className="w-2.5 rounded-t-sm bg-[#10c6ad] sm:w-4"
                  style={{ height: `${savingsHeight}%` }}
                  title={`${row.name} current savings: ${formatMoney(row.savings, financialCurrency)}`}
                />
              </div>
            )
          })}
        </div>
      </div>
      <div
        className="ml-20 grid gap-1 pt-2 text-center text-[8px] leading-3 text-[#68708f] sm:text-[9px]"
        style={{ gridTemplateColumns: `repeat(${educationChartRows.length}, minmax(0, 1fr))` }}
      >
        {educationChartRows.map((row) => <span key={row.id}>{row.name}</span>)}
      </div>
      <p className="mt-3 text-[10px] text-[#596383]">
        Current savings are shown against the total projected cost. Costs are estimated as annual tuition inflated over each program’s duration.
      </p>
    </section>
  )
}

function areChartPropsEqual(previous, next) {
  if (
    previous.educationChartMaximum !== next.educationChartMaximum ||
    previous.financialCurrency !== next.financialCurrency ||
    previous.formatMoney !== next.formatMoney ||
    previous.educationChartRows.length !== next.educationChartRows.length
  ) {
    return false
  }

  return previous.educationChartRows.every((row, index) => {
    const nextRow = next.educationChartRows[index]
    return row.id === nextRow.id &&
      row.name === nextRow.name &&
      row.projectedCost === nextRow.projectedCost &&
      row.savings === nextRow.savings
  })
}

export default memo(EducationCostsChart, areChartPropsEqual)
