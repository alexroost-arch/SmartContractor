function tierTone(tier) {
  const map = { Premium: 'premium', Basic: 'basic', Lite: 'lite' }
  return map[tier] || 'lite'
}

function formatArea(value) {
  if (value == null || value === '') return '–'
  return `${Number(value).toLocaleString('et-EE')} m²`
}

function formatMoney(value) {
  if (value == null || value === '') return '–'
  return `${Number(value).toLocaleString('et-EE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
}

function formatYear(value) {
  if (value == null || value === '') return '–'
  return String(value)
}

function formatDate(value) {
  if (value == null || value === '') return '–'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '–'
  return date.toLocaleDateString('et-EE')
}

function contractStatusTone(status) {
  const map = {
    Active: 'active',
    Pending: 'planned',
    Terminated: 'danger',
    Completed: 'planned'
  }
  return map[status] || 'planned'
}

export { tierTone, formatArea, formatMoney, formatYear, formatDate, contractStatusTone }
