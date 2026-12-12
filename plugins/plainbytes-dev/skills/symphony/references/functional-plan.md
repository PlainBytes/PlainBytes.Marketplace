# Functional plan

How the `symphony` skill turns a large request into an approved epic. The plan lives only in the state file. There's no spec document, no plan document and nothing to commit.

It uses the planning approach of the `dev-workflow` skill: look before asking, ask only the gaps, rounds of up to four questions with two to four options each and one recommended, and stop once someone else could build it. What differs is the level. This plan says what each work item delivers, not how. It names no files and no steps. Each work item is planned in detail later, just before it starts, against the code as it is then.

## 1. Look before asking

Read before the first question:
- the README, the docs and the architecture of the areas the work touches
- the code at the seams between those areas, and their tests
- the issues the work started from, and any parent issue
- recent commits nearby

Note which parts of the repo each area lives in. You need it to split the work so that work items can run side by side.

## 2. Ask what's missing

Work through `dev-workflow`'s checklist (goal, scope, done, constraints, approach) for the epic as a whole, then this one:

| Item | Settled when |
|------|--------------|
| Work items | Each delivers one thing a user or caller can see, fits one issue and one pull request's worth of review, and has its acceptance in behaviour |
| Needs | You know which work items need which others merged first, and no need is there only out of habit |
| Epic acceptance | You can say what must be true when everything is merged, in a few lines that can be checked |
| Checkpoints | You know where to stop and check the epic acceptance on the way |
| Out of scope | What's close by but left out is written down |

Ask about high-risk choices now, while they are cheap to change: public API, data schema or migration, security, auth or permissions, new dependencies, and anything irreversible or outward-facing. The full list is in [coordinator.md](coordinator.md).

## 3. Split into work items

A good work item:
- delivers one thing, described in behaviour under `Delivers`
- has an `Acceptance` that can be checked without reading the code
- would make sense as an issue on its own
- is small enough for a few steps, usually two to six commits
- touches its own part of the repo as far as possible

Split by what is delivered, not by layer. "Invite members" is a work item. "Database changes" is not, because every other work item would need it and none could start until it's done.

Put the shared foundation first, kept as small as it can be, so the paths after it can run side by side. Put a risky or uncertain work item early, so a wrong assumption shows up before much depends on it.

When two work items would change the same files, either split the work so they don't, or give one a need on the other. Say which in `Decisions`.

## 4. Needs and paths

`Needs` lists the work items that must be merged before a work item is planned. Add a need only when the work item builds on the other's behaviour or code. Every extra need makes a path longer and runs less in parallel.

The needs form the dependency paths. Check them:
- no cycles
- the longest path is as short as the work allows
- at least two work items can run at once for most of the epic, or the work may fit `dev-workflow` better

## 5. Epic acceptance and checkpoints

The epic acceptance says what must be true when the whole epic is merged, in behaviour. It is checked at every checkpoint, as far as the work merged by then allows, and in full at the end.

A checkpoint is a point in the paths where the coordinator merges main into the integration branch, runs the full checks and checks the epic acceptance. By default, put one where paths join: after the work items that a later work item needs from two paths. Add one after a risky work item. Name each by the work items it follows, such as `after #122 and #123`.

## 6. Settings and approval

Ask the settings from the table in the skill as the last round of questions, with the defaults filled in. Recommend a value for "Approve work item plans": `person` when the work items are risky, unclear or touch outward-facing behaviour, `coordinator` when they are routine.

Then show the plan once:
- the goal
- the work items, each with its title, `Delivers`, `Acceptance` and `Needs`
- the dependency paths, as a short text tree
- the epic acceptance and the checkpoints
- the decisions, with assumptions and what's out of scope
- the settings

In plan mode, this is the plan you present when leaving it. Wait for approval, change the plan when asked, and show it again. Once it's approved, go on with the setup in the skill. The functional plan is approved once: changes after this follow "When the plan changes" in the skill.
