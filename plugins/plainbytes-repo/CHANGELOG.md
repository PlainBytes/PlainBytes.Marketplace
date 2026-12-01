# Changelog

## 0.2.0

- `repo-scaffold` now sets up the GitHub settings: secret scanning with push protection, Dependabot alerts and security updates, private vulnerability reporting, and a `protected` branch ruleset (`assets/ruleset.json`) that requires pull requests, passing CI and security checks, clean CodeQL and resolved secret scanning alerts.
- `ci-workflows` points to those settings and warns that renaming a job means updating the required checks.

## 0.1.0

- First release: the `repo-scaffold` skill and the `ci-workflows` skill with .NET, Node and Rust templates and a shared security workflow (gitleaks, dependency review, CodeQL).
