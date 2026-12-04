# Tailor — Architecture

This document has three parts that must stay separate:

- **Part A — Current implementation:** what exists in the code today.
- **Part B — Intended architecture:** the target design from
  [`tailor_updated_architecture_diagrams.pdf`](./tailor_updated_architecture_diagrams.pdf).
  Nothing in Part B is implemented unless Part A says so.
- **Part C — Gaps and open decisions:** where A and B differ, and what is still undecided.

Related: [PRODUCT.md](./PRODUCT.md) · [WORKFLOWS.md](./WORKFLOWS.md)

---

## Part A — Current implementation

### Technology stack

| Concern | Choice |
|---|---|
| Framework | **Next.js 16.5** (App Router, Turbopack). Breaking changes vs. older Next — see `AGENTS.md` and `node_modules/next/dist/docs/`. |
| Rendering config | `cacheComponents: true`, `partialPrefetching: true` (`next.config.ts`) |
| UI | React 19.3, TypeScript (strict), Tailwind CSS v4, shadcn (`base-nova` style) on `@base-ui/react`, `lucide-react` icons |
| Database | PostgreSQL |
| DB access | **Drizzle ORM** (`drizzle-orm/node-postgres`) over one `pg` `Pool` (max 10). Schema in `db/schema/`. The existing auth queries still use raw SQL through `pool`. |
| Migrations | **drizzle-kit**: generated SQL in `db/migrations/`, tracked in `drizzle.__drizzle_migrations`. |
| Auth | Hand-rolled: scrypt passwords, DB-backed sessions, OAuth 2.0 (Google, GitHub OAuth App) |
| Validation | **Zod** installed (first use in Phase 1). Auth forms still use hand-written checks. |
| Tests | **Vitest** (node environment), `*.test.ts` next to the code. |
| File storage | **Cloudflare R2** via `@aws-sdk/client-s3` (`lib/storage.ts`); public objects served from `R2_PUBLIC_URL`. |
| Image processing | **sharp** on the server (`lib/avatar.ts`); canvas downscaling in the browser (`lib/image-client.ts`). |
| Background jobs | **None.** |
| AI | **None in code.** The target provider is **Gemini**; `GEMINI_API_KEY` is set but unused. |

### Directory structure

```
app/
  layout.tsx                 Root layout: fonts (Inter, Outfit, Geist), globals.css
  page.tsx                   Landing page
  globals.css                Tailwind v4 theme tokens
  (auth)/
    actions.ts               Server actions: signup, login, logout
    layout.tsx               Centered auth layout with logo
    login/page.tsx, signup/page.tsx
  (app)/
    layout.tsx               App shell: header with logo + user menu (in its own <Suspense>)
    loading.tsx              Suspense boundary for every authenticated page
    dashboard/page.tsx       Your groups (cards with role, visibility, member count)
    settings/profile/        Profile settings page + updateProfile server action
    groups/actions.ts        Server actions for groups, members, invites (thin; call lib/groups/service)
    groups/skill-actions.ts  Server actions for member skills (call lib/skills/service)
    groups/task-actions.ts   Server actions for tasks (call lib/tasks/service)
    groups/new/, browse/     Create a group; browse and join public groups
    groups/[groupId]/        layout (header + tabs), overview, tasks (board), members (+ invites),
                             settings (+ delete)
    invite/[token]/          Invite landing page with a Join button
  not-found.tsx              404 page (also for groups you aren't a member of)
  api/auth/[provider]/
    route.ts                 GET → start OAuth (google | github); keeps ?next= in a cookie
    callback/route.ts        GET → finish OAuth, create session
  api/session/expired/route.ts  GET → delete a stale session cookie, go to /login
components/
  app/                       user-avatar (image or initials), user-menu, profile-form, confirm-action
  auth/                      login-form, signup-form, oauth-buttons, auth-form-with-next (?next=)
  groups/                    group-form, group-badges, group-tabs, member-controls, invite-panel, join forms
  skills/                    skill-chips, skills-editor (dialog: add, change level, remove)
  tasks/                     task-board (Kanban, @dnd-kit drag and drop), task-card, task-form,
                             task-details-dialog, task-badges
  landing/                   navbar, mobile-nav, hero, hero-preview (static mock data), logo, ai-highlight
  ui/                        shadcn primitives: button, input, label, sheet, alert-dialog, badge, dialog
lib/
  db.ts                      Shared pg Pool (`pool`) + Drizzle client (`db`)
  authz.ts                   requireUser(), requireMembership(); re-exports GROUP_ROLES, hasRole()
  groups/                    rules (pure permissions), schemas (Zod), service (transactional writes),
                             queries (reads), invites (token helpers)
  skills/                    rules (who edits, levels, limits), schemas, service, queries
  tasks/                     rules (permissions, status moves), schemas, service, queries (board)
  safe-next.ts               safeNext(): only same-site paths for ?next= redirects
  action-state.ts, format.ts Form action state type; relativeTime()
  session.ts                 createSession, deleteSession, getCurrentUser
  oauth.ts                   Provider config, code exchange, profile fetch, account linking
  password.ts                hashPassword / verifyPassword (scrypt)
  profile.ts                 Profile validation (Zod), provider-profile mapping, displayName, initials
  avatar.ts                  Avatar validation + sharp processing (512×512 WebP, metadata stripped), keys
  image-client.ts            Browser-side downscaling before upload
  storage.ts                 Cloudflare R2 client: putObject, deleteObject, publicUrl, keyFromPublicUrl
  upload-limits.ts           MAX_UPLOAD_BYTES (4 MB), shared by browser and server
  site-config.ts             Marketing copy and nav links
  utils.ts                   cn() helper
db/schema/                   Drizzle table definitions (auth.ts, groups.ts, skills.ts, tasks.ts; index.ts re-exports)
db/migrations/               drizzle-kit migrations + meta/ snapshots
drizzle.config.ts            drizzle-kit config (loads .env like Next.js)
vitest.config.mts            Vitest config
docs/                        Product, architecture, workflow docs + architecture diagrams PDF
proxy.ts                     Next 16 "proxy" (formerly middleware): routing by sign-in state
```

### Module responsibilities (current)

| Module | Responsibility |
|---|---|
| `lib/db.ts` | One shared connection pool. `db` (Drizzle, typed with `db/schema`) for new code; `pool` for the legacy raw-SQL auth queries. |
| `lib/authz.ts` | `requireUser()` (current user; otherwise redirect to `/login`, or to `/api/session/expired` when a stale cookie is present). `requireMembership(groupId, minRole)`: the user and their group if they are an active member with at least `minRole`, otherwise `notFound()`, so private groups can't be told apart from missing ones. For pages; writes are re-checked in the service. |
| `lib/groups/rules.ts` | Pure rules, unit-tested: role order `USER < ADMIN < OWNER` (`hasRole`), who may manage, delete, change roles, remove, leave; the last-owner rule (D8). |
| `lib/groups/service.ts` | Every group write, each in a transaction that checks the actor's active membership. Membership changes lock the group row (`SELECT … FOR UPDATE`) so concurrent requests can't leave a group without an owner. Throws `GroupError` with a user-safe message; non-members get `NOT_FOUND`. |
| `lib/groups/queries.ts` | Page reads: my groups, a group for a member (`cache`d per request), members, active invites, public groups, invite lookup. |
| `lib/skills/service.ts` | Member skill writes in transactions: checks the actor (the member or an OWNER, D22), finds or creates the catalog skill ignoring case, adds or updates the level, and enforces the 30-skill limit while holding a lock on the membership row. |
| `lib/tasks/rules.ts` | Pure task rules, unit-tested: who creates (D9), edits and deletes (D30), assigns or takes (D28) and moves (D29) a task; the status after (un)assigning; `startedAt`/`completedAt` bookkeeping. The board uses the same rules to decide which cards can be dragged. |
| `lib/tasks/service.ts` | Every task write in a transaction: checks the actor's membership, locks the task row, applies the rules. Creating locks the group row and takes the next `last_task_number`; assigning locks it too, so an assignee can't leave halfway. Tasks are addressed by `(groupId, taskId)`. |
| `components/tasks/task-board.tsx` | The Kanban board: `@dnd-kit/core` (mouse, touch press-and-hold, keyboard), drops follow the pointer, `useOptimistic` moves that snap back on refusal, `?task=` for the open card. |
| `lib/safe-next.ts` | `safeNext()`: the `?next=` destination after sign-in, limited to paths on this site (no `//host`, `/\\host`, schemes or control characters); else `/dashboard`. |
| `db/schema/` | Source of truth for table definitions; `npm run db:generate` turns changes into migrations. |
| `lib/password.ts` | scrypt (N=2¹⁷, r=8, p=1, 64-byte key, 16-byte salt), stored as `salt:hash` hex; constant-time compare. |
| `lib/session.ts` | Issues a random 32-byte token; stores only its SHA-256 in `sessions`; httpOnly, `SameSite=Lax` cookie `session`, 30-day expiry. `getCurrentUser()` is wrapped in React `cache()` (one query per request). |
| `lib/oauth.ts` | Builds authorize URLs, exchanges codes, fetches profiles, and `findOrCreateOAuthUser` (transactional account linking). |
| `app/(auth)/actions.ts` | Sign-up validation and insert, login with timing equalization, logout. |
| `lib/profile.ts` | `profileSchema` (nickname ≤ 50 chars; blank becomes `null`), `profileFromProvider` (maps the Google/GitHub name and picture URL, dropping invalid values such as non-`https` URLs), `displayName` (nickname, else username), `initials`. |
| `lib/avatar.ts` | The trust boundary for uploads: rejects empty files and files over 4 MB before decoding, accepts only JPEG/PNG/WebP/GIF/AVIF/HEIF (never SVG), caps input at ~40 MP, applies EXIF orientation, crops to 512×512, re-encodes as WebP (quality 80), which drops all metadata. `avatarKey` = `avatars/{userId}/{uuid}.webp`. |
| `lib/image-client.ts` | Browser-only optimization: downscales to ≤ 1024 px and re-encodes as WebP (JPEG fallback) before upload; converts formats the browser can decode but the server can't (e.g. HEIC on Safari). Not trusted. |
| `lib/storage.ts` | R2 over the S3 API (lazy client, `region: "auto"`). Objects are written with `Cache-Control: public, max-age=31536000, immutable`, safe because every upload gets a new key. Server-only: credentials never reach the browser. |
| `app/(app)/settings/profile/actions.ts` | `updateProfile`: `requireUser`, Zod validation, then (if a file was sent) process and upload the new avatar **before** saving, so a failure changes nothing; update `users` via Drizzle (deleting the new object if that fails); delete the previous avatar only if it was our own upload for this user; `refresh()`. |
| `components/app/user-avatar.tsx` | Avatar with initials fallback (also when the image fails to load). Uses `next/image` with `unoptimized` and `referrerPolicy="no-referrer"`: the browser loads R2 and provider pictures directly; the Next.js server never fetches image URLs. |
| `app/api/auth/[provider]/*` | OAuth start (sets `oauth_state` and, when given, `oauth_next` cookies, 10 min) and callback (verifies state, redirects to `safeNext(oauth_next)`). |
| `proxy.ts` | Routing by sign-in state: `/` → `/dashboard` when a `session` cookie exists (otherwise the landing page); `/dashboard/*`, `/settings/*`, `/groups/*`, `/invite/*` → `/login?next=<page>` when it doesn't. Presence check only; real validation happens in `getCurrentUser()`. |
| `components/landing/*` | Marketing UI. `hero-preview.tsx` is a static mock, not real data. |

### Current database schema

Defined in `db/schema/` and created by `db/migrations/`. `0000_baseline` reproduces the
original hand-written schema and is idempotent, so it can be recorded on a database that already
has these tables. `0001_users_timestamptz` converts the `users` timestamps, `0002_user_profile`
adds the profile, `0003_groups` adds groups, memberships and invites, and `0004_drop_group_key`
removes the dropped group key (D14). `0005_skills` adds the skill catalog and member skills;
`0006_seed_skills` seeds the catalog. `0007_tasks` adds tasks and `groups.last_task_number`;
`0008_task_membership_fks` points the task's creator and assignee at memberships of its group.

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : has
    USERS ||--o{ OAUTH_ACCOUNTS : links
    USERS ||--o{ GROUP_MEMBERSHIPS : has
    GROUPS ||--o{ GROUP_MEMBERSHIPS : has
    GROUPS ||--o{ GROUP_INVITES : has
    GROUP_MEMBERSHIPS ||--o{ GROUP_MEMBER_SKILLS : has
    SKILLS ||--o{ GROUP_MEMBER_SKILLS : "used in"
    USERS {
        uuid id PK
        varchar username UK "3-50 chars"
        varchar email UK "lower-cased, max 100"
        varchar password_hash "nullable (OAuth-only users)"
        boolean email_verified
        varchar nickname "nullable, max 50"
        text profile_image "nullable: R2 public URL (upload) or provider picture URL"
        timestamptz created_at
        timestamptz updated_at "set on update by Drizzle"
    }
    SESSIONS {
        text id PK "sha256(cookie token)"
        uuid user_id FK "ON DELETE CASCADE"
        timestamptz expires_at
        timestamptz created_at
    }
    OAUTH_ACCOUNTS {
        text provider PK "google | github"
        text provider_user_id PK
        uuid user_id FK "ON DELETE CASCADE"
        timestamptz created_at
    }
    GROUPS {
        uuid id PK
        varchar name "1-100 chars, not blank"
        text description "nullable"
        boolean is_private "default true (D7)"
        boolean members_can_create_tasks "default false (D9)"
        integer last_task_number "default 0; last #number handed out (D2)"
        timestamptz created_at
        timestamptz updated_at
    }
    GROUP_MEMBERSHIPS {
        uuid user_id PK, FK "ON DELETE CASCADE"
        uuid group_id PK, FK "ON DELETE CASCADE"
        enum role "group_role: USER | ADMIN | OWNER"
        smallint qualification_score "nullable, 0-100"
        timestamptz joined_at
        timestamptz left_at "nullable; active = NULL (D13)"
    }
    GROUP_INVITES {
        uuid id PK
        uuid group_id FK "ON DELETE CASCADE"
        text token_hash UK "sha256 of the link token (D16)"
        uuid created_by FK "nullable, ON DELETE SET NULL"
        timestamptz expires_at "created + 7 days"
        timestamptz revoked_at "nullable"
        timestamptz created_at
    }
    SKILLS {
        uuid id PK
        varchar name UK "max 40; unique on lower(name)"
        timestamptz created_at
    }
    GROUP_MEMBER_SKILLS {
        uuid user_id PK, FK "with group_id -> membership, CASCADE"
        uuid group_id PK, FK
        uuid skill_id PK, FK "ON DELETE CASCADE"
        smallint level "1-5"
        timestamptz created_at
        timestamptz updated_at
    }
    TASKS {
        uuid id PK
        uuid group_id FK "ON DELETE CASCADE"
        integer number "UNIQUE (group_id, number); never reused"
        varchar title "1-200 chars, not blank"
        text description "nullable"
        enum status "task_status: TODO ... DONE, CANCELLED (D12)"
        enum priority "task_priority: LOW | MEDIUM | HIGH | URGENT"
        smallint difficulty "nullable, 1-5"
        numeric estimated_hours "nullable, (0, 10000], 1 decimal"
        date deadline "nullable, a calendar day"
        enum source "task_source: MANUAL | AI | GITHUB"
        uuid created_by "nullable; with group_id -> membership"
        uuid assigned_to "nullable; with group_id -> membership"
        boolean needs_attention "default false (D4)"
        timestamptz started_at "first move to IN_PROGRESS"
        timestamptz completed_at "entering DONE; cleared on reopen"
        timestamptz created_at
        timestamptz updated_at
    }
```

### Authentication and authorization rules (current)

- Passwords: 8–128 chars. Usernames: `^[a-zA-Z0-9_-]{3,50}$`. Emails are lower-cased.
- Login returns one generic error for unknown email and wrong password, and hashes anyway on unknown
  email to equalize timing.
- OAuth linking:
  1. An existing `(provider, provider_user_id)` link wins.
  2. Otherwise the provider's email must be **verified** by the provider, or login fails.
  3. If a local user with that email exists but is **unverified**, their `password_hash` is cleared
     and the account is marked verified (prevents pre-registration takeover).
  4. Otherwise a new user is created with username `<sanitized>-<6 hex>`.
  5. Profile: a new user gets the provider's name as `nickname` and picture as `profile_image`. When
     a provider is linked to an existing user, only empty profile fields are filled. Later sign-ins
     never change the profile.
- No OAuth access tokens are stored.
- **Authorization:** pages call `requireUser()` or `requireMembership(groupId, minRole)`; every
  group write goes through `lib/groups/service.ts`, which re-checks the actor's active membership
  and role (rules in `lib/groups/rules.ts`). Non-members get "not found".
- **Group rules (D6–D8, D13, D16–D20):** ADMIN/OWNER manage settings, invites, scores and members;
  an ADMIN can switch members between USER and ADMIN and remove USERs/ADMINs, but can't create or
  touch OWNERs; an OWNER can do anything; a group never has zero owners; only OWNERs delete a group
  (typing its name). Leaving or removal sets `left_at`; rejoining reactivates the membership as USER.
- **Member skills (D22):** the member themself and OWNERs edit them; every member can see them.
- **Tasks (D9, D27–D30):** every member sees the group's tasks. ADMIN/OWNER create, edit, assign,
  move and delete any task; a USER creates tasks when `membersCanCreateTasks` is on, edits tasks they
  created, takes an unassigned task or gives back their own, and moves tasks assigned to them.
- **Sign-in redirects:** `?next=` is honored only for same-site paths (`safeNext`).

### Environment variables

| Name | Used by |
|---|---|
| `DATABASE_URL` | `lib/db.ts` |
| `APP_URL` | OAuth redirect URIs and callback redirects |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub **OAuth App** (login only) |
| `GEMINI_API_KEY` | Planned AI service (Gemini). Not used by code yet. |
| `R2_ACCOUNT_ID`, `R2_ENDPOINT`, `R2_BUCKET_NAME` | Cloudflare R2 bucket (`lib/storage.ts`). `R2_ACCOUNT_ID` is informational; the endpoint already contains it. |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | R2 API token (server-only) |
| `R2_PUBLIC_URL` | Public base URL of the bucket; avatar URLs are built from it |

### Development commands

| Task | Command |
|---|---|
| Install | `npm install` |
| Dev server | `npm run dev` |
| Production build | `npm run build` |
| Start built app | `npm run start` |
| Lint | `npm run lint` |
| Type-check | `npm run typecheck` |
| Tests | `npm test` (watch: `npm run test:watch`) |
| Create a migration | Edit `db/schema/`, then `npm run db:generate -- --name <change>` |
| Apply migrations | `npm run db:migrate` (uses `DATABASE_URL`) |
| Browse the DB | `npm run db:studio` |

---

## Part B — Intended architecture

> **Source of truth:** `docs/tailor_updated_architecture_diagrams.pdf` (page 1: database model,
> page 2: system workflow). Nothing in Part B is
> implemented unless Part A says so.

### System workflow

```mermaid
flowchart TD
    OWNER[Group owner / admin<br/>chooses how work enters Tailor]
    OWNER -->|describe goal| AI[1. AI task generation<br/>Gemini returns structured proposals<br/>admin reviews / edits / approves]
    OWNER -->|create manually| MAN[2. Manual task creation<br/>admin or permitted member<br/>title, description, priority, deadline]
    OWNER -->|connect GitHub| GH[3. GitHub issue import<br/>install Tailor GitHub App<br/>select repos + issues, normalize]
    AI -->|create approved tasks| TASK[Unified Tailor Task<br/>source = AI / MANUAL / GITHUB<br/>optional links to issues and PRs]
    MAN -->|create task| TASK
    GH -->|create + link task| TASK
    TASK -->|task details| ENGINE[AI assignment engine<br/>skills + levels, difficulty + experience,<br/>workload + availability, work history<br/>returns ranked recommendations]
    ENGINE -->|review recommendations| APPROVE[Admin approval<br/>confirms or changes assignee]
    APPROVE -->|assign task| TASK
    GH -->|ongoing activity| DEV[GitHub development activity<br/>branch / commit / PR<br/>GitHub sends signed webhook]
    DEV -->|webhook event| HOOK[Webhook processing<br/>verify signature + deduplicate<br/>persist event, enqueue job<br/>resolve task via its link<br/>apply status rules, keep audit trail]
    HOOK -->|update linked task| TASK
```

### Logical modules

These are **module boundaries inside one application**, not microservices.

| Module | Responsibility |
|---|---|
| Group/team service | Groups (incl. privacy), memberships, roles, qualification scores, member skills |
| Task service | Create and manage tasks, assignments, statuses, lifecycle timestamps |
| AI service (Gemini) | Generate structured task proposals from a goal; rank and explain assignee recommendations |
| GitHub integration service | GitHub App installation per group, connected repositories, issue import, task ↔ issue / PR links |
| Webhook handler | Verify signature, deduplicate on delivery ID, persist `WebhookEvent`, enqueue job |
| Background workers | Resolve linked tasks, apply status rules, record audit trail, update sync state |
| Database | Core domain data plus mappings to external GitHub resources |

### Database model

Transcribed from PDF page 1. Relationship lines marked *(interpreted)* are partly hidden behind other
boxes in the diagram.

```mermaid
erDiagram
    USER ||--o{ GROUP_MEMBERSHIP : "1:many"
    GROUP ||--o{ GROUP_MEMBERSHIP : "1:many"
    GROUP ||--o{ TASK : "owns (interpreted)"
    GROUP ||--o| GITHUB_INTEGRATION : "connects (interpreted)"
    GROUP_MEMBERSHIP ||--o{ GROUP_MEMBER_SKILL : "1:many"
    SKILL ||--o{ GROUP_MEMBER_SKILL : "1:many"
    GROUP_MEMBERSHIP ||--o{ TASK : "creator"
    GROUP_MEMBERSHIP |o--o{ TASK : "assignee"
    GITHUB_INTEGRATION ||--o{ CONNECTED_REPOSITORY : "1:many"
    GITHUB_INTEGRATION ||--o{ WEBHOOK_EVENT : "1:many"
    CONNECTED_REPOSITORY ||--o{ EXTERNAL_ISSUE : "1:many"
    CONNECTED_REPOSITORY ||--o{ EXTERNAL_PULL_REQUEST : "1:many"
    TASK ||--o{ TASK_ISSUE_LINK : "many:many"
    EXTERNAL_ISSUE ||--o{ TASK_ISSUE_LINK : "many:many"
    TASK ||--o{ TASK_PULL_REQUEST_LINK : "many:many"
    EXTERNAL_PULL_REQUEST ||--o{ TASK_PULL_REQUEST_LINK : "many:many"
    TASK ||--o{ TASK_SKILL : "requires (decision D3)"
    SKILL ||--o{ TASK_SKILL : "1:many (decision D3)"

    USER {
        id id PK
        string username UK
        string nickname
        string profileImage
        timestamp createdAt
        timestamp updatedAt
    }
    GROUP {
        id id PK
        string name
        string description
        boolean isPrivate
        timestamp createdAt
        timestamp updatedAt
    }
    GROUP_MEMBERSHIP {
        id userId PK, FK
        id groupId PK, FK
        enum role "OWNER | ADMIN | USER"
        number qualificationScore "optional"
    }
    SKILL {
        id id PK
        string name UK
    }
    GROUP_MEMBER_SKILL {
        id userId PK, FK
        id groupId PK, FK
        id skillId PK, FK
        number level
    }
    TASK {
        id id PK
        id groupId FK
        int number "decision D2: UNIQUE(groupId, number)"
        string title
        string description
        enum status
        enum priority
        enum difficulty
        number estimatedHours
        timestamp deadline
        id createdByMembership FK
        id assignedToMembership FK
        enum source "MANUAL | AI | GITHUB"
        boolean needsAttention "decision D4"
        timestamp startedAt
        timestamp completedAt
        timestamp createdAt
        timestamp updatedAt
    }
    GITHUB_INTEGRATION {
        id id PK
        id groupId FK, UK
        string installationId
        id connectedByUserId
        timestamp connectedAt
        string status
    }
    CONNECTED_REPOSITORY {
        id id PK
        id integrationId FK
        string githubRepoId UK
        string fullName
        string defaultBranch
        timestamp lastSyncedAt
    }
    EXTERNAL_ISSUE {
        id id PK
        id repositoryId FK
        string githubIssueId "UNIQUE(repositoryId, githubIssueId)"
        number issueNumber
        string title
        string state
        string url
        timestamp updatedAt
    }
    EXTERNAL_PULL_REQUEST {
        id id PK
        id repositoryId FK
        string githubPrId "UNIQUE(repositoryId, githubPrId)"
        number prNumber
        string title
        string state
        string url
        timestamp mergedAt
    }
    TASK_ISSUE_LINK {
        id taskId PK, FK
        id externalIssueId PK, FK
        boolean syncEnabled
    }
    TASK_PULL_REQUEST_LINK {
        id taskId PK, FK
        id pullRequestId PK, FK
        boolean syncEnabled
    }
    TASK_SKILL {
        id taskId PK, FK
        id skillId PK, FK
        number minLevel
    }
    WEBHOOK_EVENT {
        id id PK
        id integrationId FK
        string deliveryId UK
        string eventType
        string action
        timestamp processedAt
        string status
    }
```

Column types above are conceptual; concrete SQL types are chosen in migrations. Fields labeled
"decision Dn" are not in the PDF; they come from the owner decisions recorded below.

### Owner decisions (2026-12-03)

D1–D5 were decided before Phase 0; D6–D15 before Phase 1; D16–D20 before Phase 1 step 2; D21–D25 before step 3; D26 after; D27–D32 before step 4 (suggested defaults accepted in each case, except where marked as the owner's choice or revised).

| # | Decision |
|---|---|
| D1 | **Data layer:** Drizzle ORM (`drizzle-orm/node-postgres`) with `drizzle-kit` for tracked migrations. |
| D2 | **Task identifier (revised 2026-12-03):** `Task.number` is a per-group sequence (`UNIQUE(groupId, number)`), shown as `#123` inside the group. There is no group key prefix (see D14). |
| D3 | **Required skills:** a `TaskSkill` table (`taskId`, `skillId`, `minLevel`). Gemini may suggest skills; a person approves them. *Revised by D32: not used for manual tasks; revisit with the AI phase.* |
| D4 | **Status naming:** the PDF's "Completed" is `DONE`. "Needs attention" is a boolean flag `Task.needsAttention`, not a status. |
| D5 | **User auth fields stay:** `email`, `password_hash`, `email_verified`, `sessions`, and `oauth_accounts` remain; `nickname` and `profileImage` are added. |
| D6 | **Joining a group:** by **invite link** — an expiring token that an `ADMIN`/`OWNER` creates and shares. No email sending. Email invites may come later. |
| D7 | **`isPrivate`:** a private group is invite-only. A public group appears in a "browse groups" list and anyone signed in can join it as `USER`. |
| D8 | **Owners:** a group may have several `OWNER`s but never zero. The last owner cannot leave or be demoted. |
| D9 | **Who creates manual tasks:** `ADMIN` and `OWNER` always; `USER` only when the group's setting `membersCanCreateTasks` is on (default off). This is the PDF's "permitted member". |
| D10 | **Scales:** `priority` is `LOW` / `MEDIUM` / `HIGH` / `URGENT`; `difficulty` is an integer 1–5. |
| D11 | **Scales:** `GroupMemberSkill.level` and `TaskSkill.minLevel` are integers 1–5; `qualificationScore` is an optional integer 0–100 set by admins. |
| D12 | **Statuses:** `TODO`, `ASSIGNED`, `IN_PROGRESS`, `IN_REVIEW`, `TESTING`, `DONE`, plus `CANCELLED`. No `BLOCKED` (the `needsAttention` flag covers it). Assigning a `TODO` task moves it to `ASSIGNED` automatically. |
| D13 | **Leaving a group:** the membership is **deactivated, not deleted**, so tasks keep their creator. Their unfinished tasks are unassigned and return to `TODO` (D29); `DONE` and `CANCELLED` tasks keep them as assignee, as work history. |
| D14 | **No group key (revised 2026-12-03):** the earlier `Group.key` task-ID prefix (e.g. `TKT-123`) was dropped as unnecessary complexity for users. Migration `0004` removes the column. GitHub activity is matched to tasks only through explicit links, not by IDs written in branch names or commits. |
| D15 | **Profile images (revised 2026-12-03):** uploaded files stored in **Cloudflare R2**, compressed in the browser and re-processed on the server into a 512×512 WebP with metadata removed. Users can no longer paste image URLs. The Google/GitHub picture URL is still used as the default at sign-up, and is replaced by the first upload. |
| D16 | **Invite links** last 7 days and can be used by anyone, any number of times, until they expire or an `ADMIN`/`OWNER` revokes them. Only a hash of the token is stored, so a link is shown once, when it is created. |
| D17 | **Deleting a group:** only an `OWNER`, after typing the group's name to confirm. It is a hard delete: memberships, invites, skills and tasks are removed with it. |
| D18 | **Group URLs** use the group's id (`/groups/{id}`), since group names are not unique. |
| D19 | **Creating groups:** any signed-in user, no limit. |
| D20 | **Leaving or removing** a member, and deleting a group, ask for confirmation first. |
| D21 | **Skill catalog:** seeded with 47 common skills; typing a name that isn't there adds it. Names are unique ignoring case ("react" reuses "React"). No approval step. |
| D22 | **Who edits a member's skills (owner's choice):** the member themself and the group's **owners**. Admins and other members can see them but not edit them. |
| D23 | **Skill levels:** 1 Beginner, 2 Basic, 3 Comfortable, 4 Advanced, 5 Expert. |
| D24 | **Limits:** at most 30 skills per member per group; skill names up to 40 characters. |
| D25 | **Leaving keeps skills:** they stay with the inactive membership (hidden) and return if the member rejoins, like the qualification score. |
| D26 | **The only member leaving (owner's choice):** the last owner can't leave (D8), so when they are also the only member, "Leave group" offers to delete the group instead, with the usual name confirmation (D17). The server refuses if someone else has joined in the meantime. |
| D27 | **Creating a task:** only the title is required; priority defaults to `MEDIUM`; description, difficulty (1–5), estimated hours, deadline (a calendar date) and assignee are optional. |
| D28 | **Assigning:** `ADMIN`/`OWNER` assign any active member, or unassign. A `USER` can take an unassigned, unfinished task for themself, or give back a task assigned to them. |
| D29 | **Status moves:** the assignee, `ADMIN` and `OWNER` change status, in any direction. A task needs an assignee to go past `TODO` (except to `CANCELLED`); removing the assignee from an unfinished task returns it to `TODO`. `DONE` and `CANCELLED` can be reopened. `startedAt` is set on the first move to `IN_PROGRESS`; `completedAt` on entering `DONE`, cleared on reopening. |
| D30 | **Editing and deleting:** the creator, `ADMIN` and `OWNER` edit; only `ADMIN` and `OWNER` delete (hard delete, after confirmation). Task numbers are never reused. |
| D31 | **Task list as a Kanban board (owner's choice):** one column per status, drag and drop between columns to change status. Cards show the title, the start of the description, assignee, priority and creation date; clicking a card opens a window with every detail. |
| D32 | **No required skills on manual tasks (owner's choice):** skills feed the AI recommendations only; `TaskSkill` is not created now (revises D3 for manual tasks). |

### Entity notes

**Core domain**

| Entity | Key / uniqueness | Rules |
|---|---|---|
| `User` | `id`; `username` unique | Profile: `nickname`, `profileImage`. Auth fields (`email`, `password_hash`, `email_verified`) and the `sessions` / `oauth_accounts` tables remain (D5). |
| `Group` | `id` | `name`, `description`, `isPrivate`, `membersCanCreateTasks` (D9). |
| `GroupMembership` | **PK `(userId, groupId)`** | Group-specific role `OWNER` / `ADMIN` / `USER`; optional `qualificationScore`. A user can belong to many groups with different roles. |
| `Skill` | `name` unique ignoring case | Global canonical catalog (React, TypeScript, PostgreSQL…), D21. |
| `GroupMemberSkill` | **PK `(userId, groupId, skillId)`** | Skill `level` for one membership. Skills belong to a membership, so a person's profile can differ per group. |
| `Task` | `id`; FK `groupId`; **UNIQUE `(groupId, number)`** | Belongs to exactly one group. `createdByMembership` and `assignedToMembership` reference memberships of that group (implemented as `created_by`/`assigned_to` with composite FKs `(user_id, group_id)` to `group_memberships`). `priority` and `difficulty` are independent. `needsAttention` flags tasks that need review (e.g. PR closed unmerged) in any status (D4). |
| `TaskSkill` | **PK `(taskId, skillId)`** | Skills a task requires, with `minLevel`. Not used for manual tasks (D32); revisit with the AI phase. |

**GitHub integration**

| Entity | Key / uniqueness | Rules |
|---|---|---|
| `GitHubIntegration` | **`groupId` unique** | At most one GitHub App installation per group. Owned by the group; `connectedByUserId` is kept for audit. `status` tracks the installation's state (e.g. revoked). |
| `ConnectedRepository` | **`githubRepoId` unique (global)** | A GitHub repository can be connected to **only one** Tailor group. `lastSyncedAt` supports reconciliation. |
| `ExternalIssue` | **UNIQUE `(repositoryId, githubIssueId)`** | Synchronized issue metadata. |
| `ExternalPullRequest` | **UNIQUE `(repositoryId, githubPrId)`** | Synchronized PR metadata incl. `mergedAt`. Distinct from issues. |
| `TaskIssueLink` | **PK `(taskId, externalIssueId)`** | Many-to-many; `syncEnabled` turns automatic sync on/off **per link**. |
| `TaskPullRequestLink` | **PK `(taskId, pullRequestId)`** | Many-to-many (a PR may address several tasks); `syncEnabled` per link. |
| `WebhookEvent` | **`deliveryId` unique** | `eventType`, `action`, processing `status`, `processedAt`. |

### Business rules and constraints

1. **One task model:** AI, manual, and GitHub sources all create or map to `Task`.
2. **Memberships are group-scoped;** roles and skills live on the membership, never on `User`.
3. **Tasks belong to one group;** the creator and assignee must be members of that group
   (application validation, plus a DB constraint where practical, e.g. composite FKs including
   `groupId`).
4. **Skills are normalized:** a global `Skill` catalog; levels on `GroupMemberSkill`.
5. **AI is advisory:** Gemini output is structured and schema-validated; an admin reviews, edits, and
   approves proposals before they become tasks with `source = AI`. Assignee recommendations are ranked
   and explained; an admin confirms or changes the assignee.
6. **Manual tasks** are created by an admin or a permitted member.
7. **One GitHub installation per group** (`groupId` unique), owned by the group, not the installer.
8. **One group per repository** (`githubRepoId` globally unique).
9. **Decoupled integration:** `Task` has no GitHub columns; GitHub data lives in its own tables and
   link tables. A task may have zero, one, or many linked issues and PRs.
10. **Idempotent import and sync,** enforced by the unique constraints above. Issues and PRs are
    separate types; PRs returned by the issues API are handled separately.
11. **Per-link sync control:** automation only applies through links with `syncEnabled = true`.
12. **Manual overrides and sync-ownership rules take precedence** over automatic status changes.
13. **Cross-group safety:** a task and the repository it is linked through must belong to the same
    group.
14. **Secrets stay server-side:** store GitHub tokens securely and never expose them to the client.

### Status policy (suggested, configurable per group)

| GitHub activity | Tailor behavior |
|---|---|
| First linked development activity | → In Progress |
| PR opened | → In Review |
| Changes requested | → In Progress |
| PR merged | → Completed = `DONE` (if configured) |
| PR closed unmerged | Set `needsAttention = true`; never auto-complete |
| Manual override / sync-ownership rule | Takes precedence over all of the above |

### Data ownership (source of truth)

| Data | Source of truth |
|---|---|
| GitHub repository / issue / PR IDs, numbers, URLs | GitHub |
| Imported issue content | GitHub initially; sync behavior configurable |
| Assignment | Tailor |
| AI difficulty and recommendations | Tailor |
| Internal comments | Tailor |
| Development activity, PR lifecycle | GitHub |
| Task status | Tailor workflow, updated by configured GitHub events |

Automated status changes keep an audit trail and can be overridden manually.

### Security and reliability requirements

- Request only the GitHub permissions Tailor needs; installation credentials stay server-side.
- Verify webhook signatures; deduplicate on `deliveryId`.
- Persist deliveries and process them in background jobs; handlers and jobs are idempotent.
- Handle pagination, rate limits, revoked installations (`GitHubIntegration.status`), and deleted or
  inaccessible repositories.
- Track `lastSyncedAt` and provide retry and reconciliation for missed updates.
- Enforce group membership and role checks for task creation, assignment, and GitHub management.

### Implementation phases (target order)

1. Core domain: users, groups, memberships, skills, tasks
2. GitHub connection: GitHub App, connect a group, select repositories
3. Issue import with external mappings
4. Task ↔ issue / PR linking
5. Webhook synchronization
6. AI task generation (Gemini) with approval
7. AI assignment recommendations
8. Developer work insights

---

## Part C — Gaps and open decisions

### Implementation vs. target

| # | Gap |
|---|---|
| 1 | No domain tables yet for GitHub entities or webhook events (groups, memberships, skills and tasks exist). |
| 2 | GitHub is used only as an **OAuth App for login**. The target requires a **GitHub App** installed per group — different credentials and flow. |
| 3 | No Gemini client or AI service code (`GEMINI_API_KEY` is set but unused). |
| 4 | No background job / queue infrastructure. |
| 5 | No module boundaries yet; legacy auth SQL is inline in `lib/` and server actions (raw `pool`, not Drizzle). |
| 6 | The `needsAttention` flag (D4) exists on tasks but isn't shown or set anywhere yet; GitHub sync will set it. |
| 7 | Password accounts have no email-verification flow (`email_verified` stays `false`). |
| 8 | Expired sessions are never cleaned up. |
| 9 | Landing nav links `#features` and `#how-it-works` have no matching sections. |
| 10 | Avatars are served from the bucket's `r2.dev` URL, which Cloudflare rate-limits and recommends only for development. Production should use a custom domain on the bucket (only `R2_PUBLIC_URL` changes). Existing avatar URLs in the database would then need rewriting. |

### Gaps inside the target design (need owner input)

| # | Gap |
|---|---|
| 1 | **Audit trail, per-group sync rules ("if configured"), and comments** are required by the workflow but have no entities. |
| 2 | **`WebhookEvent` has no payload column.** "Persist event, enqueue job" and safe retries usually need the payload stored. `status` values are not enumerated. |
| 3 | **Enum values** for `GitHubIntegration.status`. |
| 4 | Whether Gemini proposals (pre-approval) and recommendations are persisted. |

### Open technical decisions (owner input required)

1. GitHub: one GitHub App for both login and installations, or keep the OAuth App for login plus a
   separate GitHub App?
2. Hosting target (serverless vs. long-running Node) → background job mechanism.

**Resolved by the PDF:** AI provider is **Gemini**; one GitHub installation per group; a repository
belongs to only one group; sync is toggled per task ↔ issue / PR link.

**Resolved by owner decision:** D1–D5 in Part B (Drizzle, task identifier, `TaskSkill`, status
naming, auth fields). Phase 0 also adopts **Zod** for validation and **Vitest** for tests.
