import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { certificateTypes, reviewRecipients, validateEvent } from './certificates'
import type { BatchRequest, BatchResponse, EventDetails } from './certificates'
import { getBatchStatus, loadRecipients, submitBatch } from './mockWorkflow'
import './App.css'

const fields = [
  ['date', 'Event date'],
  ['place', 'Event place'],
  ['description', 'Event description'],
] as const

function App() {
  const [dark, setDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  const [event, setEvent] = useState<EventDetails>({ certificateType: 'Attendance', date: '', place: '', description: '' })
  const [errors, setErrors] = useState<ReturnType<typeof validateEvent>>({})
  const [recipients, setRecipients] = useState<ReturnType<typeof reviewRecipients>>([])
  const [excluded, setExcluded] = useState<Set<string>>(new Set())
  const [load, setLoad] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [failLoad, setFailLoad] = useState(false)
  const [unknownStatus, setUnknownStatus] = useState(false)
  const [confirmation, setConfirmation] = useState<BatchRequest | null>(null)
  const [result, setResult] = useState<BatchResponse | null>(null)
  const [pending, setPending] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const lock = useRef(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const selected = recipients.filter(row => !excluded.has(row.id))

  useEffect(() => {
    if (confirmation) dialog.current?.showModal()
  }, [confirmation])

  function updateEvent<K extends keyof EventDetails>(key: K, value: EventDetails[K]) {
    const updated = { ...event, [key]: value }
    setEvent(updated)
    if (errors[key]) setErrors({ ...errors, [key]: validateEvent(updated)[key] })
  }

  async function refreshRecipients(retry = false) {
    setLoad('loading')
    setRecipients([])
    setExcluded(new Set())
    setShowAll(false)
    if (retry) setFailLoad(false)
    try {
      setRecipients(reviewRecipients(await loadRecipients(!retry && failLoad)))
      setLoad('ready')
    } catch {
      setLoad('error')
    }
  }

  function toggleRecipient(id: string) {
    setExcluded(previous => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function review(eventSubmit: FormEvent<HTMLFormElement>) {
    eventSubmit.preventDefault()
    const validation = validateEvent(event)
    setErrors(validation)
    const firstError = Object.keys(validation)[0]
    if (firstError) {
      document.getElementById(firstError)?.focus()
      return
    }
    if (load !== 'ready' || selected.length === 0 || lock.current || result?.status === 'unknown') return
    setConfirmation({
      submissionId: crypto.randomUUID(),
      event: { ...event, place: event.place.trim(), description: event.description.trim() },
      recipients: selected.map(({ id, name }) => ({ id, name })),
    })
  }

  async function runBatch() {
    if (!confirmation || lock.current) return
    lock.current = true
    try {
      setPending(true)
      setResult(null)
      dialog.current?.close()
      const submitted = await submitBatch(confirmation)
      setResult(submitted)
      setResult(await getBatchStatus(submitted.batchId, unknownStatus))
    } finally {
      setPending(false)
      lock.current = false
    }
  }

  async function checkStatus(batchId: string) {
    if (lock.current) return
    lock.current = true
    setPending(true)
    try {
      setUnknownStatus(false)
      setResult(await getBatchStatus(batchId, false))
    } finally {
      setPending(false)
      lock.current = false
    }
  }

  return (
    <div className={dark ? 'app dark bg-canvas text-ink' : 'app bg-canvas text-ink'}>
      <header className="shell bg-secondary text-on-secondary">
        <div className="shell-inner">
          <div className="brand"><span className="brand-mark" aria-hidden="true">O</span> OPAT <span className="brand-divider" /> <span className="brand-tool">Certificate Automation</span></div>
          <button type="button" className="theme" onClick={() => setDark(!dark)}>{dark ? 'Light mode' : 'Dark mode'}</button>
        </div>
      </header>
      <main>
        <div className="page-heading">
          <div><h1>Generate certificates</h1><p>Enter event details, review recipients, and generate a certificate batch.</p></div>
          <span className="pill demo">Simulation mode</span>
        </div>
        <form noValidate onSubmit={review}>
          <div className="workspace">
            <section className="panel border-line bg-surface" aria-labelledby="details-title">
              <div className="panel-header"><h2 id="details-title">Event details</h2><p>These details apply to every selected recipient.</p></div>
              <div className="fields">
                <label htmlFor="certificateType">Certificate type</label>
                <select id="certificateType" value={event.certificateType} disabled={pending} onChange={e => {
                  const type = certificateTypes.find(option => option === e.target.value)
                  if (type) updateEvent('certificateType', type)
                }}>
                  {certificateTypes.map(type => <option key={type}>{type}</option>)}
                </select>
                {fields.map(([key, label]) => {
                  const props = {
                    id: key,
                    value: event[key],
                    disabled: pending,
                    required: true,
                    'aria-invalid': Boolean(errors[key]),
                    'aria-describedby': errors[key] ? key + '-error' : undefined,
                    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => updateEvent(key, e.target.value),
                  }
                  return <div className="field" key={key}>
                    <label htmlFor={key}>{label}</label>
                    {key === 'description' ? <textarea {...props} rows={4} placeholder="Describe the event or activity" /> :
                      <input {...props} type={key === 'date' ? 'date' : 'text'} placeholder={key === 'place' ? 'e.g. Manila, Philippines' : undefined} />}
                    {errors[key] && <p className="error" id={key + '-error'}>{errors[key]}</p>}
                  </div>
                })}
              </div>
            </section>
            <section className="panel border-line bg-surface" aria-labelledby="recipients-title">
              <div className="panel-header"><h2 id="recipients-title">Recipients</h2><p>Review names and choose who to include in this batch.</p></div>
              <div className="recipient-body">
                <div className="recipient-toolbar">
                  <div className="counts" aria-live="polite"><span className="pill bg-idle-soft text-idle">{recipients.length} loaded</span><span className="pill selection">{selected.length} selected</span></div>
                  <button type="button" disabled={pending || load === 'loading'} onClick={() => void refreshRecipients(load === 'error')}>
                    {load === 'ready' ? 'Reload names' : load === 'error' ? 'Retry load' : 'Load sample names'}
                  </button>
                </div>
                {load === 'idle' && <div className="empty">Load sample names to start reviewing recipients.</div>}
                {load === 'loading' && <p role="status">Loading recipients…</p>}
                {load === 'error' && <p className="error" role="alert">Could not load recipients. Retry the load to continue.</p>}
                {load === 'ready' && recipients.length > 0 && <>
                  {selected.length === 0 && <p className="error" role="status">Select at least one recipient to continue.</p>}
                  <ul className="recipients">
                    {(showAll ? recipients : recipients.slice(0, 5)).map(row => <li key={row.id}>
                      <label className={excluded.has(row.id) ? 'recipient' : 'recipient bg-primary-surface text-primary-on-surface'}>
                        <input type="checkbox" checked={!excluded.has(row.id)} disabled={pending} onChange={() => toggleRecipient(row.id)} />
                        <span>{row.name}<span className="sr-only">, row {row.id}</span></span>
                        {row.duplicate && <span className="pill bg-warn-soft text-warn">Duplicate name</span>}
                      </label>
                    </li>)}
                  </ul>
                  {recipients.length > 5 && <button type="button" className="text-button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer names' : `Show all ${recipients.length} names`}</button>}
                  {selected.length === 0 && <button type="button" disabled={pending} onClick={() => setExcluded(new Set())}>Select all recipients</button>}
                </>}
                {load === 'ready' && recipients.length === 0 && <p role="status">No names found. Reload names to try again.</p>}
              </div>
            </section>
          </div>
          <div className="review-bar"><button className="primary" disabled={pending || load !== 'ready' || !selected.length || result?.status === 'unknown'}>Review batch <span aria-hidden="true">→</span></button></div>
        </form>
        <section className="panel results border-line bg-surface" aria-labelledby="results-title">
          <div className="panel-header"><h2 id="results-title">Results</h2></div>
          <div className="result-body" aria-live="polite">
            {!result && <p>{pending ? 'Submitting batch…' : 'Batch results will appear here after generation.'}</p>}
            {result?.status === 'processing' && <p>Processing certificates…</p>}
            {result?.status === 'unknown' && <>
              <p className="pill bg-warn-soft text-warn">Batch status unknown</p>
              <p>Your event details and recipient selections are available above.</p>
              <button type="button" disabled={pending} onClick={() => void checkStatus(result.batchId)}>{pending ? 'Checking status…' : 'Check batch status'}</button>
            </>}
            {result?.status === 'complete' && <>
              <div className="counts"><span className="pill bg-ok-soft text-ok">{result.succeeded} succeeded</span><span className={result.failed ? 'pill bg-bad-soft text-bad' : 'pill bg-idle-soft text-idle'}>{result.failed} failed</span></div>
              {result.failures && result.failures.length > 0 && <ul className="failures">{result.failures.map(row => <li key={row.recipientId}><strong>{row.name}</strong> — {row.reason}</li>)}</ul>}
              {result.folderUrl && <a href={result.folderUrl} target="_blank" rel="noreferrer">Google Drive output folder (demo link)</a>}
            </>}
          </div>
        </section>
        <details className="simulation">
          <summary>Simulation options</summary>
          <label><input type="checkbox" checked={failLoad} disabled={pending || load === 'loading'} onChange={e => setFailLoad(e.target.checked)} /> Simulate a recipient load failure</label>
          <label><input type="checkbox" checked={unknownStatus} disabled={pending || result?.status === 'unknown'} onChange={e => setUnknownStatus(e.target.checked)} /> Simulate an unavailable batch status</label>
        </details>
      </main>

      <dialog ref={dialog} aria-labelledby="confirm-title" onClose={() => setConfirmation(null)}>
        {confirmation && <>
          <h2 id="confirm-title">Confirm batch</h2>
          <p>Review the details before generating certificates.</p>
          <dl>
            <dt>Certificate type</dt><dd>{confirmation.event.certificateType}</dd>
            <dt>Event date</dt><dd>{confirmation.event.date}</dd>
            <dt>Event place</dt><dd>{confirmation.event.place}</dd>
            <dt>Event description</dt><dd>{confirmation.event.description}</dd>
            <dt>Recipients selected</dt><dd>{confirmation.recipients.length}</dd>
          </dl>
          <div className="dialog-actions">
            <button type="button" autoFocus onClick={() => dialog.current?.close()}>Back to editing</button>
            <button type="button" className="primary" disabled={pending} onClick={() => void runBatch()}>
              Generate {confirmation.recipients.length} {confirmation.recipients.length === 1 ? 'certificate' : 'certificates'}
            </button>
          </div>
        </>}
      </dialog>
    </div>
  )
}

export default App
