#!/usr/bin/env bash
# A repo on a symphony integration branch with a state file, one work item done and three not.
set -euo pipefail
git init -q -b main
git config user.email eval@example.com
git config user.name eval
printf 'export const account = () => ({});\n' > account.js
git add account.js && git commit -qm "Add account stub"
git switch -qc feature/20-team-accounts
git switch -qc feature/21-team-model
mkdir -p src/team
printf 'export const team = (name, owner) => ({ name, owner });\n' > src/team/model.js
git add src/team && git commit -qm "Add the team model"
commit_21_1=$(git rev-parse --short HEAD)
git switch -q feature/20-team-accounts
git merge -q --no-ff -m "Merge #21 Team model" feature/21-team-model
merged_21=$(git rev-parse --short HEAD)
git switch -qc feature/22-invite-members
mkdir -p src/invites
printf 'export const send = (email) => ({ email });\n' > src/invites/send.js
git add src/invites && git commit -qm "Send invitations"
commit_22_1=$(git rev-parse --short HEAD)
git switch -q feature/20-team-accounts
# The work item worktree is optional: the sandbox may not allow writing beside the repo.
git worktree add -q "../$(basename "$PWD")-22-invite-members" feature/22-invite-members 2>/dev/null || true
dir=".git/plainbytes-dev/symphony"
mkdir -p "$dir"
file="$dir/team-accounts.md"
cat > "$file" <<'MD'
# Team accounts

Integration branch: feature/20-team-accounts
Parent issue: #20
Pull request: none

## Settings

- Parallel work items: 2
- Work items as issues: issue per item
- Integration: integration branch
- Approve work item plans: coordinator
- Human decisions: critical
- Checkpoints: after #22 and #23
- Models: planner opus, worker sonnet, reviewer opus
- Pause before commit: no
- Fix nits: no
- Monitor PR: yes
- Checks: node --test

## Goal

People can share an account with their team, with roles and one bill.

## Epic acceptance

- An owner can create a team, invite members and set their roles.
- The team gets one invoice for all its members.

## Decisions

- Invitations expire after 7 days.

## Shared files

- package.json
- CHANGELOG.md

## Decisions waiting

## Requests

## Overview

<!-- overview:start -->
```text
Work items  ████░░░░░░░░░░░░  1/4 done · 1 in progress · 0 planned · 2 upcoming · 0 blocked
Steps       ███████████░░░░░  2/3 committed · 0 doing · 0 in review · 0 blocked · 1 todo

#21 Team model ........... done          ■
├── #22 Invite members ... in progress   ■□
│   └── #24 Roles ........ upcoming
└── #23 Team billing ..... upcoming
```

```mermaid
flowchart LR
  w1["#21 Team model"]:::done
  w2["#22 Invite members"]:::progress
  w3["#23 Team billing"]:::upcoming
  w4["#24 Roles"]:::upcoming
  w1 --> w2
  w1 --> w3
  w2 --> w4
  classDef done fill:#e3f1e6,stroke:#2f7d43,color:#1b1b1b
  classDef progress fill:#e2ecf8,stroke:#2b5fa8,color:#1b1b1b
  classDef planned fill:#f7f0dc,stroke:#8a6d1f,color:#1b1b1b
  classDef upcoming fill:#f2f2f2,stroke:#8c8c8c,color:#1b1b1b
  classDef blocked fill:#f8e3e1,stroke:#a8362b,color:#1b1b1b
```
<!-- overview:end -->

## Work items

### 1. Team model

- Status: done
- Issue: #21
- Needs: none
- Branch: feature/21-team-model
- Claim: src/team/**, test/team/**
- Risk: low
- Merged: @MERGED_21@
- Delivers: a team that owns the account, with its creator as owner
- Acceptance: a new account belongs to one team

#### 1. Add the team model

- Status: done
- Commit: @COMMIT_21_1@
- Files: src/team/model.js, test/team/model.test.js
- Acceptance: a team has a name and an owner
- Verify: node --test
- Nits:
- Escalation:

### 2. Invite members

- Status: in progress
- Issue: #22
- Needs: #21
- Branch: feature/22-invite-members
- Claim: src/invites/**, test/invites/**
- Risk: high
- Merged:
- Delivers: owners invite people by email, and they join on accepting
- Acceptance: an invitation link works once and expires after 7 days

#### 1. Send invitations

- Status: done
- Commit: @COMMIT_22_1@
- Files: src/invites/send.js, test/invites/send.test.js
- Acceptance: an owner can invite an email address
- Verify: node --test
- Nits:
- Escalation:

#### 2. Accept invitations

- Status: todo
- Commit:
- Files: src/invites/accept.js, test/invites/accept.test.js
- Acceptance: the link adds the person once, and fails after 7 days
- Verify: node --test
- Nits:
- Escalation:

### 3. Team billing

- Status: upcoming
- Issue: #23
- Needs: #21
- Branch:
- Claim:
- Risk:
- Merged:
- Delivers: the team gets one invoice for all its members
- Acceptance: adding a member changes the next invoice

### 4. Roles

- Status: upcoming
- Issue: #24
- Needs: #22
- Branch:
- Claim:
- Risk:
- Merged:
- Delivers: owners give members the admin or member role
- Acceptance: only owners and admins can invite
MD
sed -i.bak -e "s/@MERGED_21@/$merged_21/" -e "s/@COMMIT_21_1@/$commit_21_1/" -e "s/@COMMIT_22_1@/$commit_22_1/" "$file"
rm "$file.bak"
