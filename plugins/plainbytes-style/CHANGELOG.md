# Changelog

## 1.0.0

- Breaking: the plugin no longer contains the style guide in `style/`. The guide lives in [PlainBytes.Ui](https://github.com/PlainBytes/PlainBytes.Ui), and both skills read its rules and component READMEs from `@plainbytes/ui`: the version the project has installed, or the latest.
- `apply-style` installs `@plainbytes/ui` in web projects built with a bundler or framework, with its fonts, and replaces old copied stylesheets with it. Blazor, plain HTML and logos still use `vendor.mjs`.
- `style-review` works without `apply-style` installed. It reports copied stylesheets and Google Fonts links left beside the package, and notes when the installed version is older than the latest.
- `ui.mjs --latest` also prints the latest version on npm.
- Breaking: `vendor.mjs` copies the style files from the `@plainbytes/ui` npm package: the version the project has installed, or the latest. The lock file has a new format, and copies made by earlier versions show as `outdated`. Run `vendor.mjs` again with the same `--target` to refresh them.
- Breaking: the `avalonia` target is gone. Run `dotnet add package PlainBytes.Ui.Avalonia`, move your own edits out of `tokens.avalonia.axaml` and delete it.
- `vendor.mjs --check` compares copies with the latest `@plainbytes/ui` release. Without a connection to npm, it still reports changed and missing files.

## 0.1.0

- First release: the canonical PlainBytes style guide (tokens, components, rules, logos), generated `tokens.css`, `components.css` and Avalonia tokens, and the `apply-style` and `style-review` skills.
