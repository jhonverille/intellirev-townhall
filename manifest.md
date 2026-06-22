# Townhall Manifest

## Project Goal
Finalize the development of Townhall, a high-fidelity, enterprise-grade internal employee network platform. Execute refactoring, security, and production-optimization tasks identified during the evaluation phase, including breaking down the monolithic page architecture, optimizing database calls, and enforcing atomic transactions for the coin economy.

## Technical Stack
- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS (Enterprise Blue Theme)
- **Database/Auth**: Supabase (Auth, DB, RLS)
- **Icons**: Lucide React

## Task List & Status
- [x] **Project Foundation**: Set up Next.js architecture with functional routing and global styling.
- [x] **Database Schema**: Implemented `profiles`, `posts`, `internal_content`, `purchases`, and `ledger` tables in Supabase.
- [x] **Authentication**: Integrated Supabase Auth with custom metadata handling for employee roles.
- [x] **Newsfeed**: Enabled real-time post creation and display with author profile integration.
- [x] **Office Perks**: Implemented a "Netflix-style" internal marketplace for HR-provided content.
- [x] **Wallet & Economy**: Built a dual-ledger logic for earning and spending coins.
- [x] **Verification**: Resolved the critical 500 registration error and verified purchase flows.
- [x] **Real-time Notifications**: Implemented a comprehensive alert system for network events, post likes, and company-wide Perk announcements.
- [x] **Social Interactions**: Added a global 'Like' system for News Feed posts with real-time feedback.
- [x] **Network Features**: Implemented an employee profile viewing modal with "Connect" action.
- [x] **Global Search**: Built a real-time, categorized search engine for colleagues, posts, and marketplace items.
- [x] **User Profile Management**: Built a dedicated profile editing section supporting deep attributes (skills, interests, location) and a full-page connections viewer.
- [x] **Departments System**: Implemented a full department management system with join requests, hierarchical approvals (Head/Member), and an Admin Panel tab for creating, editing, and transferring users across departments.
- [x] **Navigation Customization**: Rebuilt the sidebar UI mapping identical to the reference, pulling feature flags from `platform_features`. Added an admin interface to dynamically toggle UI elements on and off.
- [x] **News Feed Interactions**: Implemented functional **Comment**, **Share**, and **Save** (bookmarking) buttons. Added real-time comment expansion, share counters, and a "Saved Posts" filter for easy retrieval of bookmarked content.
- [x] **Advanced Sharing System**: Enhanced the share feature with an in-app modal, idempotent share counting (no double-counting), and a polished nested post UI that visually distinguishes shared content from original posts.
- [x] **Project Review & Evaluation**: Conduct a thorough audit of the project directory, identify potential bugs, architecture flaws, performance issues, security gaps, and prepare a comprehensive production-readiness guide.
- [x] **Phase 1: Security & Stability**: Add atomic RPC purchase functionality and optimize middleware.
- [x] **Phase 1.5: Social Feed Review**: Conduct a comprehensive functional review of the social feed, including likes, comments, shares, image upload, and save post utilities, and documented identified issues.
- [ ] **Phase 2: Refactoring**: Break down `src/app/page.tsx` into modular components and add strict typing.
- [ ] **Phase 3: UX Polish**: Implement Supabase Realtime subscriptions and loading states.

## Evaluation & Optimization Specifics
- **Goal**: Refactor the codebase, secure transactions, and optimize data fetching.
- **Dependencies**: Supabase Database access, Next.js build system.
- **Fallback Plan**: If SQL execution fails via MCP, provide the SQL script as an artifact. If component refactoring breaks compilation, revert changes and refactor in smaller increments.
- **Error-Handling Rules**: Test builds iteratively. Do not proceed to Phase 3 if Phase 2 fails.
- **Validation Criteria**:
  - `purchase_perk` RPC is present in Supabase.
  - Middleware no longer queries `profiles` directly.
  - `src/app/page.tsx` is broken down and components compile.

## Error Recovery Log
- **Issue**: 500 Internal Server Error during signup.
- **Classification**: Database Trigger Constraint Violation.
- **Recovery**: Refined the `handle_new_user` function to handle case-sensitive enum casting for roles and added defensive NULL checks.
- **Result**: Successfully confirmed a test user and verified profile creation.
- **Issue**: News Feed: `null value in column "content" violates not-null constraint` during sharing.
- **Classification**: Database Schema Constraint / Missing Fallback.
- **Recovery**: Ran migration to make `content` column nullable and added empty string fallback in the frontend `insert` call.
- **Result**: [x] **Resolved**: Sharing logic is now robust.

## Final Validation Criteria
- [x] Authentication page redirects to Dashboard upon success.
- [x] Balance widget reflects accurate coin count from the database.
- [x] Perks section allows unlocking content with balance deduction.
- [x] Newsfeed posts are persisted and loaded on refresh.
- [x] Global search provides real-time, categorized results across multiple tables.
- [x] Notification dropdown correctly displays and clears unread alerts in real-time.
- [x] My Profile section successfully saves and reads user attributes to the database.
- [x] Departments view shows configurable department cards; users can join/leave and heads can approve/remove.
- [x] Admin panel can create departments, assign heads, and transfer users.
- [x] Comprehensive Project Review & Evaluation report is generated and delivered.
- [ ] Production optimization tasks completed successfully.

---
**Project Status**: Implementing Production Optimizations
**Test User**: `test.townhall@gmail.com` / `password123`
