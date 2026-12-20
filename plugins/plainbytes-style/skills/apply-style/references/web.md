# Web front-ends

Built with a bundler or framework: install the package. Otherwise, copy the files as in [plain HTML](#plain-html-without-a-bundler).

## Install the package

1. Work in the folder of the `package.json` that builds the UI. In a workspace, that is the UI's own package, not the root.
2. If that `package.json` already lists `@plainbytes/ui`, keep its version unless the person asks for a newer one, and skip to step 5.
3. Take the package manager from the `packageManager` field or the lockfile, in this folder or in a parent folder up to the repository root. If Yarn runs with Plug'n'Play (a `.pnp.cjs` file, or Yarn 2 or later without `nodeLinker: node-modules` or `nodeLinker: pnpm` in `.yarnrc.yml`), ask before you set `nodeLinker: node-modules`, because this skill's scripts need `node_modules`. If the person says no, stop.
4. Run the command for it, without a version:

   | Lockfile | Command |
   |------|-----|
   | `package-lock.json`, or none | `npm install @plainbytes/ui` |
   | `pnpm-lock.yaml` | `pnpm add @plainbytes/ui` |
   | `yarn.lock` | `yarn add @plainbytes/ui` |

   For another package manager, use its own add command.
5. Run `ui.mjs` again. Its `source` is now `installed`, and its `folder` is `<ui>` from here on.

## Load order with the package

Import the package's stylesheets in this order, then the app's own CSS:

```js
import '@plainbytes/ui/fonts.css';
import '@plainbytes/ui/tokens.css';
import '@plainbytes/ui/components.css';
import './app.css'; // the project's own file
```

Put them at the top of the entry module in Vite or React, in the base layout's frontmatter in Astro, and in the root layout or `_app` in Next.js. If the project loads its CSS from one stylesheet, use `@import` at the top of that file, in the same order.

`fonts.css` serves Archivo and JetBrains Mono from the package. Remove every Google Fonts link or import, with its `preconnect` links.

## Replace copied files with the package

Do this when a web project built with a bundler or framework still has a copied `tokens.css` or `components.css`: `.plainbytes-style.json` lists it, or its first line names `@plainbytes/ui` or `plainbytes-style`. For each folder with copies:

1. Run `node <this skill folder>/scripts/vendor.mjs --check --dest <folder>`, and ignore its advice to re-run the script. Without a `.plainbytes-style.json` it can't check, so compare every copy yourself.
2. Find the edits in each stylesheet that isn't `ok` or `outdated`, as below, and move them into the app's own CSS.
3. Install the package as above, and switch every import, link and path of the two stylesheets to it.
4. If `.plainbytes-style.json` lists logos, rename each `modified` one and point its links at the new name. Delete the `ok` and `outdated` ones.
5. Delete the copied stylesheets and `.plainbytes-style.json`, and no other file. If you deleted logos, copy them again with `vendor.mjs --target assets` and the same folder.

## Find the edits in a copy

Compare the copy with the clean original that its first line names. If that line is gone, take the version from `.plainbytes-style.json`: without a `package` entry it is a `plainbytes-style` version.

| First line | Clean original |
|------|-----|
| `@plainbytes/ui v<version>` | The same file in `dist/`, from `npm pack @plainbytes/ui@<version>` unpacked in a temporary folder |
| `plainbytes-style v<version>` | `https://raw.githubusercontent.com/PlainBytes/PlainBytes.Marketplace/plainbytes-style@<version>/plugins/plainbytes-style/style/<file>` |

If you can't get it, use a commit in which the file has the SHA-256 that `.plainbytes-style.json` records, or else the same file in `<ui>/dist/`, where changes between versions show up too. The commit that added the copy may already hold the edit. No difference means no edits, unless `--check` says `modified`: then the original was the wrong one.

## Plain HTML without a bundler

Vendor with `--target web` into a folder the site serves, such as `css/plainbytes/`. Load the fonts, the two stylesheets and then the site's own CSS:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;650;700&family=JetBrains+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="css/plainbytes/tokens.css">
<link rel="stylesheet" href="css/plainbytes/components.css">
```

`<ui>/rules/apps.md` asks apps to ship the fonts instead. This skill doesn't copy font files yet, so use the links above in an app too, and tell the person.

## Root class

The component classes are scoped: put `class="pb"`, or `class="pb pb-app"` in an app, on `<body>` or on the root element.

## Base elements

The Type section of `<ui>/rules/README.md`, or of `<ui>/rules/apps.md` for an app, says which type style goes where. `components.css` covers its own classes, gives text the body style, and in an app styles `h1` and `h2` too. Style the other bare headings, `th`, `small`, `pre` and inline code in the project's own CSS. Use this form, so the component classes always win:

```css
:where(.pb) h2:where(:not([class*="pb-"])) { font: var(--type-heading-weight) var(--type-heading-size)/var(--type-heading-line-height) var(--type-heading-family); letter-spacing: var(--type-heading-tracking); }
:where(.pb) th:where(:not([class*="pb-"])) { font: var(--type-label-weight) var(--type-label-size)/var(--type-label-line-height) var(--type-label-family); }
:where(.pb) small:where(:not([class*="pb-"])) { font: var(--type-body-small-weight) var(--type-body-small-size)/var(--type-body-small-line-height) var(--type-body-small-family); }
:where(.pb) :is(code, kbd):where(:not([class*="pb-"])) { font-family: var(--font-mono); }
:where(.pb) pre:where(:not([class*="pb-"])) { font: var(--type-code-weight) var(--type-code-size)/var(--type-code-line-height) var(--type-code-family); }
```

In an app, use `app-label` for `th`, `app-caption` for `small` and `app-mono` for `pre`.

Leave out `letter-spacing` for a style without a `tracking` token. Don't set a font on `p`, `li`, `td`, `a` or `button`, because components rely on what those inherit. With Tailwind, put these rules in `@layer base`, so utilities still win.

## Plain CSS and CSS modules

Replace literal colours, spacing, radii and font stacks with `var(--token)`. Use the type variables for text: `font: var(--type-heading-weight) var(--type-heading-size)/var(--type-heading-line-height) var(--type-heading-family); letter-spacing: var(--type-heading-tracking);`. The Shape section of `<ui>/rules/README.md` says which radius token each element takes, and its principles say what may have a shadow.

## Tailwind

Don't add a second palette. Point the theme at the CSS variables so `tokens.css` stays the only source of values.

- Tailwind 4 (`@theme` in CSS): `@theme { --color-surface: var(--surface); --color-ink: var(--ink); --color-indigo: var(--indigo); ... --font-sans: var(--font-sans); --radius-*: initial; --radius-xs: var(--radius-xs); --radius-sm: var(--radius-s); --radius-md: var(--radius-m); --radius-lg: var(--radius-l); --shadow-*: initial; --shadow-lg: var(--shadow-overlay); }`. Remove the default colour scales you replace (`--color-*: initial;`) when the project lets you.
- Tailwind 3 (`tailwind.config.*`): `theme.extend.colors = { surface: 'var(--surface)', ink: 'var(--ink)', ... }`, `theme.borderRadius = { none: '0', xs: 'var(--radius-xs)', sm: 'var(--radius-s)', DEFAULT: 'var(--radius-m)', md: 'var(--radius-m)', lg: 'var(--radius-l)' }`, `theme.boxShadow = { none: 'none', lg: 'var(--shadow-overlay)' }`.

Then go through the `rounded-*`, `shadow-*` and gradient utilities in the markup. Keep only those that the rules allow on that element. Replace every `rounded-full`, which Tailwind 4 keeps as a pill whatever the theme says.

## Component libraries (Fluent UI, MUI, Chakra and similar)

Keep the library and theme it from the tokens.

- Fluent UI React v9: follow the Fluent section of `<ui>/rules/apps.md`.
- MUI: `createTheme({ palette: { primary: { main: ... } }, shape: { borderRadius: ... }, shadows: Array(25).fill('none'), typography: { fontFamily: ... } })`, with the value of `radius-m` as the border radius. Give the paper of menus, popovers and dialogs `var(--radius-l)` corners and `var(--shadow-overlay)` through `components.<Name>.styleOverrides`. Use `useMediaQuery('(prefers-color-scheme: dark)')` for the mode.

Read the token values from `<ui>/dist/tokens.css`, or from `<ui>/dist/tokens.json` when the theme must be built in JS. Copy the values rather than computing new shades. If the library needs a shade the guide doesn't define, use the nearest token and note the gap.

## Components

Use the markup from `<ui>/components/<Name>/preview.html`, as the README next to it says. For a React or Astro project, wrap the markup in small components (`Button`, `VersionChip` and so on) that take the props the README lists. The READMEs say which components need a client script, such as the InstallLine copy button.
