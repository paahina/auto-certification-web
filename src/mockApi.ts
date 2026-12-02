import type { EventDetails, GenerationResponse, PreviewSettings, Recipient, PreviewRecipient } from './certificates'

const names = ['Andrea Reyes', 'Miguel Santos', 'Katrina Lim', 'Andrea Reyes', 'Paolo Garcia', 'Isabel Cruz', 'Bianca Flores', 'Lorenzo Ramos', 'Mika Tan', 'Angela Aquino', 'Marco Bautista', 'Sofia Mendoza']
const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms))

export async function previewRecipients(settings: PreviewSettings, mock = false): Promise<{ preview: { limit: number; recipients: PreviewRecipient[]; skipped: { sourceRow: number; reason: string }[]; mock?: boolean }; requestId: string }> {
  if (!mock) {
    const response = await fetch('/api/recipients/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings) })
    const text = await response.text()
    let payload: { error?: { message?: string } } | Awaited<ReturnType<typeof previewRecipients>>['preview']
    try {
      payload = JSON.parse(text) as typeof payload
    } catch {
      throw new Error(`Preview webhook returned an empty or invalid JSON response (HTTP ${response.status}).`)
    }
    const error = (payload as { error?: { code?: string; message?: string } }).error
    if (error) throw new Error(error.message ?? error.code ?? `Preview failed with HTTP ${response.status}.`)
    if (!response.ok) throw new Error(`Preview failed with HTTP ${response.status}.`)
    return { preview: payload as Awaited<ReturnType<typeof previewRecipients>>['preview'], requestId: crypto.randomUUID() }
  }
  await wait(450)
  const rows = names.map((name, index) => ({ id: `row-${index + 2}`, name, sourceRow: index + 2 }))
  return { requestId: crypto.randomUUID(), preview: { limit: 10, recipients: rows.slice(0, 10), skipped: [{ sourceRow: 14, reason: 'LIMIT_EXCEEDED' }, { sourceRow: 15, reason: 'BLANK_NAME' }], mock: true } }
}

export async function generateCertificates(event: EventDetails, recipients: Recipient[], mock = false): Promise<GenerationResponse> {
  const requestId = crypto.randomUUID()
  if (!mock) {
    const response = await fetch('/api/certificates/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestId, certificate: event.certificateType, event: { date: event.date, place: event.place, introText: event.introText, description: event.description }, recipients }) })
    const text = await response.text()
    let payload: GenerationResponse | { error?: { message?: string; code?: string } }
    try { payload = JSON.parse(text) as typeof payload } catch { throw new Error(`Generation failed with HTTP ${response.status}. The upstream workflow returned a non-JSON response.`) }
    if (!response.ok) {
      const error = (payload as { error?: { message?: string; code?: string } }).error
      throw new Error(error?.message ?? error?.code ?? `Generation failed with HTTP ${response.status}.`)
    }
    const wrapped = payload as GenerationResponse & { body?: GenerationResponse & { outcomes?: GenerationResponse['results'] } }
    const batch = (wrapped.body && typeof wrapped.body === 'object' ? wrapped.body : wrapped) as GenerationResponse & { outcomes?: GenerationResponse['results']; driveUrl?: string }
    if (!batch.results && batch.outcomes) {
      return { requestId: batch.requestId, results: batch.outcomes, presentationUrl: batch.presentationUrl, status: batch.status, mock: false }
    }
    return batch as GenerationResponse
  }
  await wait(700)
  return { requestId, mock: true, results: recipients.map((recipient, index) => index === 1 ? { id: recipient.id, name: recipient.name, status: 'failed', reason: 'Simulated template failure.' } : { id: recipient.id, name: recipient.name, status: 'generated', driveUrl: `https://drive.google.com/file/d/mock-${recipient.id}/view` }) }
}
