# PlainBytes marketplace

Agent skills that apply PlainBytes standards to a project: the style guide, the PlainBytes site, docs and release notes, repo and CI setup, and the development workflow. One set of skills installs in Claude Code, GitHub Copilot CLI and OpenCode.

The style guide itself lives in [PlainBytes.Ui](https://github.com/PlainBytes/PlainBytes.Ui): the [rules](https://github.com/PlainBytes/PlainBytes.Ui/blob/main/rules/README.md), the tokens and the [components](https://github.com/PlainBytes/PlainBytes.Ui/tree/main/components). The style skills read it from the npm package `@plainbytes/ui`.

## Plugins

| Plugin | For | Skills |
|--------|-----|--------|
| `plainbytes-style` | UI projects: web, Blazor, Avalonia, logos and copy | `apply-style`, `style-review`, `create-mark` |
| `plainbytes-site` | Projects shown on plainbytes.github.io | `site-onboard` |
| `plainbytes-docs` | Any project with a README, docs or releases | `readme`, `docs-pages`, `release-notes` |
| `plainbytes-repo` | New repos and CI setup (.NET, Node, Rust) | `repo-scaffold`, `ci-workflows`, `git-conventions` |
| `plainbytes-dev` | Building changes step by step, from plan to pull request | `dev-workflow`, `symphony`, `dev-pr` |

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

## Docs

- [Getting started](docs/getting-started.md)
- [Style a project](docs/guides/style-a-project.md)
- [Create a mark](docs/guides/create-a-mark.md)
- [Set up a repo](docs/guides/set-up-a-repo.md)
- [Build a change](docs/guides/build-a-change.md)
- [Skills](docs/reference/skills.md)

## Using the style guide in a project

Ask the agent to apply the PlainBytes style. The style files come from the npm package `@plainbytes/ui`. The `apply-style` skill installs it in web projects built with a bundler or framework. For Blazor, plain HTML and logos it copies the files with `vendor.mjs` and records their hashes in `.plainbytes-style.json`. Avalonia apps use the NuGet package `PlainBytes.Ui.Avalonia`. To see whether copied files are behind or edited:

```sh
node <plugin>/skills/apply-style/scripts/vendor.mjs --check --dest <folder with .plainbytes-style.json>
```

## Changing the style guide

The guide is maintained in [PlainBytes.Ui](https://github.com/PlainBytes/PlainBytes.Ui), so change the tokens, rules and components there. Its [AGENTS.md](https://github.com/PlainBytes/PlainBytes.Ui/blob/main/AGENTS.md) has the steps. Nothing changes in this repo: the skills read the guide from the version a project installs, or from the latest release.

Projects fall behind when PlainBytes.Ui publishes a release. They pick it up by updating the package, or with `apply-style` when they hold copied files. `vendor.mjs --check` reports those copies as `outdated` until then.

## Adding a skill or plugin

- **Skill:** add `plugins/<plugin>/skills/<name>/SKILL.md`. The name must be unique across all plugins, because OpenCode has no plugin namespace.
- **Plugin:** add `plugins/<name>/plugin.yml`, list it in `marketplace.yml`, and add a `CHANGELOG.md`.
- Then run `npm run generate && npm run validate && npm test`. [AGENTS.md](AGENTS.md) has the full rules, and [harness formats](docs/reference/harness-formats.md) explains what each harness reads.

## Development

Needs Node 24 or later.

```sh
npm ci
npm test                 # unit tests; some compare against ../PlainBytes.Site when it is checked out
npm run generate         # rewrite the manifests and the style-review scripts
npm run generate:check   # fail if they are stale (CI)
npm run validate         # skills, links and copy rules
npm run typecheck
```

CI runs all of these on every pull request. `.github/workflows/security.yml` also scans the history for secrets (gitleaks), reviews new dependencies, and runs CodeQL on the TypeScript and the workflows.


## Licence

Apache-2.0.
