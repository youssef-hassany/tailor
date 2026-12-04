# Tailor — Workflows

Each workflow is marked **✅ Implemented** or **📋 Planned**. Planned workflows follow the system
workflow on page 2 of [`tailor_updated_architecture_diagrams.pdf`](./tailor_updated_architecture_diagrams.pdf)
(summarized in [ARCHITECTURE.md](./ARCHITECTURE.md) Part B). Steps marked *(open decision)* are not
yet decided.

---

## Implemented

### ✅ Email/password sign-up

`components/auth/signup-form.tsx` → `signup` in `app/(auth)/actions.ts`

1. Validate: username `^[a-zA-Z0-9_-]{3,50}$`, email format and ≤ 100 chars (lower-cased),
   password 8–128 chars.
2. Hash the password with scrypt (`lib/password.ts`).
3. `INSERT INTO users`. A unique violation (`23505`) → "Username or email is already taken."
4. `createSession(userId)` → redirect to `safeNext(next)`: the page the visitor came from (e.g. an
   invite link), else `/dashboard`.

The account is created with `email_verified = false`; there is no verification step yet.

### ✅ Email/password login

`login` in `app/(auth)/actions.ts`

1. Look up the user by lower-cased email.
2. If no user or no password hash (OAuth-only account): hash anyway (timing equalization) and return
   the generic "Invalid email or password."
3. Verify scrypt hash (constant-time). On success, `createSession` → `safeNext(next)` (else `/dashboard`).

### ✅ OAuth login (Google / GitHub)

```mermaid
sequenceDiagram
    participant B as Browser
    participant T as Tailor
    participant P as Provider (Google/GitHub)
    B->>T: GET /api/auth/{provider}
    T->>B: Set oauth_state cookie (10 min), redirect to provider
    B->>P: Authorize
    P->>B: Redirect to /api/auth/{provider}/callback?code&state
    B->>T: GET callback
    T->>T: Compare state with cookie, delete cookie
    T->>P: Exchange code for access token
    T->>P: Fetch profile (+ /user/emails for GitHub)
    T->>T: findOrCreateOAuthUser (transaction)
    T->>B: Set session cookie, redirect to oauth_next (else /dashboard)
```

Account linking inside `findOrCreateOAuthUser`:

1. Existing `oauth_accounts (provider, provider_user_id)` → that user.
2. Provider email must be verified, otherwise fail → `/login?error=oauth`.
3. A user with that email exists → link. If that user was unverified, clear its password and mark it
   verified.
4. No user → create `<sanitized-name>-<6 hex>` with `email_verified = true`, then link.
5. Profile → a new user gets the provider's name and picture as nickname and profile image. Linking
   to an existing user fills only empty profile fields. Invalid values (e.g. a non-https picture)
   are dropped, never failing the sign-in.

Any failure redirects to `/login?error=oauth`. The access token is discarded after the profile fetch.

### ✅ Edit profile

`/settings/profile` → `updateProfile` in `app/(app)/settings/profile/actions.ts`

**In the browser** (`components/app/profile-form.tsx`, `lib/image-client.ts`):

1. The user picks a photo. It is downscaled to ≤ 1024 px and re-encoded as WebP (JPEG fallback),
   then swapped into the form's file input, and shown as a preview. A file still over 4 MB is
   refused before upload.
2. "Remove" clears the preview and sends `removeAvatar=1`.

**On the server** (`updateProfile`):

1. `requireUser()`; validate the nickname with `profileSchema` (trimmed, ≤ 50 chars, empty =
   use the username).
2. If a file was sent: `processAvatar` (size, format allow-list, pixel cap, orient, crop to
   512×512, WebP, metadata removed) → `putObject` to R2 at `avatars/{userId}/{uuid}.webp`.
   Errors are shown under the photo and nothing is saved.
3. Update `users` through Drizzle: `profile_image` = the new public URL, `null` if removed, or
   unchanged. If the update fails, the new object is deleted.
4. If the previous picture was this user's own R2 upload and it changed, delete that object.
   Google/GitHub picture URLs are never deleted.
5. `refresh()` so the header shows the new name and picture.

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server action
    participant R as R2
    participant D as Database
    B->>B: Downscale to ≤1024px WebP, preview
    B->>S: POST form (nickname, avatar file)
    S->>S: Validate + sharp → 512×512 WebP, no metadata
    S->>R: PUT avatars/{userId}/{uuid}.webp
    S->>D: UPDATE users SET profile_image = public URL
    S->>R: DELETE previous own avatar
    S-->>B: Saved, refresh()
```

### ✅ Session check and logout

- `proxy.ts` routes by the **presence** of the `session` cookie: signed-in visitors to `/` go to
  `/dashboard`; signed-out visitors see the landing page at `/`, and are sent from `/dashboard/*`,
  `/settings/*`, `/groups/*` and `/invite/*` to `/login?next=<that page>`.
- Pages call `getCurrentUser()`: SHA-256 of the cookie → `sessions` row with `expires_at > now()`
  joined to `users`. `null` → redirect to `/login`.
- **Stale cookie** (present but no valid session, e.g. the session was deleted): `requireUser()`
  redirects to `/api/session/expired`, which deletes the cookie and continues to `/login`. Without
  this, the proxy would keep sending `/` to `/dashboard`. The route redirects a valid session to
  `/dashboard` and never deletes it.
- `logout` deletes the `sessions` row and the cookie, then redirects to `/login`.

---

### ✅ Groups and memberships

1. **Create** (`/groups/new`, any signed-in user, D19): name, optional description, private or
   public. The creator becomes `OWNER`.
2. **Join by invite link** (D6, D16): an `ADMIN`/`OWNER` creates a link on the Members tab. The token
   is shown once (only its SHA-256 is stored), lasts 7 days, works any number of times, and can be
   revoked. Opening `/invite/{token}` signed out goes to `/login?next=/invite/{token}` and back.
   The page shows the group; joining needs a click on **Join** (link previews never join).
3. **Join a public group** (D7) from `/groups/browse`. Private groups never appear there and can't be
   joined by id.
4. New and returning members join as `USER`. Rejoining reactivates the old membership (role reset
   to `USER`, qualification score kept).
5. **Manage members** (Members tab): admins/owners change roles, set a qualification score (0–100,
   visible to admins only) and remove members; permissions as in ARCHITECTURE "Authentication and
   authorization rules". A group always keeps at least one `OWNER` (D8): the last owner can't
   leave or be demoted, even under concurrent requests (the group row is locked).
6. **Leave / remove** (D13, D20): after confirmation, the membership is deactivated (`left_at`),
   not deleted. Their unfinished tasks are unassigned and go back to To do; Done and Cancelled
   tasks keep them as assignee (work history). The only member (always the last owner) is offered
   "Delete group" instead (D26).
7. **Settings** (admins/owners): name, description, visibility, and whether members can create
   tasks (D9). **Delete** (D17): owners only, after typing the group's name; cascades memberships,
   invites, skills and tasks.
8. Every group page calls `requireMembership`; non-members get "not found". Every write goes through
   `lib/groups/service.ts`, which re-checks membership and role in its transaction.

### ✅ Member skills

1. On the Members tab, each member's skills show as labels ("React 4"), visible to every member.
2. **Who edits (D22):** the member themself ("Add your skills"), and the group's owners for anyone
   ("Edit skills"). Admins can't edit other people's skills.
3. Adding: type a skill (suggestions from the catalog) and pick a level 1–5 (D23). A name that
   matches a catalog skill ignoring case reuses it; a new name is added to the catalog (D21).
   Adding a skill the member already has changes its level.
4. Limits (D24): 30 skills per member per group, names up to 40 characters.
5. Skills belong to the membership: separate per group, hidden while the member is away and back
   when they rejoin (D25), deleted with the group.

### ✅ Tasks and the board

1. **The Tasks tab** (`/groups/{id}/tasks`) is a Kanban board (D31): one column per status, in
   order To do, Assigned, In progress, In review, Testing, Done, Cancelled. It scrolls sideways.
   Within a column, cards are sorted by priority, then newest first.
2. **Cards** show `#number`, title, the start of the description, priority, assignee and when the
   task was created. Clicking a card (or Enter) opens a window with every detail; the URL becomes
   `?task=12`, so it can be shared or reloaded.
3. **Create** ("New task", D9, D27): `ADMIN`/`OWNER` always; a `USER` when the group's
   `membersCanCreateTasks` setting is on. Only the title is required; priority defaults to Medium;
   description, difficulty (1–5), estimated hours, deadline and assignee are optional. Admins can
   assign anyone; a member can only assign the new task to themself. The next per-group `number`
   is taken from `groups.last_task_number` in the same transaction, so numbers are never reused.
   No required skills on manual tasks (D32).
4. **Assign** (D28) in the task window: admins and owners pick any active member or "Unassigned";
   a member can **take** an unassigned open task or **give back** their own.
5. **Move** (D29) by dragging a card to another column (mouse; press-and-hold on touch; Space and
   arrow keys on the keyboard) or with the status picker in the window. Allowed for the assignee,
   admins and owners. The card moves at once and snaps back if the server refuses, with the reason
   above the board. While dragging, columns the card can't go to are dimmed.
6. **Edit / delete** (D30): the creator, admins and owners edit the details; only admins and owners
   delete (after confirmation). Others cancel a task instead.
7. Every write goes through `lib/tasks/service.ts`, which re-checks membership and permissions in
   a transaction. The database also guarantees that the creator and assignee belong to the task's
   group (composite foreign keys to memberships).

```mermaid
stateDiagram-v2
    [*] --> TODO
    TODO --> ASSIGNED: assignee set
    ASSIGNED --> TODO: assignee removed
    ASSIGNED --> IN_PROGRESS
    IN_PROGRESS --> IN_REVIEW
    IN_REVIEW --> TESTING
    TESTING --> DONE
    TODO --> CANCELLED
    DONE --> IN_PROGRESS: reopened
    CANCELLED --> TODO: reopened
```

Statuses are fixed by D12. Moves are free in both directions (D29), with two guards: a task needs
an assignee to go past To do (except to Cancelled), and removing the assignee from an unfinished
task sends it back to To do. `startedAt` is set the first time a task enters In progress;
`completedAt` is set on entering Done and cleared when it's reopened. The PDF's "Completed" is
`DONE`; "Needs attention" is the `needsAttention` flag (D4, not shown in the UI yet). Later, a
manual status change will win over GitHub automation.

## Planned

### 📋 AI task generation

1. An admin enters a goal in natural language.
2. The AI service calls **Gemini**, which returns **structured** proposals: title, description,
   suggested priority and difficulty, required skills, estimated effort, optional
   dependencies/notes.
3. Validate the output against a schema; reject or repair invalid output. Never parse free text.
4. The admin reviews, edits, and approves proposals. *(Whether drafts are persisted: open decision.)*
5. Approved proposals become normal tasks with `source = AI`. Nothing is created or assigned without
   review.

### 📋 Assignment recommendation

1. Input: the task details (required skills, difficulty) and the group's memberships.
   Required skills come from `TaskSkill` (`skillId`, `minLevel`).
2. Signals: required skills vs. `GroupMemberSkill.level`, difficulty vs. experience
   (`qualificationScore`), current workload and availability, relevant work history where the data is
   reliable. Raw commit counts are not a measure of ability.
3. Output: a ranked list of members with an explanation for each.
4. **Admin approval:** the admin confirms the recommendation or changes the assignee; the assignment
   is saved (`assignedToMembership`).

### 📋 GitHub App connection

```mermaid
sequenceDiagram
    participant A as Group owner/admin
    participant T as Tailor
    participant G as GitHub
    A->>T: Connect GitHub for group X
    T->>G: Redirect to GitHub App installation
    A->>G: Install on selected repositories, grant permissions
    G->>T: Installation callback (installation_id)
    T->>T: Verify caller is OWNER/ADMIN of group X
    T->>T: Create GitHubIntegration (groupId, installationId, connectedByUserId, connectedAt, status)
    A->>T: Select repositories to use
    T->>T: Create ConnectedRepository rows (githubRepoId, fullName, defaultBranch)
```

- **One integration per group** (`GitHubIntegration.groupId` is unique). It belongs to the group, so
  it survives the installer leaving; `connectedByUserId` is kept for audit.
- **One group per repository** (`ConnectedRepository.githubRepoId` is unique). Connecting a
  repository that another group already uses must be refused.
- Installation credentials stay server-side.
- Revoked installations (`GitHubIntegration.status`) and removed repositories must be handled
  (via webhooks and API errors).

### 📋 GitHub issue import

1. An admin browses issues in a connected repository (paginated, rate-limit aware).
2. Skip pull requests returned by the issues API; they are a separate type.
3. The admin selects issues to import.
4. For each issue, inside one transaction:
   - Upsert `ExternalIssue` on `(repositoryId, githubIssueId)`.
   - If a `TaskIssueLink` already exists → do nothing (idempotent).
   - Otherwise create `Task` (`source = GITHUB`, content normalized from the issue) and a
     `TaskIssueLink` (`syncEnabled` default: *open decision*).
5. The repository, task, and group must all match.
6. Update `ConnectedRepository.lastSyncedAt`.

### 📋 Webhook lifecycle

```mermaid
sequenceDiagram
    participant G as GitHub
    participant W as Webhook handler
    participant DB as Database
    participant Q as Job queue
    participant J as Worker
    G->>W: POST delivery (X-GitHub-Delivery, X-Hub-Signature-256)
    W->>W: Verify HMAC signature (reject on failure)
    W->>DB: Insert WebhookEvent (integrationId, deliveryId, eventType, action, status)
    alt duplicate delivery
        W-->>G: 2xx, no further work
    else new delivery
        W->>Q: Enqueue processing
        W-->>G: 2xx quickly
    end
    Q->>J: Process event
    J->>DB: Resolve integration, repository, linked task(s)
    J->>DB: Upsert ExternalIssue / ExternalPullRequest
    J->>DB: Skip links with syncEnabled = false
    J->>DB: Apply status rules (manual overrides win), update task, write audit record
    J->>DB: Set WebhookEvent status and processedAt
```

**Resolving the task:** only through an explicit `TaskIssueLink` / `TaskPullRequestLink`. Task
IDs written in branch names or commit messages are not parsed (D14: there is no group key).

**Suggested status policy** (from the PDF; groups can configure):

| GitHub activity | Tailor behavior |
|---|---|
| First linked development activity | → In Progress |
| PR opened | → In Review |
| Changes requested | → In Progress |
| PR merged | → `DONE` (if configured) |
| PR closed unmerged | Set `needsAttention = true`; never auto-complete |

Manual overrides and sync-ownership rules take precedence. A merged PR does not necessarily
complete a task that spans several PRs or repositories.

**Reliability requirements:** handlers and jobs are idempotent, failed jobs are retryable, and sync
timestamps are tracked so missed events can be reconciled. *(Open decisions: queue technology,
`WebhookEvent.status` values, whether the payload is stored for retries, and the audit-trail and
sync-rule entities.)*
