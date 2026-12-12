# Outreach — School Research & Personalised Outreach Platform

Internal school research, external AI analysis synthesis, competition mapping, and personalised outreach management platform.

## Workflow

`Add School → In-Depth Research → AI Analysis → Identify Competition Opportunities → Customised Pitch → Outreach → Follow-up → Collaboration`

## Tech Stack

- **Framework:** Next.js 15 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 + Radix UI + Lucide Icons (Light & Dark Mode)
- **Database & ORM:** Prisma ORM (SQLite for zero-config local execution; PostgreSQL + Supabase RLS migration included in `supabase/migrations/001_initial_schema.sql`)
- **Rich-Text Editor:** TipTap (Headings, Tables, Images, Hyperlinks, Auto-save, Version Snapshots)
- **Data Tables:** TanStack Table (Sorting, Filtering, Saved Views, Bulk Assignment)
- **Charts:** Recharts (Daily/Weekly/Monthly trends, City & Board distributions)
- **Import/Export:** SheetJS (`xlsx`) for `.xlsx` and `.csv`
- **Authentication & RBAC:** HTTP-only signed JWT sessions (`jose`) + `bcryptjs` + strict server-side & database ownership enforcement (`ADMIN` vs `USER`)

## Local Development Setup

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Push schema & generate Prisma client:
   ```bash
   npx prisma generate
   npx prisma db push
   ```
4. Seed initial Admin, Users, Questionnaire, Competitions KB & Sample Schools:
   ```bash
   npm run db:seed
   ```
5. Start the development server:
   ```bash
   npm run dev
   ```

## Initial Accounts

Initial account credentials are stored locally in `password.txt` (excluded from git). New users can also sign up at `/signup` (default `USER` role).

## Production PostgreSQL / Supabase Deployment

1. Provision a PostgreSQL or Supabase database.
2. Run the SQL migration in `supabase/migrations/001_initial_schema.sql` (includes normalised tables, indexes, and Row-Level Security policies).
3. Update `prisma/schema.prisma` datasource `provider = "postgresql"` and set `DATABASE_URL` in `.env` / hosting environment.
4. Set a strong 32+ character `JWT_SECRET`.
5. Configure persistent object storage / volume for `UPLOAD_DIR` (or swap `src/app/api/files/**` to S3/Supabase Storage).
6. Build & start:
   ```bash
   npm run build
   npm start
   ```
