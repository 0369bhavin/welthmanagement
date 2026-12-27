import { memo, useEffect, useRef, useState } from 'react'
import useDialogAccessibility from '../../../hooks/useDialogAccessibility'
import EducationChildDetails from './EducationChildDetails'
import EducationCostTable from './EducationCostTable'
import EducationCostsChart from './EducationCostsChart'

function EducationPlanForm({
  onSubmit,
  saveMessage,
  saveError,
  educationPlans,
  activeEducationPlan,
  setActiveEducationChildId,
  educationCosts,
  updateEducationPlan,
  updateEducationRow,
  addEducationRow,
  removeEducationRow,
  addEducationChild,
  removeEducationChild,
  totalEducationCost,
  educationChartMaximum,
  educationChartRows,
  financialCurrency,
  formatMoney,
  getCurrencySymbol,
}) {
  const saveErrorRef = useRef(null)
  const [showRemoveChild, setShowRemoveChild] = useState(false)
  const [childToDelete, setChildToDelete] = useState(null)
  const deleteChildDialogRef = useRef(null)
  const closeDeleteChildDialog = () => setChildToDelete(null)
  useDialogAccessibility(Boolean(childToDelete), closeDeleteChildDialog, deleteChildDialogRef)

  useEffect(() => {
    if (saveError) {
      saveErrorRef.current?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'center',
      })
      saveErrorRef.current?.focus()
    }
  }, [saveError])

  return (
    <form id="education-plan-form" onSubmit={onSubmit} className="min-w-0 space-y-4">
      {saveMessage && (
        <p role="status" className="rounded-lg border border-[#bcefe4] bg-[#edfbf8] px-4 py-3 text-sm text-[#08735f]">
          {saveMessage}
        </p>
      )}
      {saveError && (
        <p ref={saveErrorRef} role="alert" tabIndex={-1} className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
          {saveError}
        </p>
      )}

      <section className="overflow-hidden rounded-xl border border-[#eceef5] bg-white shadow-[0_2px_12px_rgba(42,49,86,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e9edf5] px-4 py-4 sm:px-6">
          <h2 className="text-xs font-bold tracking-wide text-[#343b63]">TOTAL EXPENSES FOR YOUR KID EDUCATION</h2>
          <p className="text-sm font-bold tabular-nums text-[#343b63]">{formatMoney(totalEducationCost, financialCurrency)}</p>
        </div>

        <div className="p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#343b63]">
              <span className="text-[#d6a64c]" aria-hidden="true">✦</span>
              {activeEducationPlan?.childName?.trim() || `KID ${educationPlans.findIndex((child) => child.id === activeEducationPlan?.id) + 1}`} EDUCATION PLAN
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="education-child-select" className="sr-only">Select child</label>
              <select
                id="education-child-select"
                value={activeEducationPlan?.id || ''}
                onChange={(event) => {
                  setActiveEducationChildId(event.target.value)
                  setShowRemoveChild(true)
                }}
                onFocus={() => setShowRemoveChild(true)}
                className="h-9 max-w-40 rounded-md border border-[#e4e7f0] bg-white px-2 text-xs text-[#596383]"
              >
                {educationPlans.map((child, index) => (
                  <option key={child.id} value={child.id}>
                    {child.childName.trim() || `Kid ${index + 1}`}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={addEducationChild}
                className="h-9 rounded-md bg-[#eef1ff] px-3 text-xs font-semibold text-[#4059e8] hover:bg-[#e2e7ff]"
              >
                + Add child
              </button>
              <button
                type="button"
                onClick={() => addEducationRow(activeEducationPlan.id)}
                className="h-9 rounded-md border border-[#dfe5ff] bg-white px-3 text-xs font-semibold text-[#4059e8] hover:bg-[#eef1ff]"
              >
                + New education
              </button>
              {educationPlans.length > 1 && showRemoveChild && (
                <button
                  type="button"
                  onClick={() => setChildToDelete(activeEducationPlan)}
                  className="h-9 rounded-md border border-[#e4e7f0] px-3 text-xs font-medium text-[#68708f] hover:border-red-200 hover:text-red-600"
                >
                  Remove child
                </button>
              )}
            </div>
          </div>
          <EducationChildDetails
            childId={activeEducationPlan.id}
            childName={activeEducationPlan.childName}
            dateOfBirth={activeEducationPlan.dateOfBirth}
            currentSavings={activeEducationPlan.currentSavings}
            updateEducationPlan={updateEducationPlan}
            financialCurrency={financialCurrency}
            getCurrencySymbol={getCurrencySymbol}
          />
          <p className="mb-3 text-[10px] leading-4 text-[#596383]">
            Enter school type, duration, and yearly tuition for levels you want included; enter 0 for free tuition. Click a name to edit it or a row to show Add/Delete.
          </p>
          <EducationCostTable
            childId={activeEducationPlan.id}
            educationCosts={educationCosts}
            updateEducationRow={updateEducationRow}
            addEducationRow={addEducationRow}
            removeEducationRow={removeEducationRow}
            totalEducationCost={totalEducationCost}
            financialCurrency={financialCurrency}
            formatMoney={formatMoney}
            getCurrencySymbol={getCurrencySymbol}
          />
        </div>
      </section>

      <EducationCostsChart
        educationChartMaximum={educationChartMaximum}
        educationChartRows={educationChartRows}
        financialCurrency={financialCurrency}
        formatMoney={formatMoney}
      />
      {childToDelete && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#151a35]/50 p-4">
          <section
            ref={deleteChildDialogRef}
            tabIndex={-1}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-education-child-title"
            aria-describedby="delete-education-child-description"
            className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl focus:outline-none"
          >
            <h2 id="delete-education-child-title" className="text-base font-semibold text-[#30375e]">Remove this child?</h2>
            <p id="delete-education-child-description" className="mt-2 text-sm text-[#596383]">
              Remove “{childToDelete.childName.trim() || 'this child'}” and all of their education details? Save the form to keep this change.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={closeDeleteChildDialog} className="min-h-10 rounded-lg border border-[#dfe3ef] px-4 text-sm font-medium text-[#596383] hover:bg-[#f8f9fc]">
                Keep child
              </button>
              <button
                type="button"
                onClick={() => {
                  removeEducationChild(childToDelete.id)
                  setShowRemoveChild(false)
                  setChildToDelete(null)
                }}
                className="min-h-10 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
              >
                Remove child
              </button>
            </div>
          </section>
        </div>
      )}
    </form>
  )
}

export default memo(EducationPlanForm)
