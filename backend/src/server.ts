import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { createClient } from '@supabase/supabase-js'
import { hasValidFileSignature } from './fileValidation.js'

const app = express()
const port = Number(process.env.PORT || 4000)
const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173').split(',').map(v => v.trim())

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({ origin(origin, callback) {
  if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
  return callback(new Error('Origin not allowed by CORS'))
} }))
app.use(express.json({ limit: '32kb' }))

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'oladeep-hub-api', timestamp: new Date().toISOString() }))

app.get('/api/me', async (req, res) => {
  const header = req.header('authorization')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: 'Missing bearer token' })
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_ANON_KEY
  if (!url || !key) return res.status(503).json({ error: 'Supabase is not configured on the API' })
  try {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await client.auth.getUser(token)
    if (error || !data.user) return res.status(401).json({ error: 'Invalid or expired session' })
    return res.json({ id: data.user.id, email: data.user.email })
  } catch {
    return res.status(500).json({ error: 'Unable to verify session' })
  }
})

app.post('/api/agent', async (req, res) => {
  const header = req.header('authorization')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: 'Missing bearer token' })

  const supabaseUrl = process.env.SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) return res.status(503).json({ error: 'Supabase is not configured on the API' })

  try {
    const verifier = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await verifier.auth.getUser(token)
    if (error || !data.user) return res.status(401).json({ error: 'Invalid or expired session' })
  } catch {
    return res.status(500).json({ error: 'Unable to verify session' })
  }

  const agentEndpoint = process.env.AGENT_ENDPOINT
  const agentApiKey = process.env.AGENT_API_KEY
  if (!agentEndpoint) {
    return res.status(503).json({
      error: 'AI agent endpoint is not configured',
      required: 'Set AGENT_ENDPOINT and optionally AGENT_API_KEY in the backend environment',
    })
  }

  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
  if (!message || message.length > 4000) return res.status(400).json({ error: 'Message must contain 1 to 4000 characters' })

  try {
    const agentResponse = await fetch(agentEndpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(agentApiKey ? { authorization: `Bearer ${agentApiKey}` } : {}),
      },
      body: JSON.stringify({ message, conversationId: req.body?.conversationId }),
      signal: AbortSignal.timeout(Number(process.env.AGENT_TIMEOUT_MS || 30000)),
    })
    const contentType = agentResponse.headers.get('content-type') || ''
    const payload = contentType.includes('application/json') ? await agentResponse.json() : await agentResponse.text()
    if (!agentResponse.ok) return res.status(502).json({ error: 'The AI agent request failed', details: payload })
    return res.json(payload)
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    return res.status(504).json({ error: timedOut ? 'The AI agent timed out' : 'Unable to reach the AI agent' })
  }
})

app.post('/api/chat/attachments/:conversationId', express.raw({ type: 'application/octet-stream', limit: '10mb' }), async (req, res) => {
  const header = req.header('authorization')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: 'Missing bearer token' })

  const supabaseUrl = process.env.SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) return res.status(503).json({ error: 'Supabase is not configured on the API' })
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.conversationId)) {
    return res.status(400).json({ error: 'Invalid conversation ID' })
  }
  const client = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  try {
    const { data, error } = await client.auth.getUser(token)
    if (error || !data.user) return res.status(401).json({ error: 'Invalid or expired session' })

    let fileName: string
    try {
      fileName = decodeURIComponent(req.header('x-file-name') || '')
    } catch {
      return res.status(400).json({ error: 'Invalid file name' })
    }
    const extension = fileName.split('.').pop()?.toLowerCase() || ''
    const mimeByExtension: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      pdf: 'application/pdf',
      txt: 'text/plain',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }
    const expectedType = mimeByExtension[extension]
    const suppliedType = req.header('x-file-type')
    const bytes = req.body
    if (!Buffer.isBuffer(bytes) || bytes.length === 0) return res.status(400).json({ error: 'Attachment is empty or missing' })
    if (bytes.length > 10 * 1024 * 1024) return res.status(413).json({ error: 'Attachment exceeds the 10 MB limit' })
    if (!expectedType || suppliedType !== expectedType) return res.status(415).json({ error: 'File extension and content type are not supported or do not match' })

    if (!hasValidFileSignature(expectedType, bytes)) {
      return res.status(415).json({ error: 'Attachment content does not match the selected file type' })
    }

    const objectPath = `${req.params.conversationId}/${data.user.id}/${crypto.randomUUID()}.${extension}`
    const { error: uploadError } = await client.storage.from('private-chat-attachments').upload(objectPath, bytes, {
      cacheControl: '3600',
      contentType: expectedType,
      upsert: false,
    })
    if (uploadError) return res.status(403).json({ error: `Private attachment upload failed: ${uploadError.message}` })
    return res.status(201).json({ path: objectPath })
  } catch (error) {
    return res.status(500).json({ error: `Unable to upload attachment: ${error instanceof Error ? error.message : 'Unknown error'}` })
  }
})

app.use((error: Error & { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = error.status && error.status >= 400 && error.status < 500 ? error.status : 400
  return res.status(status).json({ error: error.message || 'Invalid request' })
})

app.use((_req, res) => res.status(404).json({ error: 'Endpoint not found' }))
app.listen(port, () => console.log(`OLADEEP HUB API listening on port ${port}`))
