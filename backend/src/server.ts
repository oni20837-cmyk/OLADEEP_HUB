import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { createClient } from '@supabase/supabase-js'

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

app.use((_req, res) => res.status(404).json({ error: 'Endpoint not found' }))
app.listen(port, () => console.log(`OLADEEP HUB API listening on port ${port}`))
