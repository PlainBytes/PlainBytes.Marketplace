# Web front-ends

Vendor with `--target web` into a folder the bundler picks up, for example `src/styles/plainbytes/` in Astro or Vite, or `public/css/` for plain HTML.

## Load order and fonts

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;650;700&family=JetBrains+Mono:wght@400;500&display=swap">
```

Then import `tokens.css`, then `components.css`, then the app's own CSS. In Astro, import all three in the base layout's frontmatter, in that order. In Vite or React, import them at the top of the entry module.

The component classes are scoped: put `class="pb"` on `<body>` or on the app root element.

## Base elements

Map bare elements onto the type scale once, in the app's own CSS, scoped to `.pb`:

| Element | Type style |
|---------|------------|
| `h1` | `title` (`display` only for a site's landing title) |
| `h2` | `heading` |
| `h3` | `subheading` |
| `p`, `li`, `td` | `body`, with prose capped at `70ch` |
| `small`, captions, meta | `body-small` in `ink-muted` |
| `th`, nav items, button text | `label` |
| `code`, `pre`, `kbd`, version numbers | `code` or `version` in `--font-mono` |

```css
.pb h2 { font: var(--type-heading-weight) var(--type-heading-size)/var(--type-heading-line-height) var(--type-heading-family); letter-spacing: var(--type-heading-tracking); }
```

## Plain CSS and CSS modules

Replace literal colours, spacing, radii and font stacks with `var(--token)`. Use the type variables for text: `font: var(--type-heading-weight) var(--type-heading-size)/var(--type-heading-line-height) var(--type-heading-family); letter-spacing: var(--type-heading-tracking);`. Remove `box-shadow` used for elevation and `border-radius` on surfaces and controls.

## Tailwind

Don't add a second palette. Point the theme at the CSS variables so `tokens.css` stays the only source of values.

- Tailwind 4 (`@theme` in CSS): `@theme { --color-surface: var(--surface); --color-ink: var(--ink); --color-indigo: var(--indigo); ... --font-sans: var(--font-sans); --radius: 0; }`. Remove the default colour scales you replace (`--color-*: initial;`) when the project lets you.
- Tailwind 3 (`tailwind.config.*`): `theme.extend.colors = { surface: 'var(--surface)', ink: 'var(--ink)', ... }`, `borderRadius: { DEFAULT: '0', none: '0' }`, `boxShadow: {}`.

Then swap utility classes such as `rounded-*`, `shadow-*` and gradient utilities for the token-based ones.

## Component libraries (Fluent UI, MUI, Chakra and similar)

Keep the library and theme it from the tokens.

- Fluent UI React v9: build a brand ramp whose 80 slot is `#5039f2` (light) and whose dark theme's 100 slot is `#8c7dff`. Create the themes with `createLightTheme` and `createDarkTheme`. Then override `colorNeutralBackground1` with the surface colour, `colorNeutralForeground1` with ink, `borderRadiusMedium` and the other radius tokens with `0`, the `shadow*` tokens with `none`, and `fontFamilyBase` and `fontFamilyMonospace` with the font stacks. Choose light or dark from `matchMedia('(prefers-color-scheme: dark)')` and update on its `change` event.
- MUI: `createTheme({ palette: { primary: { main: ... } }, shape: { borderRadius: 0 }, shadows: Array(25).fill('none'), typography: { fontFamily: ... } })`. Use `useMediaQuery('(prefers-color-scheme: dark)')` for the mode.

Read the token values from `tokens.css`, or from `tokens.json` when the theme must be built in JS. Copy the values rather than computing new shades. If the library needs a shade the guide doesn't define, use the nearest token and note the gap.

## Components

Use the markup from each `../../style/components/<Name>/README.md` and its `preview.html`. For a React or Astro project, wrap the markup in small components (`Button`, `VersionChip` and so on) that take the props the README lists. The only client script the guide needs is the InstallLine copy button.
