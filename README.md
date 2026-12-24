# Townhall

Townhall is a high-fidelity, enterprise-grade internal employee network platform. It serves as a central hub for employee communication, departmental organization, and an internal marketplace for HR-provided perks.

## Key Features
- **Social Newsfeed**: A real-time newsfeed for sharing updates, complete with likes, comments, and post sharing.
- **Office Perks Marketplace**: An internal economy allowing employees to unlock HR-provided content using an internal coin currency.
- **Department Management**: Organizational structure with hierarchical approvals and an admin panel for moving users.
- **Global Search**: Instantly find colleagues, posts, and perks.
- **User Profiles**: Comprehensive profiles highlighting skills, location, and connections.

## Architecture & Tech Stack
- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS with a customized Enterprise Blue theme
- **Database & Authentication**: Supabase (PostgreSQL, Auth, RLS)
- **Icons**: Lucide React

## Project Setup & Configuration

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn
- A Supabase project

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/jhonverille/intellirev-townhall.git
   cd intellirev-townhall
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   Create a `.env.local` file in the root directory and add your Supabase credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

4. Database Setup:
   The schema lives in `supabase/migrations/` (one file per change, in order) and `supabase/schema.sql` is a snapshot of the result. To apply migrations to a Supabase project:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push --linked
   ```
   `npm run test:db` applies migrations newer than the snapshot on top of it, so test a new one before pushing it. After pushing, refresh the snapshot and set `SNAPSHOT_VERSION` in `scripts/test-db.mjs` to that migration's number:
   ```bash
   npx supabase db dump --linked --schema public,storage -f supabase/schema.sql
   ```

### Running the App
Start the development server:
```bash
npm run dev
```
Navigate to `http://localhost:3000` to view the application.

### Accounts
New accounts start inactive. An admin approves them in `/admin` (Edit user → Account Access). For the very first admin, run `update public.profiles set role = 'admin', is_active = true where id = '<user id>';` in the Supabase SQL Editor.

### Available Scripts
- `npm run dev`: Runs the application in development mode.
- `npm run build`: Builds the application for production.
- `npm run start`: Starts the production server.
- `npm run lint`: Lints the source code.
- `npm test`: Runs lint, the database security suite, and the browser smoke tests.
- `npm run test:db`: Replays known exploits (self-promotion to admin, forging coins, fake marketplace listings, overwriting others' avatars, …) against a throwaway copy of the schema in Docker and checks that they're blocked while normal flows still work. Needs Docker. Tests live in `supabase/tests/security.sql`.
- `npm run test:e2e`: Builds the app and runs Playwright smoke tests (`tests/e2e/`) against the production build: redirects, the middleware-bypass header, login page contents. First run: `npx playwright install chromium`.

## File Structure Overview
- `src/app/`: Next.js App Router endpoints and layouts.
- `src/components/`: Reusable UI components.
- `src/components/sections/`: Major sections of the dashboard (NewsFeed, ProfileSection, DepartmentsSection).
- `src/components/widgets/`: Reusable dashboard widgets (Network, Wallet, OfficePerks).
- `src/context/`: React Context providers for global state.
- `src/types/`: TypeScript definitions for the database schema.
- `src/middleware.ts`: Next.js middleware for route protection via Supabase.

## License
Private repository. All rights reserved.
