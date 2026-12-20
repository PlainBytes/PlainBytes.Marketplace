# Changelog

## 0.4.1

- `dev-pr`, `dev-workflow`, `symphony` and the symphony worker brief now say to keep session links out of pull requests, review replies, issues and commits, pointing to `git-conventions` for the rule.

## 0.4.0

- New `symphony` skill for large work that splits into several issues. The upfront plan covers only what the work does: work items, what each delivers, and which items need which. Each work item plans its own steps when the items it needs are merged, against the code as it is then, and builds them as `dev-workflow` steps, one commit each.
- One coordinator agent runs the work items in parallel up to a set limit. A work item starts only when its claimed paths don't overlap a running one. Shared files such as lockfiles, generated files and the changelog are changed only by the coordinator, and every step's changes are checked against the claim.
- Settings asked at the start include the number of parallel work items, issues per work item, an integration branch or a pull request per item, who approves each work item's plan, and which conflicts and high-risk decisions stop for the person.
- A local state file in `.git/plainbytes-dev/symphony/` holds the epic. Its overview is redrawn by `scripts/state.mjs` as progress bars, a text tree of the dependency paths with a box per step, and a Mermaid graph. The script also checks the file and lists what can be planned or started next.
- The session start hook now points to the state file on an integration branch, and on a work item's branch says where the coordinator runs. `dev-workflow` hands large work to `symphony`, and `dev-pr` builds pull requests from the state file.
- New trigger evals: `symphony-large`, `symphony-small` and `symphony-resume`. `plan-redesign` and `implement-plan` now also check that `symphony` stays out.

## 0.3.0

- `dev-workflow` now does its own planning instead of handing off to other planning skills. It reads the repo first, asks only what the repo can't answer in rounds of up to four questions with a recommended answer each, and offers options only where the design has a real choice. The details are in `references/planning.md`.
- Planning writes no spec or plan documents. The goal, decisions and steps go into the progress file once the plan is approved, and `Decisions` now also holds assumptions and what was left out of scope.
- The settings are asked as the last round of planning questions, and the plan is shown for approval once.
- New `plan-no-files` eval: the skill loads for a planning request and writes no file before approval.

## 0.2.0

- `dev-workflow` loads more reliably. Its description names the moments it applies: planning a change of more than one commit, an approved plan, and resuming. It also tells the agent to skip one-commit changes.
- An approved plan, or a planning skill's offer to execute it, now continues into the workflow's steps instead of going straight to code.
- New hooks for Claude Code: a reminder after a plan is approved in plan mode, and a pointer to the branch's progress file when a session starts, resumes or continues after a context summary. Copilot CLI gets the session start hook.
- Trigger evals in `evals/`, with the scores before and after this change.

## 0.1.0

- First release: the `dev-workflow` and `dev-pr` skills.
