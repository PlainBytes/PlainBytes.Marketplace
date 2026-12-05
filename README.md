# PlainBytes marketplace

Agent skills that apply PlainBytes standards to a project: the style guide, the PlainBytes site, docs and release notes, repo and CI setup, and the development workflow. One set of skills installs in Claude Code, GitHub Copilot CLI and OpenCode.

This repo is also the **source of truth for the PlainBytes style guide** ([rules](plugins/plainbytes-style/style/rules.md), [tokens](plugins/plainbytes-style/style/tokens.json), [components](plugins/plainbytes-style/style/components/)). The site and the style guide artifact consume it.

## Plugins

| Plugin | For | Skills |
|--------|-----|--------|
| `plainbytes-style` | UI projects: web, Blazor, Avalonia, logos and copy | `apply-style`, `style-review` |
| `plainbytes-site` | Projects shown on plainbytes.github.io | `site-onboard` |
| `plainbytes-docs` | Any project with a README, docs or releases | `readme`, `docs-pages`, `release-notes` |
| `plainbytes-repo` | New repos and CI setup (.NET, Node, Rust) | `repo-scaffold`, `ci-workflows`, `git-conventions` |
| `plainbytes-dev` | Building changes step by step, from plan to pull request | `dev-workflow`, `dev-pr` |

Install only what a project needs. For example, a library that isn't on the site needs `plainbytes-docs` and `plainbytes-repo`.

## Install

### Claude Code

```
/plugin marketplace add PlainBytes/PlainBytes.Marketplace
/plugin install plainbytes-style@plainbytes
```

### GitHub Copilot CLI

```sh
copilot plugin marketplace add PlainBytes/PlainBytes.Marketplace
copilot plugin install plainbytes-style@plainbytes
```

### OpenCode

npm git URLs can't point at a subfolder, so clone the repo and list each plugin folder in `opencode.json`:

```sh
git clone https://github.com/PlainBytes/PlainBytes.Marketplace.git ~/.local/share/plainbytes-marketplace
```

```json
{
  "plugins": [
    "/home/<you>/.local/share/plainbytes-marketplace/plugins/plainbytes-style",
    "/home/<you>/.local/share/plainbytes-marketplace/plugins/plainbytes-docs"
  ]
}
```

OpenCode 1.x uses the key `plugin` instead of `plugins`. To update, run `git pull` in the clone.

OpenCode support is tested against the plugin interface that OpenCode 1.x and 2.x document (a config hook, plus `setup` with `ctx.skill.transform`). It has not yet been checked in a live OpenCode session. If the skills don't show up, open an issue with your OpenCode version.

## Using the style guide in a project

Ask the agent to apply the PlainBytes style. The `apply-style` skill copies the generated style files into the project with `vendor.mjs` and records their hashes in `.plainbytes-style.json`. To see whether a project is behind or has edited the files:

```sh
node <plugin>/skills/apply-style/scripts/vendor.mjs --check --dest <folder with .plainbytes-style.json>
```

## Changing the style guide

1. Edit `plugins/plainbytes-style/style/tokens.json`, `rules.md` or `components/bundle.css`.
2. Bump `version` in `plugins/plainbytes-style/plugin.yml` and add a section to its `CHANGELOG.md`.
3. Run `npm run generate` (writes `tokens.css`, `components.css` and the Avalonia tokens), then `npm test`.
4. Merge. The release workflow tags `plainbytes-style@<version>`. Projects pick up the change with `apply-style`, and `vendor.mjs --check` reports them as `outdated` until they do.
5. Re-vendor into PlainBytes.github.io and refresh the style guide artifact.

## Adding a skill or plugin

- **Skill:** add `plugins/<plugin>/skills/<name>/SKILL.md`. The name must be unique across all plugins, because OpenCode has no plugin namespace.
- **Plugin:** add `plugins/<name>/plugin.yml`, list it in `marketplace.yml`, and add a `CHANGELOG.md`.
- Then run `npm run generate && npm run validate && npm test`. [AGENTS.md](AGENTS.md) has the full rules, and [docs/harness-formats.md](docs/harness-formats.md) explains what each harness reads.

## Development

Needs Node 24 or later.

```sh
npm ci
npm test                 # unit tests; some compare against ../PlainBytes.Site when it is checked out
npm run generate         # rewrite generated manifests and style outputs
npm run generate:check   # fail if they are stale (CI)
npm run validate         # skills, links and copy rules
npm run typecheck
```

CI runs all of these on every pull request. `.github/workflows/security.yml` also scans the history for secrets (gitleaks), reviews new dependencies, and runs CodeQL on the TypeScript and the workflows.


## Licence

Apache-2.0.
