# Deployment plan

## Frontend
Deploy `frontend/` to Cloudflare Pages (or another static host). Set the build command to `npm run build` and output directory to `dist`. Add:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Set SPA fallback/rewrites so client-side routes resolve to `index.html`.

## Backend
Deploy `backend/` to a Node.js-compatible host. Build with `npm run build`, start with `npm start`, and configure:
- `PORT` (provided by most hosts)
- `FRONTEND_ORIGIN` (the exact deployed frontend origin)
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

Do not deploy the Express API as static assets on Cloudflare Pages. Use a Node-capable service or rewrite the API as Cloudflare Functions/Workers in a separate, deliberate migration.

## Supabase
Configure Auth site URL and allowed redirect URLs for local and production origins. Run `database/schema.sql`, enable Realtime for messages, configure email delivery, backups and monitoring.

## Go-live checklist
- Replace placeholder domains and verify all links.
- Review Privacy Policy and Terms with advice appropriate to your jurisdiction.
- Test visitor/admin accounts using separate browsers.
- Test RLS by attempting cross-user conversation reads.
- Configure abuse protection for public sign-up and contact forms.
- Verify HTTPS, custom domain, email delivery and backup restore process.
