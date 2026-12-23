# Changelog

## 1.1.0

- New skill `create-mark`: designs a logo for a project and builds it as SVG, PNG and favicon files. The agent describes the glyph in a small mark file, and a script draws it with the shared hexagon, gradient and margins, with no dependencies besides Node.
- `create-mark` comes with mark files for PlainBytes, System.Extensions, BrittleChain and a redesigned Whiphand mark.
- `apply-style` points to `create-mark` when a project needs its own mark.

## 1.0.0

- Breaking: the plugin no longer contains the style guide in `style/`. The guide lives in [PlainBytes.Ui](https://github.com/PlainBytes/PlainBytes.Ui), and both skills read its rules and component READMEs from `@plainbytes/ui`: the version the project has installed, or the latest.
- `apply-style` installs `@plainbytes/ui` in web projects built with a bundler or framework, with its fonts, and replaces old copied stylesheets with it. Blazor, plain HTML and logos still use `vendor.mjs`.
- `style-review` works without `apply-style` installed. It reports copied stylesheets and Google Fonts links left beside the package, and notes when the installed version is older than the latest.
- `ui.mjs --latest` also prints the latest version on npm.
- Breaking: `vendor.mjs` copies the style files from the `@plainbytes/ui` npm package: the version the project has installed, or the latest. The lock file has a new format, and copies made by earlier versions show as `outdated`. Run `vendor.mjs` again with the same `--target` to refresh them.
- Breaking: Avalonia apps use the NuGet package `PlainBytes.Ui.Avalonia`, for Avalonia 12.2.1 or later, instead of a copied `tokens.avalonia.axaml`, and the `avalonia` target is gone. Run `dotnet add package PlainBytes.Ui.Avalonia`, add `xmlns:pb="using:PlainBytes.Ui"` and `<pb:PlainBytesTheme />` after `<FluentTheme />`, and move your own edits out of `tokens.avalonia.axaml`. Then delete it, its `ResourceInclude`, your `FontSans` and `FontMono` overrides and the downloaded fonts, and `.plainbytes-style.json` if it lists nothing else. The token keys stay the same. Replace your own button, field and other control styles with the package's classes.
- `style-review` reviews Avalonia apps against the package: copied tokens, overrides of its controls, hand-written copies of them and hard-coded values. It asks to see the app's own views rendered. Both skills draft an issue on PlainBytes.Ui for a shared component the package lacks, and file it only when asked.
- `vendor.mjs --check` compares copies with the latest `@plainbytes/ui` release. Without a connection to npm, it still reports changed and missing files.

## 0.1.0

- First release: the canonical PlainBytes style guide (tokens, components, rules, logos), generated `tokens.css`, `components.css` and Avalonia tokens, and the `apply-style` and `style-review` skills.
