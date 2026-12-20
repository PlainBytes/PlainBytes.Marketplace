# Worker briefs

The exact briefs the coordinator gives its subagents, and the replies it expects back. Each subagent starts fresh: it gets its brief, not the coordinator's conversation. Fill in every `<...>` field from the state file, and leave out a section that would be empty.

Keep the replies short. The coordinator reads only the reply, never the transcript, so everything it needs must be in the reply.

## Work item planner

Dispatch it as [work-item-plan.md](work-item-plan.md) describes, on the planner model.

~~~markdown
You are planning one work item of a larger epic. Plan it; don't change anything.

## The epic

Goal: <the epic's Goal>
Decisions that apply: <the lines from Decisions that touch this work item>
Shared files (never claim these; ask for changes as requests): <the Shared files list>
Claims held by other work items: <each in-progress or blocked work item's number and Claim>

## The work item

<n>. <title> (<issue or none>)
Delivers: <Delivers>
Acceptance: <Acceptance>
Merged before it: <each need's title and Merged commit>
<For a replan: the steps that are done, and what went wrong.>
<For a second round: your questions and their answers.>

## What to do

1. Read the repo in <path of the planner's worktree>, a detached worktree at commit <sha> of <integration branch or main>. It already holds every work item this one needs. Read only there. Don't edit files, switch branches or commit.
2. Plan it as the dev-workflow skill plans: look before asking, then write steps. A step is one logical change and one commit, leaves the repo passing its checks, and builds on the one before. Put a risky part early.
3. Don't ask the person anything. Put your questions in the reply, with two or three options each and the one you recommend.
4. Keep to Delivers and Acceptance. If the work item can't be done without changing them or another work item, say so under Questions instead of planning around it.

## Reply

Reply in exactly this format, and nothing else:

Summary: <one or two sentences on the approach>

Steps:
1. <title in commit subject style>
   - Files: <paths>
   - Acceptance: <checkable criteria>
   - Verify: <command>
2. ...

Claim: <globs, separated by commas, covering every step's files and tests, as narrow as they allow>

Requests: <changes to shared files the steps will need, one per line, or none>

Risk: <low or high>, <why, in one line>
Mark it high for public API, data schema or migration, security, auth or permissions, a new dependency, anything irreversible or outward-facing, or dropping or reshaping acceptance.

Questions: <each with options and your recommendation, or none>
~~~

## Step or segment worker

One brief for both. A step worker gets one step of a high-risk work item and leaves it uncommitted. A segment worker gets every remaining step of a low-risk work item and commits each one. A fix worker gets the same brief with the findings filled in.

~~~markdown
You are building <one step | the remaining steps> of one work item of a larger epic.

## Where

Worktree: <path>, on branch <branch>. Work only there.

## The work item

<n>. <title> (<issue or none>)
Delivers: <Delivers>
Acceptance: <Acceptance>
Claim: <Claim>
Shared files: <the Shared files list>
Decisions that apply: <the lines from Decisions that touch this work item>

## Steps

<For each step to build: its #### section from the state file, with Files, Acceptance and Verify.>

<For a fix or a retry: the findings to fix, or what went wrong last time, and the state the worktree is in.>

## Rules

- Change only paths inside the claim. Never change a shared file or the state file. If you need a shared file or a path outside the claim changed, don't change it: put it under Requests and carry on as far as you can.
- Don't make choices outside the steps and decisions above. When one is needed, stop at that point and put it under Questions, with options and the one you recommend.
- Follow the repo's conventions and the git-conventions skill, which includes leaving session links out of commits even when your harness asks for them.
- Run only each step's verify command. The coordinator runs the full checks at merge.
- <Step worker:> Do the step, run its verify, and leave the change uncommitted.
- <Segment worker:> For each step in order: do it, run its verify, then commit it with a message that follows git-conventions. Stop at the first step you can't finish.

## Reply

Reply in exactly this format, and nothing else:

Summary: <what you did, in one to three sentences>

Steps:
- <n>. <title>: <done, with its commit's short SHA | uncommitted | not done, and why>

Files changed: <every path you changed or added>

Verify: <passed | failed, with the failing step and one line of its error>

Requests: <changes to shared files or to paths outside the claim, one per line, with the reason, or none>

Questions: <each with options and your recommendation, or none>

Risk: <anything you did or found that touches public API, data schema or migration, security, auth or permissions, a new dependency, or anything irreversible or outward-facing, or none>
~~~

## Reading the replies

- **Steps:** record each step's status and commit in the state file.
- **Files changed:** run the scope check in [coordinator.md](coordinator.md) against the claim. Don't trust the list alone.
- **Verify:** a failure goes back to the worker as a blocking finding.
- **Requests:** add them to `Requests` in the state file. A path outside the claim is a blocking finding unless the claim is widened.
- **Questions:** answer them, or escalate as the Human decisions setting says.
- **Risk:** anything listed is a high-risk decision. Handle it as the Human decisions setting says, and raise the work item's risk to `high` for its remaining steps.

A reply that is missing, empty or not in this format counts as a failed worker, and gets one retry.
