---
name: repo-scaffold
description: Add the standard PlainBytes repository files to a new or existing repo, including the LICENSE, SECURITY.md, CODE_OF_CONDUCT.md, .editorconfig, Dependabot config, issue and pull request templates and the release notes categories, without overwriting what is already there, then the GitHub settings, such as merge and squash merging only, read-only Actions tokens, the maintainers team as reviewer on every pull request, secret scanning, Dependabot alerts, private vulnerability reporting, a branch ruleset that requires pull requests and passing checks, release tags only maintainers can create and nobody can move or delete, immutable releases and approval before publishing. Use when creating a PlainBytes repo, when asked to bring a repo up to PlainBytes standards, to protect the main branch or releases, or to check which standard files or settings a repo is missing.
---

# Scaffold a PlainBytes repo

The templates are in `assets/` next to this file.

| Asset | Goes to | Fill in |
|-------|---------|---------|
| `assets/LICENSE` | `LICENSE` | Nothing. Apache-2.0, as PlainBytes.Mediation uses. |
| `assets/SECURITY.md` | `SECURITY.md` | Replace `<repo>` with the repo name. |
| `assets/CODE_OF_CONDUCT.md` | `CODE_OF_CONDUCT.md` | Replace `[INSERT CONTACT METHOD]` with a contact the maintainers give you. |
| `assets/.editorconfig` | `.editorconfig` | Nothing. |
| `assets/dependabot.yml` | `.github/dependabot.yml` | Delete the ecosystems the repo doesn't use. Keep `github-actions`. |
| `assets/ISSUE_TEMPLATE/` | `.github/ISSUE_TEMPLATE/` | Replace `<repo>` in `config.yml`. |
| `assets/PULL_REQUEST_TEMPLATE.md` | `.github/PULL_REQUEST_TEMPLATE.md` | Nothing. Its shape comes from the `git-conventions` skill. |
| `assets/release.yml` | `.github/release.yml` | Nothing. Sorts generated release notes by label. The labels are created with the GitHub settings in step 6. |
| `assets/claude-settings.json` | `.claude/settings.json` | Nothing. Sets `attribution.sessionUrl` to `false`, so Claude Code doesn't add links to agent sessions. |
| `assets/CODEOWNERS` | `.github/CODEOWNERS` | Nothing. |
| `assets/ruleset.json` | The repo's GitHub settings, not a file | The required check names. See step 6. |
| `assets/tag-ruleset.json`, `assets/tag-creation-ruleset.json` | The repo's GitHub settings, not files | The tag patterns, and the `maintainers` team as the bypass actor for creation. |

## Steps

1. **Check what exists.** For every row, look for the target file and the usual alternatives (`LICENSE.md`, `LICENSE.txt`, `.github/SECURITY.md`, `docs/SECURITY.md`, `.github/ISSUE_TEMPLATE.md`).
2. **Never overwrite.** When a file exists, leave it and compare it with the template. Report what differs in a line or two, for example "SECURITY.md points reporters at email, not private advisories". The person decides whether to change it. For an existing `.claude/settings.json`, report it if `attribution.sessionUrl` isn't `false`.
3. **Add the missing files** with the placeholders filled in. Ask for anything you can't find out, which is usually only the code of conduct contact.
4. **Licence:** add Apache-2.0 to a repo with no licence, and say so plainly. A licence is the owner's decision, so ask before adding one to a repo that has already published releases without one. Never replace an existing licence.
5. **Add the workflows** with the `ci-workflows` skill, if the repo doesn't have them. The ruleset in the next step requires their checks.
6. **GitHub settings.** Follow [references/github-settings.md](references/github-settings.md): read the current settings, then set the repo's merge, wiki and Actions settings, give the `maintainers` team access, turn on secret scanning, Dependabot alerts and private vulnerability reporting, create the release labels, apply the `protected` branch ruleset from `assets/ruleset.json` and the release tag rulesets, turn on immutable releases, and require the `maintainers` team's approval on the publishing environments. Print the org settings for an owner. These change the live repo for everyone, so show the person what will change and wait for their go-ahead. Apply the ruleset only once the CI and security workflows have run on the default branch. Without admin rights, print the steps for someone who has them.
7. **Report** a short list: what was added, what already existed, what differs from the template, and which settings changed or still need an admin.

## Related

CI, release and publish workflows, including the checks the ruleset requires, come from the `ci-workflows` skill. Branch names, commit messages, pull requests, labels and the hooks come from the `git-conventions` skill. The PlainBytes site's release hook comes from the `site-onboard` skill in the plainbytes-site plugin. README and docs come from the plainbytes-docs plugin.
