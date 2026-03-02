import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, serverTimestamp, increment,
  onSnapshot, runTransaction, writeBatch, startAfter, getCountFromServer,
} from 'firebase/firestore'
import { db } from '../firebase'

// ── Generic helpers ────────────────────────────────────────────────────────
export const col = (path) => collection(db, path)
export const docRef = (path, id) => doc(db, path, id)

export async function getDocument(path, id) {
  const snap = await getDoc(doc(db, path, id))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

export async function queryDocuments(path, filters = [], sortBy = null, limitTo = null) {
  let q = collection(db, path)
  const constraints = []
  filters.forEach(([field, op, val]) => constraints.push(where(field, op, val)))
  if (sortBy) constraints.push(orderBy(...(Array.isArray(sortBy) ? sortBy : [sortBy])))
  if (limitTo) constraints.push(limit(limitTo))
  if (constraints.length) q = query(q, ...constraints)
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function addDocument(path, data) {
  const ref = await addDoc(collection(db, path), { ...data, createdAt: serverTimestamp() })
  return ref.id
}

export async function updateDocument(path, id, data) {
  await updateDoc(doc(db, path, id), { ...data, updatedAt: serverTimestamp() })
}

export function subscribeToCollection(path, callback, filters = [], sortField = null) {
  let q = collection(db, path)
  const constraints = filters.map(([f,op,v]) => where(f,op,v))
  if (sortField) constraints.push(orderBy(sortField, 'desc'))
  if (constraints.length) q = query(q, ...constraints)
  return onSnapshot(q, snap => callback(snap.docs.map(d => ({ id: d.id, ...d.data() }))))
}

// ── Savings ────────────────────────────────────────────────────────────────
export async function getMemberSavings(memberId) {
  return queryDocuments('savings', [['memberId','==',memberId]], ['createdAt','desc'])
}

export async function getMemberSavingsBalance(memberId) {
  const docs = await queryDocuments('savings', [['memberId','==',memberId],['status','==','confirmed']])
  return docs.reduce((sum, d) => sum + (d.amount || 0), 0)
}

export async function addSavingsContribution(data) {
  return addDocument('savings', data)
}

// ── Shares ─────────────────────────────────────────────────────────────────
export async function getMemberShares(memberId) {
  return queryDocuments('shares', [['memberId','==',memberId]], ['createdAt','desc'])
}

export async function getMemberShareTotal(memberId) {
  const docs = await queryDocuments('shares', [['memberId','==',memberId],['status','==','confirmed']])
  return docs.reduce((sum, d) => sum + (d.sharesAcquired || 0), 0)
}

// ── Loans ──────────────────────────────────────────────────────────────────
export async function getMemberLoans(memberId) {
  return queryDocuments('loans', [['memberId','==',memberId]], ['appliedAt','desc'])
}

export async function getActiveLoan(memberId) {
  const loans = await queryDocuments('loans', [['memberId','==',memberId],['status','==','active']])
  return loans[0] || null
}

// ── Group Contributions ────────────────────────────────────────────────────
export async function getOpenGroups() {
  return queryDocuments('groupContributions', [['status','in',['forming','active']]])
}

export async function getMemberGroupMemberships(memberId) {
  return queryDocuments('groupMemberships', [['memberId','==',memberId]])
}

// ── Referrals ──────────────────────────────────────────────────────────────
export async function getMemberReferrals(referrerId) {
  return queryDocuments('referrals', [['referrerId','==',referrerId]])
}

// ── Notifications ──────────────────────────────────────────────────────────
export async function getMemberNotifications(memberId) {
  const all = await queryDocuments('notifications', [['targetAudience','==','all']], ['createdAt','desc'])
  const personal = await queryDocuments('notifications', [['targetAudience','==',memberId]], ['createdAt','desc'])
  return [...personal, ...all].sort((a,b) => (b.createdAt?.seconds||0)-(a.createdAt?.seconds||0))
}

// ── Admin: All members ─────────────────────────────────────────────────────
export async function getAllMembers(statusFilter = null) {
  const filters = statusFilter ? [['role','==','member'],['status','==',statusFilter]] : [['role','==','member']]
  return queryDocuments('users', filters, ['createdAt','desc'])
}

export async function getPendingPayments() {
  return queryDocuments('payments', [['status','==','pending']], ['createdAt','desc'])
}

// ── Audit log ─────────────────────────────────────────────────────────────
export async function logAuditAction({ adminId, action, targetCollection, targetDocId, before, after }) {
  return addDocument('auditLog', { adminId, action, targetCollection, targetDocId, before, after, timestamp: serverTimestamp() })
}
