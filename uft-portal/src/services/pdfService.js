import jsPDF from 'jspdf'

const GREEN = [27, 107, 58]
const GOLD  = [201, 168, 76]
const DARK  = [26, 26, 26]
const MID   = [68, 68, 68]
const LIGHT = [119, 119, 119]

function addHeader(doc, title) {
  // Green header bar
  doc.setFillColor(...GREEN)
  doc.rect(0, 0, 210, 28, 'F')
  // UFT mark
  doc.setFillColor(...GOLD)
  doc.roundedRect(10, 6, 16, 16, 2, 2, 'F')
  doc.setTextColor(20, 77, 42)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.text('UFT', 18, 16, { align: 'center' })
  // Title
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text('Unity Finance Trust', 30, 12)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text(title, 30, 19)
  // Gold line
  doc.setDrawColor(...GOLD)
  doc.setLineWidth(1)
  doc.line(0, 28, 210, 28)
}

function addFooter(doc, pageNum) {
  const h = doc.internal.pageSize.height
  doc.setDrawColor(220, 220, 220)
  doc.line(10, h-18, 200, h-18)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...LIGHT)
  doc.text('Unity Finance Trust Cooperative Society  •  interest-free  •  sharia-compliant', 10, h-12)
  doc.text(`Page ${pageNum}`, 200, h-12, { align: 'right' })
}

function row(doc, y, label, value, bold = false) {
  doc.setFont('helvetica', bold ? 'bold' : 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...LIGHT)
  doc.text(label, 14, y)
  doc.setTextColor(...DARK)
  doc.text(String(value), 80, y)
  return y + 7
}

// ── Payment Receipt ────────────────────────────────────────────────────────
export function generateReceipt({ member, payment, receiptNumber }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5' })
  addHeader(doc, 'PAYMENT RECEIPT')

  let y = 38
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...GREEN)
  doc.text(`Receipt No: ${receiptNumber}`, 14, y)

  y += 10
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...LIGHT)
  doc.text(`Date: ${new Date().toLocaleString('en-NG')}`, 14, y)

  y += 12
  doc.setFillColor(248, 250, 248)
  doc.roundedRect(10, y-4, 128, 8, 1, 1, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...GREEN)
  doc.text('MEMBER DETAILS', 14, y+2)

  y += 10
  y = row(doc, y, 'Full Name', `${member.firstName} ${member.lastName}`)
  y = row(doc, y, 'Member No.', member.memberNumber)
  y = row(doc, y, 'State', member.state || '—')

  y += 6
  doc.setFillColor(248, 250, 248)
  doc.roundedRect(10, y-4, 128, 8, 1, 1, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...GREEN)
  doc.text('PAYMENT DETAILS', 14, y+2)

  y += 10
  y = row(doc, y, 'Payment Type', payment.paymentType || '—')
  y = row(doc, y, 'Method', payment.method === 'flutterwave' ? 'Flutterwave' : 'Bank Transfer')
  y = row(doc, y, 'Reference', payment.ref || '—')

  y += 4
  doc.setFillColor(...GREEN)
  doc.roundedRect(10, y, 128, 16, 2, 2, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...GOLD)
  doc.text('AMOUNT PAID', 14, y+7)
  doc.setFontSize(14)
  doc.text(`₦${Number(payment.amount).toLocaleString()}`, 14, y+14)

  y += 24
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7)
  doc.setTextColor(...LIGHT)
  doc.text('This is a computer-generated receipt. No signature required.', 14, y)
  doc.text('All UFT transactions are interest-free and Sharia-compliant.', 14, y+5)

  addFooter(doc, 1)
  return doc
}

// ── Account Statement ──────────────────────────────────────────────────────
export function generateStatement({ member, transactions, fromDate, toDate, openingBalance, closingBalance }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  addHeader(doc, 'ACCOUNT STATEMENT')

  let y = 36
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...GREEN)
  doc.text(`${member.firstName} ${member.lastName}`, 14, y)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...LIGHT)
  doc.text(`Member No: ${member.memberNumber}  |  ${fromDate} to ${toDate}`, 14, y+7)

  y += 18
  // Summary boxes
  const boxes = [
    ['Opening Balance', `₦${openingBalance.toLocaleString()}`],
    ['Total Credits', `₦${transactions.filter(t=>t.type==='credit').reduce((s,t)=>s+t.amount,0).toLocaleString()}`],
    ['Closing Balance', `₦${closingBalance.toLocaleString()}`],
  ]
  boxes.forEach((b, i) => {
    const x = 14 + i * 62
    doc.setFillColor(i===2?...GREEN:[245,249,246])
    doc.roundedRect(x, y, 58, 18, 2, 2, 'F')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(i===2?255:...LIGHT)
    doc.text(b[0], x+4, y+7)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(i===2?...GOLD:...GREEN)
    doc.text(b[1], x+4, y+14)
  })

  y += 26
  // Table header
  doc.setFillColor(...GREEN)
  doc.rect(14, y, 182, 8, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(255,255,255)
  doc.text('Date', 16, y+5.5)
  doc.text('Description', 45, y+5.5)
  doc.text('Method', 115, y+5.5)
  doc.text('Status', 145, y+5.5)
  doc.text('Amount', 180, y+5.5, { align: 'right' })

  y += 8
  transactions.slice(0, 30).forEach((t, i) => {
    if (i % 2 === 0) { doc.setFillColor(248,250,248); doc.rect(14,y,182,7,'F') }
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...MID)
    doc.text(t.date || '—', 16, y+5)
    doc.text((t.description || '').slice(0,35), 45, y+5)
    doc.text(t.method || '—', 115, y+5)
    doc.setTextColor(t.status==='confirmed'?...GREEN:...LIGHT)
    doc.text(t.status || '—', 145, y+5)
    doc.setTextColor(...DARK)
    doc.setFont('helvetica', 'bold')
    doc.text(`₦${Number(t.amount||0).toLocaleString()}`, 196, y+5, { align: 'right' })
    y += 7
    if (y > 270) { doc.addPage(); addHeader(doc,'ACCOUNT STATEMENT'); addFooter(doc,'—'); y = 36 }
  })

  addFooter(doc, 1)
  return doc
}
