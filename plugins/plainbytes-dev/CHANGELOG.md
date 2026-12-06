# Changelog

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
