export function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(Number(value || 0))
}

export function formatOrderCode(id) {
  return `#${String(id).padStart(3, '0')}`
}

export function formatDateTime(isoString) {
  if (!isoString) return null
  return new Intl.DateTimeFormat('es-EC', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(new Date(isoString))
}
