# Townhall

Townhall is an internal employee network: a place for company news, departments, colleagues and perks.

## Key Features
- **News feed**: Posts with pictures, likes, sticker reactions, comments and shares.
- **Coins and perks**: Employees send each other coins and spend them on movies and games. Admins add coins with a reason, and every movement is recorded.
- **Departments**: Employees ask to join, and the head or an admin approves.
- **Search**: Find colleagues, posts and perks.
- **Profiles**: Skills, location, badges and connections.
- **Notifications**: Likes, comments, replies, coins, requests, and new sign-ups for admins.
- **Admin panel**: Approve accounts, and manage employees, departments, perks, badges and the menu.

## Architecture & Tech Stack
- **Framework**: Next.js 15 (App Router), React 19
- **Styling**: Tailwind CSS 3
- **Database, sign-in, files**: Supabase

How it fits together, and the rules for changing the database, are in [architecture.md](architecture.md).

## Project Setup & Configuration

### Prerequisites
- Node.js 20 or higher, with npm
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
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_key
   ```

4. Database Setup:
   The schema lives in `supabase/migrations/` (one file per change, in order) and `supabase/schema.sql` is a snapshot of the result. To apply migrations to a Supabase project:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push --remote --dry-run   # shows what would run
   npx supabase db push --remote
   ```
   `npm run test:db` applies migrations newer than the snapshot on top of it, so test a new one before pushing it. After pushing, refresh the snapshot and set `SNAPSHOT_VERSION` in `scripts/test-db.mjs` to that migration's number:
   ```bash
   npx supabase db dump --remote --schema public,storage -f supabase/schema.sql
   ```

### Running the App
Start the development server:
```bash
npm run dev
```
Navigate to `http://localhost:3000` to view the application.

### Accounts
New accounts start inactive. An admin approves them in the Admin Panel, under Employees. For the very first admin, run `update public.profiles set role = 'admin', is_active = true where id = '<user id>';` in the Supabase SQL Editor.

### Available Scripts
- `npm run dev`: Runs the application in development mode.
- `npm run build`: Builds the application into plain files in `out/`.
- `npm run start`: Serves the built files on this computer, the way Firebase Hosting does.
- `npm run lint`: Lints the source code.
- `npm test`: Runs lint, the database security suite, and the browser smoke tests.
- `npm run test:db`: Replays known exploits (self-promotion to admin, forging coins, reading perk links without buying, overwriting others' avatars, …) against a throwaway copy of the schema in Docker and checks that they're blocked while normal flows still work. Needs Docker. Tests live in `supabase/tests/security.sql`.
- `npm run test:e2e`: Builds the app and runs Playwright smoke tests (`tests/e2e/`) against the production build: who is sent to the sign-in page, login page contents, unknown addresses. First run: `npx playwright install chromium`.

GitHub runs all of these on every pull request and on `main` (`.github/workflows/checks.yml`), with placeholder settings and never against the live project.

### Publishing (free)
The app is plain files, so it fits Firebase Hosting's free Spark plan. The settings from `.env.local` are built into the files, so build on a computer that has it:
```bash
npm run build
npx firebase-tools deploy --only hosting --project <your-firebase-project>
```
Then add the address, and the same address with `/reset-password`, under Authentication > URL Configuration in Supabase. Supabase's free plan pauses a project after a week without use, makes no backups, and only sends reset emails to members of its own team.

## License
Private repository. All rights reserved.
