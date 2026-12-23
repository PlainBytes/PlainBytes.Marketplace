# Harness formats

What `scripts/generate.ts` emits for each harness, and why. Checked 1 Dec 2026.

## Claude Code

- Marketplace: `.claude-plugin/marketplace.json` at the repo root: `name`, `owner { name }`, `metadata { description }`, `plugins[] { name, source, description, version, author, homepage, repository, license, keywords, category }`.
- Plugin source is a path relative to the repo root: `./plugins/<name>`.
- Plugin manifest: `plugins/<name>/.claude-plugin/plugin.json`: `name`, `version`, `description`, `author { name, url }`, `homepage`, `repository`, `license`, `keywords`. Skills are discovered from `skills/<skill>/SKILL.md`.
- Install: `/plugin marketplace add PlainBytes/PlainBytes.Marketplace`, then `/plugin install <plugin>@plainbytes`.
- Checked with `claude plugin validate` (Claude Code 2.1.333).

## GitHub Copilot CLI

Source: https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-plugin-reference

- Looks for `marketplace.json`, `.plugin/marketplace.json`, `.github/plugin/marketplace.json`, then `.claude-plugin/marketplace.json`, in that order. We ship only the last, so Claude Code and Copilot read the same file.
- Plugin manifests without an Agent Plugins `$schema` use the legacy format, which accepts `.claude-plugin/plugin.json`. The only required field is `name`, and skills are found in `skills/`.
- Same-repo plugin `source`: `./plugins/<name>`.
- Install: `copilot plugin marketplace add PlainBytes/PlainBytes.Marketplace` (or a local path), then `copilot plugin install <plugin>@plainbytes`.

## OpenCode (v1 and v2)

Modelled on an existing OpenCode plugin that registers its skills the same way.

- A plugin is a directory with `package.json` (`main`) and an `index.js` entry. v2 rejects a bare file path.
- `index.js` default-exports `{ id, server, setup }`:
  - v1 (`server`): the `config` hook appends the plugin's `skills` dir to `config.skills.paths`.
  - v2 (`setup(ctx)`): `ctx.skill.transform(draft => draft.add({ id, name, description, path, content }))` once per `skills/<id>/SKILL.md`. A throw inside `draft.add` disables the whole plugin, so each add is wrapped.
- Skill ids are global in OpenCode (there's no plugin namespace), so skill names must not collide across plugins. `npm run validate` checks this.
- Install: clone the repo, then list each plugin dir in `opencode.json`: `"plugins": ["/abs/path/PlainBytes.Marketplace/plugins/plainbytes-style"]` (v2) or `"plugin": [...]` (v1). npm git URLs can't point at a subdirectory, so there's no direct git install.

## Hooks

Only `plainbytes-dev` ships hooks. They make the agent use its `dev-workflow` skill at the moments it tends to skip it. They are hand-written, not generated. Checked 5 Dec 2026.

- Claude Code discovers `plugins/<name>/hooks/hooks.json` with no manifest entry, and sets `CLAUDE_PLUGIN_ROOT` for the commands. `SessionStart` (matcher `startup|resume|clear|compact`, so it also fires after a context summary) and `PostToolUse` on `ExitPlanMode` print `{ "hookSpecificOutput": { "hookEventName", "additionalContext" } }`. Checked with `claude plugin validate`.
- GitHub Copilot CLI reads the same `hooks/hooks.json` from legacy-format plugins, sets `COPILOT_CLI=1`, and takes `additionalContext` at the top level of the output. The script handles both shapes. Copilot has no `ExitPlanMode` tool, so only the session start hook applies there. Modelled on an existing plugin that ships one `hooks.json` to both, not yet tried in Copilot.
- OpenCode doesn't read `hooks.json`. The generated `index.js` would need its own session hooks. To do.
