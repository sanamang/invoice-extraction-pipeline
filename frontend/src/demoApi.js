// Browser-only stand-in for the FastAPI backend, used by the GitHub Pages demo.
// The documents are real pipeline output (Claude extractions replayed through
// the real validation rules), built by scripts/build_demo_data.py. Edits live
// in memory only and reset on reload.

let store = null

async function load() {
  if (!store) {
    const res = await fetch(`${import.meta.env.BASE_URL}demo/documents.json`)
    if (!res.ok) throw new Error('Could not load demo data')
    const docs = await res.json()
    store = new Map(docs.map((d) => [d.id, d.start_unstructured ? hidden(d) : d]))
  }
  return store
}

// An unstructured document keeps its answer aside until "Structure" is clicked.
function hidden(d) {
  return {
    ...d,
    _answer: d,
    status: 'uploaded',
    doc_type: null,
    classification_confidence: null,
    document_kind: null,
    validation_issues: [],
    resolved_at: null,
    vendor_name: null,
    invoice_number: null,
    invoice_date: null,
    due_date: null,
    subtotal: null,
    tax: null,
    total_due: null,
    currency: null,
    line_items: [],
    additional_fields: [],
    field_meta: {},
  }
}

function minConfidence(meta) {
  const read = (items) => items.filter((m) => m && m.value != null && typeof m.confidence === 'number').map((m) => m.confidence)
  const all = read(Object.values(meta).filter((m) => m && !Array.isArray(m) && 'confidence' in m))
  for (const item of meta.line_items || []) all.push(...read(Object.values(item)))
  return all.length ? Math.min(...all) : null
}

function summary(d) {
  const { page_count, page_urls, due_date, subtotal, tax, line_items, additional_fields, field_meta, _answer, start_unstructured, ...rest } = d
  return {
    ...rest,
    issue_count: d.validation_issues.length,
    min_confidence: d.doc_type === 'invoice' ? minConfidence(field_meta) : null,
  }
}

const detail = (d) => {
  const { _answer, start_unstructured, ...rest } = d
  return { ...summary(d), ...rest, issue_count: d.validation_issues.length }
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

export async function checkHealth() {
  await load()
  return { status: 'ok' }
}

export async function listDocuments(status) {
  const docs = [...(await load()).values()]
  return docs
    .filter((d) => !status || d.status === status)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(summary)
}

export async function getDocument(id) {
  const d = (await load()).get(id)
  if (!d) throw new Error('404 Not Found: document not found')
  return detail(d)
}

export async function structureDocument(id) {
  const docs = await load()
  const d = docs.get(id)
  if (!d || d.status !== 'uploaded') throw new Error('409 Conflict: already structured')
  await delay(1400) // stand-in for the classify + extract calls
  const { start_unstructured, ...answer } = d._answer
  docs.set(id, { ...answer, resolved_at: answer.status === 'accepted' ? new Date().toISOString() : null })
  return detail(docs.get(id))
}

export async function reviewDocument(id, fields) {
  const docs = await load()
  const d = docs.get(id)
  if (!d) throw new Error('404 Not Found: document not found')
  docs.set(id, { ...d, ...fields, status: 'accepted', resolved_at: new Date().toISOString(), validation_issues: [] })
  return detail(docs.get(id))
}

export async function uploadDocument() {
  throw new Error('Uploads are disabled in the live demo, which runs without a server or API key. Run the project locally to process your own files (see the README).')
}

const CSV_COLUMNS = ['vendor_name', 'invoice_number', 'invoice_date', 'due_date', 'currency', 'subtotal', 'tax', 'total_due']
const csvCell = (v) => {
  const s = v == null ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function exportUrl(file) {
  const accepted = store ? [...store.values()].filter((d) => d.status === 'accepted') : []
  let text, mime
  if (file === 'invoices.json') {
    text = JSON.stringify(accepted.map(({ _answer, start_unstructured, field_meta, page_urls, ...r }) => r), null, 2)
    mime = 'application/json'
  } else if (file === 'line_items.csv') {
    const cols = ['invoice_number', 'description', 'quantity', 'unit_price', 'line_total']
    const rows = accepted.flatMap((d) => d.line_items.map((li) => [d.invoice_number, li.description, li.quantity, li.unit_price, li.line_total]))
    text = [cols, ...rows].map((r) => r.map(csvCell).join(',')).join('\n')
    mime = 'text/csv'
  } else {
    text = [CSV_COLUMNS, ...accepted.map((d) => CSV_COLUMNS.map((c) => d[c]))].map((r) => r.map(csvCell).join(',')).join('\n')
    mime = 'text/csv'
  }
  return `data:${mime};charset=utf-8,${encodeURIComponent(text)}`
}
