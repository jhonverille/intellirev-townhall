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
   Ensure your Supabase project contains the appropriate schemas for `profiles`, `posts`, `internal_content`, `purchases`, and `ledger`. (Detailed SQL migrations are located in the `Extras/` folder if available).

### Running the App
Start the development server:
```bash
npm run dev
```
Navigate to `http://localhost:3000` to view the application.

### Available Scripts
- `npm run dev`: Runs the application in development mode.
- `npm run build`: Builds the application for production.
- `npm run start`: Starts the production server.
- `npm run lint`: Lints the source code.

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
