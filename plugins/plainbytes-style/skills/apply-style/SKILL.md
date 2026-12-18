---
name: apply-style
description: Apply the PlainBytes style guide to an existing project, such as a web front-end (Astro, Vite, React, plain HTML, Tailwind, Fluent UI), a Blazor or Avalonia app, README and docs copy, or logos and favicons. Use when asked to make a project look like PlainBytes, adopt the PlainBytes style or design tokens, restyle a UI to the house style, or update vendored PlainBytes style files to a newer version.
---

# Apply the PlainBytes style

The style guide in this plugin is the source of truth. Read [the rules](../../style/rules.md) before changing anything. Don't copy the rules into the project; link to them or apply them.

Paths below are relative to this file's folder. Resolve them from where this SKILL.md lives, not from the project's working directory.

## What ships with the guide

| File | Use |
|------|-----|
| `../../style/tokens.css` | CSS custom properties, light and dark via `prefers-color-scheme` |
| `../../style/components.css` | `pb-*` component classes; needs tokens.css first and a `pb` class on a root element |
| `../../style/components/<Name>/README.md` | What each component is for and what it takes: Button, VersionChip, InstallLine, ProjectCard, ReleaseEntry, SiteHeader |
| `../../style/assets/logos/` | PlainBytes mark and favicon |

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
   The script uses the version of `@plainbytes/ui` that the project installs. If the project doesn't use the package, it takes the latest from npm, or the newest version it downloaded before when npm can't be reached. If it says the package is declared but not installed, install the project's dependencies first. It stops rather than replace newer files with an older downloaded version, so run it again when npm can be reached.

   Targets are `web`, `blazor` (the same files as `web`) and `assets`. Give `assets` its own folder, such as `public/img/plainbytes/` or `wwwroot/img/plainbytes/`, so it doesn't collide with the project's existing `favicon.png`. Then point the favicon link at the vendored copy. If the script refuses because a file was changed by hand, read the file. Move project-specific rules into a separate stylesheet, then re-run with `--force`. Never pass `--force` without looking first.
4. **Wire the files in.** Load order is tokens, then components, then the app's own styles. Load the fonts: Archivo 400 to 700 and JetBrains Mono 400 and 500. The target reference says exactly how for each stack. In Avalonia, add `<pb:PlainBytesTheme />` after `<FluentTheme />` in the app's styles instead.
5. **Map the components.** Replace ad-hoc buttons, version labels, code blocks, cards and headers with the `pb-*` markup from each component README. Replace hard-coded colours, radii and shadows with tokens. Delete what the guide forbids: gradients outside the logo, rounded corners, drop shadows, glow, and theme toggles (the theme follows the system).
6. **Fix the copy.** Follow [readme and docs](references/readme-docs.md): sentence case, verb-first buttons, no emoji, no exclamation marks, dates as `26 Nov 2026`, versions exactly as tagged.
7. **Verify.**
   - Run the project's build and tests.
   - Run `node <this skill folder>/scripts/vendor.mjs --check --dest <dir>` for each vendored folder. Every file must read `ok`. The check asks npm for the latest version. Offline it still finds `modified` and `missing` files, but says it could not check for a newer version. Pass that on to the user, because the files may be outdated.
   - Run the `style-review` skill over the changed files and fix what it reports.
   - When you can view the UI, check light and dark, 390px and 1280px widths, a visible focus ring, and at most one magenta element per screen.

## Elements the guide has no component for

Build them from tokens in the same spirit, and keep them flat and square:

- Tables: `label` type for heads, `line` hairlines between rows, no zebra fills and no outer box. Numbers and versions use `version` mono type.
- Inputs and selects: `surface` fill, a 1px `line-strong` border, square corners, `body` type, and the standard focus ring. Errors use `signal-fail` with a word.
- Dialogs and toasts: a `surface` panel with a 1px `line` edge and no shadow. Dim the backdrop with a translucent `ink`, not a blur.
- Nav links: mark the current one with `aria-current="page"` as well as the `indigo` underline. Blazor's `NavLink` only adds `.active`, so style both. The [blazor reference](references/blazor.md) shows how to add `aria-current`.
- Header wordmark: the SiteHeader shows the product's own name next to its mark. Only PlainBytes's own sites say "PlainBytes". For an app, use the app's display name. Use the PlainBytes mark only when the app has no mark of its own.
- Framework chrome (reconnect dialogs, error bars, loading states, validation messages): restyle them as dialogs or banners per the bullets above. Replace spinners and pulsing animations with a short status in words ("Reconnecting"). Use `signal-fail` and `signal-ok` only with words.
- External links: a plain text link, or a ghost button whose label says where it goes ("View on GitHub"). Add a 16px single-stroke external-link icon only when the label can't say it.

## Don't invent content

Restyle what the project already says. Never add placeholder install commands, version numbers, dates, stats or marks to fill a component. If a component needs data the project doesn't have, leave the component out.

## Updating to a newer style version

Run `node <this skill folder>/scripts/vendor.mjs --check --dest <dir>` first, then handle each file by its status:

- `outdated`: the file is older than the latest `@plainbytes/ui`, or was copied before the files came from that package. If the check says the project installs an older version, update `@plainbytes/ui` in the project first, because the script copies the installed version. Then re-run one of the folder's targets. That refreshes every target in the folder.
- `modified`: the file was edited in the project, so handle it as in step 3.
- `missing`: the file was deleted. Re-run its target to restore it.

A `tokens.avalonia.axaml` from an earlier version is never `ok`. Install the NuGet package. If the file is `modified`, move the project's own changes into another file. Then delete `tokens.avalonia.axaml`, and delete `.plainbytes-style.json` too if it lists nothing else.

After refreshing, repeat steps 5 to 7 for anything the newer rules changed. Changes are listed in the plugin's CHANGELOG.md.

## Hard rules

- The indigo-to-magenta gradient appears only inside the logo image.
- Use `magenta` for at most one element per screen (the "Latest" marker or the single newest item).
- Buttons have square corners and no chamfer. Chamfers are 30 degrees and only where the component READMEs place them.
- No shadows, and no motion beyond colour transitions under 150ms.
- Light and dark follow the system setting. Never add a toggle.
