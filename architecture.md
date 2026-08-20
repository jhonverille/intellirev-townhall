# architecture.md

Codebase facts for Townhall. Referenced from CLAUDE.md — do not duplicate this content there.

## Commands

```bash
npm run dev      # Start development server at http://localhost:3000
npm run build    # Production build (also validates TypeScript)
npm run lint     # ESLint via next lint
npm run start    # Start production server (requires build first)
```

There is no test suite. Validate changes by running `npm run build` to catch TypeScript and compilation errors.

## Environment

Requires a `.env.local` file with:
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

## Architecture

**Townhall** is a Next.js 14 (App Router) internal employee network platform backed by Supabase (PostgreSQL + Auth + RLS).

### Pages
- `/` (`src/app/page.tsx`) — The main dashboard. This is a large monolithic `"use client"` component (`Dashboard`) that owns **all application state** and all Supabase data-fetching logic for the entire app. It provides that state downward via `DashboardContext`.
- `/login` (`src/app/login/page.tsx`) — Auth page handling both sign-in and sign-up via Supabase Auth.
- `/admin` (`src/app/admin/page.tsx`) — Standalone admin dashboard (separate state, no shared context). Manages users, perks, departments, and feature flags. Only accessible to `admin`-role users (enforced client-side via redirect).

### State & Context
`src/context/DashboardContext.tsx` defines the shape of all dashboard state but **contains no logic** — it's only the `createContext` + `useDashboard` hook. All state and handlers live in `src/app/page.tsx` (the `Dashboard` component), which passes them into `<DashboardContext.Provider>`. Child components consume state via `useDashboard()`.

### Component Structure
- `src/components/sections/` — Major tab content panels: `NewsFeed`, `ProfileSection`, `DepartmentsSection`. These are rendered conditionally based on `activeTab` in the dashboard.
- `src/components/widgets/` — Right-sidebar panels: `WalletWidget`, `OfficePerksWidget`, `NetworkWidget`.
- `src/components/modals/` — `ShareModal` (in-app post sharing with comment), `ProfileModal` (colleague profile viewer with Connect action).
- `src/components/NavItem.tsx` — Sidebar navigation item, supports collapsible sub-menus and feature-flag-based visibility.

### Supabase Integration
- `src/lib/supabase.ts` — Exports a single **browser client** (`createBrowserClient` from `@supabase/ssr`). All client-side DB calls use this singleton.
- `src/middleware.ts` — Edge middleware that creates a **server client** to validate the Supabase session on every request. Redirects unauthenticated users to `/login`. Also signs out deactivated users (`is_active === false` in `app_metadata`).
- No server actions or API routes — all DB operations are performed directly from client components via the browser Supabase client.

### Database Tables
`profiles`, `posts`, `internal_content`, `purchases`, `ledger`, `departments`, `department_members`, `connections`, `notifications`, `platform_features`. SQL migrations are in `Extras/` if present.

### Coin Economy
Purchases go through a Supabase RPC `purchase_perk` (atomic transaction) rather than direct table writes, to prevent double-spend. The `ledger` table logs all coin transactions.

### Feature Flags
Navigation items and UI features are toggled via the `platform_features` table (`feature_key` / `is_enabled`). The admin panel at `/admin` manages these flags. The dashboard fetches them into `appFeatures: Record<string, boolean>` and passes them through context.

### Styling
Tailwind CSS with a custom `primary` color palette (Enterprise Blue, mapped to blue-500 = `#3b82f6`). Use `primary-{50..950}` tokens for brand colors. `clsx` + `tailwind-merge` are available for conditional class composition.

### TypeScript
All core DB entity types are in `src/types/index.ts`: `Profile`, `Post`, `Comment`, `Perk`, `Department`, `DepartmentMember`, `LedgerLog`, `PlatformFeature`, `Notification`. Prefer these over `any` when extending or adding features.
