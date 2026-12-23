# Build a change

The `plainbytes-dev` plugin takes a change from an idea to a pull request. Install `plainbytes-repo` with it, because the commits and pull requests follow that plugin's `git-conventions` skill.

## Pick the right size

| The work | Use |
|----------|-----|
| Fits in one commit | No workflow. Ask for the change |
| Takes several commits | `dev-workflow` |
| Splits into several issues, or needs agents working in parallel | `symphony` |

## Plan and build with dev-workflow

```text
Plan and build an export command for the CLI.
```

1. The agent reads the repo and asks only what the repo can't answer.
2. It shows you the goal, the decisions, the steps and the settings together. No code is written until you approve them.
3. It builds the change one step at a time. Each step is checked, reviewed and committed on its own.

Progress is kept in a file inside the repo's `.git` folder. It is never committed, and it lets a new session carry on where the last one stopped:

```text
Continue the work on this branch.
```

In Claude Code and GitHub Copilot CLI, the plugin also adds a hook that reminds the agent of the workflow when a session starts. In Claude Code, it does so again when you approve a plan.

## Run large work with symphony

```text
Plan the move to the new storage engine as an epic.
```

The `symphony` skill plans the whole goal with you once and splits it into work items of about one issue each. Work items that don't depend on each other are built in parallel, each in its own branch and folder. They are merged into one integration branch as they finish. A state file, also kept inside `.git`, shows the progress.

## Open the pull request

```text
Open a pull request for this branch.
```

The `dev-pr` skill drafts the title, description and label from the work so far. After the pull request opens, it can watch it, fix failing checks and answer review comments.
