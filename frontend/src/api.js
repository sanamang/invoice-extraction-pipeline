import * as demo from './demoApi'

export const DEMO = import.meta.env.VITE_DEMO === '1'
const BASE = '/api'

// Link target for the export buttons: the real endpoint, or in demo mode a
// download built in the browser from the accepted invoices.
export function exportUrl(file) {
  return DEMO ? demo.exportUrl(file) : `${BASE}/export/${file}`
}

async function request(path, options) {
  const res = await fetch(`${BASE}${path}`, options)
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`${res.status} ${res.statusText}: ${body}`)
  }
  return res.json()
}

export function checkHealth() {
  if (DEMO) return demo.checkHealth()
  return request('/health')
}

export function listDocuments(status) {
  if (DEMO) return demo.listDocuments(status)
  const qs = status ? `?status=${encodeURIComponent(status)}` : ''
  return request(`/documents${qs}`)
}

export function getDocument(id) {
  if (DEMO) return demo.getDocument(id)
  return request(`/documents/${id}`)
}

export function reviewDocument(id, fields) {
  if (DEMO) return demo.reviewDocument(id, fields)
  return request(`/documents/${id}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  })
}

export function structureDocument(id) {
  if (DEMO) return demo.structureDocument(id)
  return request(`/documents/${id}/structure`, { method: 'POST' })
}

export async function uploadDocument(file) {
  if (DEMO) return demo.uploadDocument(file)
  const formData = new FormData()
  formData.append('file', file)
  const res = await fetch(`${BASE}/upload`, { method: 'POST', body: formData })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`${res.status} ${res.statusText}: ${body}`)
  }
  return res.json()
}
