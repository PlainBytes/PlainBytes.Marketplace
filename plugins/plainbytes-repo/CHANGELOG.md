# Changelog

## 0.5.0

- `git-conventions` now says never to publish links to agent sessions, such as the `Claude-Session:` trailer or `https://claude.ai/code/session_...` URLs, in commits, pull requests, issues, comments, release notes, docs or code, even when the harness asks for it. It still keeps `Co-authored-by:` and the harness's attribution line.
- `repo-scaffold` has a new asset, `claude-settings.json`, which goes to `.claude/settings.json` and sets `attribution.sessionUrl` to `false`, so Claude Code doesn't add session links. An existing `.claude/settings.json` is left alone and reported when the setting is missing.
- `check-conventions.mjs` rejects Claude session links in commit messages, pull request titles and pull request descriptions, and has a new `--body` option and `CONVENTIONS_BODY` variable. It knows only Claude's link formats.
- `conventions.yml` passes the pull request description to the check. Repos that already copied `check-conventions.mjs` and `conventions.yml` need to copy both again.

## 0.4.1

- `repo-scaffold` no longer adds the `copilot_code_review` rule to the branch ruleset, so Copilot doesn't review every pull request automatically. Repos that already have the rule keep it until their ruleset is updated.

## 0.4.0

- New `git-conventions` skill. It covers branch names (`feature/<issue>-<summary>`, `bug/<issue>-<summary>`), plain sentence case commit messages and pull request titles, short pull request bodies, release labels, keeping a branch up to date, squash merging, signed commits, and the checks to run before committing.
- `git-conventions` ships `check-conventions.mjs` with `commit-msg` and `pre-commit` hooks, and `ci-workflows` adds a `conventions.yml` template that checks each pull request's title, branch and label.
- `repo-scaffold` adds `.github/release.yml`, which sorts generated release notes into sections by label, creates the six release labels, and adds `conventions` to the ruleset's required checks. Repos that already apply the ruleset need the workflow and labels before taking the new ruleset.
- The pull request template is now a short description, a list of what to pay attention to, and an issue line.
- The Dependabot template drops the `deps` commit prefix, so its titles are plain sentence case, and labels its pull requests `dependencies`.

## 0.3.0

- `repo-scaffold` protects release tags with two tag rulesets: `release-tags` (`assets/tag-ruleset.json`) stops anyone deleting or moving a release tag, and `release-tag-creation` (`assets/tag-creation-ruleset.json`) lets only the `maintainers` team create one.
- `repo-scaffold` turns on immutable releases, so a published release's tag and files can't change.
- The publishing environments (`nuget`, `npm`, `crates-io`) wait for the `maintainers` team to approve each deployment, admins can't skip the approval, and the skills remove deployment policies other than the release tags, with the person's agreement. `ci-workflows` sets this up with the environment, and `repo-scaffold` checks it.
- `repo-scaffold` checks that the head branch is deleted after the test pull request merges.
- The branch ruleset sets `require_extra_approval_for_unattributed_changes` to false. GitHub turns it on when it's left out, which can block a sole maintainer's pull requests.

## 0.2.0

- `repo-scaffold` now sets up the GitHub settings: secret scanning with push protection, Dependabot alerts and security updates, private vulnerability reporting, and a `protected` branch ruleset (`assets/ruleset.json`) that requires pull requests, passing CI and security checks, clean CodeQL and resolved secret scanning alerts.
- `repo-scaffold` adds `.github/CODEOWNERS`, which requests a review from the org's `maintainers` team on every pull request, and gives that team the Maintain role.
- `repo-scaffold` allows only merge commits and squash merging, deletes merged branches, turns the wiki off, makes the Actions token read-only, requires SHA-pinned actions, requires signed commits on the default branch, and prints the org settings (two-factor authentication, only owners create repos) for an owner.
- `ci-workflows` limits the publishing environments to release tags.
- The CI templates name their job after the ecosystem (`dotnet`, `node`, `rust`) instead of `test`, so a repo with several ecosystems reports a distinct check for each. Repos already using the templates keep their job names until they adopt the new templates.
- `ci-workflows` points to those settings and warns that renaming a job means updating the required checks.

## 0.1.0

- First release: the `repo-scaffold` skill and the `ci-workflows` skill with .NET, Node and Rust templates and a shared security workflow (gitleaks, dependency review, CodeQL).
