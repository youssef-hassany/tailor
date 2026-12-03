# Tailor

Tailor is a group-based task management and development coordination platform. Work enters a
group's workspace from three sources — AI-generated proposals (Gemini), manual creation, and GitHub
issue imports — and becomes one unified task. Tailor recommends suitable assignees, and GitHub
webhooks keep task status in sync with development activity.

> **Status:** early development. Authentication and the landing page are implemented; the task,
> group, AI, and GitHub features are planned. See [docs/PRODUCT.md](docs/PRODUCT.md) for the
> feature status.

## Documentation

| Document | Contents |
|---|---|
| [docs/PRODUCT.md](docs/PRODUCT.md) | What Tailor is, roles, feature status, open product decisions |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Current implementation, intended architecture, database model, business rules, gaps |
| [docs/WORKFLOWS.md](docs/WORKFLOWS.md) | Auth, task, AI, GitHub import, and webhook workflows |
| [docs/tailor_updated_architecture_diagrams.pdf](docs/tailor_updated_architecture_diagrams.pdf) | Architecture diagrams (source of truth for the intended design) |
| [CLAUDE.md](CLAUDE.md) | Engineering instructions for contributors and coding agents |

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui, PostgreSQL (`pg`).

## Getting started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a `.env` file with:

   ```
   DATABASE_URL=
   APP_URL=http://localhost:3000
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   GITHUB_CLIENT_ID=
   GITHUB_CLIENT_SECRET=
   GEMINI_API_KEY=
   ```

3. Apply the database migrations in order (there is no migration runner yet):

   ```bash
   psql "$DATABASE_URL" -f db/migrations/001_create_users_table.sql
   psql "$DATABASE_URL" -f db/migrations/002_auth.sql
   ```

4. Start the dev server and open http://localhost:3000:

   ```bash
   npm run dev
   ```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type-check |

No test runner is configured yet.
