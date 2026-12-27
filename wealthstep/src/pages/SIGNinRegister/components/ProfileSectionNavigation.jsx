import { memo } from 'react'

function ProfileSectionNavigation({
  activeProfileSection,
  firstName,
  lastName,
  profile,
  unlockedSections,
  setActiveProfileSection,
  setFinancialSaveMessage,
  setFinancialSaveError,
  setHealthPlanSaveMessage,
  setHealthPlanSaveError,
  setRetirementPlanSaveMessage,
  setRetirementPlanSaveError,
  setFamilyPlanSaveMessage,
  setFamilyPlanSaveError,
  setEducationPlanSaveMessage,
  setEducationPlanSaveError,
}) {
  const sections = [
    { id: 'health-plan', label: 'Health Plan', icon: '✚', previous: 'financial' },
    { id: 'retirement-plan', label: 'Retirement Plan', icon: '▣', previous: 'health-plan' },
    { id: 'family-plan', label: 'Family Plan', icon: '⌂', previous: 'retirement-plan' },
    { id: 'education-plan', label: 'Education Plan', icon: '▤', previous: 'family-plan' },
  ]
  const sectionLabels = {
    financial: 'financial information',
    'health-plan': 'health plan',
    'retirement-plan': 'retirement plan',
    'family-plan': 'family plan',
  }

  function selectSection(section) {
    if (!unlockedSections[section]) return

    setActiveProfileSection(section)

    if (section === 'financial') {
      setFinancialSaveMessage('')
      setFinancialSaveError('')
    } else if (section === 'health-plan') {
      setHealthPlanSaveMessage('')
      setHealthPlanSaveError('')
    } else if (section === 'retirement-plan') {
      setRetirementPlanSaveMessage('')
      setRetirementPlanSaveError('')
    } else if (section === 'family-plan') {
      setFamilyPlanSaveMessage('')
      setFamilyPlanSaveError('')
    } else if (section === 'education-plan') {
      setEducationPlanSaveMessage('')
      setEducationPlanSaveError('')
    }
  }

  return (
    <aside className="sticky top-16 z-20 -mx-4 grid items-start gap-2 bg-[#f5f6fb] px-4 pb-2 pt-2 sm:-mx-6 sm:px-6 lg:top-20 lg:mx-0 lg:block lg:bg-transparent lg:px-0 lg:py-0 xl:top-[88px]">
      <div className="rounded-xl border border-[#eceef5] bg-white p-3 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-4">
        <div className="flex items-center gap-3 lg:flex-col lg:items-center lg:py-2">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e8ebff] text-sm font-semibold text-[#5269df] lg:h-20 lg:w-20 lg:text-2xl">
            {(firstName[0] || profile?.name?.[0] || profile?.email?.[0] || 'U').toUpperCase()}
          </div>
          <div className="min-w-0 lg:text-center">
            <p className="truncate text-sm font-semibold text-[#343b63] lg:text-base">
              {[firstName, lastName].filter(Boolean).join(' ') || profile?.name || 'New customer'}
            </p>
            <p className="truncate text-xs text-[#596383]">{profile?.email || 'No contact yet'}</p>
            <p className="hidden text-[10px] text-[#596383] lg:mt-1 lg:block">Profile details</p>
          </div>
        </div>
      </div>
      <nav aria-label="Profile sections" className="flex gap-1 overflow-x-auto rounded-xl border border-[#eceef5] bg-white p-2 shadow-[0_2px_12px_rgba(42,49,86,0.04)] lg:mt-3 lg:flex-col lg:gap-1 lg:p-3">
        <button
          type="button"
          onClick={() => setActiveProfileSection('personal')}
          className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold lg:text-sm ${activeProfileSection === 'personal' ? 'bg-[#eef1ff] text-[#4059e8]' : 'text-[#596383] transition hover:bg-[#f5f6fb] hover:text-[#4059e8]'}`}
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#4059e8] text-white">♙</span>
          Personal information
        </button>
        <button
          type="button"
          onClick={() => selectSection('financial')}
          disabled={!unlockedSections.financial}
          title={unlockedSections.financial
            ? 'View financial information'
            : 'Complete and save personal information, including the risk profile, to unlock financial information'}
          className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold lg:text-sm ${
            activeProfileSection === 'financial'
              ? 'bg-[#eef1ff] text-[#4059e8]'
              : unlockedSections.financial
                ? 'text-[#596383] transition hover:bg-[#f5f6fb] hover:text-[#4059e8]'
                : 'cursor-not-allowed text-[#b8bdcc]'
          }`}
        >
          <span className={`flex h-6 w-6 items-center justify-center rounded-md ${activeProfileSection === 'financial' ? 'bg-[#4059e8] text-white' : 'bg-[#f0f2fa]'}`}>▦</span>
          Financial information
        </button>
        {sections.map(({ id, label, icon, previous }) => (
          <button
            key={id}
            type="button"
            onClick={() => selectSection(id)}
            disabled={!unlockedSections[id]}
            title={unlockedSections[id]
              ? `View ${label.toLowerCase()}`
              : `Complete and save ${sectionLabels[previous]} to unlock ${label.toLowerCase()}`}
            className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium lg:text-sm ${
              activeProfileSection === id
                ? 'bg-[#eef1ff] font-semibold text-[#4059e8]'
                : unlockedSections[id]
                  ? 'text-[#596383] transition hover:bg-[#f5f6fb] hover:text-[#4059e8]'
                  : 'cursor-not-allowed text-[#b8bdcc]'
            }`}
          >
            <span className={`flex h-6 w-6 items-center justify-center rounded-md ${
              activeProfileSection === id
                ? 'bg-[#4059e8] text-white'
                : unlockedSections[id]
                  ? 'bg-[#f0f2fa]'
                  : 'bg-[#f0f2fa] text-[#b8bdcc]'
            }`}>{icon}</span>
            {label}
          </button>
        ))}
      </nav>
      {!unlockedSections.financial && (
        <p className="px-1 pt-1 text-[10px] leading-4 text-[#596383] lg:mt-2">
          Complete and save personal information, including the risk profile, to unlock financial information.
        </p>
      )}
    </aside>
  )
}

export default memo(ProfileSectionNavigation)
