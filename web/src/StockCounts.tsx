import { useEffect, useState } from 'react'
import { apiRequest } from './api'

type CountLine = {
  itemVariantId: string
  itemCode: string
  name: string
  unit: string
  systemQuantity: string
  countedQuantity: string | null
  differenceQuantity: string | null
  status: 'MATCHED' | 'DIFFERENCE' | null
  notes: string | null
}

type Props = { api: string; companyId: string; onChange: () => void }

export default function StockCounts({ api, companyId, onChange }: Props) {
  const [siteId, setSiteId] = useState('')
  const [countedBy, setCountedBy] = useState('')
  const [countId, setCountId] = useState('')
  const [adjustmentId, setAdjustmentId] = useState('')
  const [lines, setLines] = useState<CountLine[]>([])
  const [pending, setPending] = useState<any[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function createCount() {
    setError(''); setMessage('')
    if (!companyId.trim() || !siteId.trim() || !countedBy.trim()) {
      setError('Enter company ID, site ID and counted-by ID.')
      return
    }
    setBusy(true)
    try {
      const count = await apiRequest<{ id: string }>(api, '/api/v1/stock-counts', {
        method: 'POST', body: JSON.stringify({ companyId, siteId, countedBy }),
      })
      setCountId(count.id)
      const data = await apiRequest<CountLine[]>(api, `/api/v1/stock-counts/${count.id}/items`)
      setLines(data)
      setMessage('Draft count created. Enter the physical quantities below.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create count') }
    finally { setBusy(false) }
  }

  function updateLine(itemVariantId: string, field: 'countedQuantity' | 'notes', value: string) {
    setLines(current => current.map(line => line.itemVariantId === itemVariantId ? { ...line, [field]: value } : line))
  }

  async function saveLine(line: CountLine) {
    if (!line.countedQuantity?.trim()) return
    await apiRequest(api, `/api/v1/stock-counts/${countId}/lines/${line.itemVariantId}`, {
      method: 'PUT', body: JSON.stringify({ countedQuantity: line.countedQuantity, notes: line.notes || undefined }),
    })
  }

  async function submitCount() {
    setBusy(true); setError(''); setMessage('')
    try {
      for (const line of lines) await saveLine(line)
      const result = await apiRequest<{ status: string; adjustmentId?: string; differenceLines?: number }>(api, `/api/v1/stock-counts/${countId}/submit`, {
        method: 'POST', body: JSON.stringify({ submittedBy: countedBy }),
      })
      setAdjustmentId(result.adjustmentId || '')
      setMessage(result.status === 'PENDING_APPROVAL'
        ? `${result.differenceLines || 0} difference(s) sent for approval. Stock has not changed.`
        : 'Count completed. No adjustment was required.')
      onChange()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not submit count') }
    finally { setBusy(false) }
  }

  async function loadPending() {
    if (!companyId.trim()) return
    try {
      const result = await apiRequest<any[]>(api, '/api/v1/stock-counts/approvals/pending', { headers: { 'x-company-id': companyId } })
      setPending(result)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load approvals') }
  }

  async function approve(id: string) {
    setBusy(true); setError('')
    try {
      const result = await apiRequest<{ createdMovements: number }>(api, `/api/v1/stock-counts/adjustments/${id}/approve`, {
        method: 'POST', body: JSON.stringify({ reviewedBy: countedBy, reason: 'Physical count verified' }),
      })
      setMessage(`Approved. ${result.createdMovements} stock movement(s) created.`)
      await loadPending(); onChange()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not approve adjustment') }
    finally { setBusy(false) }
  }

  async function reject(id: string) {
    const rejectionReason = window.prompt('Reason for rejection:')
    if (!rejectionReason?.trim()) return
    setBusy(true); setError('')
    try {
      await apiRequest(api, `/api/v1/stock-counts/adjustments/${id}/reject`, {
        method: 'POST', body: JSON.stringify({ reviewedBy: countedBy, rejectionReason }),
      })
      setMessage('Adjustment rejected. Stock was not changed.')
      await loadPending()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not reject adjustment') }
    finally { setBusy(false) }
  }

  useEffect(() => { void loadPending() }, [companyId])

  return <section>
    <h2>Stock counts and approvals</h2>
    <p>Record physical stock first. Differences remain pending until approval.</p>
    <label>Site ID<input value={siteId} disabled={busy || !!countId} onChange={e => setSiteId(e.target.value)} /></label>
    <label>Counted by / reviewer ID<input value={countedBy} disabled={busy} onChange={e => setCountedBy(e.target.value)} /></label>
    {!countId && <button disabled={busy} onClick={() => void createCount()}>{busy ? 'Creating…' : 'Start stock count'}</button>}
    {countId && <>
      <h3>Count lines</h3>
      <div className="count-table">
        {lines.map(line => <div className={`count-line ${line.status === 'DIFFERENCE' ? 'has-difference' : ''}`} key={line.itemVariantId}>
          <strong>{line.itemCode} — {line.name}</strong><small>Unit: {line.unit} · System: {line.systemQuantity}</small>
          <label>Physical quantity<input inputMode="decimal" value={line.countedQuantity || ''} disabled={busy} onChange={e => updateLine(line.itemVariantId, 'countedQuantity', e.target.value)} onBlur={() => void saveLine(line)} /></label>
          <label>Notes<input value={line.notes || ''} disabled={busy} onChange={e => updateLine(line.itemVariantId, 'notes', e.target.value)} /></label>
          <span>Difference: {line.differenceQuantity ?? 'Not entered'}</span>
        </div>)}
      </div>
      {!adjustmentId && <button disabled={busy} onClick={() => void submitCount()}>Submit count for approval</button>}
    </>}
    {message && <p role="status">{message}</p>}
    {error && <p className="error">{error}</p>}
    <button className="secondary" disabled={busy || !companyId || !countedBy} onClick={() => void loadPending()}>Refresh pending approvals</button>
    {pending.map(item => <article className="transfer-record" key={item.id}>
      <strong>Pending adjustment</strong><small>Count: {item.stockCountId} · Lines: {item.totalLines}</small>
      <button disabled={busy} onClick={() => void approve(item.id)}>Approve and update stock</button>
      <button className="secondary" disabled={busy} onClick={() => void reject(item.id)}>Reject without changing stock</button>
    </article>)}
  </section>
}
