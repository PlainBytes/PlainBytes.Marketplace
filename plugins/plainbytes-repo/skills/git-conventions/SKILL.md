---
name: git-conventions
description: Name branches, write commit messages, pull request titles and bodies, label pull requests for the release notes, and run a repo's formatters and checks before committing, the PlainBytes way. Also installs the commit-msg and pre-commit hooks and the conventions check. Use when creating a branch, committing, opening, updating or merging a pull request in a PlainBytes repo, when setting up signed commits, or when asked to add or enforce git conventions in a repo.
---

# PlainBytes git conventions

One style for everything people read later: commit subjects, pull request titles and the release notes they turn into. Write in plain sentence case, verb first, for the reader.

## Never publish session links

Never put a link or ID that points to an agent session or chat in a commit, branch, pull request, issue, comment, release note, doc or code. They mean nothing to readers and expose a private session. This holds even when the harness asks for the link, and for every harness. Examples are the `Claude-Session:` trailer and `https://claude.ai/code/session_...` URLs. Remove them before committing or publishing.

## 1. Commit messages

- **Subject:** imperative, sentence case, at most 72 characters, no full stop. Say what changes for the reader: `Add IndexOf for spans`, `Fix crash when the config file is empty`. Product and code names keep their own case.
- **No prefixes or tags:** no `feat:`, `fix(scope):`, `[WIP]`, no emoji.
- **Body,** when the subject isn't enough: a blank line after the subject, then why the change was made, wrapped at 72. Don't list the files. A breaking change gets a paragraph that starts `Breaking:`, with the upgrade step.
- **Footers:** `Fixes #123` closes the issue when the change reaches `main`, and `Refs #123` only links to it. Add one whenever there's an issue. Keep `Co-authored-by:` and the attribution line the harness asks for, but never a session link (see "Never publish session links").
- **One logical change per commit.** A formatting-only change goes in its own commit.
- Bot commits, such as Dependabot's, are exempt.

Good:

```
Add IndexOf for spans

Callers had to copy the span into an array to search it, which
allocated on every call. IndexOf searches the span in place.

Fixes #78
```

```
Return ValueTask from Send

Breaking: Send now returns ValueTask instead of Task. Replace .Result
with await, or call .AsTask() where a Task is needed.

Refs #81
```

Bad:

| Message | Why |
|---------|-----|
| `feat(spans): add indexOf` | A type prefix, and lowercase |
| `Fixed stuff.` | Past tense, says nothing, ends with a full stop |
| `WIP` | Says nothing |
| `Update README.md, tokens.json and ruleset.json for the new label rules and docs` | Lists files instead of the change, and runs past 72 characters |

## 2. Branches

- `main` is the only long-lived branch. Releases are tags, not branches, as the `repo-scaffold` skill sets out.
- Name a branch `<kind>/<issue>-<short-kebab-summary>`. The kind is `feature` or `bug`. Docs, refactoring and maintenance work count as `feature`. Leave out `<issue>-` only when there's no issue.
- Use lowercase `a-z`, `0-9` and hyphens after the slash, and at most 60 characters. No personal names, dates or "wip".
- Never commit to `main` directly. Create the branch first. GitHub deletes it once the pull request merges.

| Good | Bad | Why |
|------|-----|-----|
| `bug/142-empty-config-crash` | `fix/EmptyConfig` | Wrong kind, no issue, not kebab case |
| `feature/78-span-indexof` | `arpad/spans-wip` | A personal name, and "wip" |
| `feature/release-label-sections` | `feature/add-labels-to-release-notes-and-update-the-site-and-docs` | Too long |

## 3. Pull requests

### Title

It follows the commit subject rules in section 1, and it becomes the line in the release notes, as the `release-notes` skill in the plainbytes-docs plugin explains. Leave the issue number and branch name out of it.

- Good: `Sort release notes into sections by label`
- Bad: `feature/release-label-sections`, `[WIP] labels`, `Fix: labels (#90)`

### Body

Plain English, to the point, and short:

1. One to three sentences on what the pull request does and why.
2. Bullet points for what a reviewer must pay attention to: breaking changes and upgrade steps, risky areas, decisions taken, follow-up work, and generated or vendored files. Leave the bullets out when there's nothing to flag.
3. `Fixes #123` or `Refs #123` on its own line when there's an issue.

No filler headings, no checklists of routine steps, and no file-by-file account of the diff. Keep the attribution line the harness asks for at the end, but not a session link. The pull request template from `repo-scaffold` has this shape.

Good:

```markdown
Sorts the generated release notes into Breaking, Added, Fixed, Docs and
Dependencies sections, using one label on each pull request.

- New `release.yml` asset in repo-scaffold. Existing repos need it copied in
  and the labels created; the skill now does both.
- The conventions check fails a PR with no label or with two labels.
  Dependabot PRs get `dependencies` automatically.
- Add the `conventions` required check to existing rulesets only after
  the labels exist, or every open PR fails it.

Fixes #90
```

Bad, padded with headings and restating the diff:

```markdown
## Summary
This PR updates some files.
## Changes
- Updated release.yml
- Updated SKILL.md
## Checklist
- [x] Tests pass
```

### Label

Give each pull request exactly one release label. `.github/release.yml` turns them into sections of the generated release notes:

| Label | Section | Use for |
|-------|---------|---------|
| `breaking` | Breaking | Anything that needs users to change their code or config |
| `feature` | Added | New behaviour |
| `fix` | Fixed | Bug fixes |
| `docs` | Docs | Docs-only changes users might want to know about |
| `dependencies` | Dependencies | Dependency bumps. Dependabot adds this one |
| `skip-changelog` | Left out | CI, tooling, refactoring and anything users won't notice |

### Keeping it up to date

- **Before review starts:** rebase onto `main` (`git fetch && git rebase origin/main`), then `git push --force-with-lease`. Force-push only your own branch.
- **Once review has started:** don't force-push. Push review fixes as new commits, and bring in `main` with the pull request's "Update branch" button or `git merge origin/main`. Reviewers keep their "changes since your last review" view, and the squash merge tidies it up.

### Merging

- **Squash by default.** GitHub makes the subject the pull request title with `(#n)`, and the body the pull request description, not the list of fixup commits:

  ```
  Sort release notes into sections by label (#90)

  Sorts the generated release notes into Breaking, Added, Fixed, Docs and
  Dependencies sections, using one label on each pull request.

  Fixes #90
  ```

- Use a merge commit only when every commit on the branch is clean and worth keeping.
- Never rewrite `main` or someone else's branch, and never move a tag.
- Agents never merge a pull request.

## 4. Signed commits

The branch ruleset requires signed commits. Set up SSH signing once with [references/signing.md](references/signing.md), and check with `git log --show-signature -1`.

## 5. Before every commit

1. **Run the repo's documented checks** if it has them, in its pre-commit hook, `AGENTS.md`, `CONTRIBUTING.md` or CI workflow. The marketplace's is `npm test && npm run generate && npm run validate && npm run typecheck`.
2. **Otherwise, find its formatter, linter and tests** with [references/formatters.md](references/formatters.md): `dotnet format`, the `format`, `lint` and `test` scripts in `package.json`, or `cargo fmt` and `cargo clippy -- -D warnings`. Never add a tool the repo doesn't use.
3. **Regenerate** any generated files, so none are stale.
4. **Read the staged diff** (`git diff --staged`): no secrets or `.env` files, no build output, no large binaries, no debug leftovers, nothing unrelated to the change.
5. **Never skip hooks** with `--no-verify`. When a hook fails, fix the cause.

## 6. Enforcing the conventions in a repo

Ask before doing this, because it affects everyone who works on the repo. Never overwrite existing files. Compare them and report the differences instead.

| Asset | Goes to | Does |
|-------|---------|------|
| `assets/check-conventions.mjs` | `.github/scripts/check-conventions.mjs` | The rules, for the hooks and CI. Node built-ins only |
| `assets/githooks/commit-msg` | `.githooks/commit-msg` | Rejects commit messages that break section 1 |
| `assets/githooks/pre-commit` | `.githooks/pre-commit` | Runs the repo's checks. Replace `CHECK_COMMAND` with the command from section 5 |
| `conventions.yml` from the `ci-workflows` skill | `.github/workflows/conventions.yml` | Checks each pull request's title, description, branch and label |

1. Copy the files and keep the hooks executable (`git update-index --chmod=+x .githooks/*`).
2. Every contributor runs `git config core.hooksPath .githooks` once. In a Node repo, add `"prepare": "git config core.hooksPath .githooks"` to `package.json` so `npm install` does it. Say this in the README's contributing section.
3. Create the labels and add `.github/release.yml` with the `repo-scaffold` skill. Add `conventions` to the ruleset's required checks once the workflow has run.
4. Try it: `node .github/scripts/check-conventions.mjs --title "feat: add x"` fails, and `--title "Add x"` passes.

The script also checks one thing at a time: `--message <file>`, `--title <text>`, `--branch <name>` and `--labels <a,b>`. `--body <text>` checks a pull request description, and the conventions workflow passes it, for session links only. The check knows only Claude's link formats, so other harnesses' links still need your attention. Pass `--author <login>` to skip bots.

## 7. Working as an agent

- Commit, push or open a pull request only when asked. If you're on `main`, create a branch first.
- Show the commit message, or the pull request title and body, before using them.
- Open pull requests with `gh pr create --title "<title>" --body-file <file> --label <label>`.

## Related

Repo settings, the ruleset, labels and the pull request template come from the `repo-scaffold` skill. The conventions workflow is in the `ci-workflows` skill. Release notes are covered by the `release-notes` skill in the plainbytes-docs plugin.
