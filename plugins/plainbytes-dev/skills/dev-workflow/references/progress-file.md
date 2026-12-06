# Progress file

One Markdown file per branch. It holds the settings and the state of every step, so any session can pick up the work.

## Where it lives

```sh
dir="$(git rev-parse --git-common-dir)/plainbytes-dev"
file="$dir/<branch>.md"   # feature/78-span-indexof -> .git/plainbytes-dev/feature/78-span-indexof.md
mkdir -p "$(dirname "$file")"
```

It lives inside the git folder:
- Every worktree of the repo shares it.
- It is never committed.
- It needs no `.gitignore` entry.

It stays on this machine. Delete it once the pull request merges.

## Format

Keep the headings and field names exactly, so a later session can find its place. Statuses are `todo`, `doing`, `review n/3`, `blocked` and `done`.

```markdown
# Span IndexOf

Branch: feature/78-span-indexof
Issue: #78
Pull request: none

## Settings

- Execution: agentic
- Isolation: worktree (../Spans-78-span-indexof)
- Pause before commit: no
- Fix nits: no
- Monitor PR: yes
- Checks: npm test && npm run validate

## Goal

Callers can search a span without copying it into an array first.

## Decisions

- IndexOf takes a ReadOnlySpan, so it works for both span types.

## Steps

### 1. Add IndexOf for single values

- Status: done
- Commit: 3f2a9c1
- Files: src/Spans.cs, tests/SpansTests.cs
- Acceptance: finds the first match, returns -1 when there is none, allocates nothing
- Verify: dotnet test --filter IndexOf
- Nits: the loop could use Vector<T> later

### 2. Add IndexOf for sequences

- Status: review 2/3
- Commit:
- Files: src/Spans.cs, tests/SpansTests.cs
- Acceptance: finds a sub-span, empty needle returns 0
- Verify: dotnet test --filter IndexOf
- Nits:
- Escalation:
```

## Rules

- Write the file when the plan is approved, and update it after every status change, before doing anything else.
- `Issue` holds the issue number when there is one, or `none`. The `dev-pr` skill turns it into `Fixes #n`.
- `Decisions` records the choices made while planning and any made later, the assumptions the plan rests on, and what was left out of scope. The pull request body draws on it.
- When a step is `blocked`, `Escalation` holds what was tried, which findings keep coming back, and the options put to the person. Clear it when the step moves on.
