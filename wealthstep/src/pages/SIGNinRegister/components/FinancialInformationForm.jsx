import { memo, useRef, useState } from 'react'
import { financialCurrencies } from '../../../constants/financialCurrencies'
import useDialogAccessibility from '../../../hooks/useDialogAccessibility'

function FinancialInformationForm({
  onSubmit,
  saveMessage,
  saveError,
  financialCurrency,
  setFinancialCurrency,
  setSaveMessage,
  incomeRows,
  setIncomeRows,
  expenseRows,
  setExpenseRows,
  incomeExpanded,
  setIncomeExpanded,
  expensesExpanded,
  setExpensesExpanded,
  totalIncome,
  totalExpenses,
  netIncome,
  updateFinancialRow,
  addFinancialRow,
  removeFinancialRow,
  formatMoney,
  getCurrencySymbol,
}) {
  const [selectedRowId, setSelectedRowId] = useState(null)
  const [rowToDelete, setRowToDelete] = useState(null)
  const deleteDialogRef = useRef(null)
  const closeDeleteDialog = () => setRowToDelete(null)
  useDialogAccessibility(Boolean(rowToDelete), closeDeleteDialog, deleteDialogRef)

  const sections = [
    {
      id: 'personal-income',
      title: 'PERSONAL INCOME',
      rows: incomeRows,
      setRows: setIncomeRows,
      expanded: incomeExpanded,
      setExpanded: setIncomeExpanded,
      totals: totalIncome,
      prefix: 'income',
    },
    {
      id: 'personal-expenses',
      title: 'PERSONAL EXPENSES',
      rows: expenseRows,
      setRows: setExpenseRows,
      expanded: expensesExpanded,
      setExpanded: setExpensesExpanded,
      totals: totalExpenses,
      prefix: 'expense',
    },
  ]

  return (
    <form id="financial-info-form" onSubmit={onSubmit} className="min-w-0 space-y-4">
      {saveMessage && <p role="status" className="rounded-lg border border-[#bcefe4] bg-[#edfbf8] px-4 py-3 text-sm text-[#08735f]">{saveMessage}</p>}
      <section className="overflow-hidden rounded-xl border border-[#eceef5] bg-white shadow-[0_2px_12px_rgba(42,49,86,0.04)]">
        <div className="grid grid-cols-[minmax(0,1fr)_92px_92px] border-b border-[#e9edf5] bg-white text-xs font-semibold text-[#343b63] sm:grid-cols-[minmax(0,1fr)_120px_120px]">
          <div className="flex min-w-0 items-center justify-between gap-2 px-4 py-2.5">
            <span className="truncate">FINANCIAL INFORMATION</span>
            <label className="sr-only" htmlFor="financial-currency">Display currency</label>
            <select
              id="financial-currency"
              value={financialCurrency}
              onChange={(event) => {
                setFinancialCurrency(event.target.value)
                setSaveMessage('')
              }}
              className="h-8 max-w-24 rounded-md border border-[#e4e7f0] bg-white px-2 text-[10px] font-medium text-[#596383] outline-none focus:border-[#7188ff] sm:max-w-32 sm:text-xs"
            >
              {financialCurrencies.map(({ code, label }) => (
                <option key={code} value={code}>{code} — {label}</option>
              ))}
            </select>
          </div>
          <div className="border-l border-[#e9edf5] px-2 py-3.5 text-right">Monthly</div>
          <div className="border-l border-[#e9edf5] px-2 py-3.5 text-right">Annual</div>
        </div>
        {[
          { label: 'Total Income', totals: totalIncome },
          { label: 'Total Expenses', totals: totalExpenses },
          { label: 'NET', totals: netIncome, net: true },
        ].map(({ label, totals, net }) => (
          <div key={label} className="grid grid-cols-[minmax(0,1fr)_92px_92px] border-b border-[#e9edf5] text-xs last:border-0 sm:grid-cols-[minmax(0,1fr)_120px_120px]">
            <div className={`px-4 py-3 ${net ? 'font-bold text-[#343b63]' : 'text-[#68708f]'}`}>{label}</div>
            <div className={`border-l border-[#e9edf5] px-2 py-3 text-right tabular-nums ${net ? 'font-bold text-[#08735f]' : 'text-[#596383]'}`}>{formatMoney(totals.monthly, financialCurrency)}</div>
            <div className={`border-l border-[#e9edf5] px-2 py-3 text-right tabular-nums ${net ? 'font-bold text-[#08735f]' : 'text-[#596383]'}`}>{formatMoney(totals.annual, financialCurrency)}</div>
          </div>
        ))}
      </section>

      {sections.map((section) => (
        <section key={section.id} className="overflow-hidden rounded-xl border border-[#eceef5] bg-white shadow-[0_2px_12px_rgba(42,49,86,0.04)]">
          <button
            type="button"
            aria-expanded={section.expanded}
            onClick={() => section.setExpanded((expanded) => !expanded)}
            className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-[#e9edf5] px-4 py-3 text-left transition hover:bg-[#fafbff] sm:grid-cols-[minmax(0,1fr)_auto_auto]"
          >
            <span className="flex items-center gap-2 text-xs font-bold tracking-wide text-[#343b63]">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#f0f2fa] text-[#596383]">{section.expanded ? '⌃' : '⌄'}</span>
              {section.title}
            </span>
            <span className="text-right text-[10px] text-[#68708f]">
              {formatMoney(section.totals.monthly, financialCurrency)} <span className="text-[#596383]">/Month</span>
            </span>
            <span className="hidden text-right text-[10px] text-[#68708f] sm:block">
              {formatMoney(section.totals.annual, financialCurrency)} <span className="text-[#596383]">/Year</span>
            </span>
          </button>
          {section.expanded && (
            <div>
              <div className="hidden grid-cols-[minmax(0,1fr)_112px_100px] bg-[#fafbfe] text-[10px] font-medium text-[#596383] sm:grid">
                <span className="px-4 py-2">Category</span>
                <span className="px-3 py-2 text-right">Amount</span>
                <span className="px-3 py-2 text-right">Frequency</span>
              </div>
              {section.rows.map((row) => (
                <div key={row.id} className="grid grid-cols-[minmax(0,1fr)_100px] items-center gap-2 border-b border-[#e9edf5] px-3 py-2.5 last:border-0 sm:grid-cols-[minmax(0,1fr)_112px_100px] sm:px-4">
                  <div
                    className="flex min-w-0 items-center gap-2"
                    onClick={() => setSelectedRowId(row.id)}
                  >
                    {typeof row.id === 'string' && row.id.startsWith(`${section.prefix}-`) ? (
                      <input
                        aria-label={`${section.title} category: ${row.name || 'new row'}`}
                        value={row.name}
                        onChange={(event) => updateFinancialRow(section.setRows, row.id, 'name', event.target.value)}
                        className="min-w-0 flex-1 border-0 bg-transparent text-xs text-[#596383] outline-none focus:text-[#343b63]"
                      />
                    ) : (
                      <span className="min-w-0 flex-1 truncate text-xs text-[#596383]">{row.name}</span>
                    )}
                    {selectedRowId === row.id && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation()
                          setRowToDelete({ row, setRows: section.setRows, prefix: section.prefix })
                        }}
                        aria-label={`Delete ${section.prefix} row: ${row.name || 'new row'}`}
                        title="Delete row"
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#68708f] transition hover:bg-red-50 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-red-600"
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-[#596383]">{getCurrencySymbol(financialCurrency)}</span>
                    <input
                      aria-label={`${row.name} amount`}
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.amount}
                      onChange={(event) => updateFinancialRow(section.setRows, row.id, 'amount', event.target.value)}
                      placeholder="0.00"
                      className="h-8 w-full min-w-0 rounded-md border border-[#edf0f6] bg-white pl-5 pr-2 text-right text-[11px] text-[#596383] outline-none focus:border-[#9aaaff]"
                    />
                  </div>
                  <select
                    aria-label={`${row.name} frequency`}
                    value={row.frequency}
                    onChange={(event) => updateFinancialRow(section.setRows, row.id, 'frequency', event.target.value)}
                    className="col-start-2 h-8 w-full rounded-full border border-[#edf0f6] bg-white px-2 text-[10px] text-[#68708f] outline-none focus:border-[#9aaaff] sm:col-start-3"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual</option>
                  </select>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addFinancialRow(section.setRows, section.prefix)}
                aria-label={`Add ${section.title.toLowerCase()} row`}
                className="flex h-9 w-full items-center px-4 text-sm font-medium text-[#4059e8] transition hover:bg-[#fafbff]"
              >
                <span className="mr-2 text-base">+</span> Add {section.prefix}
              </button>
            </div>
          )}
        </section>
      ))}
      {saveError && <p role="alert" className="text-sm text-red-600">{saveError}</p>}
      {rowToDelete && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#151a35]/50 p-4">
          <section
            ref={deleteDialogRef}
            tabIndex={-1}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-financial-row-title"
            aria-describedby="delete-financial-row-description"
            className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl focus:outline-none"
          >
            <h2 id="delete-financial-row-title" className="text-base font-semibold text-[#30375e]">Delete this row?</h2>
            <p id="delete-financial-row-description" className="mt-2 text-sm text-[#596383]">
              Delete “{rowToDelete.row.name || `New ${rowToDelete.prefix}`}” and its amount and frequency? Save the form to keep this change.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeDeleteDialog}
                className="min-h-10 rounded-lg border border-[#dfe3ef] px-4 text-sm font-medium text-[#596383] hover:bg-[#f8f9fc]"
              >
                Keep row
              </button>
              <button
                type="button"
                onClick={() => {
                  removeFinancialRow(rowToDelete.setRows, rowToDelete.row.id)
                  setSelectedRowId(null)
                  setRowToDelete(null)
                }}
                className="min-h-10 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
              >
                Delete row
              </button>
            </div>
          </section>
        </div>
      )}
    </form>
  )
}

export default memo(FinancialInformationForm)
