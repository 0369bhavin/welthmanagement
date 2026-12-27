import { memo } from 'react'

function EducationChildDetails({
  childId,
  childName,
  dateOfBirth,
  currentSavings,
  updateEducationPlan,
  financialCurrency,
  getCurrencySymbol,
}) {
  return (
    <div className="mb-5 grid gap-3 sm:grid-cols-2">
      <div>
        <label htmlFor="education-child-name" className="mb-1.5 block text-xs font-medium text-[#68708f]">Child name</label>
        <input
          id="education-child-name"
          type="text"
          value={childName}
          onChange={(event) => updateEducationPlan(childId, 'childName', event.target.value)}
          placeholder="Enter child name"
          className="h-10 w-full rounded-md border border-[#e4e7f0] px-3 text-xs text-[#3d4568] outline-none focus:border-[#7188ff]"
        />
      </div>
      <div>
        <label htmlFor="education-child-dob" className="mb-1.5 block text-xs font-medium text-[#68708f]">Date of birth</label>
        <input
          id="education-child-dob"
          type="date"
          value={dateOfBirth}
          onChange={(event) => updateEducationPlan(childId, 'dateOfBirth', event.target.value)}
          max={new Date().toISOString().slice(0, 10)}
          className="h-10 w-full rounded-md border border-[#e4e7f0] bg-white px-3 text-xs text-[#3d4568] outline-none focus:border-[#7188ff]"
        />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="education-current-savings" className="mb-1.5 block text-xs font-medium text-[#68708f]">Current education savings for this child</label>
        <div className="flex h-10 items-center rounded-md border border-[#e4e7f0] px-3 focus-within:border-[#7188ff]">
          <span className="mr-2 text-xs text-[#596383]">{getCurrencySymbol(financialCurrency)}</span>
          <input
            id="education-current-savings"
            type="number"
            min="0"
            step="any"
            value={currentSavings}
            onChange={(event) => updateEducationPlan(childId, 'currentSavings', event.target.value)}
            placeholder="0.00"
            className="h-full w-full min-w-0 border-0 bg-transparent text-xs text-[#3d4568] outline-none"
          />
        </div>
      </div>
    </div>
  )
}

export default memo(EducationChildDetails)
