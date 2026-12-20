---
name: dev-workflow
description: Plan and build any change that takes more than one commit, such as a feature, redesign, migration or refactor. Asks only the questions the repo can't answer, then builds the change as reviewed steps, one commit each, with a progress file that survives new sessions. Use it before planning such a change, when asked to evaluate something and create a plan or to implement a plan, right after a plan is approved and before writing code, and when continuing or resuming the work. Plan inside it instead of another planning or brainstorming skill. After approval, continue here instead of going straight to code. Skip it for a change that fits in one commit. For work that splits into several issues or needs parallel agents, use the symphony skill instead.
---

# PlainBytes development workflow

This skill plans the change and sets the workflow. The harness does the rest: implement with it, and review with its code review tool or a subagent. This skill adds what no harness knows: a short planning pass that writes nothing but the progress file, the settings asked up front, the review limit, and one commit per step under the `git-conventions` skill in the plainbytes-repo plugin.

Work that splits into several issues, or needs parallel agents over a long run, belongs to the `symphony` skill instead: it runs each issue-sized work item with this skill's loop. Everything smaller, from two commits up to one plan of several steps, stays here.

## 1. Plan

1. **Plan here,** as [references/planning.md](references/planning.md) describes: read the repo first, ask only what it can't answer, in rounds of up to four questions with a recommended answer each, and stop once someone else could build the plan. Use the harness's plan mode when it has one. Don't hand off to another planning or brainstorming skill, and don't write spec or plan documents. The plan goes into the progress file only. If another planning skill has already run, take what it found and continue here. When a plan is approved, don't start coding: finish this section first.
2. **Break the plan into steps.** A step is one logical change and one commit. It leaves the repo passing its checks, and it has acceptance criteria and a verify command that proves them. Order the steps so each builds on the last.
3. **Ask the settings** as the last round of planning questions, with the defaults filled in:

   | Setting | Options | Default |
   |---------|---------|---------|
   | Execution | `native`: this session implements each step. `agentic`: a fresh subagent implements each step | `native` up to 3 steps, `agentic` above |
   | Isolation | `branch`, or `worktree` for a separate folder so the current checkout stays free | `branch` |
   | Pause before commit | `yes`: stop after each confirm so the person can review the change before it is committed | `no` |
   | Fix nits | `yes`: send review nits back to the do step too. Costs more review rounds | `no` |
   | Monitor PR | `yes`: after the pull request opens, watch checks and comments with the `dev-pr` skill | `yes` |

4. **Get approval** of the goal, decisions, steps and settings, shown together once, before writing any code.
5. **Propose an issue.** If the work started from an issue, record its number and skip this. Otherwise draft one and show it.
   - **Title:** in commit subject style.
   - **Body:** one to three sentences on what the change does and why, then the steps as a task list, then the main decisions.
   - **Template:** use the repo's issue template if `.github/ISSUE_TEMPLATE/` has one that fits.
   - **No session links:** keep session links out of the issue, as `git-conventions` says.

   Ask whether to create it. Create it only on a yes, with `gh issue create --title "<title>" --body-file <file>`, and use its number from here on. On a no, record `Issue: none`.
6. **Write the progress file** in the format in [references/progress-file.md](references/progress-file.md), and tell the person its path.
7. **Create the branch** named as `git-conventions` says, with the issue number when there is one. For a worktree, use the harness's worktree support, or `git worktree add ../<repo>-<branch-tail> -b <branch>`, and work in that folder from here on.

A change that fits in one step, or a plan that turns out to be one, skips the progress file and the worktree: propose the issue, create the branch, then do, review and confirm it once.

## 2. For each step: do, review, confirm

Read the progress file and take the first step that isn't `done`. Set it to `doing`.

### Do

- **Native:** implement the step in this session.
- **Agentic:** dispatch a fresh subagent with the harness's subagent tool. Give it the step's section of the progress file, the repo's check command, and the review findings to fix, if any. Ask it to leave the change uncommitted and to reply with a short summary and the files it changed. It gets the step, not this conversation.

### Review

1. Review the uncommitted change (`git diff`, plus `git status` for new files) against the step's acceptance criteria. Use the harness's code review tool when it has one. Otherwise dispatch a fresh subagent that gets only the step and the diff, so it judges the change and not the reasoning behind it.
2. Sort the findings into `blocking` (wrong, missing, breaks a criterion or a repo rule) and `nit` (works, but could be better).
3. If there are blocking findings, or nits with "Fix nits" set to `yes`, send them back to the do step. Record the round in the step's status as `review 1/3`, `review 2/3` or `review 3/3`.
4. **After the third round still has findings to fix, stop.** Set the step to `blocked`. Write the escalation into the step: what was tried, which findings keep coming back, and two or three ways forward. Then ask the person to choose. Hold off on further steps until they answer.

Record leftover nits in the step's `Nits` line, so the pull request can mention them.

### Confirm

1. Run the step's verify command and the repo's checks, as section 5 of `git-conventions` describes. Check each acceptance criterion against the result. A failure goes back to the do step as a blocking finding, and counts as a review round.
2. With "Pause before commit" set to `yes`, show a short summary of the change and the commit message, then wait for the person to approve it.
3. Commit with a message that follows `git-conventions`. Set the step to `done`, record the commit's short SHA, and update the progress file.

Then take the next step. The progress file holds everything the next step needs, so a long feature can continue in a fresh session.

## 3. When the plan changes

When a step turns out wrong or too big, stop and say so. Agree on the new or changed steps with the person, update the progress file, then carry on. Steps that are already `done` stay as they are, and a fix to one is a new step.

## 4. Finish

When every step is `done`, run the repo's full checks once more, then use the `dev-pr` skill to propose the pull request.

## Resuming

The progress file sits in the repo's git folder, so every worktree of the repo sees it:

```sh
ls "$(git rev-parse --git-common-dir)/plainbytes-dev/"
```

Open the file for the current branch, check that the branch and the last recorded commit match `git log`, then continue at section 2.
