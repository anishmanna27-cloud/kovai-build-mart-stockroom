import { useState, type FormEvent } from 'react'
import Transfers from './Transfers'
import StockCounts from './StockCounts'

const api = (import.meta.env.VITE_API_URL || (import.meta.env.DEV
  ? 'http://localhost:3000'
  : 'https://stockroom-staging-api-viwq.onrender.com')).replace(/\/+$/, '')

export default function App() {
  const [companyId, setCompanyId] = useState('')
  const [transit, setTransit] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [balance, setBalance] = useState<string>()
  const [error, setError] = useState('')

  function clearResult() {
    setBalance(undefined)
    setTransit(undefined)
    setError('')
  }

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const itemVariantId = String(form.get('itemVariantId')).trim()
    const siteId = String(form.get('siteId')).trim()
    clearResult()
    if (!companyId.trim() || !itemVariantId || !siteId) {
      setError('Enter the company, item and site IDs.')
      return
    }
    setBusy(true)
    try {
      const query = new URLSearchParams({ itemVariantId, siteId })
      const response = await fetch(api + '/stock-on-hand?' + query, {
        signal: AbortSignal.timeout(90000), cache: 'no-store',
        headers: { 'x-company-id': companyId.trim() },
      })
      if (!response.ok) throw new Error()
      const data = await response.json()
      if (data.itemVariantId !== itemVariantId || data.siteId !== siteId ||
          !/^-?\d+(\.\d+)?$/.test(String(data.stockOnHand))) throw new Error()
      if (!/^\d+(\.\d+)?$/.test(String(data.stockInTransit))) throw new Error()
      setBalance(String(data.stockOnHand))
      setTransit(String(data.stockInTransit))
    } catch {
      setError('Could not load the balance. Check the API connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main>
      <header>StockRoom <span>Kovai Build Mart</span></header>
      <section>
        <h1>Stock on hand</h1>
        <p>Check the movement total for one item at one site.</p>
        <label>Company ID<input value={companyId} required disabled={busy} onChange={event => { setCompanyId(event.target.value); clearResult() }} /></label>
        <form onSubmit={lookup} onChange={clearResult}>
          <label>Item variant ID<input name="itemVariantId" required disabled={busy} /></label>
          <label>Site ID<input name="siteId" required disabled={busy} /></label>
          <button disabled={busy}>{busy ? 'Checking stock…' : 'Check stock'}</button>
        </form>
        <div role="status">
          {error && <p className="error">{error}</p>}
          {balance !== undefined && <article>Stock on hand<strong>{balance}</strong>
            {Number(balance) === 0 && <small>Zero also appears when no movements match these IDs.</small>}
          </article>}
          {transit !== undefined && <article>Incoming stock in transit<strong>{transit}</strong></article>}
        </div>
      </section>
      <Transfers key={companyId} api={api} companyId={companyId} onChange={clearResult} />
      <StockCounts api={api} companyId={companyId} onChange={clearResult} />
    </main>
  )
}
