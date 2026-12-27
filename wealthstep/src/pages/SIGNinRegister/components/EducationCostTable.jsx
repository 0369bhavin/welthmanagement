import { memo, useRef, useState } from 'react'
import useDialogAccessibility from '../../../hooks/useDialogAccessibility'

function EducationCostTable({
  childId,
  educationCosts,
  updateEducationRow,
  addEducationRow,
  removeEducationRow,
  totalEducationCost,
  financialCurrency,
  formatMoney,
  getCurrencySymbol,
}) {
  const [activeRowKey, setActiveRowKey] = useState('')
  const [editingRowKey, setEditingRowKey] = useState('')
  const [rowToDelete, setRowToDelete] = useState(null)
  const deleteDialogRef = useRef(null)
  const closeDeleteDialog = () => setRowToDelete(null)
  useDialogAccessibility(Boolean(rowToDelete), closeDeleteDialog, deleteDialogRef)

  return (
    <div>
      <div className="overflow-x-auto">
        <div className="min-w-[820px]">
          <div className="grid grid-cols-[minmax(250px,1.8fr)_minmax(120px,1fr)_72px_130px_82px_130px] border-y border-[#e9edf5] bg-[#fafbfe] text-[10px] font-semibold text-[#68708f]">
            <span className="px-3 py-3">EDUCATION</span>
            <span className="px-2 py-3">Type of school</span>
            <span className="px-2 py-3 text-right">Period</span>
            <span className="px-2 py-3 text-right">Tuition fee / year</span>
            <span className="px-2 py-3 text-right">Inflation</span>
            <span className="px-3 py-3 text-right">Summary</span>
          </div>
          {educationCosts.map((row) => (
            <div
              key={row.id}
              className="grid min-h-[48px] grid-cols-[minmax(250px,1.8fr)_minmax(120px,1fr)_72px_130px_82px_130px] border-b border-[#e9edf5] text-[11px] last:border-0"
              onClickCapture={() => setActiveRowKey(`${childId}:${row.id}`)}
              onFocusCapture={() => setActiveRowKey(`${childId}:${row.id}`)}
            >
              <div className="flex min-w-0 items-center gap-2 px-3 py-2">
                {editingRowKey === `${childId}:${row.id}` ? (
                  <input
                    type="text"
                    value={row.name}
                    onChange={(event) => updateEducationRow(childId, row.id, 'name', event.target.value)}
                    onBlur={() => setEditingRowKey('')}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        event.currentTarget.blur()
                      }
                    }}
                    aria-label={`${row.name || 'Education level'} name`}
                    autoFocus
                    className="h-8 min-w-0 flex-1 rounded border border-[#9aaaff] bg-white px-2 text-[10px] text-[#3d4568] outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingRowKey(`${childId}:${row.id}`)}
                    className="min-w-0 flex-1 px-1 text-left text-[10px] text-[#3d4568]"
                  >
                    {row.name}
                  </button>
                )}
                {activeRowKey === `${childId}:${row.id}` && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => addEducationRow(childId)}
                      aria-label={`Add education level after ${row.name || 'selected level'}`}
                      className="rounded border border-[#dfe5ff] px-2 py-1 text-[9px] font-semibold text-[#4059e8] hover:bg-[#eef1ff]"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setRowToDelete(row)}
                      disabled={educationCosts.length <= 1}
                      aria-label={`Delete ${row.name || 'education level'}`}
                      className="rounded border border-red-100 px-2 py-1 text-[9px] font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
              <div className="px-2 py-1.5">
                <select
                  value={row.schoolType}
                  onChange={(event) => updateEducationRow(childId, row.id, 'schoolType', event.target.value)}
                  aria-label={`${row.name} type of school`}
                  className="h-8 w-full rounded border border-[#edf0f6] bg-white px-2 text-[10px] text-[#596383] outline-none focus:border-[#9aaaff]"
                >
                  <option value="">Please select</option>
                  <option value="Public">Public</option>
                  <option value="Private">Private</option>
                </select>
              </div>
              <input
                type="number"
                min="1"
                max="30"
                step="1"
                value={row.period}
                onChange={(event) => updateEducationRow(childId, row.id, 'period', event.target.value)}
                aria-label={`${row.name} duration in years`}
                placeholder="0"
                className="my-1.5 h-8 min-w-0 border-0 bg-transparent px-1 text-right text-[10px] text-[#596383] outline-none focus:ring-1 focus:ring-inset focus:ring-[#9aaaff]"
              />
              <div className="flex items-center px-2">
                <span className="mr-1 text-[9px] text-[#596383]">{getCurrencySymbol(financialCurrency)}</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={row.tuitionFee}
                  onChange={(event) => updateEducationRow(childId, row.id, 'tuitionFee', event.target.value)}
                  aria-label={`${row.name} annual tuition fee`}
                  placeholder="0.00"
                  className="h-8 w-full min-w-0 border-0 bg-transparent text-right text-[10px] text-[#596383] outline-none focus:ring-1 focus:ring-inset focus:ring-[#9aaaff]"
                />
              </div>
              <div className="flex items-center px-2">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  value={row.inflation}
                  onChange={(event) => updateEducationRow(childId, row.id, 'inflation', event.target.value)}
                  aria-label={`${row.name} inflation rate`}
                  placeholder="0"
                  className="h-8 w-full min-w-0 border-0 bg-transparent text-right text-[10px] text-[#596383] outline-none focus:ring-1 focus:ring-inset focus:ring-[#9aaaff]"
                />
                <span className="ml-1 text-[9px] text-[#596383]">%</span>
              </div>
              <div className="flex items-center justify-end px-3 text-[10px] tabular-nums text-[#596383]">
                {formatMoney(row.projectedCost, financialCurrency)}
              </div>
            </div>
          ))}
          <div className="flex justify-end border-t border-[#e9edf5] px-3 py-3 text-[11px] font-bold text-[#343b63]">
            TOTAL&nbsp;&nbsp; {formatMoney(totalEducationCost, financialCurrency)}
          </div>
        </div>
      </div>
      {rowToDelete && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#151a35]/50 p-4">
          <section
            ref={deleteDialogRef}
            tabIndex={-1}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-education-row-title"
            aria-describedby="delete-education-row-description"
            className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl focus:outline-none"
          >
            <h2 id="delete-education-row-title" className="text-base font-semibold text-[#30375e]">Delete this education level?</h2>
            <p id="delete-education-row-description" className="mt-2 text-sm text-[#596383]">
              Delete “{rowToDelete.name || 'Education level'}” and its planning values? Save the form to keep this change.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={closeDeleteDialog} className="min-h-10 rounded-lg border border-[#dfe3ef] px-4 text-sm font-medium text-[#596383] hover:bg-[#f8f9fc]">
                Keep level
              </button>
              <button
                type="button"
                onClick={() => {
                  removeEducationRow(childId, rowToDelete.id)
                  setActiveRowKey('')
                  setRowToDelete(null)
                }}
                className="min-h-10 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
              >
                Delete level
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default memo(EducationCostTable)
