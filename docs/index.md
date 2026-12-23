# PlainBytes marketplace

The marketplace is a set of agent skills that apply PlainBytes standards to a project. A skill is a set of instructions, sometimes with scripts and templates, that a coding agent loads when your request matches it. You ask for the result in your own words, and the agent follows the PlainBytes way of doing it.

The same skills work in Claude Code, GitHub Copilot CLI and OpenCode.

## When to use it

Use it when you work on a PlainBytes project, or start a new one, and want its interface, docs, releases, repo setup and pull requests to match the others.

## Plugins

Skills are grouped into plugins. Install only the ones a project needs.

| Plugin | Install it for |
|--------|----------------|
| `plainbytes-style` | Projects with an interface (web, Blazor or Avalonia), or that need a logo |
| `plainbytes-docs` | Any project with a README, docs or releases |
| `plainbytes-repo` | New repos, and CI and release setup for .NET, Node and Rust |
| `plainbytes-site` | Projects shown on the PlainBytes site |
| `plainbytes-dev` | Building changes step by step, from plan to pull request |

A library that isn't on the site needs `plainbytes-docs` and `plainbytes-repo`.

## Where to go next

- [Getting started](getting-started.md): install a plugin and use your first skill.
- [Style a project](guides/style-a-project.md): apply the style guide and review against it.
- [Create a mark](guides/create-a-mark.md): design a logo that fits the family.
- [Set up a repo](guides/set-up-a-repo.md): take a new repo from empty to published on the site.
- [Build a change](guides/build-a-change.md): plan, build and propose a change.
- [Skills](reference/skills.md): every skill, and what to ask for.
- [Harness formats](reference/harness-formats.md): what each harness reads, for contributors.
