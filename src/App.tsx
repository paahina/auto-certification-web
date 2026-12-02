import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { certificateTypes, validateEvent } from './certificates'
import type { CertificateOption, EventDetails, GenerationResponse, PreviewSettings, Recipient } from './certificates'
import { generateCertificates, previewRecipients } from './mockApi'
import { Icon, SectionHeader } from './CertificateUi'
import './App.css'

const fields = [
  ['date', 'Event date'],
  ['place', 'Place'],
  ['introText', 'General intro text'],
  ['description', 'Description'],
] as const

function App() {
  const [dark, setDark] = useState(false)
  const [view, setView] = useState<'generate' | 'admin'>('generate')
  const editor = useRef<HTMLDialogElement>(null)
  const [editorValue, setEditorValue] = useState<CertificateOption | null>(null)
  function openEditor(value?: CertificateOption) {
    setEditorValue(value ?? { id: '', title: '', introText: '', description: '' })
    editor.current?.showModal()
  }
  function changeEditor(field: 'title' | 'introText' | 'description', text: string) {
    if (!editorValue) return
    const next = { ...editorValue, [field]: text }
    setEditorValue(next)
    if (next.id) setCertificateDrafts(items => items.map(item => item.id === next.id ? next : item))
  }
  const [certificateDrafts, setCertificateDrafts] = useState<CertificateOption[]>(() => {
    try {
      const saved = localStorage.getItem('certificate-objects')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.every(item => item && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.introText === 'string' && typeof item.description === 'string')) return parsed
      }
    } catch { /* fall back to defaults */ }
    return certificateTypes.map(type => ({ ...type }))
  })
  const now = new Date()
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
  const [event, setEvent] = useState<EventDetails>({ certificateType: certificateDrafts[0], date: today, place: '', introText: certificateDrafts[0].introText, description: certificateDrafts[0].description })
  const [errors, setErrors] = useState<ReturnType<typeof validateEvent>>({})
  const [mode, setMode] = useState<'single' | 'batch'>('single')
  const [singleName, setSingleName] = useState('')
  const [manualNames, setManualNames] = useState<Recipient[]>([])
  const [sheetName, setSheetName] = useState('')
  const [recipientSearch, setRecipientSearch] = useState('')
  const [source, setSource] = useState<PreviewSettings>({ spreadsheetUrl: '', sheetTab: 'Recipients', nameColumn: 'A' })
  const [preview, setPreview] = useState<(Omit<Awaited<ReturnType<typeof previewRecipients>>['preview'], 'recipients'> & { recipients: (Recipient & { duplicate?: boolean })[] }) | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [load, setLoad] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [loadError, setLoadError] = useState('')
  const [confirmation, setConfirmation] = useState<{ event: EventDetails; recipients: Recipient[] } | null>(null)
  const [result, setResult] = useState<GenerationResponse | null>(null)
  const [generationError, setGenerationError] = useState('')
  const [pending, setPending] = useState(false)
  const lock = useRef(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const previewRequest = useRef(0)
  const recipients = preview?.recipients ?? []
  const visibleRecipients = recipients.filter(row => row.name.toLowerCase().includes(recipientSearch.trim().toLowerCase()))
  const selectedRecipients = mode === 'single' ? [...manualNames, ...(singleName.trim() ? [{ id: 'single', name: singleName.trim() }] : [])] : recipients.filter(row => selected.has(row.id))

  useEffect(() => {
    if (confirmation) dialog.current?.showModal()
  }, [confirmation])

  useEffect(() => {
    localStorage.setItem('certificate-objects', JSON.stringify(certificateDrafts))
  }, [certificateDrafts])

  function updateEvent<K extends keyof EventDetails>(key: K, value: EventDetails[K]) {
    const updated = { ...event, [key]: value }
    setEvent(updated)
    if (errors[key]) setErrors({ ...errors, [key]: validateEvent(updated)[key] })
  }

  function updateSource<K extends keyof PreviewSettings>(key: K, value: PreviewSettings[K]) {
    setSource(previous => ({ ...previous, [key]: value }))
    setPreview(null)
    setSelected(new Set())
    setLoad('idle')
    previewRequest.current += 1
  }

  async function refreshRecipients() {
    if (!source.spreadsheetUrl.trim() || !source.sheetTab.trim()) return
    setLoad('loading')
    setLoadError('')
    setPreview(null)
    const activeRequest = ++previewRequest.current
    try {
      const response = await previewRecipients(source)
      if (activeRequest !== previewRequest.current) return
      setPreview(response.preview)
      setSheetName('')
      setRecipientSearch('')
      setSelected(new Set(response.preview.recipients.map(row => row.id)))
      setLoad('ready')
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'The recipient preview could not be loaded.')
      setLoad('error')
    }
  }

  function addRecipient() {
    const name = (mode === 'single' ? singleName : sheetName).trim()
    if (!name || pending || (mode === 'single' ? manualNames.length : selected.size) >= 10) return
    const row = { id: crypto.randomUUID(), name }
    if (mode === 'single') {
      setManualNames(items => [...items, row])
      setSingleName('')
    } else if (preview) {
      setPreview({ ...preview, recipients: [...preview.recipients, row] })
      setSelected(ids => new Set([...ids, row.id]))
      setSheetName('')
      setRecipientSearch('')
    }
  }

  function toggleRecipient(id: string) {
    setSelected(previous => {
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
    if (selectedRecipients.length === 0 || lock.current) return
    setConfirmation({
      event: { ...event, place: event.place.trim(), introText: event.introText.trim(), description: event.description.trim() },
      recipients: selectedRecipients,
    })
  }

  async function runBatch() {
    if (!confirmation || lock.current) return
    lock.current = true
    try {
      setPending(true)
      setResult(null)
      setGenerationError('')
      dialog.current?.close()
      try {
        const response = await generateCertificates(confirmation.event, confirmation.recipients)
        setResult({ ...response, results: Array.isArray(response.results) ? response.results : [] })
      }
      catch (error) { setGenerationError(error instanceof Error ? error.message : 'Generation failed.') }
    } finally {
      setPending(false)
      lock.current = false
    }
  }

  return (
    <div className={dark ? 'app dark bg-canvas text-ink' : 'app bg-canvas text-ink'}>
      <header className="sticky top-0 z-20 bg-secondary text-on-secondary">
        <div className="frame flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-on-secondary/12"><Icon name="file" className="size-5" /></span>
            <div>
              <h1 className="text-[17px] font-semibold tracking-tight">Certificate Automation</h1>
              <p className="hidden text-xs text-on-secondary-muted sm:block">Service IT+ Operations Workspace</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <nav className="header-nav" aria-label="Workspace sections">
              <button type="button" className={view === 'generate' ? 'header-nav-button active' : 'header-nav-button'} onClick={() => setView('generate')}>Generate certificates</button>
              <button type="button" className={view === 'admin' ? 'header-nav-button active' : 'header-nav-button'} onClick={() => setView('admin')}>Certificate objects</button>
            </nav>
            <button type="button" className="theme" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => setDark(!dark)}><Icon name={dark ? 'sun' : 'moon'} /><span className="hidden sm:inline">{dark ? 'Light theme' : 'Dark theme'}</span></button>
          </div>
        </div>
      </header>
      <main className="frame py-8 lg:py-10">
        {view === 'admin' ? <section className="panel admin-panel" aria-labelledby="admin-title">
          <div className="p-6 sm:p-8"><p className="eyebrow mb-2">Administration</p><h2 id="admin-title" className="text-2xl font-bold tracking-tight">Certificate objects</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Manage the title, general intro text, and description used when a certificate type is selected.</p></div>
          <div className="px-6 pb-4">
            <button type="button" className="button-primary" onClick={() => openEditor()}>Add certificate</button>
          </div>
          <div className="admin-cards">{certificateDrafts.map(draft => (
            <button type="button" className="admin-object-card" key={draft.id} onClick={() => openEditor(draft)}>
              <span className="admin-object-icon"><Icon name="file" /></span>
              <strong>{draft.title || 'Untitled certificate'}</strong><Icon name="chevron" className="ml-auto" />
            </button>
          ))}</div>
          <dialog ref={editor} className="admin-modal" aria-labelledby="certificate-editor-title" onClose={() => setEditorValue(null)}>
            {editorValue && <form onSubmit={e => {
              e.preventDefault()
              if (!editorValue.id) {
                const created = { ...editorValue, id: 'custom-' + crypto.randomUUID() }
                setCertificateDrafts(items => [...items, created])
              }
              editor.current?.close()
            }}>
              <h3 id="certificate-editor-title" className="text-xl font-bold">{editorValue.id ? 'Edit certificate' : 'Add certificate'}</h3>
              <div className="mt-6 grid gap-4">
                {(['title', 'introText', 'description'] as const).map(field => {
                  const props = {
                    id: 'editor-' + field, value: editorValue[field], required: true,
                    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => changeEditor(field, e.target.value),
                  }
                  return <div className="field" key={field}>
                    <label htmlFor={props.id}>{field === 'title' ? 'Certificate title' : field === 'introText' ? 'General intro text' : 'Description'}</label>
                    {field === 'title' ? <input {...props} autoFocus /> : <textarea {...props} />}
                  </div>
                })}
              </div>
              <div className="mt-6 flex justify-end gap-3">
                {!editorValue.id && <button type="button" className="button-secondary" onClick={() => editor.current?.close()}>Cancel</button>}
                <button className="button-primary" disabled={!editorValue.title.trim() || !editorValue.introText.trim() || !editorValue.description.trim()}>{editorValue.id ? 'Done' : 'Create certificate'}</button>
              </div>
            </form>}
          </dialog>
          <div className="flex justify-end border-t border-line p-6"><button type="button" className="button-primary" onClick={() => setView('generate')}>Return to generation form</button></div>
        </section> : <>
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow mb-2">New batch</p>
            <h2 className="text-2xl font-bold tracking-tight sm:text-[28px]">Create certificates</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Enter the event once, review recipients, then confirm the batch.</p>
          </div>
        </div>

        <form className="workspace" noValidate onSubmit={review}>
          <section className="panel" aria-labelledby="details-title">
            <SectionHeader step={1} id="details-title" title="Event details" subtitle="Used on every certificate in this batch" />
            <div className="space-y-5 p-6">
              <div className="field">
                <label htmlFor="certificateType">Certificate type <span className="text-bad" aria-hidden="true">*</span></label>
                <div className="relative">
                <select id="certificateType" className="appearance-none pr-10" value={event.certificateType.id} required disabled={pending} onChange={e => {
                    const type = certificateDrafts.find(option => option.id === e.target.value)
                    if (type) {
                      setEvent(previous => ({ ...previous, certificateType: type, introText: type.introText, description: type.description }))
                      if (errors.description || errors.introText) setErrors(previous => ({ ...previous, description: undefined, introText: undefined }))
                    }
                  }}>
                    <option value="">Select a certificate type</option>
                    {certificateDrafts.map(type => <option value={type.id} key={type.id}>{type.title}</option>)}
                  </select>
                  <Icon name="chevron" className="pointer-events-none absolute top-3 right-3 size-5 rotate-90 text-muted" />
                </div>
                {errors.certificateType && <p className="mt-1.5 text-xs font-medium text-bad">{errors.certificateType}</p>}
              </div>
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
                  <label htmlFor={key}>{label} <span className="text-bad" aria-hidden="true">*</span></label>
                  {key === 'introText' ? <textarea {...props} placeholder="General introduction shown on the certificate" /> : key === 'description' ? <textarea {...props} placeholder="Event or programme title" /> :
                    <input {...props} type={key === 'date' ? 'date' : 'text'} placeholder={key === 'place' ? 'Venue or online' : undefined} />}
                  {errors[key] && <p className="mt-1.5 text-xs font-medium text-bad" id={key + '-error'}>{errors[key]}</p>}
                </div>
              })}
            </div>
          </section>
          <section className="panel" aria-labelledby="recipients-title">
            <SectionHeader step={2} id="recipients-title" title="Recipients" subtitle="Enter recipient names or preview a Google Sheet" />
            <div className="mode-tabs" role="tablist">
              <button type="button" className={mode === 'single' ? 'mode-tab active' : 'mode-tab'} onClick={() => { setMode('single'); setPreview(null); setSelected(new Set()); setLoad('idle'); previewRequest.current += 1 }}>Enter names</button>
              <button type="button" className={mode === 'batch' ? 'mode-tab active' : 'mode-tab'} onClick={() => { setMode('batch'); setPreview(null); setSelected(new Set()); setLoad('idle'); previewRequest.current += 1 }}>Batch from Google Sheets</button>
            </div>
            {mode === 'single' && <div className="p-6">
              <div className="field"><label htmlFor="singleName">Full name <span className="text-bad" aria-hidden="true">*</span></label><input id="singleName" value={singleName} disabled={pending || manualNames.length >= 10} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addRecipient() } }} placeholder="e.g. Ana Reyes" onChange={e => { setSingleName(e.target.value); setResult(null) }} /></div>
              <p className="mt-3 text-xs text-muted">Surrounding whitespace is trimmed. Capitalization, punctuation, accents, and internal spaces are preserved.</p>
              <button type="button" className="button-secondary mt-3" disabled={pending || !singleName.trim() || manualNames.length >= 10} onClick={addRecipient}>Add recipient</button>
              <ul className="mt-3 space-y-2">{manualNames.map(row => (
                <li key={row.id} className="flex items-center justify-between gap-2">
                  {row.name}<button type="button" className="text-action" disabled={pending} aria-label={'Remove ' + row.name} onClick={() => setManualNames(items => items.filter(item => item.id !== row.id))}>Remove</button>
                </li>
              ))}</ul>
              <p className="text-sm text-muted">{selectedRecipients.length} of 10 recipients</p>
              <div className="mt-5 flex justify-end"><button className="button-primary" disabled={pending || !selectedRecipients.length}>Review batch <Icon name="chevron" /></button></div>
            </div>}
            {mode === 'batch' && <div className="space-y-4 p-6">
              <div className="field"><label htmlFor="spreadsheetUrl">Google Sheets URL</label><input id="spreadsheetUrl" value={source.spreadsheetUrl} placeholder="https://docs.google.com/spreadsheets/d/..." onChange={e => updateSource('spreadsheetUrl', e.target.value)} /></div>
              <div className="grid gap-4 sm:grid-cols-2"><div className="field"><label htmlFor="sheetTab">Sheet tab name</label><input id="sheetTab" value={source.sheetTab} onChange={e => updateSource('sheetTab', e.target.value)} /></div><div className="field"><label htmlFor="nameColumn">Name column</label><input id="nameColumn" value={source.nameColumn} maxLength={1} onChange={e => updateSource('nameColumn', e.target.value.toUpperCase())} /></div></div>
              <p className="text-xs text-muted">Preview is limited to 10 recipients. Changing any source setting clears the preview and requires another load.</p>
              <button type="button" className="button-secondary" disabled={pending || load === 'loading' || !source.spreadsheetUrl.trim()} onClick={() => void refreshRecipients()}><Icon name="sheet" /> {load === 'loading' ? 'Loading recipients…' : 'Load recipients'}</button>
            </div>}
            {load === 'loading' && <div className="recipient-state" role="status">
              <span className="spinner mb-5 size-9" aria-hidden="true" />
              <h4 className="font-bold">Loading recipients…</h4>
              <p className="mt-2 text-sm text-muted">Checking names and removing blank rows.</p>
            </div>}
            {load === 'error' && <div className="m-6 rounded-xl bg-bad-soft p-6 text-center">
              <Icon name="warning" className="mx-auto size-7 text-bad" />
              <h4 className="mt-3 font-bold text-bad" role="alert">Could not load recipients</h4>
              <p className="mt-2 text-sm text-muted">{loadError || 'Your event details are preserved.'}</p>
              <button type="button" className="button-secondary mt-5" onClick={() => void refreshRecipients()}>Retry load</button>
            </div>}
            {mode === 'batch' && load === 'ready' && preview && <>
              <div className="field p-6">
                <label htmlFor="sheet-name">Add a recipient to this batch</label>
                <input id="sheet-name" value={sheetName} disabled={pending} onChange={e => setSheetName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addRecipient() } }} />
                <button type="button" className="button-secondary mt-3" disabled={pending || !sheetName.trim() || selected.size >= 10} onClick={addRecipient}>Add recipient</button>
                {selected.size >= 10 && <p className="mt-2 text-xs text-muted">Deselect a recipient to add another. Each batch allows 10.</p>}
              </div>
              {recipients.length === 0 ? <div className="recipient-state" role="status">No recipients found. Refresh the list to try again.</div> : <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-subtle px-6 py-3">
                  <p className="text-sm font-semibold" aria-live="polite">{selected.size} of {recipients.length} recipients selected</p>
                  <button type="button" className="text-action text-xs" disabled={pending} onClick={() => setSelected(selected.size === Math.min(10, recipients.length) ? new Set() : new Set(recipients.slice(0, 10).map(row => row.id)))}>{selected.size === Math.min(10, recipients.length) ? 'Clear all' : recipients.length > 10 ? 'Select first 10' : 'Select all'}</button>
                </div>
                <div className="border-b border-line px-6 py-3"><label className="sr-only" htmlFor="recipient-search">Search recipients</label><input id="recipient-search" className="w-full rounded-lg border border-faint bg-surface px-3 py-2 text-sm" value={recipientSearch} placeholder="Search recipient names…" onChange={e => setRecipientSearch(e.target.value)} /></div>
                <div className="max-h-[365px] overflow-auto">
                  <table className="recipient-table">
                    <thead className="sticky top-0 bg-surface">
                      <tr className="border-b border-line text-xs font-semibold tracking-wide text-faint uppercase">
                        <th scope="col" className="w-14 px-6 py-3"><span className="sr-only">Selected</span></th>
                        <th scope="col" className="px-2 py-3">Recipient</th>
                        <th scope="col" className="px-6 py-3 text-right">Check</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRecipients.map(row => {
                        const included = selected.has(row.id)
                        return <tr key={row.id} className={included ? 'bg-primary-surface text-primary-on-surface' : 'hover:bg-subtle'}>
                          <td className="px-6 py-3.5"><input type="checkbox" aria-label={`Select ${row.name}, row ${row.id}`} checked={included} disabled={pending || (!included && selected.size >= 10)} onChange={() => toggleRecipient(row.id)} /></td>
                          <td className="px-2 py-3.5 text-sm font-semibold">{row.name}</td>
                          <td className="px-6 py-3.5 text-right">{row.duplicate && <span className="pill inline-flex items-center gap-1 bg-warn-soft text-warn"><Icon name="warning" className="size-3" /> Possible duplicate</span>}</td>
                        </tr>
                      })}
                    </tbody>
                  </table>
                </div>
                {preview.skipped.length > 0 && <div className="border-t border-line bg-subtle px-6 py-4 text-xs text-muted"><p className="font-semibold text-ink">Skipped rows</p><ul className="mt-2 space-y-1">{preview.skipped.map(row => <li key={`${row.sourceRow}-${row.reason}`}>Row {row.sourceRow} — {row.reason}</li>)}</ul></div>}
                <div className="flex flex-col items-end gap-2 border-t border-line p-5">
                  {selected.size === 0 && <p className="text-xs font-semibold text-bad" role="status">Select at least one recipient.</p>}
                  <button className="button-primary" disabled={pending || !selected.size}>Review batch <Icon name="chevron" /></button>
                </div>
              </>}
            </>}
          </section>
        </form>

        <section className="panel results mt-6" aria-labelledby="results-title">
          <SectionHeader step={3} id="results-title" title="Results" subtitle="Batch status and generated files" />
          <div aria-live="polite">
            {!result && !pending && <div className="result-layout">
              <div><p className="font-semibold">No batch generated yet</p><p className="mt-1 text-sm text-muted">Review and confirm recipients to start certificate generation.</p></div>
              <span className="pill bg-idle-soft text-idle">Waiting</span>
            </div>}
            {(!result && pending) && <div className="flex items-center gap-4 p-6">
              <span className="spinner size-8" aria-hidden="true" />
              <div><p className="font-semibold">Generating certificates…</p><p className="mt-1 text-sm text-muted">Preparing your certificate deck.</p></div>
              <span className="pill ml-auto hidden bg-warn-soft text-warn sm:inline-block">Submitting</span>
            </div>}
            {result && <div className="result-layout sm:items-start">
              <div className="flex gap-4">
                <span className={`grid size-10 shrink-0 place-items-center rounded-full ${result.results.some(row => row.status === 'failed') ? 'bg-warn-soft text-warn' : 'bg-ok-soft text-ok'}`}><Icon name={result.results.some(row => row.status === 'failed') ? 'warning' : 'check'} className="size-5" /></span>
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h4 className="font-bold">{result.results.some(row => row.status === 'failed') ? 'Completed with errors' : 'All certificates generated'}</h4>
                    {result.results.some(row => row.status === 'failed') && <span className="pill bg-warn-soft text-warn">Action needed</span>}
                  </div>
                  <p className="mt-2 text-lg font-bold"><span className="text-ok">{result.results.filter(row => row.status === 'generated').length} generated</span> <span className="text-faint">·</span> <span className="text-muted">{result.results.filter(row => row.status === 'skipped').length} skipped</span> <span className="text-faint">·</span> <span className="text-bad">{result.results.filter(row => row.status === 'failed').length} failed</span></p>
                  <p className="mt-2 text-sm text-muted">{result.results.some(row => row.status === 'failed') ? 'Some certificates need attention.' : 'Your certificate deck was generated successfully.'}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-3"><span className={`pill ${result.results.some(row => row.status === 'failed') ? 'bg-warn-soft text-warn' : 'bg-ok-soft text-ok'}`}>{result.results.some(row => row.status === 'failed') ? 'Completed with errors' : 'Successful'}</span>{result.presentationUrl && <a className="button-primary" href={result.presentationUrl} target="_blank" rel="noreferrer">Open editable certificate deck <Icon name="file" className="size-4" /></a>}</div>
                </div>
              </div>
            </div>}
            {generationError && !pending && <div className="m-6 rounded-xl bg-bad-soft p-5 text-sm text-bad" role="alert"><strong>Generation failed</strong><p className="mt-1 text-muted">{generationError}</p></div>}
          </div>
        </section>
        </>}
      </main>

      <dialog ref={dialog} aria-labelledby="confirm-title" onClose={() => setConfirmation(null)}>
        {confirmation && <>
          <header className="flex items-start justify-between gap-3 border-b border-line p-6">
            <div>
              <p className="eyebrow mb-1">Final check</p>
              <h2 id="confirm-title" className="text-xl font-bold">Review this batch</h2>
              <p className="mt-2 text-sm text-muted">Certificates will use the details and recipients below.</p>
            </div>
            <button type="button" className="icon-button" aria-label="Close dialog" onClick={() => dialog.current?.close()}><Icon name="close" className="size-5" /></button>
          </header>
          <div className="p-6">
            <dl className="batch-summary">
              <div><dt>Certificate type</dt><dd>{confirmation.event.certificateType.title}<span className="mt-1 block text-xs font-normal text-muted">{confirmation.event.certificateType.description}</span></dd></div>
              <div><dt>Event date</dt><dd>{new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(confirmation.event.date))}</dd></div>
              <div className="sm:col-span-2"><dt>Place</dt><dd>{confirmation.event.place}</dd></div>
              <div className="sm:col-span-2"><dt>Description</dt><dd>{confirmation.event.description}</dd></div>
            </dl>
            <div className="mt-6 flex items-center justify-between gap-3 rounded-xl bg-primary-surface p-4 text-primary-on-surface">
              <div className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-secondary-deep">{confirmation.recipients.length}</span>
                <div><p className="text-sm font-bold">Selected recipients</p><p className="text-xs text-muted">This exact reviewed list will be submitted</p></div>
              </div>
              <Icon name="check" className="size-5 text-primary-emphasis" />
            </div>
            <p className="mt-4 max-h-28 overflow-auto rounded-lg border border-line px-4 py-3 text-xs leading-6 text-muted">{confirmation.recipients.map(row => row.name).join(' · ')}</p>
          </div>
          <footer className="flex flex-col-reverse gap-3 border-t border-line bg-subtle p-5 sm:flex-row sm:justify-end">
            <button type="button" className="button-secondary justify-center" autoFocus onClick={() => dialog.current?.close()}>Back to editing</button>
            <button type="button" className="button-primary justify-center" disabled={pending} onClick={() => void runBatch()}>
              <Icon name="sparkles" /> Generate {confirmation.recipients.length} {confirmation.recipients.length === 1 ? 'certificate' : 'certificates'}
            </button>
          </footer>
        </>}
      </dialog>
    </div>
  )
}

export default App
