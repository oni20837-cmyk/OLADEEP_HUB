# ONI LABS

Software engineering and digital technology by Olayemi Oni.

**Descriptor:** Software Engineering & Digital Technology.
**Tagline:** Software. Systems. Experiences.

## Project layout
- `frontend/` — React, TypeScript and Vite website.
- `backend/` — Node.js and Express API.
- `database/` — Supabase PostgreSQL schema and Row Level Security policies.
- `assets/` — original portrait, brand history and portfolio screenshots.
- `documentation/` — setup, security, admin and deployment instructions.

## Quick start
Open PowerShell in the folder containing this README and the main `package.json`:

```powershell
npm install
npm run install:all
```

Configure `frontend/.env` and `backend/.env` using their `.env.example` files, create the Supabase database using `database/schema.sql`, then run:

```powershell
npm run dev
```

Website: http://localhost:5173  
API health: http://localhost:4000/api/health

See `documentation/SETUP_GUIDE.md` before setup. Existing OLADEEP HUB technical folder names and Supabase identifiers are retained to avoid breaking integrations.

## Portfolio accuracy
LagosTaxi is linked to its published web build. RDM, CITY OF CRIME and REAL_FOOTBALL are shown as in-development projects unless their live status is verified.

## Important
This is a substantially expanded project starter, not a fully configured production service. Supabase credentials, database deployment, email settings, administrator promotion, hosting, domain configuration and production security review remain required. Do not publish `.env` files or service-role secrets.
