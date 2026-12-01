import type { BatchRequest, BatchResponse, Recipient } from './certificates'

const names = [
  'Andrea Reyes', 'Miguel Santos', 'Katrina Lim', 'Andrea Reyes', 'Paolo Garcia',
  'Isabel Cruz', 'Bianca Flores', 'Lorenzo Ramos', 'Mika Tan', 'Angela Aquino',
  'Marco Bautista', 'Sofia Mendoza', 'Nico Dizon', 'Ella Navarro', 'Julian Lee',
  'Camille Torres', 'Adrian Villanueva', 'Bea Salazar', 'Gabriel Ong', 'Diana Co',
  'Hannah Lopez', 'Rafael Gomez', 'Chloe Rivera', 'Diego Fernandez', 'Jasmine Sy',
  'Luis Castillo', 'Nina Mercado', 'Enzo Velasco', 'Alyssa Chua', 'Noah Morales',
  'Rina Padilla', 'Leo Domingo', 'Ana Pineda', 'Ethan Robles', 'Mia Santiago',
  'Joel David', 'Lara Tolentino', 'Kyle Perez', 'Celine Go', 'Tomas De Leon',
  'Kara Valdez', 'Sam Aguilar', '   ',
]

const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms))
const batches = new Map<string, BatchRequest>()

export async function loadRecipients(fail: boolean): Promise<Recipient[]> {
  await wait(350)
  if (fail) throw new Error('Could not load the sample recipients.')
  return names.map((name, index) => ({ id: String(index + 1), name }))
}

export async function submitBatch(request: BatchRequest): Promise<BatchResponse> {
  await wait(450)
  if (!batches.has(request.submissionId)) batches.set(request.submissionId, request)
  return { status: 'processing', batchId: request.submissionId }
}

export async function getBatchStatus(batchId: string, unavailable: boolean): Promise<BatchResponse> {
  await wait(800)
  const batch = batches.get(batchId)
  if (unavailable || !batch) return { status: 'unknown', batchId }
  const failures = batch.recipients.filter(row => row.id === '3').map(row => ({
    recipientId: row.id,
    name: row.name,
    reason: 'Simulated template error.',
  }))
  return {
    status: 'complete',
    batchId,
    succeeded: batch.recipients.length - failures.length,
    failed: failures.length,
    failures,
    folderUrl: 'https://drive.google.com/drive/folders/demo-certificate-output',
  }
}
