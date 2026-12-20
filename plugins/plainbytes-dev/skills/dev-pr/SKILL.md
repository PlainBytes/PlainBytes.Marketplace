---
name: dev-pr
description: Propose a pull request for the current branch with a PlainBytes title, body and label, built from the dev-workflow progress file or the symphony state file when there is one, then watch it to fix failing checks and answer review comments. Use when a branch is ready for a pull request, or when asked to watch an open pull request's CI or comments.
---

# PlainBytes pull requests

The title, body and label follow section 3 of the `git-conventions` skill in the plainbytes-repo plugin. This skill adds where their content comes from and how to watch the pull request afterwards. Keep session links out of every pull request title and body, whichever way it is drafted below, as `git-conventions` says.

## 1. Check the branch is ready

- The working tree is clean and the branch is not `main`.
- The repo's checks pass, as section 5 of `git-conventions` describes.
- If there is a progress file (see the `dev-workflow` skill), every step is `done`. List any that aren't to the person, and ask before going on.
- If a state file under `.git/plainbytes-dev/symphony/` (see the `symphony` skill) names this branch as its `Integration branch`, every work item must be `done`. List any that aren't to the person, and ask before going on.

## 2. Draft the pull request

Build it from the progress file when there is one, or from `git log origin/main..HEAD` and the diff when there isn't:

- **Title:** the change as a whole, in commit subject style.
- **Summary:** one to three sentences from the `Goal`.
- **Bullets:** what a reviewer must pay attention to, drawn from:
  - `Decisions`
  - breaking changes
  - generated or vendored files
  - nits left unfixed, from each step's `Nits` line
  - follow-up work

  Leave the bullets out when none of these apply.
- **Issue line:** `Fixes #n` or `Refs #n` from `Issue`.
- **Label:** one release label.

Show the title, body and label to the person and wait for approval. Then push and open it:

```sh
git push -u origin HEAD
gh pr create --title "<title>" --body-file <file> --label <label>
```

Record the pull request number in the progress file.

### From a symphony state file

For an integration branch, build the pull request from the state file instead, and record its number there as `Pull request`. Title and label as above.
- **Summary:** from the `Goal`.
- **Bullets:** the main `Decisions`, the work items with their issues, one line each, and the nits left unfixed in their steps.
- **Issue lines:** one `Fixes #n` line for each work item's `Issue`, and one for the `Parent issue`. Skip any that is `none`.
- **Merge:** recommend a merge commit, not a squash, so each work item's commits stay on main, and say so in the body.

With `PR per item`, a work item gets its own pull request to main instead. Title and label as above.
- **Check** that every step of the work item is `done`. List any that aren't to the person, and ask before going on.
- **Summary:** from the work item's `Delivers`.
- **Bullets:** as above, from its steps' `Nits`.
- **Issue line:** `Fixes #n` from its `Issue`, unless that is `none`.
- **Push and open** from the work item's worktree: `git push -u origin <branch>`, then `gh pr create --head <branch>` with the same options.
- **Record** its number on the work item in the state file as `Pull request: #n`.

## 3. Watch the pull request

Watch it if the progress file's or the state file's "Monitor PR" setting is `yes`, or when the person asks. If the harness has its own pull request watcher, offer that first. In Claude Code, that means asking the person to type `/steward`. Otherwise watch it yourself.

**Checks.** Wait with a command that blocks, so no turns are spent polling:

```sh
gh pr checks <n> --watch --fail-fast
```

When a check fails, read only the failing step's log (`gh run view <run-id> --log-failed`), fix the cause, and push the fix as a new commit. Don't force-push once review has started.

**Comments.** Read them with `gh pr view <n> --comments` and `gh api repos/{owner}/{repo}/pulls/<n>/comments`.
- When a comment asks for a change, make it in a new commit and reply with what changed.
- When you disagree, reply with the reason and leave the thread for the person.
- Leave resolving threads to the reviewer.
- Keep session links out of replies to review comments, as `git-conventions` says.

**Limits.**
- After three failed attempts to fix the same check or comment, stop and ask the person.
- Stop watching when the checks pass and every comment has a reply. Report the state.
- Agents never merge a pull request.
