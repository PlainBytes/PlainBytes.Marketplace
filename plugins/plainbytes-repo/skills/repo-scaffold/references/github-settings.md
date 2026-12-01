# GitHub settings for a PlainBytes repo

These live on GitHub, not in the repo, so they need the `gh` CLI signed in as a repo admin. In the commands, `$R` is `<owner>/<repo>`, for example `PlainBytes/whip-hand`.

## What the standard is

| Setting | Value |
|---------|-------|
| Team | The org's `maintainers` team has the Maintain role on the repo. `.github/CODEOWNERS` requests its review on every pull request |
| Secret scanning | On, with push protection, non-provider patterns and validity checks |
| Dependabot | Vulnerability alerts and security updates on. Alerts also turn on the dependency graph, which the `dependency-review` check needs. Without it the check fails with "Dependency review is not supported on this repository" |
| Private vulnerability reporting | On, because `SECURITY.md` sends reporters there |
| CodeQL | From `.github/workflows/security.yml` (the `ci-workflows` skill). Default setup off, because GitHub rejects workflow results while default setup is on |
| Branch ruleset `protected` on the default branch | `assets/ruleset.json`, described below |

The ruleset in `assets/ruleset.json`:

- **deletion, non_fast_forward:** nobody deletes or force-pushes the default branch.
- **pull_request:** every change goes through a pull request, and `CODEOWNERS` requests a review from the `maintainers` team. Approval isn't required, because GitHub doesn't let a sole maintainer approve their own pull request. Once the team has a second member, set `required_approving_review_count` to 1 and `require_code_owner_review` to true.
- **required_status_checks:** the CI and security jobs must pass. `integration_id` 15368 is GitHub Actions, so only a workflow run can satisfy a check.
- **code_scanning:** blocks merging when CodeQL finds an error, or a security alert of high severity or above.
- **require_secret_scanning_alert_resolution:** blocks merging until secret scanning alerts are resolved.
- **code_quality:** blocks merging on GitHub Code Quality errors.
- **copilot_code_review:** asks Copilot to review each pull request. It doesn't block merging.
- **bypass_actors** is empty, so the rules apply to admins too.

## 1. Read what's there

```sh
gh api repos/$R --jq '.security_and_analysis'
gh api repos/$R/private-vulnerability-reporting
gh api repos/$R/automated-security-fixes
gh api repos/$R/vulnerability-alerts -i | head -1      # 204 means on, 404 means off
gh api repos/$R/code-scanning/default-setup --jq .state
gh api repos/$R/rulesets
gh api repos/$R/teams --jq '.[] | {slug, permission}'
gh api repos/$R/rulesets/<id> --jq '{enforcement, rules}'   # for each ruleset listed
```

A ruleset whose `enforcement` is `disabled` protects nothing. Report that, because it looks protected in the settings list.

## 2. Maintainers team

`CODEOWNERS` only requests reviews from a team that can write to the repo. Create the team if the org doesn't have one, which needs an org owner, and add the maintainers the person names:

```sh
gh api orgs/<owner>/teams/maintainers --jq .slug || \
  gh api -X POST orgs/<owner>/teams -f name=maintainers -f privacy=closed
gh api -X PUT orgs/<owner>/teams/maintainers/memberships/<login> -f role=maintainer
gh api -X PUT orgs/<owner>/teams/maintainers/repos/$R -f permission=maintain
```

## 3. Security settings

```sh
gh api -X PATCH repos/$R --input - <<'EOF'
{"security_and_analysis": {
  "secret_scanning": {"status": "enabled"},
  "secret_scanning_push_protection": {"status": "enabled"},
  "secret_scanning_non_provider_patterns": {"status": "enabled"},
  "secret_scanning_validity_checks": {"status": "enabled"}}}
EOF
gh api -X PUT repos/$R/vulnerability-alerts
gh api -X PUT repos/$R/automated-security-fixes
gh api -X PUT repos/$R/private-vulnerability-reporting
```

When `security.yml` runs CodeQL and default setup is `configured`, turn default setup off:

```sh
gh api -X PATCH repos/$R/code-scanning/default-setup -f state=not-configured
```

## 4. The ruleset

Apply it only after the CI and security workflows have run on the default branch. Until they exist, every pull request waits for checks and CodeQL results that never arrive.

1. Copy `assets/ruleset.json` to a scratch file and set the `required_status_checks` contexts to the repo's real check names. A check's name is the job's `name:`, or its id when there is none. A matrix job reports one check per value, such as `build (ubuntu-latest)`. List the names from a recent run:

   ```sh
   gh api repos/$R/commits/<sha>/check-runs --jq '.check_runs[].name'
   ```

   The templates name the CI job `test` and the security jobs `secrets`, `dependency-review` and `codeql (<language>)`. Leave the CodeQL jobs out, because the `code_scanning` rule covers them. `dependency-review` runs only on pull requests, which is where required checks apply.
2. Create it, or update the existing `protected` ruleset in place:

   ```sh
   gh api -X POST repos/$R/rulesets --input ruleset.json
   gh api -X PUT repos/$R/rulesets/<id> --input ruleset.json
   ```

   An update replaces the whole rule list. Keep any rules the existing ruleset has beyond the standard, and name them in the report.
3. If GitHub rejects `copilot_code_review` or `code_quality` because the feature isn't available to the account, remove that rule, apply the rest and report it.

## 5. Check

```sh
gh api repos/$R/rules/branches/<default branch> --jq '[.[].type]'
```

Then open a pull request. It should show the `maintainers` team as a requested reviewer and wait for the required checks.

All the rule types should be listed. This endpoint shows only rules that are in force, so a disabled ruleset shows nothing.
