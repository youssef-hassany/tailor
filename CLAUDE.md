# Tailor — Engineering Instructions

@AGENTS.md

Tailor is a group-based task platform: manual, AI-generated, and GitHub-imported tasks share one
`Task` model, with AI assignee recommendations and webhook-driven GitHub status sync.

- **Intended architecture (source of truth):** `docs/tailor_updated_architecture_diagrams.pdf`
  (database model + system workflow).
- Product and feature status: `docs/PRODUCT.md`
- Architecture (current vs. intended, schema, open decisions): `docs/ARCHITECTURE.md`
- Flows (auth, tasks, AI, GitHub import, webhooks): `docs/WORKFLOWS.md`

**Current state:** the landing page, authentication, user profiles, groups (memberships,
invites, roles), member skills, and manual tasks (Kanban board) exist. Everything else in the docs is
planned. Never assume a planned entity, table, or module exists; check the code.

## Commands

```bash
npm run dev                          # dev server
npm run build                        # production build (also catches cacheComponents / Suspense errors)
npm run lint                         # eslint
npm run typecheck                    # tsc --noEmit
npm test                             # vitest run (npm run test:watch to watch)
npm run db:generate -- --name <x>    # schema change in db/schema/ -> new migration
npm run db:migrate                   # apply migrations to DATABASE_URL
```

Before calling work done: `npm run lint && npm run typecheck && npm test && npm run build`.

## Stack

Next.js 16 App Router (`cacheComponents` on; `proxy.ts`, not middleware), React 19, TypeScript
strict, Tailwind v4, shadcn on `@base-ui/react`, PostgreSQL via Drizzle ORM (`db` in `lib/db.ts`,
schema in `db/schema/`), Zod, Vitest.

## Rules

- **Read the Next 16 docs in `node_modules/next/dist/docs/` before using a Next API.** Runtime data
  (`cookies()`, DB queries) needs a `<Suspense>` boundary or `"use cache"`.
- **Database:** new code uses Drizzle (`db`), not raw SQL. Change `db/schema/` and generate a
  migration; never hand-edit or reorder an applied migration. Snake_case columns, `timestamptz`,
  multi-statement writes in `db.transaction`. Raw `pool` is only for the legacy auth queries.
- **Auth:** call `requireUser()` from `lib/authz.ts` in server components and actions. `proxy.ts` only
  checks that the cookie exists; it is not an authorization check.
- **Validation:** validate all external input (forms, API bodies, Gemini output) with Zod.
- **Uploads:** files go to Cloudflare R2 through `lib/storage.ts` (server-only). Never trust the
  browser's compression: re-process images on the server (`lib/avatar.ts`), never accept SVG, and
  give every upload a new key. Delete only objects whose key belongs to the acting user.
- **Tests:** put `*.test.ts` next to the code; cover business rules (permissions, status transitions,
  idempotency) in pure functions where possible. Tests that need Postgres are named `*.db.test.ts`,
  skip unless `TEST_DATABASE_URL` is set, and only touch rows they create. Never point
  `TEST_DATABASE_URL` at a real database.
- **Group scoping:** every group-scoped read or write must check the caller's membership and role.
  An assignee must belong to the task's group. Roles live on memberships, never on `users`.
- **One task model:** all sources write to `Task`; GitHub data stays in its own tables and link
  tables.
- **AI is advisory:** the provider is Gemini. Validate its output against a schema; never create or
  assign tasks without admin approval.
- **GitHub:** one integration per group, one group per repository. Verify webhook signatures,
  deduplicate on delivery ID, make imports and jobs idempotent, respect per-link `syncEnabled`, let
  manual overrides win, keep tokens server-side.
- **Don't decide open questions** listed in `docs/ARCHITECTURE.md` Part C (GitHub App setup, job
  queue, hosting, etc.). Settled decisions D1–D5 are in Part B. Ask the user.
- Keep the docs in sync: when a planned item ships, move it to "Implemented" in the docs.
- Path alias: `@/*` → repo root. UI primitives go in `components/ui/` (shadcn).
