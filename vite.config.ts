import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const mockNames = ['Ana Reyes', 'Luis Cruz', 'Katrina Lim', 'Andrea Reyes', 'Mikhail Ivanov', 'Sofia Mendoza', 'Noah Morales', 'Mia Santiago', 'Rina Padilla', 'Leo Domingo', 'Extra Name', 'Another Name']

interface MockRequest extends AsyncIterable<Uint8Array> { method?: string }
interface MockResponse { statusCode: number; setHeader(name: string, value: string): void; end(body: string): void }

function mockApi(env: Record<string, string>) {
  return {
    name: 'mock-certificate-api',
    configureServer(server: { middlewares: { use: (path: string, handler: (req: MockRequest, res: MockResponse, next: () => void) => void) => void } }) {
      server.middlewares.use('/api/recipients/preview', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        let body = ''
        for await (const chunk of req) body += chunk
        const input = JSON.parse(body) as { spreadsheetUrl?: string; sheetTab?: string; nameColumn?: string }
        const match = input.spreadsheetUrl?.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([^/?#]+)(?:[/?#]|$)/)
        const column = input.nameColumn?.trim().toUpperCase()
        if (!match || !input.sheetTab?.trim() || !column || !/^[A-Z]$/.test(column)) {
          res.statusCode = 422
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: { code: 'INVALID_REQUEST', message: 'Use a valid HTTPS Google Sheets URL, tab, and single-letter name column.' } }))
          return
        }
        const safeTab = input.sheetTab.trim().replace(/'/g, "''")
        const upstreamUrl = env.N8N_PREVIEW_RECIPIENTS_URL
        if (upstreamUrl) {
          try {
            const upstream = await fetch(upstreamUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Webhook-Token': env.N8N_WEBHOOK_TOKEN ?? '' }, body: JSON.stringify({ spreadsheetId: match[1], range: `'${safeTab}'!${column}1:${column}`, limit: 10 }) })
            res.statusCode = upstream.status
            res.setHeader('Content-Type', 'application/json')
            res.end(await upstream.text())
          } catch {
            res.statusCode = 502
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: { code: 'UPSTREAM_UNAVAILABLE', message: 'The n8n preview webhook could not be reached.' } }))
          }
          return
        }
        const recipients = mockNames.slice(0, 10).map((name, index) => ({ id: `row-${index + 2}`, name, sourceRow: index + 2 }))
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ limit: 10, recipients, skipped: [{ sourceRow: 12, reason: 'LIMIT_EXCEEDED' }, { sourceRow: 13, reason: 'BLANK_NAME' }], mock: true, spreadsheetId: match[1], range: `'${safeTab}'!${column}1:${column}` }))
      })
      server.middlewares.use('/api/certificates/generate', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        let body = ''
        for await (const chunk of req) body += chunk
        const input = JSON.parse(body) as { requestId?: string; recipients?: { id: string; name: string }[] }
        const requestId = crypto.randomUUID()
        const serverBody = JSON.stringify({ ...input, requestId })
        const upstreamUrl = env.N8N_GENERATE_CERTIFICATES_URL
        if (upstreamUrl) {
          const upstream = await fetch(upstreamUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Webhook-Token': env.N8N_WEBHOOK_TOKEN ?? '' }, body: serverBody })
          res.statusCode = upstream.status
          res.setHeader('Content-Type', 'application/json')
          res.end(await upstream.text())
          return
        }
        const results = (input.recipients ?? []).map((recipient, index) => index === 1 ? { ...recipient, status: 'failed', reason: 'Simulated template failure.' } : { ...recipient, status: 'generated', driveUrl: `https://drive.google.com/file/d/mock-${recipient.id}/view` })
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ requestId, results, mock: true }))
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss(), mockApi(env)],
  }
})
