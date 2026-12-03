# Tailor — Product

> **Status legend:** ✅ Implemented · 🚧 Partially implemented · 📋 Planned (not implemented)
>
> This document describes what Tailor is meant to be and which parts exist today.
> Technical design lives in [ARCHITECTURE.md](./ARCHITECTURE.md); step-by-step flows live in
> [WORKFLOWS.md](./WORKFLOWS.md).

## What Tailor is

Tailor is a group-based task management and development coordination platform. A group of people
(a team, a project, a class) shares one workspace where work comes from three sources:

1. **AI-generated tasks** — an admin describes a goal in plain language, **Gemini** proposes
   structured tasks, and the admin reviews, edits, and approves them.
2. **Manual tasks** — an admin or permitted member creates a task (title, description, priority,
   deadline).
3. **GitHub issues** — the group installs the Tailor GitHub App, selects repositories and issues, and
   imports them as tasks linked to the original issue.

All three sources produce the **same central `Task` entity**, so assignment, status, and every other
task feature behave the same regardless of origin.

On top of that, Tailor:

- **Recommends assignees** using members' skills, experience, workload, and relevant history.
  Recommendations are ranked and explained; a person accepts or overrides them.
- **Synchronizes development activity** from GitHub (branches, commits, pull requests) back to task
  status through webhooks, according to rules the group can configure.

## Users and roles

| Concept | Meaning |
|---|---|
| User | A Tailor account with a username, nickname, and profile image. Can belong to many groups. |
| Group | A shared workspace (name, description, private or not). Owns tasks, members, and at most one GitHub connection. |
| Membership | A user's participation in one group, with a **group-specific** role, an optional qualification score, and per-group skill levels. |
| `OWNER` | Highest role in a group. |
| `ADMIN` | Manages tasks, AI generation, assignment, and the GitHub integration. |
| `USER` | Regular member. |

The same person can hold different roles in different groups. The exact permission matrix per role
is an [open decision](#open-product-decisions).

## Feature status

| Area | Feature | Status |
|---|---|---|
| Marketing | Landing page (navbar, hero, static product preview) | ✅ |
| Accounts | Email/password sign-up, login, logout | ✅ |
| Accounts | Sign in with Google | ✅ |
| Accounts | Sign in with GitHub (OAuth login only — not the repository integration) | ✅ |
| Accounts | Email verification for password accounts | 📋 (not specified) |
| Accounts | Profile: nickname, profile image | 📋 |
| App shell | Authenticated dashboard | 🚧 placeholder ("Hi {username}" + log out) |
| Groups | Create groups (private or not), invite members, manage roles | 📋 |
| Skills | Per-group member skill profiles with levels, from a shared skill catalog | 📋 |
| Tasks | Manual task creation, editing, status workflow, assignment | 📋 |
| AI | Generate task proposals from a goal with Gemini, with review/approval | 📋 |
| AI | Ranked, explained assignee recommendations, confirmed by an admin | 📋 |
| GitHub | Install the Tailor GitHub App for a group (one per group), select repositories (each repo in one group only) | 📋 |
| GitHub | Import selected issues as tasks (idempotent) | 📋 |
| GitHub | Link tasks to issues and pull requests, with sync on/off per link | 📋 |
| GitHub | Webhook-driven status synchronization | 📋 |
| Insights | Developer work insights from GitHub history | 📋 (last phase) |
| Collaboration | Task comments, notifications | 📋 (mentioned, not yet modeled) |

## Product principles

1. **One task model.** Manual, AI, and GitHub work are the same `Task`.
2. **Group-scoped everything.** Roles, skills, assignments, and GitHub connections belong to a group.
3. **Human oversight.** AI never silently creates or assigns tasks; people approve proposals and
   recommendations.
4. **GitHub is optional.** A task can exist with no GitHub link; the core product works without it.
5. **Fair signals.** Raw activity volume (e.g. commit counts) is not a measure of ability.
   Recommendations consider the type and context of work.
6. **Configurable automation.** GitHub-driven status changes are defaults, not universal truths.
   Groups can configure them, sync can be turned off per linked issue or PR, and manual overrides
   always take precedence. A PR closed without merging never completes a task; it is flagged for
   attention.

## Task concepts

- **Source:** `MANUAL`, `AI`, or `GITHUB`.
- **Status (suggested):** `TODO` → `ASSIGNED` → `IN_PROGRESS` → `IN_REVIEW` → `TESTING` → `DONE`.
  `BLOCKED` / `CANCELLED` may be added if needed.
- **Priority vs. difficulty:** independent. Priority = business importance; difficulty = technical
  effort. A task can be high-priority and easy, or hard and low-priority.
- **Assignee:** must be a member of the task's group.
- **Task identifier:** `{group key}-{number}`, e.g. `TKT-123`. The number is a per-group sequence.
  Usable in branch names, commit messages, and PR titles so GitHub activity can be matched to tasks.
- **Status naming:** "Completed" in the architecture diagram means `DONE`. "Needs attention" is a
  flag on the task, not a status, so a task can be flagged in any status.
- **Required skills:** each task can list the skills it needs, with a minimum level. AI may suggest
  them; a person approves them.

## Open product decisions

These are unresolved and must be decided by the product owner before the related work starts:

1. How members join a group (invite link, email invite, username search), and what `isPrivate`
   changes (are non-private groups discoverable or open to join?).
2. Whether a group can have multiple `OWNER`s.
3. How a member becomes a "permitted member" who can create manual tasks.
4. Priority and difficulty scales (enum vs. numeric); scale of skill `level` and
   `qualificationScore`.
5. Status list: whether `BLOCKED` / `CANCELLED` are needed, and whether `ASSIGNED` is set
   automatically.
6. Whether comments, notifications, and email verification belong to the first milestone.
7. Delivery order after the core domain: GitHub sync first (architecture order) or AI first
   (landing-page promise).
