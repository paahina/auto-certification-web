export const certificateTypes = ['Attendance', 'Completion'] as const

export interface EventDetails {
  certificateType: (typeof certificateTypes)[number]
  date: string
  place: string
  description: string
}

export interface Recipient {
  id: string
  name: string
}

export interface BatchRequest {
  submissionId: string
  event: EventDetails
  recipients: Recipient[]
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
  if (!event.date) errors.date = 'Enter the event date.'
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date) || event.date.startsWith('0000-') ||
    Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== event.date) {
    errors.date = 'Enter a valid event date.'
  }
  if (!event.place.trim()) errors.place = 'Enter the event place.'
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
