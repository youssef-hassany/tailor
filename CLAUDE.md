# Tailor — Engineering Instructions

@AGENTS.md

Tailor is a group-based task platform: manual, AI-generated, and GitHub-imported tasks share one
`Task` model, with AI assignee recommendations and webhook-driven GitHub status sync.

- **Intended architecture (source of truth):** `docs/tailor_updated_architecture_diagrams.pdf`
  (database model + system workflow).
- Product and feature status: `docs/PRODUCT.md`
- Architecture (current vs. intended, schema, open decisions): `docs/ARCHITECTURE.md`
- Flows (auth, tasks, AI, GitHub import, webhooks): `docs/WORKFLOWS.md`

**Current state:** only the landing page and authentication exist. Everything else in the docs is
planned. Never assume a planned entity, table, or module exists; check the code.

## Commands

```bash
npm run dev            # dev server
npm run build          # production build (also catches cacheComponents / Suspense errors)
npm run lint           # eslint
npx tsc --noEmit       # type-check
psql "$DATABASE_URL" -f db/migrations/NNN_name.sql   # apply a migration (no runner yet)
```

No test runner is configured yet.

## Stack

Next.js 16 App Router (`cacheComponents` on; `proxy.ts`, not middleware), React 19, TypeScript
strict, Tailwind v4, shadcn on `@base-ui/react`, PostgreSQL via raw `pg` (`lib/db.ts`). No ORM.

## Rules

- **Read the Next 16 docs in `node_modules/next/dist/docs/` before using a Next API.** Runtime data
  (`cookies()`, DB queries) needs a `<Suspense>` boundary or `"use cache"`.
- **Database:** parameterized SQL only (`$1`, `$2` …). Schema changes go in a new numbered file in
  `db/migrations/`; never edit an applied migration. Use `TIMESTAMPTZ` and multi-statement writes in
  a transaction.
- **Auth:** use `getCurrentUser()` from `lib/session.ts` on the server. `proxy.ts` only checks that
  the cookie exists; it is not an authorization check.
- **Group scoping:** every group-scoped read or write must check the caller's membership and role.
  An assignee must belong to the task's group. Roles live on memberships, never on `users`.
- **One task model:** all sources write to `Task`; GitHub data stays in its own tables and link
  tables.
- **AI is advisory:** the provider is Gemini. Validate its output against a schema; never create or
  assign tasks without admin approval.
- **GitHub:** one integration per group, one group per repository. Verify webhook signatures,
  deduplicate on delivery ID, make imports and jobs idempotent, respect per-link `syncEnabled`, let
  manual overrides win, keep tokens server-side.
- **Don't decide open questions** listed in `docs/ARCHITECTURE.md` Part C (ORM, GitHub App setup, job
  queue, task identifier, status names, etc.). Ask the user.
- Keep the docs in sync: when a planned item ships, move it to "Implemented" in the docs.
- Path alias: `@/*` → repo root. UI primitives go in `components/ui/` (shadcn).
