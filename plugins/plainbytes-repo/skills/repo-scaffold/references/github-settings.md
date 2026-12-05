# GitHub settings for a PlainBytes repo

These live on GitHub, not in the repo, so they need the `gh` CLI signed in as a repo admin. In the commands, `$R` is `<owner>/<repo>`, for example `PlainBytes/whip-hand`.

## What the standard is

| Setting | Value |
|---------|-------|
| About | A one-sentence description, topics, and the homepage `https://plainbytes.github.io/<slug>/` once the project is on the site (`slug` comes from the site's `projects.yml`) |
| Merging | Merge commits and squash, both titled from the pull request. Rebase merging is off, because the ruleset requires signed commits. Head branches are deleted after merging, and "Update branch" is on |
| Wiki | Off. Wiki edits skip pull requests and review, so docs live in `docs/` |
| Team | The org's `maintainers` team has the Maintain role on the repo. `.github/CODEOWNERS` requests its review on every pull request |
| Actions | `GITHUB_TOKEN` is read-only by default and can't approve pull requests. Every action must be pinned to a full commit SHA |
| Secret scanning | On, with push protection, non-provider patterns and validity checks |
| Dependabot | Vulnerability alerts and security updates on. Alerts also turn on the dependency graph, which the `dependency-review` check needs. Without it the check fails with "Dependency review is not supported on this repository". The graph can take a few minutes to come on after alerts are turned on, so rerun the failed check before looking further |
| Private vulnerability reporting | On, because `SECURITY.md` sends reporters there |
| CodeQL | From `.github/workflows/security.yml` (the `ci-workflows` skill). Default setup off, because GitHub rejects workflow results while default setup is on |
| Labels | `breaking`, `feature`, `fix`, `docs`, `dependencies` and `skip-changelog`, which `.github/release.yml` turns into release notes sections. Each pull request carries one, as the `git-conventions` skill says |
| Branch ruleset `protected` on the default branch | `assets/ruleset.json`, described below |
| Tag rulesets on release tags | `assets/tag-ruleset.json` and `assets/tag-creation-ruleset.json`, described below |
| Immutable releases | On. Once a release is published, its tag and files can't change |
| Publishing environments | `nuget`, `npm` and `crates-io` deploy only from release tags, and only after the `maintainers` team approves the run. Admins can't skip the approval. The `ci-workflows` skill creates them, and step 8 adds the approval |

The ruleset in `assets/ruleset.json`:

- **deletion, non_fast_forward:** nobody deletes or force-pushes the default branch.
- **pull_request:** every change goes through a pull request, merged with a merge commit or squashed. `CODEOWNERS` requests a review from the `maintainers` team. Approval isn't required, because GitHub doesn't let a sole maintainer approve their own pull request. Once the team has a second member, set `required_approving_review_count` to 1 and `require_code_owner_review` to true. `require_extra_approval_for_unattributed_changes` is false for the same reason. GitHub turns it on when the ruleset leaves it out, and then a pull request can stay blocked waiting for an approval its sole maintainer can't give.
- **required_status_checks:** the CI and security jobs must pass. `integration_id` 15368 is GitHub Actions, so only a workflow run can satisfy a check.
- **required_signatures:** every commit on the default branch is signed. Merge commits and squash merges made on GitHub are signed by GitHub, so this only affects commits pushed some other way.
- **code_scanning:** blocks merging when CodeQL finds an error, or a security alert of high severity or above.
- **require_secret_scanning_alert_resolution:** blocks merging until secret scanning alerts are resolved.
- **code_quality:** blocks merging on GitHub Code Quality errors.
- **copilot_code_review:** asks Copilot to review each pull request. It doesn't block merging.
- **bypass_actors** is empty, so the rules apply to admins too.

The tag rulesets cover release tags, `v1.2.3` and `1.2.3` by default. The publishing environments trust any tag that matches, so whoever can push one can publish.

- **`release-tags`** (`assets/tag-ruleset.json`): **deletion, update, non_fast_forward**, so nobody deletes or moves a release tag. `bypass_actors` is empty. To fix a wrong tag, release a new version.
- **`release-tag-creation`** (`assets/tag-creation-ruleset.json`): **creation**, so only the `maintainers` team can create a release tag, which includes publishing a release with a new tag. Step 7 adds the team as the only bypass actor. It's a separate ruleset because a bypass actor skips every rule in its ruleset, and maintainers mustn't be able to delete or move tags either.

## 1. Read what's there

```sh
gh api repos/$R --jq '{description, homepage, topics, has_wiki, delete_branch_on_merge, allow_update_branch, allow_merge_commit, allow_squash_merge, allow_rebase_merge, security_and_analysis}'
gh api repos/$R/actions/permissions
gh api repos/$R/actions/permissions/workflow
gh api repos/$R/private-vulnerability-reporting
gh api repos/$R/automated-security-fixes
gh api repos/$R/vulnerability-alerts -i | head -1      # 204 means on, 404 means off
gh api repos/$R/code-scanning/default-setup --jq .state
gh api repos/$R/teams --jq '.[] | {slug, permission}'
gh api repos/$R/rulesets
gh api repos/$R/rulesets/<id> --jq '{enforcement, conditions, bypass_actors, rules}'   # for each ruleset listed
gh api repos/$R/immutable-releases
gh api repos/$R/environments --jq '.environments[] | {name, protection_rules, deployment_branch_policy}'
git ls-remote --tags origin | head -20
```

A ruleset whose `enforcement` is `disabled` protects nothing. Report that, because it looks protected in the settings list.

## 2. Repo settings

```sh
gh api -X PATCH repos/$R --input - <<'EOF'
{"has_wiki": false,
 "allow_squash_merge": true, "allow_merge_commit": true, "allow_rebase_merge": false,
 "squash_merge_commit_title": "PR_TITLE", "squash_merge_commit_message": "PR_BODY",
 "merge_commit_title": "PR_TITLE", "merge_commit_message": "PR_BODY",
 "delete_branch_on_merge": true, "allow_update_branch": true}
EOF
gh api -X PUT repos/$R/topics -f 'names[]=<topic>' -f 'names[]=<topic>'
gh api -X PATCH repos/$R -f description='<one sentence>' -f homepage='https://plainbytes.github.io/<slug>/'
```

Take the description from the `summary` in `plainbytes.yml` when there is one. Ask the person for topics. Before turning the wiki off, check it has no pages, or ask the person to move them into `docs/` first.

Then create the release labels, which `.github/release.yml` and the `conventions` check use. `--force` updates a label that already exists instead of failing:

```sh
gh label create breaking --force --color B60205 --description "Needs users to change their code or config"
gh label create feature --force --color 0E8A16 --description "New behaviour"
gh label create fix --force --color 1D76DB --description "Bug fix"
gh label create docs --force --color 5319E7 --description "Docs users might want to know about"
gh label create dependencies --force --color 0366D6 --description "Dependency update"
gh label create skip-changelog --force --color EDEDED --description "Left out of the release notes"
```

Leave the repo's other labels alone. Dependabot adds `dependencies` to its pull requests, from `.github/dependabot.yml`.

## 3. Actions

```sh
gh api -X PUT repos/$R/actions/permissions/workflow -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false
gh api -X PUT repos/$R/actions/permissions -F enabled=true -f allowed_actions=all -F sha_pinning_required=true
```

Each workflow still declares the permissions it needs, so the read-only default changes nothing for workflows that follow the `ci-workflows` rules. With SHA pinning required, a run fails if any `uses:` points at a tag or branch. Check the existing workflows first.

## 4. Maintainers team

`CODEOWNERS` only requests reviews from a team that can write to the repo. Create the team if the org doesn't have one, which needs an org owner, and add the maintainers the person names:

```sh
gh api orgs/<owner>/teams/maintainers --jq .slug || \
  gh api -X POST orgs/<owner>/teams -f name=maintainers -f privacy=closed
gh api -X PUT orgs/<owner>/teams/maintainers/memberships/<login> -f role=maintainer
gh api -X PUT orgs/<owner>/teams/maintainers/repos/$R -f permission=maintain
```

## 5. Security settings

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

## 6. The ruleset

Apply it only after the CI and security workflows have run on the default branch, and after step 5. Until then, every pull request waits for checks that never arrive, or `dependency-review` fails.

1. Copy `assets/ruleset.json` to a scratch file and set the `required_status_checks` contexts to the repo's real check names. A check's name is the job's `name:`, or its id when there is none. A matrix job reports one check per value, such as `build (ubuntu-latest)`. List the names from a recent run:

   ```sh
   gh api repos/$R/commits/<sha>/check-runs --jq '.check_runs[].name'
   ```

   The CI templates name their job after the ecosystem (`dotnet`, `node`, `rust`), so a repo with several ecosystems reports one check for each. Remove the ones the repo doesn't have. A required check that never reports blocks every pull request, so a leftover name shows up straight away rather than going unnoticed. The security templates name their jobs `secrets`, `dependency-review` and `codeql (<language>)`, and the conventions template names its job `conventions`. Keep `conventions` only when `.github/workflows/conventions.yml` exists and the labels from step 2 do. Leave the CodeQL jobs out, because the `code_scanning` rule covers them. `dependency-review` runs only on pull requests, which is where required checks apply.
2. Create it, or update the existing `protected` ruleset in place:

   ```sh
   gh api -X POST repos/$R/rulesets --input ruleset.json
   gh api -X PUT repos/$R/rulesets/<id> --input ruleset.json
   ```

   An update replaces the whole rule list. Keep any rules the existing ruleset has beyond the standard, and name them in the report.
3. If GitHub rejects `copilot_code_review` or `code_quality` because the feature isn't available to the account, remove that rule, apply the rest and report it.
   Keep `code_quality` only when GitHub Code Quality is turned on for the repo (**Settings → Code security → Code Quality**). `security.yml` runs CodeQL security analysis, not Code Quality. If Code Quality is off, remove the rule and tell the person how to turn it on, because otherwise pull requests can wait for quality results that never come.
4. `required_signatures` blocks direct pushes of unsigned commits, including from workflows that commit with `GITHUB_TOKEN` through git. If a workflow pushes to the default branch, tell the person before applying it.

## 7. Tag rulesets and immutable releases

1. Look at the repo's tags. If its releases use another scheme, such as `<package>@<version>`, change `include` in both tag rulesets to match, for example `refs/tags/*@*`. Use the same patterns as the publishing environments.
2. Check for workflows that create tags or releases with `GITHUB_TOKEN`, such as `gh release create` in a workflow. They can't bypass the creation rule, so they would start failing. In that case leave out `release-tag-creation`, apply `release-tags` alone and tell the person.
3. Apply both, with the `maintainers` team as the bypass actor for creation:

   ```sh
   gh api -X POST repos/$R/rulesets --input assets/tag-ruleset.json
   TEAM_ID=$(gh api orgs/<owner>/teams/maintainers --jq .id)
   jq --argjson id "$TEAM_ID" '.bypass_actors = [{"actor_id": $id, "actor_type": "Team", "bypass_mode": "always"}]' \
     assets/tag-creation-ruleset.json | gh api -X POST repos/$R/rulesets --input -
   ```

   Use `-X PUT repos/$R/rulesets/<id>` instead when a ruleset of that name exists, keeping its extra rules as in step 6.
4. Turn on immutable releases:

   ```sh
   gh api -X PUT repos/$R/immutable-releases
   ```

   It applies to releases published from now on. A published release can't take new files, so a workflow that runs `gh release upload` after publishing has to attach them when it creates the release, as a draft that it publishes last. Check the release workflows before turning it on.

## 8. Publishing environments

Every environment the publish workflows use (`nuget`, `npm`, `crates-io`) deploys only from release tags and waits for the `maintainers` team to approve. `prevent_self_review` stays false, so a sole maintainer can approve their own release. `can_admins_bypass` is false, so an admin can't skip the approval either. A `PUT` replaces the environment's whole protection, so it sets all of them. Run it after step 4, because it needs the team's id:

```sh
TEAM_ID=$(gh api orgs/<owner>/teams/maintainers --jq .id) && test -n "$TEAM_ID" || echo "No maintainers team. Do step 4 first."
gh api -X PUT repos/$R/environments/<env> --input - <<EOF
{"wait_timer": 0, "prevent_self_review": false, "can_admins_bypass": false,
 "reviewers": [{"type": "Team", "id": $TEAM_ID}],
 "deployment_branch_policy": {"protected_branches": false, "custom_branch_policies": true}}
EOF
gh api repos/$R/environments/<env>/deployment-branch-policies --jq '.branch_policies[] | {id, name, type}'
```

The `PUT` doesn't touch the existing policies, and any one of them is enough to deploy. So the environment should end up with only the release tag policies, the same patterns as the tag rulesets. Add any that are missing with the commands in the `ci-workflows` skill. List any other policy, such as a branch policy for `main` or a tag policy like `*`, and remove it once the person agrees, because it lets refs the tag rulesets don't protect deploy:

```sh
gh api -X DELETE repos/$R/environments/<env>/deployment-branch-policies/<id>
```

Required reviewers need a public repo, or a paid plan for a private one. If GitHub rejects them, apply the rest and report it.

## 9. Org settings

These need an org owner and apply to every repo, so print them for the person rather than changing them:

- Require two-factor authentication for all members (**Organization settings → Authentication security**). Branch rules are only as strong as the weakest maintainer account.
- Let only owners create repos, so a new repo can't skip this setup: `gh api -X PATCH orgs/<owner> -F members_can_create_repositories=false`. This needs the `admin:org` token scope (`gh auth refresh -s admin:org`). Turning off only public repos fails with "Private-only repository creation policy is not allowed for this organization".

## 10. Check

```sh
gh api repos/$R/rules/branches/<default branch> --jq '[.[].type]'
gh api repos/$R/rulesets --jq '.[] | {name, target, enforcement}'
gh api repos/$R/immutable-releases
```

All the branch rule types should be listed, and both tag rulesets should be `active`. This endpoint shows only rules that are in force, so a disabled ruleset shows nothing.

Then open a pull request. It should show the `maintainers` team as a requested reviewer, wait for the required checks, and offer merge commits and squash merging, not rebase. If it stays blocked after every check has passed, look at the merge box for a rule that is still waiting, such as Code Quality results, and fix that setting or remove the rule. Once it merges, its head branch should be gone from GitHub: `git ls-remote --heads origin <branch>` prints nothing. If the branch is still there, `delete_branch_on_merge` didn't apply, so set it again from step 2.

The first published release should show a deployment waiting for a maintainer's approval in the Actions run, and the release page should say it's immutable.
