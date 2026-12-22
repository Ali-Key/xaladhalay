# Xaladhalay Institute of Peace Studies and Reconciliation

Integrated public institutional website and role-based Administration CMS built with React, Vite, TypeScript, Tailwind CSS, React Router, Recharts, and Zod.

## Architecture Overview

1. **Public Institutional Website (`/`)**
   - Full multi-page navigation with desktop dropdowns and accessible mobile drawer:
     - Home (`/`), About Us (`/about`, `/about/history`, `/about/mission-vision`, `/about/values`, `/about/leadership`)
     - Our Work (`/our-work`, `/our-work/:slug` for all 6 pillars)
     - Research (`/research`, `/research/ongoing`, `/research/completed`, `/research/:slug`)
     - Publications (`/publications`, category routes, `/publications/:slug`)
     - Programs (`/programs`, `/programs/:slug`), News (`/news`, `/news/:slug`), Events (`/events`, `/events/:slug`)
     - Gallery (`/gallery`), Team (`/team`, `/team/:slug`), Search (`/search`), FAQ (`/faq`), Contact & Partnership Inquiries (`/contact`), Legal (`/privacy-policy`, `/terms`)
   - Displays **only published records** managed through the Administration CMS.

2. **Administration Portal (`/admin`)**
   - First-run **Super Admin** initialization at `/admin/login` (public self-registration is disabled once claimed).
   - Passwords hashed client-side using Web Crypto PBKDF2-SHA256 with unique random salts.
   - Live dashboard reporting (KPI cards & Recharts breakdowns derived strictly from actual stored records).
   - Full CMS modules: Website Pages, Research Projects, Publications (with file attachment & MIME/size validation), Programs, News & Articles, Events, Gallery, Team Members, Contact Messages, Partnership Inquiries, Media Library, User Management (Super Admin), Site Settings (Super Admin), and Audit Logs (Super Admin).
   - Role permissions enforced in `PlatformContext`:
     - **Super Admin**: Full access including users, site settings, audit logs, publishing, and deletion.
     - **Editor**: Manage content, publish records, delete records, and manage messages/inquiries.
     - **Contributor**: Create and edit drafts; publishing requires Editor or Super Admin review.

## Database & Supabase Migration

The running preview operates with a reactive `localStorage`-backed repository (`xaladhalay_enterprise_db_v2`) so every public page and admin module works immediately end-to-end without requiring external credentials.

A production-ready PostgreSQL/Supabase migration covering all 17 tables (`profiles`, `user_roles`, `pages`, `research_categories`, `research_projects`, `publication_categories`, `publications`, `programs`, `news_articles`, `events`, `gallery_items`, `media_assets`, `team_members`, `contact_messages`, `partnership_inquiries`, `site_settings`, `audit_logs`), foreign keys, unique slugs, indexes, and Row Level Security policies is included at:

```
supabase/migrations/001_initial_schema.sql
```

Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` (see `.env.example`) when deploying against a live Supabase project. Never expose a `service_role` key in browser code.

## Scripts

- `npm run dev` — Start development server on port 3000
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm run build` — Production build to `dist/`
