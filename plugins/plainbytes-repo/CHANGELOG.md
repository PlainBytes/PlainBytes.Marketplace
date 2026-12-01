# Changelog

## 0.2.0

- `repo-scaffold` now sets up the GitHub settings: secret scanning with push protection, Dependabot alerts and security updates, private vulnerability reporting, and a `protected` branch ruleset (`assets/ruleset.json`) that requires pull requests, passing CI and security checks, clean CodeQL and resolved secret scanning alerts.
- `repo-scaffold` adds `.github/CODEOWNERS`, which requests a review from the org's `maintainers` team on every pull request, and gives that team the Maintain role.
- `repo-scaffold` allows only merge commits and squash merging, deletes merged branches, turns the wiki off, makes the Actions token read-only, requires SHA-pinned actions, requires signed commits on the default branch, and prints the org settings (two-factor authentication, who can create public repos) for an owner.
- `ci-workflows` limits the publishing environments to release tags.
- `ci-workflows` points to those settings and warns that renaming a job means updating the required checks.

## 0.1.0

- First release: the `repo-scaffold` skill and the `ci-workflows` skill with .NET, Node and Rust templates and a shared security workflow (gitleaks, dependency review, CodeQL).
