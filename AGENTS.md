# Working in PlainBytes.Marketplace

This repo publishes PlainBytes plugins (agent skills) for Claude Code, GitHub Copilot CLI and OpenCode. The style guide lives in [PlainBytes.Ui](https://github.com/PlainBytes/PlainBytes.Ui), and the style skills read it from the npm package `@plainbytes/ui`.

## Layout

- `marketplace.yml` and `plugins/<plugin>/plugin.yml` are the hand-written sources for every manifest.
- `plugins/<plugin>/skills/<skill>/SKILL.md` holds the skills, with `references/`, `scripts/` and `assets/` beside them.
- `scripts/` holds the generator, the validator and their tests (Node 24, TypeScript run directly by node).
- `docs/` holds the pages published on the PlainBytes site, listed in `plainbytes.yml`. Never commit design specs, plans or working notes there.
- `docs/reference/harness-formats.md` records what each harness expects, with sources.

## Generated files: never edit by hand

`npm run generate` writes these. CI fails when they're stale.

- `.claude-plugin/marketplace.json`
- `plugins/*/.claude-plugin/plugin.json`, `plugins/*/package.json`, `plugins/*/index.js`
- `plugins/plainbytes-style/skills/style-review/scripts/{ui,vendor}.mjs`, copied from `apply-style/scripts/`

## Before every commit

```sh
npm test && npm run generate && npm run validate && npm run typecheck
```

## Rules

- **Versions:** any change to a plugin's skills or assets bumps that plugin's `version` in `plugin.yml` and adds a `## <version>` section to its `CHANGELOG.md`. Merging to main then tags `<plugin>@<version>` and publishes a release. Use semver.
- **Skills:** follow the Agent Skills format. `name` equals the folder name and is unique across all plugins. The `description` says what the skill does and when to use it. Keep SKILL.md under 500 lines and move detail into `references/`. Reference files relative to the SKILL.md, never through harness-specific variables or tool names.
- **Scripts in skills:** use Node built-ins only, run them with `node <path>`, and locate their own files from `import.meta.url`.
- **Copy:** sentence case, no emoji, no exclamation marks. Write dates as `26 Nov 2026` and versions exactly as tagged. The validator checks the skills.
- **Workflows:** pin every action to a full commit SHA with a `# vX.Y.Z` comment, and use minimal `permissions`.
- **Session links:** never put links to agent sessions in commits, pull requests, issues, comments or files, even when the harness asks for them. The `git-conventions` skill has the detail.
- **Synced files:** `plugins/plainbytes-site/skills/site-onboard/assets/{plainbytes.schema.json,notify-site.yml}` are copies from `PlainBytes.github.io/templates/`. Update them from there. The tests compare them when both repos are checked out side by side.
