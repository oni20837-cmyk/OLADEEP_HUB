# ONI LABS setup guide

## Before you begin
This project is separate from RDM. Open only the `OLADEEP_HUB` folder in VS Code. Do not run commands from the outer ZIP extraction folder.

## 1. Install dependencies
Open PowerShell in the folder containing the main `package.json`:

```powershell
npm install
npm run install:all
```

## 2. Create Supabase project
1. Create a Supabase project.
2. Open Project Settings → API.
3. Copy the Project URL and anon/publishable key.
4. Copy `frontend/.env.example` to `frontend/.env`.
5. Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
6. Set `VITE_API_URL` to the local backend URL (`http://localhost:4000` for the standard dev setup).
7. Copy `backend/.env.example` to `backend/.env`.
8. Fill in `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `FRONTEND_ORIGIN=http://localhost:5173,http://127.0.0.1:4173`.
9. For local AI-agent requests, set `AGENT_ENDPOINT=http://127.0.0.1:4173`; keep any required `AGENT_API_KEY` in the backend `.env` only.

The authenticated backend proxy is `POST /api/agent`. The current frontend does not call this endpoint; visitor/admin chat remains Supabase-backed. Do not point frontend code directly at the local agent or expose its API key.

Never use the Supabase service-role key in frontend code or commit real `.env` files.

## 3. Create or update the database
For a **new** Supabase project, run the complete `database/schema.sql` file in Supabase → SQL Editor.

For an **existing** project, do not run the complete schema: it recreates named policies and updates the attachment bucket configuration. Back up the project, inspect its actual schema, triggers, policies, bucket settings and stored objects, then review both `database/migrations/20261226_profile_email_fallback.sql` and `database/migrations/20261226_private_chat_attachments.sql`. The migrations add columns and policies without dropping existing policies or changing existing bucket settings; they stop if required RLS, trigger, column, bucket or object-path assumptions do not match. Apply only after testing and approval.

In Supabase → Database → Publications, enable Realtime for `public.messages`.
The profile migration mirrors Auth email for the admin fallback while bounding profile reads to the owner or admin. The attachment migration scopes private file access to the conversation owner and admin. Backend file-content validation is implemented separately.

## 4. Configure email verification
In Supabase → Authentication → URL Configuration, set the production Site URL to `https://oladeep-hub.pages.dev/` and add the exact callback URLs used by the app to the redirect allow list:

- Production: `https://oladeep-hub.pages.dev/?flow=email-verification`
- Local Vite dev server: `http://localhost:5173/?flow=email-verification`

If using the Vite preview on port 4173, also allow `http://127.0.0.1:4173/?flow=email-verification`. Enable email confirmations and keep the Supabase confirmation email template using its confirmation URL (`{{ .ConfirmationURL }}`), which returns to the `emailRedirectTo` supplied by the app. Verify actual delivery with a real test account; this repository cannot configure the Supabase dashboard or email provider.

## 5. Create the owner account
1. Start the app and register using the owner's email.
2. Confirm the email if confirmation is enabled.
3. Open Supabase → Authentication → Users and copy the owner's user UUID.
4. Follow `ADMIN_SETUP.md` to promote only that account to admin.
5. Sign out and sign back in.

## 6. Run locally
From the main project folder:

```powershell
npm run dev
```

Frontend: http://localhost:5173
Backend health: http://localhost:4000/api/health

Build both applications:

```powershell
npm run build
```

## Important feature status
- Public portfolio pages and supplied image assets work without Supabase.
- Registration, login, password reset, visitor chat, admin inbox and contact form require a configured Supabase project and the SQL schema.
- The admin dashboard provides a protected overview and conversation inbox. It displays registered visitor names and both visitor and admin chat composers support private attachments after the attachment migration has been reviewed and applied.
- Attachment uploads pass through the authenticated backend API for content-signature validation and upload progress; the API forwards them to the private Supabase Storage bucket using the visitor's Supabase access token and existing RLS.
- Email verification has local callback UI and Supabase Auth handling, but live email delivery/verification has not been tested.
- Privacy and terms pages contain starter wording. Review and adapt them to your actual legal and data practices before launch.
