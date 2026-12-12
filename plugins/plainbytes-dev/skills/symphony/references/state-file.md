# State file

One Markdown file per epic. It holds the functional plan, the settings and the state of every work item and step, so any session can pick up the work. `node scripts/state.mjs` reads it, checks it and draws its overview.

## Where it lives

```sh
dir="$(git rev-parse --git-common-dir)/plainbytes-dev/symphony"
file="$dir/<epic-slug>.md"   # workspaces -> .git/plainbytes-dev/symphony/workspaces.md
mkdir -p "$dir"
```

It lives inside the git folder:
- Every worktree of the repo shares it.
- It is never committed.
- It needs no `.gitignore` entry.

It stays on this machine. Nothing in it is mirrored to GitHub. Delete it once the epic's work is merged into main.

## Format

Keep the headings and field names exactly, so the script and a later session can find their place.

The file starts with the epic's title and three header fields:
- `Integration branch` is the branch every work item merges into, or `none` with `PR per item`.
- `Parent issue` is the epic's issue, or `none`.
- `Pull request` is the integration branch's pull request, or `none`.

Then these sections, in this order:
- `Settings`: every setting asked at the start, one per line.
- `Goal`: what the epic is for, in one or two sentences.
- `Epic acceptance`: what must be true when the whole epic is done. Checked at checkpoints and at the end.
- `Decisions`: choices made while planning and later, the assumptions the plan rests on, and what was left out of scope.
- `Shared files`: files only the coordinator changes, such as lockfiles, manifests, generated files, the changelog, registrations and route tables.
- `Decisions waiting`: questions for the person. Each starts with `- Item <n>:`, then two or three options and a recommendation.
- `Requests`: changes to shared files that workers asked for. Each starts with `- Item <n>:`. The coordinator applies them at merge and removes them.
- `Overview`: drawn by the script between `<!-- overview:start -->` and `<!-- overview:end -->`.
- `Work items`: one `### <n>. <title>` section per work item, then its steps.

## Settings

- `Parallel work items`: how many build slots there are, so how many work items are built at once. Planning uses no slot. 2 by default, 3 above six work items.
- `Work items as issues`: `none`, `parent issue` (one issue with a task list) or `issue per item` (an issue per work item under a parent). `issue per item` by default.
- `Integration`: `integration branch` (one pull request to main) or `PR per item`. `integration branch` by default.
- `Approve work item plans`: `person` or `coordinator`. It has no fixed default: the coordinator recommends one based on the work, such as `person` when the work items are risky or unclear.
- `Human decisions`: `critical` (the default) stops for critical conflicts and high-risk decisions, `all` also for any technical choice outside the approved plan, `none` lets the coordinator decide and record why in `Decisions`.
- `Checkpoints`: where to stop and check the epic acceptance. By default where dependency paths join.
- `Models`: the model for each role, such as planner, worker and reviewer.
- `Pause before commit`, `Fix nits` and `Monitor PR`: as in dev-workflow.
- `Checks`: the full checks, run at every merge.

## Work items

Each work item has these fields:
- `Status`: `upcoming`, `planned`, `in progress`, `done` or `blocked`.
- `Issue`: `#n`, or `none`.
- `Needs`: the work items it waits for, by issue (`#121`) or item number (`1`), separated by commas. `none` when it waits for nothing.
- `Branch`: `feature/<issue>-<summary>`, filled in when the work item starts.
- `Claim`: the paths it may change, as globs separated by commas. Commas inside braces belong to the glob, as in `src/{a,b}/x.ts`. A path without wildcards also claims everything below it. Filled in when the work item is planned.
- `Risk`: `low` or `high`, from the work item's plan.
- `Merged`: the merge commit on the integration branch, or on main with `PR per item`.
- `Plan approval`: `waiting` while the person reviews the work item's plan, with "Approve work item plans" set to `person`. Only a planned work item has it. Empty or left out once approved.
- `Pull request`: `#n`, the work item's own pull request with `PR per item`. Left out with an integration branch.
- `Delivers`: what the work item delivers, in behaviour, not files.
- `Acceptance`: how to tell it works, in behaviour.

The statuses mean:
- `upcoming`: it waits on its needs and has no steps yet.
- `planned`: it has steps and waits for a free slot or a free claim, or for the person to approve its plan when `Plan approval` is `waiting`.
- `in progress`: it is being planned or built. With `PR per item`, it stays `in progress`, with every step `done`, until its pull request merges. While it has no steps yet, it is being planned, and the overview shows it as `in progress (planning)`.
- `done`: it is merged into the integration branch.
- `blocked`: it needs the person. It has an entry in `Decisions waiting`.

Planning and building use separate capacity:
- Planning runs one work item at a time and uses no build slot.
- A build slot is held by each work item in progress with steps, and by each blocked work item with a branch.
- A blocked work item with a branch also keeps its claim, so nothing that overlaps it starts until it is done or its branch is dropped.

A step is committed once it has a `Commit`, even while it is still `doing` or in review, as a low-risk work item's steps are until its review passes. A `done` step counts as committed too.

Under each work item, its steps are `#### <n>. <title>` sections with the fields and statuses of dev-workflow's progress file: `Status`, `Commit`, `Files`, `Acceptance`, `Verify`, `Nits` and `Escalation`, with `todo`, `doing`, `review n/3`, `blocked` and `done`.

## The script

Run it from the skill's folder, or give its full path.

- `node scripts/state.mjs check <file>` lists problems and exits non-zero when there are any:
  - a bad status, or a need that is not a work item
  - a dependency cycle
  - overlapping claims between work items that hold their claims
  - a work item planned or in progress with steps but no `Claim`
  - a planned work item with no steps
  - more than one work item being planned (in progress with no steps)
  - a blocked work item with no entry in `Decisions waiting`, or an entry for a work item that isn't blocked
  - a `Plan approval` other than `waiting`, or `waiting` on a work item that isn't planned
- `node scripts/state.mjs ready <file>` lists the work item to plan next and the ones that can start. It lists at most one to plan: the first upcoming work item with every need done, and none while another is being planned. A work item can start when it is planned, its plan isn't waiting for approval, every need is done, a build slot is free and its claim overlaps no claim that is held. Planned work items waiting for approval are listed under "Plan awaiting approval", and use no slot.
- `node scripts/state.mjs render <file>` redraws the overview and changes nothing else, apart from writing every line ending as LF. Running it twice gives the same file. The markers must each be on a line of their own.

The overview shows:
- Progress bars for work items and steps, with counts per status. For steps: committed, in review, then doing, blocked and todo for the steps not committed yet. A step in review counts as in review even when it has a commit, as the last step of a low-risk work item does during its review.
- A text tree of the dependency paths. A work item with several needs is drawn in full under its first need, with "needs" listing them all, and as "(above)" or "(below)" elsewhere.
- Step boxes per work item: filled for a committed step, empty for the rest.
- A planned work item waiting for approval, as `planned (awaiting approval)`.
- Blocked work items, marked as waiting on you.
- A Mermaid flowchart, with a class per status, for Markdown preview.

Work items are named by their issue when they have one, otherwise by their item number.

## Example

~~~markdown
# Workspaces

Integration branch: feature/120-workspaces
Parent issue: #120
Pull request: none

## Settings

- Parallel work items: 2
- Work items as issues: issue per item
- Integration: integration branch
- Approve work item plans: coordinator
- Human decisions: critical
- Checkpoints: after #122 and #123
- Models: planner opus, worker sonnet, reviewer opus
- Pause before commit: no
- Fix nits: yes
- Monitor PR: yes
- Checks: npm test && npm run lint

## Goal

People can work in several workspaces, each with its own members and its own bill.

## Epic acceptance

- A person can create a workspace, invite members and switch between workspaces.
- Each workspace gets its own invoice.
- Every change to members or billing shows in the audit log.

## Decisions

- Work items 2 and 3 both touch the settings page, so their claims split it into separate files.
- Invitations expire after 7 days, as agreed on 3 Dec 2026.

## Shared files

- package.json
- package-lock.json
- CHANGELOG.md
- src/routes.ts

## Decisions waiting

- Item 3: Should a workspace with unpaid invoices stay readable?
  - A: Read only until paid. Safe for members, but income is delayed.
  - B: Locked after 14 days. Stronger, but needs a new email.
  - Recommendation: A, because it needs no new outward-facing message.

## Requests

- Item 2: add the route /invite/:token to src/routes.ts.

## Overview

<!-- overview:start -->
```text
Work items  ████░░░░░░░░░░░░  1/4 done · 1 in progress · 0 planned · 1 upcoming · 1 blocked
Steps       ██████████░░░░░░  3/5 committed · 0 doing · 1 in review · 1 blocked · 0 todo

#121 Workspace model ............. done          ■■
├── #122 Invite members .......... in progress   ■□
│   └── #124 Audit log ........... upcoming        needs #122, #123
└── #123 Billing per workspace ... blocked       □  waiting on you, see Decisions waiting
    └── #124 Audit log (above)
```

```mermaid
flowchart LR
  w1["#121 Workspace model"]:::done
  w2["#122 Invite members"]:::progress
  w3["#123 Billing per workspace"]:::blocked
  w4["#124 Audit log"]:::upcoming
  w1 --> w2
  w1 --> w3
  w2 --> w4
  w3 --> w4
  classDef done fill:#e3f1e6,stroke:#2f7d43,color:#1b1b1b
  classDef progress fill:#e2ecf8,stroke:#2b5fa8,color:#1b1b1b
  classDef planned fill:#f7f0dc,stroke:#8a6d1f,color:#1b1b1b
  classDef upcoming fill:#f2f2f2,stroke:#8c8c8c,color:#1b1b1b
  classDef blocked fill:#f8e3e1,stroke:#a8362b,color:#1b1b1b
```
<!-- overview:end -->

## Work items

### 1. Workspace model

- Status: done
- Issue: #121
- Needs: none
- Branch: feature/121-workspace-model
- Claim: src/workspace/**, tests/workspace/**
- Risk: low
- Merged: 4c1e7a2
- Delivers: a workspace that owns projects, with the current user as owner
- Acceptance: a new account gets one workspace; projects belong to exactly one workspace

#### 1. Add the workspace table

- Status: done
- Commit: 9b03d4e
- Files: src/workspace/model.ts, tests/workspace/model.test.ts
- Acceptance: a workspace has a name and an owner
- Verify: npm test -- workspace
- Nits:
- Escalation:

#### 2. Move projects into workspaces

- Status: done
- Commit: 1f6a2c8
- Files: src/workspace/projects.ts, tests/workspace/projects.test.ts
- Acceptance: every project has a workspace; existing projects move to the owner's workspace
- Verify: npm test -- workspace
- Nits:
- Escalation:

### 2. Invite members

- Status: in progress
- Issue: #122
- Needs: #121
- Branch: feature/122-invite-members
- Claim: src/invites/**, tests/invites/**, src/settings/members.tsx
- Risk: high
- Merged:
- Delivers: owners invite people by email, and they join on accepting
- Acceptance: an invitation link works once and expires after 7 days

#### 1. Send invitations

- Status: done
- Commit: 7d2e91b
- Files: src/invites/send.ts, tests/invites/send.test.ts
- Acceptance: an owner can invite an email address; a second invitation replaces the first
- Verify: npm test -- invites
- Nits:
- Escalation:

#### 2. Accept invitations

- Status: review 1/3
- Commit:
- Files: src/invites/accept.ts, src/settings/members.tsx, tests/invites/accept.test.ts
- Acceptance: the link adds the person as a member once, and fails after 7 days
- Verify: npm test -- invites
- Nits:
- Escalation:

### 3. Billing per workspace

- Status: blocked
- Issue: #123
- Needs: #121
- Branch: feature/123-billing-per-workspace
- Claim: src/billing/**, tests/billing/**, src/settings/billing.tsx
- Risk: high
- Merged:
- Delivers: each workspace has its own plan and invoice
- Acceptance: changing one workspace's plan leaves the others alone

#### 1. Plan per workspace

- Status: blocked
- Commit:
- Files: src/billing/plan.ts, tests/billing/plan.test.ts
- Acceptance: the plan belongs to the workspace, not the account
- Verify: npm test -- billing
- Nits:
- Escalation: waiting on the decision about unpaid invoices

### 4. Audit log

- Status: upcoming
- Issue: #124
- Needs: #122, #123
- Branch:
- Claim:
- Risk:
- Merged:
- Delivers: owners see who changed members or billing, and when
- Acceptance: every invitation, removal and plan change shows in the log with its author and time
~~~

## Rules

- Write the file when the functional plan is approved, and update it after every status change, before doing anything else.
- Run `render` after every change to a status, then `check`. Never edit the overview by hand.
- When a work item is `blocked`, add its question to `Decisions waiting`. Remove the entry once the person answers, and record the answer in `Decisions`.
- Workers never edit the state file. They reply to the coordinator, and the coordinator writes it.
