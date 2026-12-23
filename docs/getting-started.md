# Getting started

Add the marketplace to your agent, install a plugin, then ask for what you want. The examples install `plainbytes-style`. Replace it with any plugin from the [list](index.md#plugins).

## Install

### Claude Code

Run these inside Claude Code:

```text
/plugin marketplace add PlainBytes/PlainBytes.Marketplace
/plugin install plainbytes-style@plainbytes
```

### GitHub Copilot CLI

```sh
copilot plugin marketplace add PlainBytes/PlainBytes.Marketplace
copilot plugin install plainbytes-style@plainbytes
```

### OpenCode

Clone the repo:

```sh
git clone https://github.com/PlainBytes/PlainBytes.Marketplace.git ~/.local/share/plainbytes-marketplace
```

Then list each plugin folder you want in `opencode.json`:

```json
{
  "plugins": [
    "/home/<you>/.local/share/plainbytes-marketplace/plugins/plainbytes-style"
  ]
}
```

OpenCode 1.x uses the key `plugin` instead of `plugins`.

OpenCode support has not yet been checked in a live session. If the skills don't show up, open an issue with your OpenCode version.

## Use a skill

Open your project and ask in plain words:

```text
Review this project against the PlainBytes style guide.
```

The agent picks the matching skill, here `style-review`, and reports what it finds without changing any files. You can also name the skill in your request. [Skills](reference/skills.md) lists them all, with an example request for each.

The skills that run scripts need Node on your machine.

## Update

- **Claude Code:** refresh the marketplace, then update the plugin.

  ```sh
  claude plugin marketplace update plainbytes
  claude plugin update plainbytes-style@plainbytes
  ```

- **GitHub Copilot CLI:** run `copilot plugin update plainbytes-style`.
- **OpenCode:** run `git pull` in the clone.

Each plugin has its own version and changelog, in `plugins/<plugin>/CHANGELOG.md`.
