---
name: apply-style
description: Apply the PlainBytes style guide to an existing project, such as a web front-end (Astro, Vite, React, plain HTML, Tailwind, Fluent UI), a Blazor or Avalonia app, README and docs copy, or logos and favicons. Use when asked to make a project look like PlainBytes, adopt the PlainBytes style or design tokens, restyle a UI to the house style, or update vendored PlainBytes style files to a newer version.
---

# Apply the PlainBytes style

The npm package `@plainbytes/ui` holds the style guide. Read it there every time, never from memory. Don't copy the rules into the project; link to them or apply them.

Paths below are relative to this file's folder. Resolve them from where this SKILL.md lives, not from the project's working directory. `<ui>/` is the package folder you find next.

## Read the guide first

1. Run `node <this skill folder>/scripts/ui.mjs --project <project>`, with the folder of the app or site you are styling. It prints one JSON line, and its `folder` is `<ui>`. Check the `source`:
   - `installed` or `npm`: go on.
   - `cache`: npm could not be reached. Go on, and tell the person which `version` you used and that it may be old.
2. If it exits 1 because the package is declared but not installed, or its copy is incomplete, install the project's dependencies with the project's own package manager and run it again. Ask before changing the package manager's settings.
3. If it still exits 1, stop before editing anything and report its message.
4. Read `<ui>/rules/README.md`. For an app, which people work in rather than read, also read `<ui>/rules/apps.md`. Where the two differ, the second wins for apps.
5. List `<ui>/components/` for the component names, then read the README of each component you touch.

| File | Use |
|------|-----|
| `<ui>/dist/tokens.css` | CSS custom properties, light and dark via `prefers-color-scheme` |
| `<ui>/dist/components.css` | `pb-*` component classes; needs tokens.css first and a `pb` class on a root element (`pb pb-app` in an app) |
| `<ui>/components/<Name>/README.md` | What the component is for and what it takes |
| `<ui>/components/<Name>/preview.html` | The component's markup |

Avalonia apps get the style from the NuGet package `PlainBytes.Ui.Avalonia` instead of copied files.

Generated style files are never edited in a project. `scripts/vendor.mjs` copies them in from the npm package `@plainbytes/ui` and records the package version and a hash of each copy in `.plainbytes-style.json`, so drift shows up later.

## Workflow

1. **Detect the targets.** Look at the project, then pick every target that applies.
   - `astro.config.*`, `vite.config.*`, `index.html`, `next.config.*`, or a `package.json` with a UI framework means web. See [web](references/web.md).
   - `*.razor` files or a `wwwroot/` folder means Blazor. See [blazor](references/blazor.md).
   - `*.axaml` files or an `Avalonia` package reference means Avalonia. See [avalonia](references/avalonia.md).
   - A `README.md` or `docs/` folder means copy. See [readme and docs](references/readme-docs.md). This applies to every project.
   - An app icon, favicon, header logo or social image means assets. See [assets](references/assets.md).
2. **Find the existing styling.** Note any design system already in use (Tailwind config, Fluent UI or MUI theme, Bootstrap, a CSS variables file, XAML resource dictionaries). Map the PlainBytes tokens into that system instead of adding a second palette next to it.
3. **Vendor the files.** An Avalonia project copies nothing: run `dotnet add package PlainBytes.Ui.Avalonia` in the app project instead. For every other target, run this once, with a folder the project's build already serves or bundles:
   ```sh
   node <this skill folder>/scripts/vendor.mjs --target web --dest <project>/src/styles
   ```
   The script uses the version of `@plainbytes/ui` that the project installs. If the project doesn't use the package, it takes the latest from npm, or the newest version it downloaded before when npm can't be reached. It stops rather than replace newer files with an older downloaded version, so run it again when npm can be reached.

   Targets are `web`, `blazor` (the same files as `web`) and `assets`. Give `assets` its own folder, such as `public/img/plainbytes/` or `wwwroot/img/plainbytes/`, so it doesn't collide with the project's existing `favicon.png`. Then point the favicon link at the vendored copy. If the script refuses because a file was changed by hand, read the file. Move project-specific rules into a separate stylesheet, then re-run with `--force`. Never pass `--force` without looking first.
4. **Wire the files in.** Load order is tokens, then components, then the app's own styles. Load the fonts: Archivo 400 to 700 and JetBrains Mono 400 and 500. The target reference says exactly how for each stack. In Avalonia, add `<pb:PlainBytesTheme />` after `<FluentTheme />` in the app's styles instead.
5. **Map the components.** Replace ad-hoc buttons, version labels, code blocks, cards and headers with the `pb-*` markup from each component's preview, used as its README says. Replace hard-coded colours, radii and shadows with the tokens that the rules give for that element. Delete what the rules forbid. Also delete theme toggles, because light and dark follow the system.
6. **Fix the copy.** Follow the Voice section of the rules and [readme and docs](references/readme-docs.md), in UI strings too.
7. **Verify.**
   - Run the project's build and tests.
   - Run `node <this skill folder>/scripts/vendor.mjs --check --dest <dir>` for each vendored folder. Every file must read `ok`, otherwise it exits 1. The check asks npm for the latest version. Offline it still finds `modified` and `missing` files, but says it could not check for a newer version. Pass that on to the user, because the files may be outdated.
   - Run the `style-review` skill, if it is installed, over the changed files and fix what it reports.
   - When you can view the UI, check light and dark, 390px and 1280px widths, and a visible focus ring.

## Elements the guide has no component for

Check the component list first: tables, inputs, dialogs and empty states have one, and MessageBar covers toasts. Build the rest from tokens in the same spirit:

- Nav links: mark the current one with `aria-current="page"`, which the component styles rely on.
- Header wordmark: on a product's own site, the SiteHeader shows the product's name next to its mark. Only PlainBytes's own sites say "PlainBytes". Use the PlainBytes mark only when the product has no mark of its own.
- Framework chrome (reconnect dialogs, error bars, loading states, validation messages): restyle it as the Dialog, MessageBar or Field component. Say the status in words ("Reconnecting"). An app may show the package's Spinner beside them; replace every other spinner or pulsing animation.

## Don't invent content

Restyle what the project already says. Never add placeholder install commands, version numbers, dates, stats or marks to fill a component. If a component needs data the project doesn't have, leave the component out.

## Updating to a newer style version

Run `node <this skill folder>/scripts/vendor.mjs --check --dest <dir>` first, then handle each file by its status:

- `outdated`: the file is older than the latest `@plainbytes/ui`, or was copied before the files came from that package. If the check says the project installs an older version, update `@plainbytes/ui` in the project first, because the script copies the installed version. Then re-run one of the folder's targets. That refreshes every target in the folder.
- `modified`: the file was edited in the project, so handle it as in step 3.
- `missing`: the file was deleted. Re-run its target to restore it.

A `tokens.avalonia.axaml` from an earlier version is never `ok`. Install the NuGet package. If the file is `modified`, move the project's own changes into another file. Then delete `tokens.avalonia.axaml`, and delete `.plainbytes-style.json` too if it lists nothing else.

After refreshing, read the guide again and repeat steps 5 to 7 for anything that changed. The changes are listed in the [PlainBytes.Ui repository](https://github.com/PlainBytes/PlainBytes.Ui).
