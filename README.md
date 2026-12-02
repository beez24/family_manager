# Hearth — Household & Family Manager

A modern, warm, tactile web application for managing household schedules, chores, groceries, shopping lists, meal plans, and essential home reference info — built for kitchen tablets, desktops, and phones.

## Tech Stack
- **Next.js 14 (App Router)** + **React 18** + **TypeScript**
- **Tailwind CSS** (custom warm Hearth palette & 44px+ mobile-first touch targets)
- **Supabase** (PostgreSQL + Row-Level Security + Email Auth + Realtime cross-device sync)
- **Lucide Icons** (`lucide-react`) + `date-fns`

## Core Modules
1. **Command Center (`/`)** — Today's schedule, overdue & due-today chores, quick-add bar (chore/grocery/event), tonight's dinner, family streaks, and live **Household AI Briefing** panel.
2. **Family Calendar (`/calendar`)** — Day, Week, and Agenda views with color-coded family member filters, shared events, and a stubbed Google Calendar OAuth & Sync service (`lib/google-calendar.ts`).
3. **Chores & Routines (`/chores`)** — Daily, weekly, monthly, and custom recurring chores, assignee filters, priority levels, points & streaks leaderboard, and a **Reset Recurring** toggle + one-click reset.
4. **Lists & Shopping (`/lists`)** — Multi-list manager with aisle-grouped **Groceries** (with auto-aisle detection), **General Shopping** (store tags, estimated costs, budget summary, links/notes), and custom lists.
5. **Household Hub (`/hub`)** — Wi-Fi & guest codes (with copy-to-clipboard), tappable emergency contacts, interactive Mon–Sun meal planner (with 1-click "+ List" grocery export), and home maintenance logs.

---

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Without Supabase environment variables set, Hearth automatically runs in **Local Storage Mode** with realistic pre-populated sample data.

---

## Deploy to Supabase + Vercel

### 1. Set up Supabase Database & Auth
1. Create a Supabase project (or open an existing one — all Hearth tables are cleanly prefixed with `hearth_`).
2. Open **SQL Editor -> New Query**, paste the contents of `supabase/migrations/001_hearth_schema.sql`, and click **Run**.
   - Creates all 8 `hearth_*` tables with strict **Row-Level Security (RLS)** so only authenticated members of a household can access its data.
   - Adds `create_hearth_household`, `join_hearth_household_by_code`, and `regenerate_hearth_invite_code` RPCs.
   - Enables **Supabase Realtime** across all household tables for live phone-to-tablet sync.
3. In **Authentication -> Providers -> Email**, verify Email sign-in is enabled. (For instant family onboarding without waiting on confirmation emails, you can optionally toggle off **Confirm email**.)
4. Copy your **Project URL** and **Publishable / Anon Key** from **Project Settings -> API**.
5. For local cloud testing, copy `.env.example` to `.env.local` and paste your keys.

### 2. Deploy to Vercel
1. Push `c:\dev\family_manager` to a GitHub repository (or deploy directly with `npx vercel`).
2. Import the repository in [Vercel](https://vercel.com/new) (Framework Preset: **Next.js**).
3. Add these Environment Variables in Vercel **Project Settings -> Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Click **Deploy**.
5. Once live, copy your Vercel URL (e.g., `https://hearth-family.vercel.app`) and add it to Supabase **Authentication -> URL Configuration -> Site URL** and **Redirect URLs**.

### 3. Invite Your Family
1. Sign up on your deployed Vercel URL and create your household (choose **Pre-populate sample data** or start fresh).
2. Open **Household Settings** (sidebar footer on desktop, gear icon on mobile) and copy your **Household Invite Code** (e.g. `HRTH-7K4M`).
3. On your partner's phone or the kitchen tablet, create an account, choose **Join with Code**, and paste the invite code. Changes now sync live across every device!
