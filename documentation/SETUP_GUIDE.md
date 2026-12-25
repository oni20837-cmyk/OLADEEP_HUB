# OLADEEP HUB setup guide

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
6. Copy `backend/.env.example` to `backend/.env`.
7. Fill in `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `FRONTEND_ORIGIN=http://localhost:5173`.

Never use the Supabase service-role key in frontend code or commit real `.env` files.

## 3. Create database
In Supabase → SQL Editor, run the complete `database/schema.sql` file.

In Supabase → Database → Publications, enable Realtime for `public.messages`.

## 4. Create the owner account
1. Start the app and register using the owner's email.
2. Confirm the email if confirmation is enabled.
3. Open Supabase → Authentication → Users and copy the owner's user UUID.
4. Follow `ADMIN_SETUP.md` to promote only that account to admin.
5. Sign out and sign back in.

## 5. Run locally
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
- The admin dashboard currently provides a protected overview and conversation inbox. Full production content-management, file attachments, visitor analytics, email notifications and audit workflows require additional implementation and live-service configuration.
- Privacy and terms pages contain starter wording. Review and adapt them to your actual legal and data practices before launch.
