// Currency formatter
export function formatCurrency(amount) {
  if (amount === null || amount === undefined) return '—'
  return `₦${Number(amount).toLocaleString('en-NG', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

// Date formatter
export function formatDate(date) {
  if (!date) return '—'
  const d = date?.toDate ? date.toDate() : new Date(date)
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(date) {
  if (!date) return '—'
  const d = date?.toDate ? date.toDate() : new Date(date)
  return d.toLocaleString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// Month key
export function getCurrentMonthKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`
}

// Number of shares remaining
export function sharesRemaining(current, max = 1000) {
  return Math.max(0, max - (current || 0))
}

// Progress percentage
export function shareProgress(current, min = 50) {
  return Math.min(100, Math.round(((current || 0) / min) * 100))
}

// Days since date
export function daysSince(date) {
  if (!date) return 0
  const d = date?.toDate ? date.toDate() : new Date(date)
  return Math.floor((Date.now() - d.getTime()) / 86400000)
}

// Number in words (for receipts)
export function numberInWords(n) {
  if (!n) return 'Zero Naira Only'
  const ones = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen']
  const tens = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety']
  function toWords(num) {
    if (num === 0) return ''
    if (num < 20) return ones[num] + ' '
    if (num < 100) return tens[Math.floor(num/10)] + (num%10 ? ' ' + ones[num%10] : '') + ' '
    if (num < 1000) return ones[Math.floor(num/100)] + ' Hundred ' + toWords(num%100)
    if (num < 1000000) return toWords(Math.floor(num/1000)) + 'Thousand ' + toWords(num%1000)
    return toWords(Math.floor(num/1000000)) + 'Million ' + toWords(num%1000000)
  }
  return toWords(Math.floor(n)).trim() + ' Naira Only'
}
