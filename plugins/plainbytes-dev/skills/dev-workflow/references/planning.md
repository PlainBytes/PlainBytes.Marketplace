# Planning

How the `dev-workflow` skill turns a request into an approved step list. The plan lives only in the progress file. There's no spec document, no plan document and nothing to commit.

Plan here even when other planning or brainstorming skills are installed. If one has already run in this session, use what it found as input, but don't write the files it asks for.

## 1. Look before asking

Read before the first question:
- the code the change touches and its tests
- the README and docs that cover the area
- the issue, when the work started from one
- recent commits nearby

Don't ask anything the repo answers. Note what you found, because the questions build on it.

With a plan mode, such as Claude Code's, plan inside it. It keeps this phase read-only.

## 2. Ask what's missing

Work through this checklist. Fill each item from the request and the repo when you can, and ask only about the gaps:

| Item | Settled when |
|------|--------------|
| Goal | You can say in one sentence what changes for the user or caller, and why now |
| Scope | You know what's in, and what's out even though it's close by |
| Done | Each part has a check that can be run or observed |
| Constraints | Compatibility, public API, dependencies, performance and platforms are known, or don't apply |
| Approach | Where there's more than one sensible design, one has been chosen |

How to ask:
- Ask in rounds of up to four questions, with the harness's question tool when it has one.
- Give every question two to four options and mark the one you recommend. A question the person only needs to confirm can be skipped. State the assumption in the plan instead.
- Ask a follow-up round only when an answer opens new questions. Most changes need one round, and a small one needs none.
- Stop asking once you could hand the plan to someone else and they could build it without coming back to you.

**Forks in the approach.** When there's a real choice of design, put two or three options in one question, each with its main trade-off, and recommend one. Don't invent alternatives when there's only one sensible way.

**Keep it small.** Leave out anything the goal doesn't need. Put the ideas you dropped under `Decisions` as out of scope, so they aren't lost.

## 3. Write the steps

A step is one logical change and one commit. For each step, give:
- a title in commit subject style
- the files it's likely to touch
- acceptance criteria that can be checked
- a verify command that proves them

Every step leaves the repo passing its checks, and each builds on the one before. Describe what a step does, not the code. The do step writes the code, with the repo in front of it.

Put a risky or uncertain part early, so a wrong assumption shows up before much depends on it.

## 4. Settings and approval

Ask the settings from the table in the skill as the last round of questions, with the defaults filled in. Then show the plan once:
- the goal
- the decisions, with assumptions and what's out of scope
- the steps
- the settings

In plan mode, this is the plan you present when leaving it. Wait for approval, change the plan when asked, and show it again. Once it's approved, go on with the issue and the progress file.
