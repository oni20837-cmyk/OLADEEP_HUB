# Deployment plan

## Frontend
Deploy `frontend/` to Cloudflare Pages (or another static host). Set the build command to `npm run build` and output directory to `dist`. Add:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_API_URL` set to the publicly reachable HTTPS origin of the deployed backend API (never localhost)

Set SPA fallback/rewrites so client-side routes resolve to `index.html`.

## Backend
Deploy `backend/` to a Node.js-compatible host. Build with `npm run build`, start with `npm start`, and configure:
- `PORT` (provided by most hosts)
- `FRONTEND_ORIGIN` (the exact deployed frontend origin)
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `AGENT_ENDPOINT` and `AGENT_API_KEY` only if a hosted AI agent is available; keep the key in backend secrets

Do not deploy the Express API as static assets on Cloudflare Pages. Use a Node-capable service or rewrite the API as Cloudflare Functions/Workers in a separate, deliberate migration.

## Supabase
Set the production site URL to `https://oladeep-hub.pages.dev/` and add it to allowed redirect URLs. Add local callback URLs from `SETUP_GUIDE.md` only for development. Enable email confirmation, configure email delivery, backups and monitoring. For an existing project, review then manually run the required migrations in `database/migrations/`; for a new project, run the updated `database/schema.sql`. Enable Realtime for `public.messages`.

## Go-live checklist
- Replace placeholder domains and verify all links.
- Review Privacy Policy and Terms with advice appropriate to your jurisdiction.
- Test visitor/admin accounts using separate browsers.
- Test RLS by attempting cross-user conversation reads.
- Configure abuse protection for public sign-up and contact forms.
- Verify HTTPS, custom domain, email delivery and backup restore process.
- Confirm that `VITE_API_URL` points at the deployed backend, and set `FRONTEND_ORIGIN` to the exact Cloudflare Pages origin. A production backend host has not been supplied or deployed by this change.
- Run registration, verification, visitor/admin chat, attachment upload/download, and cross-user Storage/RLS tests against the production Supabase project before launch.

The repository does not include separate project detail routes, a 404 route, full content/project management, visitor management, unread indicators or activity-log UI. The admin dashboard remains a protected conversation inbox; these items require further development and are not represented as implemented.
