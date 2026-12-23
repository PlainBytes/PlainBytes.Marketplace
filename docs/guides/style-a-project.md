# Style a project

The `plainbytes-style` plugin makes a project's interface and copy follow the PlainBytes style guide. The guide itself lives in [PlainBytes.Ui](https://github.com/PlainBytes/PlainBytes.Ui). The skills read it from the npm package `@plainbytes/ui`, so they follow the version your project installs, or the latest release.

## Apply the style

Ask for it in the project's folder:

```text
Make this project look like PlainBytes.
```

The `apply-style` skill finds out what kind of project it is and adds the style in the way that fits:

| Project | How it gets the style |
|---------|-----------------------|
| Web, built with a bundler or framework | Installs `@plainbytes/ui` |
| Blazor, or plain HTML without a bundler | Copies the style files into a folder the build serves |
| Avalonia 12.2.1 or later | Installs the NuGet package `PlainBytes.Ui.Avalonia` |

It then replaces hand-written buttons, cards, headers and colours with the shared components and tokens, fixes the copy, and runs the project's build and tests.

It never adds placeholder content, and it never overwrites a copied style file that you have edited.

## Review the result

```text
Check my changes for PlainBytes style.
```

The `style-review` skill reports each problem with its file, line and fix, and edits nothing. Unless you point it at files, it reviews those changed on the current branch.

## Keep it up to date

When the project installs a package, update that package as usual.

When the project has copied files, ask the agent to update its PlainBytes style files. The copies are recorded in `.plainbytes-style.json`, so the agent can tell which are out of date and which you have edited.

## Change the guide

Tokens, rules and components change in [PlainBytes.Ui](https://github.com/PlainBytes/PlainBytes.Ui), not here. Projects pick up a change once PlainBytes.Ui publishes a release.
