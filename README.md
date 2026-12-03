# Tailor --- Architecture Overview

Tailor is an AI-assisted task management platform. It helps teams turn
goals into actionable tasks, recommends suitable team members, and
connects planning with development activity in GitHub.

> **Status:** This document describes the proposed architecture and
> design direction. It is not a claim that every component is already
> implemented.

## Contents

-   [Product goals](#product-goals)
-   [High-level architecture](#high-level-architecture)
-   [Core domain model](#core-domain-model)
-   [Task creation](#task-creation)
-   [AI task generation and
    assignment](#ai-task-generation-and-assignment)
-   [GitHub integration](#github-integration)
-   [Synchronization](#synchronization)
-   [Security and reliability](#security-and-reliability)
-   [Implementation phases](#implementation-phases)

## Product goals

Tailor brings three sources of work into one workflow:

1.  **AI-generated tasks:** an admin describes a goal and AI turns it
    into structured task proposals.
2.  **Manual tasks:** permitted group members create tasks directly.
3.  **GitHub issues:** a group connects repositories and imports
    selected issues as Tailor tasks.

All three sources create or map to the same central `Task` entity.
Assignment, status management, comments, notifications, and other task
functionality therefore remain consistent regardless of where the work
originated.

Tailor can also use group membership, skills, experience, workload, and
relevant work history to recommend suitable assignees.

## High-level architecture

``` mermaid
flowchart TD
    U[Group owner / admin]
    U --> AI[AI task generation]
    U --> MAN[Manual task creation]
    U --> GH[GitHub integration]
    AI -->|Reviewed and approved proposals| TASK[Unified Tailor Task]
    MAN --> TASK
    GH -->|Imported issue and external link| TASK
    TASK --> ASSIGN[AI assignment engine]
    ASSIGN --> REVIEW[Admin reviews recommendation]
    REVIEW --> TASK
    GH --> EVENTS[GitHub development events]
    EVENTS --> WEBHOOK[Webhook handler]
    WEBHOOK --> JOB[Background processing]
    JOB -->|Resolve linked task and apply rules| TASK
```

### Main components

  -----------------------------------------------------------------------
  Component                           Responsibility
  ----------------------------------- -----------------------------------
  Task service                        Creates and manages tasks,
                                      assignments, statuses, and
                                      task-related data

  Group/team service                  Manages groups, memberships, roles,
                                      and member skills

  AI service                          Generates task proposals and
                                      recommends assignees

  GitHub integration service          Connects installations and
                                      repositories, imports issues, and
                                      manages external links

  Webhook handler                     Receives and verifies GitHub
                                      webhook deliveries

  Background workers                  Process synchronization and other
                                      work outside the request/response
                                      cycle

  Database                            Stores core domain data and
                                      mappings to external GitHub
                                      resources
  -----------------------------------------------------------------------

These are logical responsibilities, not a requirement to use
microservices. They can initially live inside one backend application
with clear module boundaries.

## Core domain model

### Users, groups, and memberships

A `User` represents an account in Tailor. A `Group` is a workspace where
members collaborate.

A user can belong to multiple groups, so group-specific information
belongs in a `GroupMembership` entity rather than directly on `User`.

A membership contains:

-   `userId` and `groupId`.
-   A group-specific role: `OWNER`, `ADMIN`, or `USER`.
-   An optional qualification or experience score.
-   The relationship between a user and a group.

The pair `(userId, groupId)` should be unique and can be used as a
composite primary key. This allows the same person to have different
roles in different groups.

### Skills

Skills are normalized rather than stored as an unstructured list on a
membership.

-   `Skill` stores a canonical skill name, such as React, TypeScript, or
    PostgreSQL.
-   `GroupMemberSkill` associates a skill with a specific group
    membership and stores that member's level.

The combination `(userId, groupId, skillId)` should be unique. This
avoids duplicate skill names and allows a member's skill profile to
differ between groups.

### Tasks

`Task` is the central work entity. Every task belongs to one group,
regardless of whether it was created manually, generated by AI, or
imported from GitHub.

Suggested attributes:

  Attribute                    Purpose
  ---------------------------- -------------------------------------
  `id`                         Tailor task identifier
  `groupId`                    Group that owns the task
  `title`                      Short task title
  `description`                Task details and acceptance context
  `status`                     Current workflow state
  `priority`                   Business or delivery importance
  `difficulty`                 Estimated technical difficulty
  `estimatedHours`             Estimated effort, if known
  `deadline`                   Optional due date
  `createdBy`                  Membership that created the task
  `assignedTo`                 Membership assigned to the task
  `source`                     `MANUAL`, `AI`, or `GITHUB`
  `startedAt`, `completedAt`   Lifecycle timestamps
  `createdAt`, `updatedAt`     Record timestamps

`priority` and `difficulty` are separate concepts. A task can be high
priority but technically simple, or technically difficult but low
priority.

Suggested statuses:

-   `TODO`
-   `ASSIGNED`
-   `IN_PROGRESS`
-   `IN_REVIEW`
-   `TESTING`
-   `DONE`

Additional states such as `BLOCKED` or `CANCELLED` can be added if the
workflow requires them.

An assigned member must belong to the task's group. Enforce this through
application validation and, where practical, database constraints.

### Conceptual entity relationship diagram

``` mermaid
erDiagram
    USER ||--o{ GROUP_MEMBERSHIP : joins
    GROUP ||--o{ GROUP_MEMBERSHIP : has
    GROUP_MEMBERSHIP ||--o{ GROUP_MEMBER_SKILL : has
    SKILL ||--o{ GROUP_MEMBER_SKILL : categorizes
    GROUP ||--o{ TASK : owns
    GROUP_MEMBERSHIP ||--o{ TASK : creates
    GROUP_MEMBERSHIP ||--o{ TASK : is_assigned
    GROUP ||--o| GITHUB_INTEGRATION : connects
    GITHUB_INTEGRATION ||--o{ CONNECTED_REPOSITORY : contains
    CONNECTED_REPOSITORY ||--o{ EXTERNAL_ISSUE : has
    CONNECTED_REPOSITORY ||--o{ EXTERNAL_PULL_REQUEST : has
    TASK ||--o{ TASK_ISSUE_LINK : links
    EXTERNAL_ISSUE ||--o{ TASK_ISSUE_LINK : maps
    TASK ||--o{ TASK_PULL_REQUEST_LINK : links
    EXTERNAL_PULL_REQUEST ||--o{ TASK_PULL_REQUEST_LINK : maps
    GITHUB_INTEGRATION ||--o{ WEBHOOK_EVENT : receives
```

This is a conceptual model. Exact foreign keys, deletion behavior, and
the choice between composite keys and surrogate IDs should be finalized
in the database schema.

## Task creation

### AI-generated tasks

1.  An admin describes a goal in natural language.
2.  The AI service turns the goal into structured task proposals.
3.  Tailor validates the output against a defined schema.
4.  The admin reviews, edits, and approves the proposals.
5.  Approved proposals are saved as normal Tailor tasks with
    `source = AI`.

AI-generated tasks should not be silently created or assigned without
user review.

### Manual tasks

A permitted group member creates a task through the normal task
workflow. The task is saved with `source = MANUAL`.

### GitHub issue imports

1.  A group owner or admin installs Tailor's GitHub App and grants the
    required permissions.
2.  The group selects the repositories Tailor can access.
3.  The admin selects which issues to import.
4.  Tailor fetches and normalizes the issue data.
5.  Tailor creates a task and an external mapping between the task and
    the GitHub issue.

Import must be idempotent: importing or synchronizing the same GitHub
issue more than once must not create duplicate Tailor tasks or external
records.

GitHub issues and pull requests are distinct resource types. GitHub's
issues API can also return pull requests, so ingestion must identify and
handle pull requests separately.

## AI task generation and assignment

### Task generation

AI should return structured data rather than free-form text that the
backend must guess how to parse. A validated task proposal can include:

-   Title and description.
-   Suggested priority and difficulty.
-   Required skills.
-   Estimated effort, if a reasonable estimate is possible.
-   Dependencies or implementation notes, if supported by the product.

Generated proposals should be reviewed before they become active tasks.

### Assignment recommendations

The assignment engine evaluates task requirements against group members.
Useful signals include:

-   Required skills and each member's level in those skills.
-   Task difficulty and member experience.
-   Current workload and availability.
-   Relevant previous work, where reliable data is available.

The engine returns ranked recommendations with explanations. An admin
can accept or override a recommendation.

GitHub activity can eventually provide additional evidence about a
member's experience, but raw commit counts should not be treated as a
measure of developer ability. Recommendations should consider the type
and context of work, not just activity volume.

## GitHub integration

### Why a GitHub App?

A GitHub App is the preferred integration model for a team-oriented
product. It allows a group to install Tailor on selected repositories
and grant specific permissions.

The integration should be scoped to a **Group**, not to the individual
account of the person who initially connected it. This means it can
remain available to the group if that person later leaves. The installer
can still be recorded for auditing.

### Proposed GitHub entities

  -----------------------------------------------------------------------
  Entity                              Responsibility
  ----------------------------------- -----------------------------------
  `GitHubIntegration`                 GitHub App installation connected
                                      to a Tailor group

  `ConnectedRepository`               Repository selected for use by that
                                      group

  `ExternalIssue`                     External identity and synchronized
                                      metadata of a GitHub issue

  `ExternalPullRequest`               External identity and synchronized
                                      metadata of a GitHub pull request

  `TaskIssueLink`                     Links a Tailor task to a GitHub
                                      issue

  `TaskPullRequestLink`               Links a Tailor task to a GitHub
                                      pull request

  `WebhookEvent`                      Records received webhook deliveries
                                      and their processing state
  -----------------------------------------------------------------------

External records should retain GitHub's stable resource IDs, repository
association, issue or PR number, URL, state, and relevant timestamps.
Use unique constraints such as `(repositoryId, githubIssueId)` and
`(repositoryId, githubPrId)` to prevent duplicate external records.

### Task-to-GitHub relationships

A Tailor task can be linked to multiple GitHub issues or pull requests.
A pull request may also address multiple Tailor tasks.

Use explicit link tables for these many-to-many relationships. Keep
issue links and pull request links distinct because they represent
different GitHub resources and lifecycle events.

A Tailor task can exist without a GitHub link. GitHub is an integration,
not a requirement for the core task model.

## Synchronization

Tailor should use GitHub webhooks to react to development activity
instead of repeatedly polling GitHub whenever a user opens the
dashboard.

A typical flow:

1.  A developer references a Tailor task in a branch, commit, or pull
    request.
2.  GitHub sends a webhook when relevant activity occurs.
3.  Tailor verifies the webhook signature and deduplicates the delivery.
4.  Tailor persists the event and queues background processing.
5.  A worker resolves the related Tailor task through an explicit
    external link or a recognized task identifier.
6.  Tailor applies configured synchronization rules and records the
    result.

A stable task identifier, for example `TKT-028`, can be referenced in:

-   Branch names: `feature/TKT-028-authentication`
-   Commit messages: `fix: session expiration (TKT-028)`
-   Pull request titles or descriptions:
    `TKT-028 — Fix session expiration`

Prefer explicit links when available. Text references are a useful
fallback, but should be validated to avoid linking activity to the wrong
task.

### Suggested status mapping

  -----------------------------------------------------------------------
  GitHub activity                     Suggested Tailor behavior
  ----------------------------------- -----------------------------------
  First linked development activity   Move to `IN_PROGRESS`

  Pull request opened                 Move to `IN_REVIEW`

  Changes requested                   Move back to `IN_PROGRESS`

  Pull request merged                 Mark `DONE`, if the group's rules
                                      allow it

  Pull request closed without merging Do not automatically mark the task
                                      done; flag it for attention if
                                      appropriate
  -----------------------------------------------------------------------

These are defaults, not universal truths. A merged pull request may not
mean the entire task is complete, especially when a task spans multiple
PRs or repositories. Groups should be able to configure their workflow.

## Data ownership and synchronization rules

Synchronization needs clear ownership rules so GitHub updates do not
overwrite Tailor-specific information.

Suggested defaults:

  -----------------------------------------------------------------------
  Data                                Suggested source of truth
  ----------------------------------- -----------------------------------
  GitHub repository and issue IDs,    GitHub
  URLs                                

  Imported issue content              GitHub initially; synchronization
                                      behavior can be configurable

  Tailor assignment                   Tailor

  Tailor AI difficulty and            Tailor
  recommendations                     

  Internal Tailor comments            Tailor

  Development activity and PR         GitHub
  lifecycle                           

  Tailor task status                  Tailor workflow, updated by
                                      configured GitHub events
  -----------------------------------------------------------------------

Define whether each synchronized field is GitHub-managed,
Tailor-managed, or derived from external events. Keep an audit trail for
automated status changes and allow manual overrides where appropriate.

## Security and reliability

-   Request only the GitHub permissions Tailor needs.
-   Store installation credentials and tokens securely on the server;
    never expose them to the frontend.
-   Verify GitHub webhook signatures before accepting events.
-   Use GitHub delivery IDs to deduplicate webhook events.
-   Persist webhook deliveries and process them asynchronously.
-   Make webhook handlers and synchronization jobs idempotent so retries
    are safe.
-   Handle API pagination, rate limits, revoked installations, and
    deleted or inaccessible repositories.
-   Track synchronization timestamps and provide a way to retry or
    reconcile missed updates.
-   Validate that repository and task links belong to the correct Tailor
    group.
-   Enforce group membership checks for task creation, assignment, and
    GitHub integration management.

## Implementation phases

A practical implementation order:

1.  **Core domain:** finalize users, groups, memberships, skills, and
    tasks.
2.  **GitHub connection:** create the GitHub App, connect a group, and
    select repositories.
3.  **Issue import:** fetch selected issues, normalize data, and create
    external mappings.
4.  **Task linking:** support links between tasks, issues, and pull
    requests.
5.  **Webhook synchronization:** verify, persist, queue, and process
    GitHub events.
6.  **AI task generation:** generate structured task proposals with an
    admin approval step.
7.  **AI assignment recommendations:** rank suitable members using
    skills, experience, and workload.
8.  **Developer work insights:** cautiously incorporate relevant GitHub
    history into member profiles and future recommendations.

The first five phases establish a useful GitHub-connected task workflow
without requiring AI. The AI features can then build on a stable task
and team model.

## Architecture principles

1.  **One task model:** manual, AI-generated, and imported work use the
    same core `Task` entity.
2.  **Group-scoped collaboration:** roles, skills, assignments, and
    GitHub connections belong to a group context.
3.  **Decoupled integrations:** GitHub-specific records and mappings
    remain separate from the core task model.
4.  **Explicit relationships:** tasks are linked to external issues and
    PRs through dedicated mapping entities.
5.  **Event-driven synchronization:** webhooks and background jobs keep
    external activity in sync without blocking user requests.
6.  **Human oversight:** AI provides proposals and recommendations;
    people remain in control of approval and assignment.
7.  **Incremental implementation:** begin with the core domain and
    GitHub workflow, then layer in more advanced AI capabilities.

------------------------------------------------------------------------

*This README documents the intended architecture. Update it as
implementation decisions are finalized and the system evolves.*
