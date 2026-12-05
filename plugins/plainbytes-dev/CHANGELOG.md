# Changelog

## 0.2.0

- `dev-workflow` loads more reliably. Its description names the moments it applies: planning a change of more than one commit, an approved plan, and resuming. It also tells the agent to skip one-commit changes.
- An approved plan, or a planning skill's offer to execute it, now continues into the workflow's steps instead of going straight to code.
- New hooks for Claude Code: a reminder after a plan is approved in plan mode, and a pointer to the branch's progress file when a session starts, resumes or continues after a context summary. Copilot CLI gets the session start hook.
- Trigger evals in `evals/`, with the scores before and after this change.

## 0.1.0

- First release: the `dev-workflow` and `dev-pr` skills.
