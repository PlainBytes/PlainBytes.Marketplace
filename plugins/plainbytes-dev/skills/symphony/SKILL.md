---
name: symphony
description: Plan and run large work as an epic of issue-sized work items, built by parallel agents along their dependency paths. One coordinator plans the goal and work items with the person once, plans each work item just in time, builds it in its own branch and worktree as reviewed steps, merges it, and keeps a local state file that draws the progress as text. Use it for work that splits into several issues or needs parallel agents over a long run, such as a new product area, a large migration or a redesign across many parts. Use it before planning such work, when asked to evaluate it and create a plan or to implement a plan of that size, right after such a plan is approved and before writing code, and when continuing or resuming an epic that has a state file. Plan inside it instead of dev-workflow or another planning skill for work of that size. Skip it for work that fits one dev-workflow plan of a few commits, and use dev-workflow instead.
---

# PlainBytes symphony

This skill runs work too large for one plan. One coordinator, this session, runs issue-sized work items along their dependency paths, several at once, and keeps a state file that draws the progress as text. It builds on the `dev-workflow` skill and adds what that skill doesn't do: a functional plan approved once, a plan per work item made just in time, parallel work items with claimed paths, merging into an integration branch, and escalation to the person only when it matters.

Use `dev-workflow` instead when the work fits one plan of a few commits. When planning shows the work is that small, say so and switch to it.

## The three levels

- **Epic:** the whole piece of work. It has a goal, an epic acceptance and an integration branch, and usually a parent issue.
- **Work item:** about one issue. It has its own branch and worktree, and is merged into the integration branch when it's done.
- **Step:** a `dev-workflow` step inside a work item: one logical change, one commit, with the same fields and statuses.

The state file holds all three. Its format, statuses and rules are in [references/state-file.md](references/state-file.md). Read it before writing the file.

## The script

`scripts/state.mjs` checks the state file and draws its overview. Paths are relative to this skill's folder. Run it from there, or give the script's full path. Always pass the state file as an absolute path:

```sh
node scripts/state.mjs check <file>    # lists problems, exits non-zero when there are any
node scripts/state.mjs ready <file>    # the work item to plan next, and the ones that can start
node scripts/state.mjs render <file>   # redraws the overview, changes nothing else
```

Get the absolute path with `echo "$(cd "$(git rev-parse --git-common-dir)" && pwd)/plainbytes-dev/symphony/<epic-slug>.md"`.

After every change to a status, run `render`, then `check`. Never edit the overview by hand.

## 1. Plan the epic

1. **Plan the functional plan with the person,** as [references/functional-plan.md](references/functional-plan.md) describes. Use the planning approach of `dev-workflow` (read the repo first, ask only what it can't answer, in rounds of up to four questions with a recommended answer each), with one difference: this plan names no files and no steps. It holds the goal, the work items with what each delivers and its acceptance in behaviour, the needs between them, the epic acceptance, the checkpoints and what's out of scope. Use the harness's plan mode when it has one. Don't write spec or plan documents.
2. **Ask the settings** as the last round of planning questions, with the defaults filled in:

   | Setting | Options | Default |
   |---------|---------|---------|
   | Parallel work items | How many work items are built at once. Planning uses no slot | 2, or 3 above six work items |
   | Work items as issues | `none`, `parent issue` with a task list, or `issue per item` under a parent | `issue per item` |
   | Integration | `integration branch` with one pull request to main, or `PR per item` | `integration branch` |
   | Approve work item plans | `person`, or `coordinator` | Recommend one: `person` when the work items are risky or unclear |
   | Human decisions | `critical`: stop and ask for critical conflicts and high-risk decisions. `all`: also for any technical choice outside the approved plan. `none`: the coordinator decides and records why | `critical` |
   | Checkpoints | Where to stop and check the epic acceptance | Where dependency paths join |
   | Models | The model for each role: planner, worker, reviewer | As in [references/coordinator.md](references/coordinator.md) |
   | Pause before commit | As in `dev-workflow` | `no` |
   | Fix nits | As in `dev-workflow` | `no` |
   | Monitor PR | As in `dev-workflow` | `yes` |

   `dev-workflow`'s Execution and Isolation settings don't apply: every step is built by a fresh subagent, and every work item in its own worktree.

   Find the repo's check command as `dev-workflow` does, from section 5 of the `git-conventions` skill in the plainbytes-repo plugin, and show it with the settings so the person can correct it. It becomes the `Checks` setting.
3. **Get approval** of the goal, the work items with their needs, the epic acceptance, the checkpoints, the decisions and the settings, shown together once, before any setup. The functional plan is approved once. Later changes go through section 4.

## 2. Set up

1. **Propose the issues** as the "Work items as issues" setting says. Draft each one as `dev-workflow` drafts its issue: a title in commit subject style, one to three sentences on what it delivers and why, and its acceptance, with no session links, as `git-conventions` says. With a parent issue, list the work items in it as a task list, and start each work item's issue with `Part of #<parent>`. Show them all at once and ask whether to create them. Create them only on a yes, with `gh issue create --title "<title>" --body-file <file>`, parent first. On a no, record `none`.
2. **Create the integration branch** from main, named as `git-conventions` says, with the parent issue number when there is one, such as `feature/120-workspaces`, and without it when there is none, such as `feature/workspaces`. This session stays on it from here on. With `PR per item` there is none, and this session stays on main.
3. **Write the state file** in the format in [references/state-file.md](references/state-file.md). Every work item starts `upcoming`, with empty `Branch`, `Claim`, `Risk` and `Merged`. Write the approved check command to the `Checks` setting. Fill in `Shared files` from the repo: lockfiles, manifests, generated files, the changelog, registrations and route tables. Run `render` and `check`, and tell the person its path.

## 3. The coordinator loop

Repeat until every work item is `done`. Detail for each part is in [references/coordinator.md](references/coordinator.md).

1. **Ask what's ready:** run `ready`. It names at most one work item to plan, and the ones that can start.
2. **Plan a work item** when `ready` names one. Set it to `in progress`, then dispatch a fresh planner with the brief in [references/worker-brief.md](references/worker-brief.md). It reads the current integration branch and uses `dev-workflow`'s planning approach, but sends its questions to the coordinator, not the person. It returns steps, a claim, a risk and its questions. Check and approve the plan as [references/work-item-plan.md](references/work-item-plan.md) describes, then write the steps, `Claim` and `Risk` into the state file and set the work item to `planned`. Planning runs one work item at a time, ahead of the build slots.
3. **Start a work item** when `ready` lists it: its needs are merged, a slot is free and its claim overlaps no claim that is held. Create its branch from the integration branch, or from main with `PR per item`, as `feature/<issue>-<summary>`, or `feature/<summary>` when it has no issue, and its worktree with the harness's worktree support, or `git worktree add ../<repo>-<branch-tail> -b <branch>`. Fill in `Branch` and set it to `in progress`.
4. **Build its steps** with `dev-workflow`'s do, review and confirm loop, run by workers in the work item's worktree. What differs:
   - Workers run as background agents, so several work items move at once. Wait for their notifications instead of polling.
   - Review goes by the work item's risk. `low`: one worker builds and commits all the steps, and one review covers the whole work item at the end. `high`: one worker and one review per step.
   - After every step, run the scope check: `git diff --name-only` against the claim. A file outside it is a blocking finding.
   - Workers never change shared files or the state file. They send requests and questions in their reply, and the coordinator handles them.
5. **Merge the work item** when its steps are `done`. With an integration branch: rebase the work item's branch onto the integration branch, apply its requests for shared files, regenerate generated files, run the full checks, and merge it. Record `Merged`, set it to `done`, and remove the worktree and the branch. Merge each work item as soon as it's done. With `PR per item`, see "PR per item" below.
6. **Render and check** the state file after every change to a status.
7. **At a checkpoint,** merge main into the integration branch with `git fetch && git merge origin/main`, run the full checks, and check the parts of the epic acceptance that should hold by now. Show the person the overview and the result in a few lines, then carry on.

The coordinator reads the state file and the workers' short replies, never their transcripts. That keeps a long run inside one session.

## 4. When the plan changes

- **A work item's steps turn out wrong or too big:** stop that work item, replan its remaining steps with a fresh planner, and carry on. Steps that are `done` stay as they are, and a fix to one is a new step.
- **The functional plan has to change,** such as adding, splitting or dropping a work item, changing a `Delivers` or an acceptance, or changing the needs: agree on it with the person first, whatever the Human decisions setting. Then update the state file and the issues. A work item that is `done` stays as it is, and a fix to one is a new work item.
- **Work items keep colliding:** run them one after the other by adding a need between them, and record why under `Decisions`.

Record every change under `Decisions` with its date, written like `12 Dec 2026`.

## 5. Escalation

Ask the person only as the Human decisions setting says. The critical conflicts and high-risk decisions it refers to are listed in [references/coordinator.md](references/coordinator.md). Anything decided without the person goes under `Decisions` with the reason.

To escalate:
1. Set the work item to `blocked`. Once it has a branch, it keeps its branch, its claim and its slot.
2. Add the question to `Decisions waiting`, starting with `- Item <n>:`, with two or three options and a recommendation.
3. Tell the person with the harness's notifications or its question tool. Don't wait for the answer: other work items keep running unless they need this one.
4. When the person answers, record the answer under `Decisions` and remove the entry from `Decisions waiting`. Then restore the work item's status from what it holds:
   - no steps: `upcoming`. It is planned again, with the answer in `Decisions`, when `ready` offers it.
   - steps but no branch: `planned`.
   - a branch: `in progress`.

A step that still has findings after its third review round blocks its work item as in `dev-workflow`, and a worker that fails twice blocks it too, whatever the Human decisions setting.

## 6. Finish

When every work item is `done`:
1. Merge main into the integration branch with `git fetch && git merge origin/main`, run the full checks, and check every line of the epic acceptance. A failure is a plan change, as in section 4.
2. Use the `dev-pr` skill to propose the pull request from the integration branch, with the state file as its source: the goal, the main decisions, and the work items with `Fixes #n` for each issue and for the parent. Recommend merging it with a merge commit, not a squash, as `git-conventions` allows when every commit is clean, so each work item's commits stay on main, and say so in the body. Record its number as `Pull request`.
3. Remove what's left of the work item branches and worktrees.

Agents never merge a pull request.

## PR per item

With the `Integration` setting at `PR per item`, there is no integration branch and no merge by the coordinator. What differs:
- The coordinator stays on main, and keeps it up to date with `git pull`.
- Work item branches start from main.
- When a work item's steps are `done` and its review has passed, rebase its branch onto `origin/main`, apply its requests for shared files on its branch, regenerate generated files, and run the full checks. Then propose its pull request to main with `dev-pr`, with `Fixes #n` for its issue, and record its number on the work item as `Pull request: #n`.
- The work item stays `in progress`, with every step `done`, until its pull request merges. It keeps its slot and its claim, so work items that need it wait.
- On every pass of the coordinator loop, and when resuming, check each open work item pull request with `gh pr view <n> --json state,mergeCommit`. Once its state is `MERGED`, set the work item to `done`, fill in `Merged` with the merge commit's short SHA, then remove the worktree and the branch.
- Checkpoints and the finish check the epic acceptance on main. There is no epic pull request.

## Resuming

The state file sits in the repo's git folder, so every worktree of the repo sees it:

```sh
ls "$(git rev-parse --git-common-dir)/plainbytes-dev/symphony/"
```

Open the epic's file, then:
1. Run `check` and `render`, and fix any problem it lists first.
2. Compare it with the repo: the integration branch and each `Merged` with `git log`, and each work item in progress with `git worktree list` and its branch's commits. A step marked `doing` with a `Commit` is committed and waits only for its work item's review. A step marked `doing` without one may have work left uncommitted in its worktree. Hand that to the next worker as the state to continue from. With `PR per item`, check each work item's `Pull request` with `gh pr view <n> --json state,mergeCommit`, as in "PR per item".
3. Background agents don't outlive the session. Every work item that was `in progress` needs a new worker, and one in planning a new planner. Remove leftover `../<repo>-plan-<n>` worktrees that `git worktree list` shows, since their planners are gone.
4. Go through `Decisions waiting` with the person, then continue at section 3.
