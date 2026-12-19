# Web front-ends

Vendor with `--target web` into a folder the bundler picks up, for example `src/styles/plainbytes/` in Astro or Vite, or `public/css/` for plain HTML.

## Load order and fonts

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;650;700&family=JetBrains+Mono:wght@400;500&display=swap">
```

Then load `tokens.css`, then `components.css`, then the app's own CSS. In plain HTML, add three `<link rel="stylesheet">` tags in that order. In Astro, import all three in the base layout's frontmatter, in that order. In Vite or React, import them at the top of the entry module.

`<ui>/rules/apps.md` asks apps to ship the fonts instead. This skill doesn't copy font files yet, so use the links above in an app too, and tell the person.

The component classes are scoped: put `class="pb"`, or `class="pb pb-app"` in an app, on `<body>` or on the root element.

## Base elements

The Type section of `<ui>/rules/README.md`, or of `<ui>/rules/apps.md` for an app, says which type style goes where. `components.css` covers its own classes, gives text the body style, and in an app styles `h1` and `h2` too. Give the other bare headings their style, and code its font, in the project's own CSS. Use this form, so the component classes always win:

```css
:where(.pb) h2:where(:not([class*="pb-"])) { font: var(--type-heading-weight) var(--type-heading-size)/var(--type-heading-line-height) var(--type-heading-family); letter-spacing: var(--type-heading-tracking); }
:where(.pb) :is(code, pre, kbd):where(:not([class*="pb-"])) { font-family: var(--font-mono); }
```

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
