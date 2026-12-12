# Coordinator

How the coordinator runs the epic once the functional plan is approved: what starts when, how work items stay out of each other's way, how they are reviewed and merged, and when the person is asked. The coordinator is the session that loaded the skill. It stays on the integration branch in the repo's main checkout, or on main with `PR per item`, and it is the only one that writes the state file.

## Scheduling

There are no waves. Run `node scripts/state.mjs ready <file>` after every change to a status, and act on what it lists:
- **Plan:** at most one work item at a time, as [work-item-plan.md](work-item-plan.md) describes. Planning uses no build slot.
- **Start:** a `planned` work item whose needs are all `done`, while a build slot is free and its claim overlaps no claim that is held. The `Parallel work items` setting is the number of build slots.

A build slot is held by each work item in progress with steps, and by each blocked work item with a branch. A blocked work item keeps its claim too, so nothing that overlaps it starts until it's done or its branch is dropped.

While workers run, wait for their notifications. Don't poll, and don't read their output before they reply.

## Claims and shared files

Each work item may change only the paths in its `Claim`. Claims keep parallel work items out of each other's files, so their merges stay clean.

Shared files are listed in the state file's `Shared files`: lockfiles, manifests, generated files, the changelog, registrations, route tables, and anything else many work items would touch. Only the coordinator changes them:
- A worker that needs a shared file changed sends a request in its reply, such as "add the route /invite/:token to src/routes.ts".
- The coordinator adds it to `Requests`, starting with `- Item <n>:`. When a work item's plan is approved, the planner's requests go there too.
- At merge, the coordinator applies the work item's requests.
- When a step can't pass its verify without the change, the coordinator applies the request at once in the work item's worktree, as a commit of its own, and records that under `Decisions`.
- Remove each request from `Requests` once it has been applied, at merge or early.
- Generated files and lockfiles are regenerated with the repo's own command, never merged by hand.

A request that adds a dependency is a high-risk decision.

## Scope check

After every step, compare the change with the claim:

```sh
git -C <worktree> diff --name-only <base>        # tracked changes since the step's base
git -C <worktree> ls-files --others --exclude-standard   # new files
```

For a committed step, use `git -C <worktree> diff --name-only <commit>^ <commit>`. Any file outside the claim, or any shared file, is a blocking finding and goes back to the worker. If the work item really needs the path, widen the claim instead, check it again against the claims that are held, and record why under `Decisions`.

## Building by risk

Each step goes through `dev-workflow`'s do, review and confirm loop, with its limit of three review rounds. The work item's risk decides who does what.

Checks go by level. Workers and the confirm of a step run only the step's verify command. The full checks run at merge, and the epic acceptance at checkpoints.

**Low risk.** One worker builds the whole work item:
- It does each step, runs its verify, and commits it following `git-conventions`, then goes on to the next.
- When it replies, record each committed step's `Commit` and leave it `doing`. Run the scope check on each of its commits.
- Then one review covers the whole work item: `git diff <base>...<branch>`, where the base is the integration branch, or main with `PR per item`, against the work item's `Acceptance` and the steps' acceptance. Use the harness's code review tool when it has one, otherwise a fresh reviewer subagent that gets only the work item and the diff.
- Record the review's rounds on the last step, as `review 1/3`, `review 2/3` or `review 3/3`. Blocking findings, and nits with "Fix nits" set to `yes`, go to a fix worker, which fixes them in new commits.
- When the review passes, set every step to `done`.

**High risk.** One worker per step:
- The worker leaves the step uncommitted.
- Run the scope check, then review the step as `dev-workflow` does.
- Confirm it as `dev-workflow` does, but run only the step's verify in the worktree, then commit.

With "Pause before commit" set to `yes`, every work item is built like a high-risk one, so the person can approve each commit. Keep the summaries short, since several work items may ask at once.

Record each step's status, commit and nits in the state file as the replies come in. A step that still has findings after the third round sets the step and its work item to `blocked`, with an escalation.

## Merging

This applies with an integration branch. With `PR per item`, follow "PR per item" in the skill instead: the same steps 1 to 3 on the work item's branch, rebasing it onto `origin/main` before its pull request opens, then a pull request instead of the merge.

Merge a work item as soon as its last step is `done` and its review has passed. In the coordinator's checkout, on the integration branch:

1. Rebase the work item's branch onto the integration branch, in its worktree. The work item's branch has no pull request yet, so rebasing it is safe. Never rebase the integration branch itself.
2. Apply its requests for shared files, regenerate the generated files and lockfiles, and commit them together as one commit on its branch. Remove the applied requests from `Requests`.
3. Run the full checks from the state file's `Checks` in the worktree. A failure goes back to a worker as a blocking finding.
4. Merge it with `git merge --no-ff <branch>`, with a merge commit message that follows `git-conventions` and names the issue.
5. Record the merge commit's short SHA under `Merged`, set the work item to `done`, then remove the worktree and the branch.

Merging one work item can unlock the next on its path, so run `ready` right after.

## Conflicts

A conflict in text only, such as two imports added to the same list, is resolved by the coordinator during the rebase.

**Critical conflicts** go to the person when the Human decisions setting is `critical` or `all`:
- a merge conflict in behaviour, not text: both sides change what the code does, and keeping one breaks the other
- claims that can only be separated by changing the functional plan
- work items that keep colliding, after they've been run one after the other once

When two work items collide twice, by overlapping changes, scope findings into each other's paths or rebase conflicts, run them one after the other: add a need from the later one to the earlier one, and record why under `Decisions`.

## Human decisions

The Human decisions setting says when to stop and ask the person:
- `critical` (the default): critical conflicts and high-risk decisions.
- `all`: those, plus any technical choice outside the approved plan.
- `none`: the coordinator decides everything, and records each choice and its reason under `Decisions`.

**High-risk decisions:**
- public API: adding, changing or removing it
- data schema or a migration
- security, auth or permissions
- a new dependency
- anything irreversible or outward-facing, such as emails, published packages, deleted data or external calls
- dropping or reshaping acceptance, for a work item or the epic
- anything the planner or a worker marks as high risk

Whatever the setting, changes to the functional plan are agreed with the person, and a step blocked after three review rounds or a work item blocked after a failed retry waits for them.

To escalate, follow the skill's escalation section. Write the entry in `Decisions waiting` so the person can answer without reading anything else: the question in one line, two or three options with their main trade-off, and a recommendation with its reason.

## Failures and retries

A worker that fails, stops early, or replies with nothing useful gets one retry: a fresh worker with the same brief, plus what went wrong and the state of the worktree. When the retry fails too, set the work item to `blocked`, with an entry in `Decisions waiting` that says what was tried and offers ways forward, such as replanning the work item or splitting it.

Before a retry, check the worktree with `git -C <worktree> status`. Keep a half-done change when it looks sound, and tell the new worker to continue from it. Otherwise reset to the last commit.

## Checkpoints

At each checkpoint in the `Checkpoints` setting, once the work items it follows are merged:
1. Merge main into the integration branch with `git fetch && git merge origin/main`, if main has moved. Never rebase the integration branch.
2. Run the full checks.
3. Check the parts of the epic acceptance that should hold by now.
4. Show the person the overview and the result in a few lines, then carry on.

A failure needs a fix. A new work item for it is a change to the functional plan, so agree on it with the person first, as "When the plan changes" in the skill says.

## Models by role

Give each role the model the `Models` setting names. When the person has no preference, recommend:
- **Planner:** the strongest model, since a wrong plan costs the most.
- **Worker:** a fast, capable model for low-risk work items, and the strongest for high-risk ones.
- **Reviewer:** the strongest model, and one that differs from the worker's when the harness offers a choice.

The coordinator is this session, on whatever model it runs.

## Keeping context small

A long run stays in one session only if the coordinator's context stays small:
- Read the state file and the workers' short replies. Never read their transcripts.
- Look at file names with `git diff --name-only`, not at whole diffs. The reviewer reads the diff.
- Give each subagent only its brief: the work item or step, never this conversation.
- Keep everything that matters in the state file, so a fresh session can take over at any time.
