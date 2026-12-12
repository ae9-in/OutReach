# Outreach — School Research & Personalised Outreach Platform

Internal school research, external AI analysis synthesis, competition mapping, and personalised outreach management platform.

## Workflow

`Add School → In-Depth Research → AI Analysis → Identify Competition Opportunities → Customised Pitch → Outreach → Follow-up → Collaboration`

## Tech Stack

- **Framework:** Next.js 15 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 + Radix UI + Lucide Icons (Light & Dark Mode)
- **Database & ORM:** PostgreSQL + Prisma ORM (plus Supabase RLS migration in `supabase/migrations/001_initial_schema.sql`)
- **Rich-Text Editor:** TipTap (Headings, Tables, Images, Hyperlinks, Auto-save, Version Snapshots)
- **Data Tables:** TanStack Table (Sorting, Filtering, Saved Views, Bulk Assignment)
- **Charts:** Recharts (Daily/Weekly/Monthly trends, City & Board distributions)
- **Import/Export:** SheetJS (`xlsx`) for `.xlsx` and `.csv`
- **File Uploads:** Stored securely in PostgreSQL (`UploadedFile.content`) and served only through RBAC-protected `/api/files/[id]`
- **Authentication & RBAC:** HTTP-only signed JWT sessions (`jose`) + `bcryptjs` + strict server-side ownership enforcement (`ADMIN` vs `USER`)

## Vercel Production Deployment

1. Provision a PostgreSQL database (Neon, Supabase, or Vercel Postgres).
2. In **Vercel Project → Settings → Environment Variables**, set:
   - `DATABASE_URL` = your `postgresql://...` connection string
   - `JWT_SECRET` = a strong 32+ character random secret
   - `APP_URL` = your Vercel URL (`https://your-app.vercel.app`)
3. Push schema & seed initial settings/accounts/questions against your PostgreSQL database:
   ```bash
   npx prisma db push
   npm run db:seed
   ```
4. Deploy/redeploy on Vercel (`npm run build` automatically runs `prisma generate && next build`).
5. Check `/api/health` to verify database connectivity and seed status.

## Initial Accounts

Initial account credentials are stored locally in `password.txt` (excluded from git). New users can also sign up at `/signup` (default `USER` role).
