---
name: repo-scaffold
description: Add the standard PlainBytes repository files to a new or existing repo, including the LICENSE, SECURITY.md, CODE_OF_CONDUCT.md, .editorconfig, Dependabot config, and issue and pull request templates, without overwriting what is already there. Use when creating a PlainBytes repo, when asked to bring a repo up to PlainBytes standards, or to check which standard files a repo is missing.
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
| `assets/PULL_REQUEST_TEMPLATE.md` | `.github/PULL_REQUEST_TEMPLATE.md` | Nothing. |

## Steps

1. **Check what exists.** For every row, look for the target file and the usual alternatives (`LICENSE.md`, `LICENSE.txt`, `.github/SECURITY.md`, `docs/SECURITY.md`, `.github/ISSUE_TEMPLATE.md`).
2. **Never overwrite.** When a file exists, leave it and compare it with the template. Report what differs in a line or two, for example "SECURITY.md points reporters at email, not private advisories". The person decides whether to change it.
3. **Add the missing files** with the placeholders filled in. Ask for anything you can't find out, which is usually only the code of conduct contact.
4. **Licence:** add Apache-2.0 to a repo with no licence, and say so plainly. A licence is the owner's decision, so ask before adding one to a repo that has already published releases without one. Never replace an existing licence.
5. **Report** a short list: what was added, what already existed, and what differs from the template.

## Related

CI, release and publish workflows come from the `ci-workflows` skill. The PlainBytes site's release hook comes from the `site-onboard` skill in the plainbytes-site plugin. README and docs come from the plainbytes-docs plugin.
