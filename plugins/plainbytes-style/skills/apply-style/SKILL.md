---
name: apply-style
description: Apply the PlainBytes style guide to an existing project, such as a web front-end (Astro, Vite, React, plain HTML, Tailwind, Fluent UI), a Blazor or Avalonia app, README and docs copy, or logos and favicons. Use when asked to make a project look like PlainBytes, adopt the PlainBytes style or design tokens, restyle a UI to the house style, or update its PlainBytes package or vendored style files to a newer version.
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
| `<ui>/dist/fonts.css` | Archivo and JetBrains Mono, served from the package |
| `<ui>/dist/tokens.css` | CSS custom properties, light and dark via `prefers-color-scheme` |
| `<ui>/dist/components.css` | `pb-*` component classes; needs tokens.css first and a `pb` class on a root element (`pb pb-app` in an app) |
| `<ui>/components/<Name>/README.md` | What the component is for and what it takes |
| `<ui>/components/<Name>/preview.html` | The component's markup |

Avalonia apps get the style from the NuGet package `PlainBytes.Ui.Avalonia` instead of copied files.

A project **installs the package** when it is a web project built with a bundler or framework, and the `package.json` that builds it, the nearest one at or above its folder, lists `@plainbytes/ui`. Blazor and plain HTML without a bundler never do, whatever `package.json` is near them: they use copied files.

`scripts/vendor.mjs` makes the copies and records their version and hashes in `.plainbytes-style.json`. Never edit the copies or the package's files.

**Never delete or overwrite a copied stylesheet or logo, or a file in its way, also with `--force`, unless it is proven to be an untouched copy:** `vendor.mjs --check` lists it as `ok` or `outdated`, or it is identical to the [original its first line names](references/web.md#find-the-edits-in-a-copy) or, for a logo, to the one in `<ui>/assets/logos/`. Anything else holds the project's own work. Move the edits of a stylesheet into the app's own CSS, and then it may go. If a logo is in the way, rename it and point its links at the new name.

## Workflow

1. **Detect the targets.** Look at the project, then pick every target that applies.
   - `astro.config.*`, `vite.config.*`, `index.html`, `next.config.*`, a `package.json` with a UI framework, or a `wwwroot/` folder without `*.razor` files means web. See [web](references/web.md).
   - `*.razor` files mean Blazor, and not web, even with a `package.json` or a `wwwroot/index.html`. See [blazor](references/blazor.md).
   - `*.axaml` files or an `Avalonia` package reference means Avalonia. See [avalonia](references/avalonia.md).
   - A `README.md` or `docs/` folder means copy. See [readme and docs](references/readme-docs.md). This applies to every project.
   - An app icon, favicon, header logo or social image means assets. See [assets](references/assets.md).
2. **Find the existing styling.** Note any design system already in use (Tailwind config, Fluent UI or MUI theme, Bootstrap, a CSS variables file, XAML resource dictionaries). Map the PlainBytes tokens into that system instead of adding a second palette next to it.
3. **Add the style files.** Pick the way for each target:
   - **Web, built with a bundler or framework:** install the package. See [web](references/web.md), also when the project still has copies.
   - **Avalonia:** install the package `PlainBytes.Ui.Avalonia`, after checking for Avalonia 12.2.1 or later. See [avalonia](references/avalonia.md#install). It copies nothing, and replaces any vendored tokens.
   - **Blazor, plain HTML without a bundler, and logos in any project:** copy the files, once per target, into a folder that the project's build already serves:
     ```sh
     node <this skill folder>/scripts/vendor.mjs --target web --dest <project>/css/plainbytes
     ```
     Targets are `web`, `blazor` (the same files as `web`) and `assets`. Give `assets` its own folder, such as `public/img/plainbytes/` or `wwwroot/img/plainbytes/`, so it doesn't collide with the project's existing `favicon.png`. Then point the favicon link at the vendored copy.

     The script uses the version of `@plainbytes/ui` that the project installs. If the project doesn't use the package, it takes the latest from npm, or the newest version it downloaded before when npm can't be reached. It stops rather than replace newer files with an older downloaded version, so run it again when npm can be reached.

     If the script refuses, clear each file it lists by the rule above, then re-run, with `--force` if one is still in place. If a listed file was never a copy, use another folder.
4. **Wire the files in.** Load order is fonts, tokens, components, then the app's own styles. The target reference says exactly how for each stack. In Avalonia, add `<pb:PlainBytesTheme />` right after `<FluentTheme />` in the app's styles instead, and read the package README as [avalonia](references/avalonia.md#install) says.
5. **Map the components.** Replace ad-hoc buttons, version labels, code blocks, cards and headers with the `pb-*` markup from each component's preview, used as its README says. Replace hard-coded colours, radii and shadows with the tokens that the rules give for that element. Delete what the rules forbid. Also delete theme toggles, because light and dark follow the system. In Avalonia, use the package's classes instead of the `pb-*` markup, as [avalonia](references/avalonia.md#replace-hand-written-styles) says.
6. **Fix the copy.** Follow the Voice section of the rules and [readme and docs](references/readme-docs.md), in UI strings too.
7. **Verify.**
   - Run the project's build and tests.
   - In a project that installs the package, search its files for `fonts.googleapis.com` and copied stylesheets, and replace any as [web](references/web.md#replace-copied-files-with-the-package) says.
   - Run `node <this skill folder>/scripts/vendor.mjs --check --dest <dir>` for each vendored folder. Every file must read `ok`, otherwise it exits 1. The check asks npm for the latest version. Offline it still finds `modified` and `missing` files, but says it could not check for a newer version. Pass that on to the user, because the files may be outdated.
   - Run the `style-review` skill, if it is installed, over the changed files and fix what it reports.
   - When you can view the UI, check light and dark, 390px and 1280px widths, and a visible focus ring. For Avalonia, see [avalonia](references/avalonia.md#verify).

## Elements the guide has no component for

Check the component list first: tables, inputs, dialogs and empty states have one, and MessageBar covers toasts. Build the rest from tokens in the same spirit:

- Nav links: mark the current one with `aria-current="page"`, which the component styles rely on.
- Header wordmark: on a product's own site, the SiteHeader shows the product's name next to its mark. Only PlainBytes's own sites say "PlainBytes". Use the PlainBytes mark only when the product has no mark of its own.
- Framework chrome (reconnect dialogs, error bars, loading states, validation messages): restyle it as the Dialog, MessageBar or Field component. Say the status in words ("Reconnecting"). An app may show the package's Spinner beside them; replace every other spinner or pulsing animation.

**A control or pattern with no shared component:** when the app hand-writes one that the style package (`@plainbytes/ui` or `PlainBytes.Ui.Avalonia`) has no component for, `apply-style` builds it from tokens in the app and `style-review` reports it. Then draft an issue for `PlainBytes/PlainBytes.Ui` for the person, with a sentence-case title, what it is for, where the app uses it, and that it needs a web and an Avalonia side. Show the command, `gh issue create -R PlainBytes/PlainBytes.Ui --title "<title>" --body-file <file>`, and file it only when the person asks. Never present a local copy as shared.

## Don't invent content

Restyle what the project already says. Never add placeholder install commands, version numbers, dates, stats or marks to fill a component. If a component needs data the project doesn't have, leave the component out.

## Updating to a newer style version

**A web project built with a bundler or framework that still has copied stylesheets:** don't refresh them. Replace them as [web](references/web.md#replace-copied-files-with-the-package) says.

**A project that installs the package:** update it in the folder whose `package.json` lists it, with the project's package manager: `npm install @plainbytes/ui@latest`, `pnpm add @plainbytes/ui@latest` or `yarn add @plainbytes/ui@latest`. Vendored logos are copies, so check them too.

**Copied files in Blazor and plain HTML without a bundler, and copied logos in any project:** run `node <this skill folder>/scripts/vendor.mjs --check --dest <dir>`, then handle each file by its status:

- `outdated`: the file is older than the latest `@plainbytes/ui`, or was copied before the files came from that package. If the check says the project installs an older version, update `@plainbytes/ui` in the project first, because the script copies the installed version. Then re-run one of the folder's targets. That refreshes every target in the folder.
- `modified`, or any copy in a folder without `.plainbytes-style.json`: clear it by the rule above, then re-run its target as in step 3.
- `missing`: the file was deleted. Re-run its target to restore it.

A `tokens.avalonia.axaml` from an earlier version is never `ok`. Install the NuGet package and replace the file as [avalonia](references/avalonia.md#replace-vendored-tokens) says. A project that has the package updates it by running `dotnet add package PlainBytes.Ui.Avalonia` again.

After updating, read the guide again and repeat steps 5 to 7 for anything that changed. The [PlainBytes.Ui changelog](https://github.com/PlainBytes/PlainBytes.Ui/blob/main/CHANGELOG.md) lists changes to the guide and the styles. The [plugin changelog](https://github.com/PlainBytes/PlainBytes.Marketplace/blob/main/plugins/plainbytes-style/CHANGELOG.md) lists changes to this skill and its scripts.
