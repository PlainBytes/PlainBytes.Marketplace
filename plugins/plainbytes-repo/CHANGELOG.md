# Changelog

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
