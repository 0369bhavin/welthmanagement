const validFrequencies = new Set(['monthly', 'annual'])

export function isFinancialEntryComplete(row) {
  const amount = Number(row?.amount)
  return Boolean(
    typeof row?.name === 'string' &&
    row.name.trim() &&
    Number.isFinite(amount) &&
    amount > 0 &&
    validFrequencies.has(row.frequency),
  )
}

export function hasFinancialEntries(rows = []) {
  return Array.isArray(rows) && rows.some(isFinancialEntryComplete)
}

export function getFinancialInformationReadiness(information) {
  const hasIncome = hasFinancialEntries(information?.income)
  const hasExpenses = hasFinancialEntries(information?.expenses)
  const hasCurrency = typeof information?.currency === 'string' && Boolean(information.currency.trim())
  const hasSavedRecord = Boolean(
    information?.savedAt && Number.isFinite(Date.parse(information.savedAt)),
  )

  return {
    hasIncome,
    hasExpenses,
    hasCurrency,
    hasSavedRecord,
    isComplete: hasIncome && hasExpenses && hasCurrency && hasSavedRecord,
  }
}
