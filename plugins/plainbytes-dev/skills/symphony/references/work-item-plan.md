# Work item plan

How a work item gets its steps, claim and risk, just before it is built. The planner works against the integration branch as it is then, with every work item it needs already merged, so its plan fits the real code and not a guess made at the start.

## When

`node scripts/state.mjs ready <file>` names the work item to plan: the first `upcoming` one whose needs are all `done`. It names none while another is being planned, so planning runs one work item at a time. Planning uses no build slot, so the next work item is planned while others are built.

Set the work item to `in progress` before dispatching the planner. With no steps yet, the overview shows it as `in progress (planning)`.

## The planner

Dispatch a fresh subagent with the harness's subagent tool, on the planner model from the `Models` setting. Give it the planner brief from [worker-brief.md](worker-brief.md), filled in. It gets the work item, not this conversation.

Pin what the planner reads, so work items merged while it plans don't change it:
1. Note the integration branch's current commit with `git rev-parse HEAD`, or main's with `PR per item`.
2. Create a detached worktree at that commit: `git worktree add --detach ../<repo>-plan-<n> <sha>`.
3. Give its path and the commit in the brief.
4. Remove it with `git worktree remove ../<repo>-plan-<n>` once the plan is final, after any follow-up questions to the same planner.

The planner:
- reads the repo in that worktree only
- uses `dev-workflow`'s planning approach: look before asking, then write steps that are one logical change and one commit each, with files, acceptance and a verify command
- sends its questions to the coordinator in its reply, never to the person
- writes nothing: no files, no branch, no state file

## Questions

The planner returns its questions with options and a recommendation. Answer each from the functional plan, `Decisions` and the repo. When a question can't be answered that way, or is a high-risk decision, handle it as the Human decisions setting says (see [coordinator.md](coordinator.md)). When it needs the person, follow the escalation steps in the skill: the work item goes `blocked`, with an entry in `Decisions waiting`, and is planned again once the person answers. Otherwise decide, and record why under `Decisions`. Then send the answers back to the same planner, or to a fresh one with the answers in its brief, for a final plan.

## Claim

The claim lists the paths the work item may change, as globs separated by commas. A path without wildcards also claims everything below it.

Check the claim:
- It covers every file in the steps' `Files`, tests included.
- It is as narrow as the steps allow. `src/invites/**` is better than `src/**`.
- It leaves out the shared files. A work item that needs a shared file changed sends a request instead.
- It doesn't overlap a claim held by another work item. When it does, it can still be approved, but the work item waits until the other is done. If two claims can only be separated by changing the functional plan, that is a critical conflict.

## Risk

The risk is `high` when any step touches one of the high-risk decisions in [coordinator.md](coordinator.md), or when the planner marks it high. Otherwise it is `low`. When unsure, choose `high`.

The risk sets how the work item is built and reviewed, as [coordinator.md](coordinator.md) describes: `low` gets one worker and one review at the end, `high` gets one worker and one review per step.

## Approval

Check the plan against the work item before approving it:
- The steps together deliver `Delivers` and meet `Acceptance`, and nothing more.
- Each step leaves the repo passing its checks, and builds on the one before.
- The claim and the risk pass the checks above.
- Nothing in it changes the functional plan. If it would, stop: that is a plan change, as in the skill.

Then approve it as the "Approve work item plans" setting says:
- `coordinator`: approve it yourself when it passes, and send it back to the planner once when it doesn't.
- `person`: write the steps, `Claim` and `Risk` into the state file and set the work item to `planned` first, then show the person the steps, the claim and the risk in a few lines. Other work items keep building meanwhile, and the next work item can be planned, since the one under review already has steps and counts as `planned` for `check` and `ready`. Set `Plan approval: waiting` on it: `ready` doesn't start it and lists it under "Plan awaiting approval", and the overview shows it as `planned (awaiting approval)`. Once the person approves, empty the field. When they ask for changes, replan it.

Write the plan into the state file once it's approved, or before showing it with `person`: write the steps under the work item as `#### <n>. <title>` sections with status `todo`, fill in `Claim` and `Risk`, add the planner's requests to `Requests`, set the work item to `planned`, and run `render` and `check`.

## Replanning

When a work item's steps turn out wrong or too big while it's built, dispatch a fresh planner with the work item, the steps that are `done` and what went wrong. Steps that are `done` stay as they are. The new steps follow them, and go through approval again. A claim that grows is checked again against the claims that are held.
