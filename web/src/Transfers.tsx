import { useState, type FormEvent } from 'react'

type TransferItem = {
  id: string
  itemVariantId: string
  quantity: string
  inTransitQuantity: string
}
type Transfer = {
  id: string
  transferNumber: string
  sourceSiteId: string
  destinationSiteId: string
  status: 'DRAFT' | 'DISPATCHED' | 'RECEIVED'
  items: TransferItem[]
}

export default function Transfers({ api, companyId, onChange }: {
  api: string
  companyId: string
  onChange: () => void
}) {
  const [rows, setRows] = useState([{ itemVariantId: '', quantity: '' }])
  const [records, setRecords] = useState<Transfer[]>([])
  const [actorId, setActorId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState(false)

  async function request(path = '', body?: object) {
    const response = await fetch(api + '/api/v1/transfers' + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', 'x-company-id': companyId.trim() },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(90000),
      cache: 'no-store',
    })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || 'Transfer request failed.')
    return result
  }

  async function perform(action: () => Promise<void>) {
    if (!companyId.trim()) { setError('Enter your company ID first.'); return }
    setBusy(true)
    setError('')
    try { await action() }
    catch (err) { setError(err instanceof Error ? err.message : 'Transfer request failed.') }
    finally { setBusy(false) }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    await perform(async () => {
      const record: Transfer = await request('', {
        transferNumber: String(data.get('transferNumber')).trim(),
        sourceSiteId: String(data.get('sourceSiteId')).trim(),
        destinationSiteId: String(data.get('destinationSiteId')).trim(),
        items: rows.map(row => ({ itemVariantId: row.itemVariantId.trim(), quantity: row.quantity.trim() })),
      })
      setRecords(previous => [record, ...previous.filter(item => item.id !== record.id)])
      form.reset()
      setRows([{ itemVariantId: '', quantity: '' }])
    })
  }

  async function changeStep(record: Transfer, action: 'dispatch' | 'receive') {
    if (!actorId.trim()) { setError('Enter the actor ID to confirm this step.'); return }
    await perform(async () => {
      const updated: Transfer = await request('/' + encodeURIComponent(record.id) + '/' + action, { actorId: actorId.trim() })
      setRecords(previous => previous.map(item => item.id === updated.id ? updated : item))
      onChange()
    })
  }

  return (
    <section>
      <h1>Stock transfers</h1>
      <p>Create a transfer, dispatch from the source, then confirm receipt at the destination.</p>
      <form onSubmit={create}>
        <label>Transfer number<input name="transferNumber" required disabled={busy} /></label>
        <label>Source site ID<input name="sourceSiteId" required disabled={busy} /></label>
        <label>Destination site ID<input name="destinationSiteId" required disabled={busy} /></label>
        {rows.map((row, index) => (
          <div className="transfer-line" key={index}>
            <label>Item variant ID<input required disabled={busy} value={row.itemVariantId}
              onChange={event => setRows(previous => previous.map((item, i) => i === index ? { ...item, itemVariantId: event.target.value } : item))} /></label>
            <label>Quantity<input required disabled={busy} inputMode="decimal" pattern="[0-9]{1,15}(\.[0-9]{1,3})?" value={row.quantity}
              onChange={event => setRows(previous => previous.map((item, i) => i === index ? { ...item, quantity: event.target.value } : item))} /></label>
            {rows.length > 1 && <button type="button" className="secondary" disabled={busy} onClick={() => setRows(previous => previous.filter((_, i) => i !== index))}>Remove item</button>}
          </div>
        ))}
        <button type="button" className="secondary" disabled={busy} onClick={() => setRows(previous => [...previous, { itemVariantId: '', quantity: '' }])}>Add item</button>
        <button disabled={busy || !companyId.trim()}>Create transfer</button>
      </form>
      <h2>Transfer history</h2>
      <button className="secondary" disabled={busy || !companyId.trim()} onClick={() => perform(async () => { setRecords(await request()); setLoaded(true) })}>Load transfers</button>
      <label>Actor ID<input value={actorId} disabled={busy} onChange={event => setActorId(event.target.value)} /></label>
      <div role="status">
        {error && <p className="error">{error}</p>}
        {loaded && !records.length && <p>No transfers found.</p>}
        {records.map(record => (
          <div className="transfer-record" key={record.id}>
            <div className="transfer-heading"><b>{record.transferNumber}</b><span>{record.status}</span></div>
            <small>{record.sourceSiteId} → {record.destinationSiteId}</small>
            {record.items.map(item => (
              <div className="transfer-item" key={item.id}>
                <b>{item.itemVariantId}</b>
                <div>Quantity: {item.quantity} · In transit: {item.inTransitQuantity}</div>
              </div>
            ))}
            {record.status === 'DRAFT' && <button disabled={busy} onClick={() => changeStep(record, 'dispatch')}>Dispatch</button>}
            {record.status === 'DISPATCHED' && <button disabled={busy} onClick={() => changeStep(record, 'receive')}>Receive</button>}
          </div>
        ))}
      </div>
    </section>
  )
}
