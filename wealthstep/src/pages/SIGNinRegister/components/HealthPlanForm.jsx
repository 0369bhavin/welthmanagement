import { memo, useRef, useState } from 'react'
import useDialogAccessibility from '../../../hooks/useDialogAccessibility'

const healthBenefits = ['Inpatient', 'Outpatient', 'Maternity', 'Dental']
const hospitalSuggestions = [
  'AIIMS',
  'Apollo Hospitals',
  'Fortis Healthcare',
  'Max Healthcare',
  'Manipal Hospitals',
  'Tata Memorial Hospital',
]

function HealthPlanForm({
  onSubmit,
  saveMessage,
  saveError,
  healthHospital,
  setHealthHospital,
  selectedHealthBenefits,
  setSelectedHealthBenefits,
  setSaveMessage,
  healthPrograms,
  updateHealthProgram,
  addHealthProgram,
  removeHealthProgram,
  financialCurrency,
  getCurrencySymbol,
  formatMoney,
}) {
  const [activeProgramId, setActiveProgramId] = useState(null)
  const [programToDelete, setProgramToDelete] = useState(null)
  const deleteDialogRef = useRef(null)
  const closeDeleteDialog = () => setProgramToDelete(null)
  useDialogAccessibility(Boolean(programToDelete), closeDeleteDialog, deleteDialogRef)

  return (
    <form id="health-plan-form" onSubmit={onSubmit} className="min-w-0 space-y-4">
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

      <section className="rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-6">
        <h2 className="text-sm font-bold tracking-wide text-[#343b63]">HEALTH PLAN</h2>
        <label htmlFor="health-hospital" className="mb-1.5 mt-4 block text-xs font-medium text-[#68708f]">
          Hospital name
        </label>
        <input
          id="health-hospital"
          type="text"
          list="health-hospital-suggestions"
          value={healthHospital}
          placeholder="Select or type a hospital name"
          onChange={(event) => {
            setHealthHospital(event.target.value)
            setSaveMessage('')
          }}
          className="h-11 w-full rounded-lg border border-[#e4e7f0] bg-white px-3 text-sm text-[#596383] outline-none transition placeholder:text-[#68708f] focus:border-[#7188ff] focus:ring-2 focus:ring-[#526cff]/10"
        />
        <datalist id="health-hospital-suggestions">
          {hospitalSuggestions.map((hospital) => (
            <option key={hospital} value={hospital}>{hospital}</option>
          ))}
        </datalist>

        <fieldset className="mt-5">
          <legend className="text-xs font-bold tracking-wide text-[#343b63]">BENEFIT</legend>
          <div className="mt-3 flex flex-wrap gap-x-7 gap-y-3">
            {healthBenefits.map((benefit) => (
              <label key={benefit} className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#3d4568]">
                <input
                  type="checkbox"
                  checked={selectedHealthBenefits.includes(benefit)}
                  onChange={(event) => {
                    setSelectedHealthBenefits((current) =>
                      event.target.checked
                        ? [...current, benefit]
                        : current.filter((item) => item !== benefit),
                    )
                    setSaveMessage('')
                  }}
                  className="h-4 w-4 rounded border-[#cbd2e5] accent-[#526cff]"
                />
                {benefit}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="overflow-hidden rounded-xl border border-[#eceef5] bg-white shadow-[0_2px_12px_rgba(42,49,86,0.04)]">
        <div className="overflow-x-auto">
          <div className="min-w-[620px]">
            <div className="grid grid-cols-[minmax(230px,1fr)_120px_120px_120px] border-b border-[#e9edf5] text-xs font-semibold text-[#343b63]">
              <div className="px-4 py-4">PROGRAMS</div>
              <div className="border-l border-[#e9edf5] px-3 py-4 text-right">Need</div>
              <div className="border-l border-[#e9edf5] px-3 py-4 text-right">Have</div>
              <div className="border-l border-[#e9edf5] px-3 py-4 text-right">Difference</div>
            </div>
            {healthPrograms.map((program) => {
              const need = Number(program.need) || 0
              const have = Number(program.have) || 0
              const difference = Math.max(need - have, 0)
              const isCustomProgram = typeof program.id === 'string' && program.id.startsWith('health-program-custom-')

              return (
                <div
                  key={program.id}
                  className="grid min-h-[52px] grid-cols-[minmax(230px,1fr)_120px_120px_120px] border-b border-[#e9edf5] text-xs last:border-0"
                  onClickCapture={() => setActiveProgramId(program.id)}
                  onFocusCapture={() => setActiveProgramId(program.id)}
                >
                  <div className="flex min-w-0 items-center gap-2 px-3 py-2 text-[#3d4568] sm:px-4">
                    {isCustomProgram ? (
                      <input
                        type="text"
                        value={program.name}
                        onChange={(event) => updateHealthProgram(program.id, 'name', event.target.value)}
                        aria-label={`Additional health program name ${program.id}`}
                        placeholder="Program name"
                        className="h-9 min-w-0 flex-1 rounded-md border border-[#e4e7f0] bg-white px-2 text-xs text-[#596383] outline-none placeholder:text-[#68708f] focus:border-[#7188ff]"
                      />
                    ) : (
                      <span className="min-w-0 flex-1">{program.name}</span>
                    )}
                    {isCustomProgram && activeProgramId === program.id && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation()
                          setProgramToDelete(program)
                        }}
                        aria-label={`Delete additional health program ${program.name || 'without a name'}`}
                        title="Delete program"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#68708f] transition hover:bg-red-50 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-red-600"
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                    )}
                  </div>
                  {[
                    { key: 'need', value: program.need, label: 'Need' },
                    { key: 'have', value: program.have, label: 'Have' },
                  ].map(({ key, value, label }) => (
                    <div key={key} className="flex items-center border-l border-[#e9edf5] px-2">
                      <span className="mr-1 text-[10px] text-[#596383]">{getCurrencySymbol(financialCurrency)}</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={value}
                        onChange={(event) => updateHealthProgram(program.id, key, event.target.value)}
                        aria-label={`${program.name || 'Additional health program'} ${label}`}
                        placeholder="0.00"
                        className="h-9 w-full min-w-0 border-0 bg-transparent text-right text-xs tabular-nums text-[#596383] outline-none focus:ring-1 focus:ring-inset focus:ring-[#9aaaff]"
                      />
                    </div>
                  ))}
                  <div className="flex items-center justify-end border-l border-[#e9edf5] px-3 text-xs tabular-nums text-[#68708f]">
                    {formatMoney(difference, financialCurrency)}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
        <button
          type="button"
          onClick={addHealthProgram}
          className="flex min-h-10 w-full items-center px-4 text-sm font-medium text-[#4059e8] transition hover:bg-[#fafbff]"
        >
          <span aria-hidden="true" className="mr-2 text-base">+</span>
          Add additional program
        </button>
      </section>
      {programToDelete && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#151a35]/50 p-4">
          <section
            ref={deleteDialogRef}
            tabIndex={-1}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-health-program-title"
            aria-describedby="delete-health-program-description"
            className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl focus:outline-none"
          >
            <h2 id="delete-health-program-title" className="text-base font-semibold text-[#30375e]">Delete this program?</h2>
            <p id="delete-health-program-description" className="mt-2 text-sm text-[#596383]">
              Delete “{programToDelete.name || 'Unnamed additional program'}” and its values? Save the form to keep this change.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={closeDeleteDialog} className="min-h-10 rounded-lg border border-[#dfe3ef] px-4 text-sm font-medium text-[#596383] hover:bg-[#f8f9fc]">
                Keep program
              </button>
              <button
                type="button"
                onClick={() => {
                  removeHealthProgram(programToDelete.id)
                  setActiveProgramId(null)
                  setProgramToDelete(null)
                }}
                className="min-h-10 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
              >
                Delete program
              </button>
            </div>
          </section>
        </div>
      )}
    </form>
  )
}

export default memo(HealthPlanForm)
