export interface CertificateOption { id: string; title: string; description: string }

export interface CertificateOption { id: string; title: string; introText: string; description: string }

export const certificateTypes = [
  { id: 'attendance', title: 'Certificate of Attendance', introText: 'This certificate is presented in recognition of the recipient’s participation.', description: 'Recognizes participation in an event, workshop, or programme.' },
  { id: 'completion', title: 'Certificate of Completion', introText: 'This certificate is presented in recognition of the recipient’s successful completion.', description: 'Confirms completion of the required programme or training.' },
] as const satisfies readonly CertificateOption[]

export interface EventDetails {
  certificateType: CertificateOption
  date: string
  place: string
  introText: string
  description: string
}

export interface Recipient {
  id: string
  name: string
  sourceRow?: number
}

export interface BatchRequest {
  submissionId: string
  event: EventDetails
  recipients: Recipient[]
}

export interface PreviewSettings {
  spreadsheetUrl: string
  sheetTab: string
  nameColumn: string
}

export interface PreviewRecipient extends Recipient {
  sourceRow: number
  duplicate?: boolean
}

export interface SkippedRow {
  sourceRow: number
  reason: string
}

export interface RecipientPreview {
  limit: number
  recipients: PreviewRecipient[]
  skipped: SkippedRow[]
  mock?: boolean
}

export interface GenerationOutcome {
  id: string
  name: string
  status: 'generated' | 'skipped' | 'failed'
  reason?: string
  driveUrl?: string
}

export interface GenerationResponse {
  requestId: string
  results: GenerationOutcome[]
  presentationUrl?: string
  driveUrl?: string
  status?: string
  mock?: boolean
}

export type BatchResponse =
  | { status: 'processing'; batchId: string }
  | { status: 'unknown'; batchId: string }
  | {
      status: 'complete'
      batchId: string
      succeeded: number
      failed: number
      folderUrl?: string
      failures?: { recipientId: string; name: string; reason: string }[]
    }

export function validateEvent(event: EventDetails) {
  const errors: Partial<Record<keyof EventDetails, string>> = {}
  const parsed = new Date(event.date)
  if (!event.certificateType.id) errors.certificateType = 'Select a certificate type.'
  if (!event.date) errors.date = 'Enter the event date.'
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date) || event.date.startsWith('0000-') ||
    Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== event.date) {
    errors.date = 'Enter a valid event date.'
  }
  if (!event.place.trim()) errors.place = 'Enter the event place.'
  if (!event.introText.trim()) errors.introText = 'Enter the general intro text.'
  if (!event.description.trim()) errors.description = 'Enter the event description.'
  return errors
}

export function reviewRecipients(rows: Recipient[]) {
  const counts = new Map<string, number>()
  const recipients = rows.map(row => ({ ...row, name: row.name.trim() })).filter(row => row.name)
  for (const row of recipients) {
    const key = row.name.toLowerCase().replace(/\s+/g, ' ')
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return recipients.map(row => ({
    ...row,
    duplicate: (counts.get(row.name.toLowerCase().replace(/\s+/g, ' ')) ?? 0) > 1,
  }))
}
