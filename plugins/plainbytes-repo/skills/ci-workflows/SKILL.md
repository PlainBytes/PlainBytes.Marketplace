---
name: ci-workflows
description: Add or update GitHub Actions workflows for a PlainBytes project, including CI on pull requests, security checks (secret scanning, dependency review, CodeQL) and publishing a release to NuGet, npm or crates.io, using the shared templates with SHA-pinned actions and minimal permissions. Use when setting up CI or release automation in a .NET, Node or Rust PlainBytes repo, when bumping pinned action versions, or when asked to make a repo's workflows match the PlainBytes standard.
---

# PlainBytes CI and release workflows

Templates are in `assets/` next to this file, one folder per ecosystem:

| Ecosystem | CI (push to main, pull requests) | Publish (on a published GitHub release) |
|-----------|----------------------------------|------------------------------------------|
| .NET | `assets/dotnet/ci.yml`: restore, build and test (Release) | `assets/dotnet/publish.yml`: test, pack with the tag as version, push with NuGet trusted publishing |
| Node | `assets/node/ci.yml`: `npm ci`, then typecheck, lint, test and build when present | `assets/node/release.yml`: test, check the tag matches `package.json`, `npm publish --provenance` |
| Rust | `assets/rust/ci.yml`: fmt, clippy (`-D warnings`) and test | `assets/rust/release.yml`: test, check the tag matches `Cargo.toml`, `cargo publish` |

Every repo also gets `assets/security.yml` as `.github/workflows/security.yml`, whatever its ecosystem. It runs on pull requests, on pushes to main and weekly:

- **Secrets:** gitleaks scans the full git history and fails on any finding. The binary is pinned and its checksum verified.
- **Dependency review:** on pull requests, it fails when a change adds a dependency with a known high or critical vulnerability. This needs the dependency graph, which is on by default for public repos.
- **CodeQL:** `security-extended` queries for each language in the matrix. Keep `actions`, which checks the workflows themselves, and add the repo's languages (`csharp`, `javascript-typescript`, `rust`). All of them run with `build-mode: none`, so no build step is needed.

Add `assets/conventions.yml` as `.github/workflows/conventions.yml` when the repo enforces the `git-conventions` skill. It checks each pull request's title, branch name and release label, and rejects Claude session links in the title and description, with `.github/scripts/check-conventions.mjs`, which that skill installs, and skips pull requests from bots. Its job is named `conventions`.

The repo's GitHub settings come from the `repo-scaffold` skill: secret scanning with push protection, private vulnerability reporting, a branch ruleset that makes the CI and security jobs required checks, tag rulesets that let only maintainers create release tags and nobody move or delete them, and immutable releases. When you rename a job, update the ruleset's required checks too, or pull requests wait for a check that never reports.

The release flow is always the same: merge to main, then publish a GitHub release whose tag is the version. Publishing runs from the `release: published` event. The `site-onboard` skill's `notify-site.yml` listens to the same event.

## Steps

1. **Add the security workflow** (above) and set its CodeQL languages.
2. **Detect the ecosystems** from `*.csproj`/`*.sln*`/`global.json`, `package.json` and `Cargo.toml`. A repo with several (whip-hand has Node and Rust) gets one CI workflow per ecosystem. Each template names its job after the ecosystem (`dotnet`, `node`, `rust`), so the checks stay distinct and the ruleset can require each one. Alternatively, merge their jobs into one `ci.yml` with one job per ecosystem.
3. **Compare before replacing.** Read the existing workflows. Keep project-specific steps the templates lack, such as path filters, matrix builds, extra test suites and packaging of desktop apps. Bring them in line on the points below rather than replacing them wholesale.
4. **Copy the templates** into `.github/workflows/` and adjust them:
   - .NET: without a `global.json`, replace `global-json-file: global.json` with `dotnet-version: 10.0.x` (or the version the projects target).
   - Node: without an `.nvmrc`, add one with the Node major version the project uses.
   - Versioning: the publish workflows take the version from the tag (a leading `v` is dropped). If the project versions another way (MinVer, Nerdbank.GitVersioning), keep that and remove the version override.
5. **Hand over the registry setup.** It needs the owner's accounts. Print the matching steps:
   - NuGet: on nuget.org, add a trusted publishing policy for this repo and `publish.yml`, set the repository variable `NUGET_USER` to the account name, and create a `nuget` environment.
   - npm: on npmjs.com, add this repo and `release.yml` as a trusted publisher, and create an `npm` environment. Trusted publishing needs npm 11.5.1 or later, so the template upgrades npm before publishing. Keep that step.
   - crates.io: add a `CARGO_REGISTRY_TOKEN` secret to a `crates-io` environment.
   - Limit each of these environments to release tags, and make each deployment wait for the `maintainers` team to approve it, so only a published release that a maintainer has checked can publish. You can do this one yourself with admin rights. `prevent_self_review` stays false, so a sole maintainer can approve their own release, and `can_admins_bypass` is false, so an admin can't skip the approval. The org needs a `maintainers` team with access to the repo. If it has none yet, which is the case when `repo-scaffold` runs this skill before its settings step, create the environments and their tag policies now and leave the reviewers to the `repo-scaffold` GitHub settings, step 8:

     ```sh
     TEAM_ID=$(gh api orgs/<owner>/teams/maintainers --jq .id) && test -n "$TEAM_ID" || echo "No maintainers team yet. Leave out reviewers."
     gh api -X PUT repos/<owner>/<repo>/environments/<env> --input - <<EOF
     {"wait_timer": 0, "prevent_self_review": false, "can_admins_bypass": false,
      "reviewers": [{"type": "Team", "id": $TEAM_ID}],
      "deployment_branch_policy": {"protected_branches": false, "custom_branch_policies": true}}
     EOF
     gh api -X POST repos/<owner>/<repo>/environments/<env>/deployment-branch-policies -f name='v[0-9]*' -f type=tag
     gh api -X POST repos/<owner>/<repo>/environments/<env>/deployment-branch-policies -f name='[0-9]*' -f type=tag
     ```

     If the repo tags releases another way, such as `<package>@<version>`, use that pattern instead, and the same one in the `repo-scaffold` tag rulesets. The tag rulesets decide who can create a matching tag, so the two have to agree. An environment that already exists may have other policies, such as `main` or `*`, and any one of them is enough to deploy. List them with `gh api repos/<owner>/<repo>/environments/<env>/deployment-branch-policies` and remove the others once the person agrees.

## Rules every workflow follows

- Pin every `uses:` to a full commit SHA, with the version in a comment: `actions/checkout@<40-char sha> # v7.0.1`. Resolve a SHA with `gh api repos/<owner>/<action>/git/ref/tags/<tag>`, and dereference annotated tags with `gh api repos/<owner>/<action>/git/tags/<sha>`. Use releases that are at least two weeks old.
- Set top-level `permissions: contents: read`, and widen permissions only on the job that needs it (`id-token: write` for trusted publishing).
- Keep secrets in environments, not repository-wide, and reference them only in the step that uses them.
- Don't use `pull_request_target`. Don't use `${{ }}` expressions holding event data inside `run:` scripts. Pass them through `env:` instead.
- Dependabot's `github-actions` ecosystem (from the `repo-scaffold` skill) keeps the pins current.

## Checking

- Run `npx --yes @action-validator/cli@0.6.0 <file>` (or `actionlint`) on each workflow.
- Check that every `uses:` line has a 40-character SHA and a version comment.
- After merging, watch the first CI run with `gh run watch`.
