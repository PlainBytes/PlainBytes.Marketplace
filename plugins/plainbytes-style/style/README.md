PlainBytes makes small, open libraries and tools. The site shows them to two readers: a developer deciding whether to use one, and a recruiter judging the people behind them. Both should find it calm, exact and obviously maintained. The look comes from the logo: a hexagon and two stacked rhombi, all at 30°.

## Principles

1. **Plain over clever.** Every element earns its place by carrying information: a version, a date, a link, a command. No decorative illustrations, no stock imagery, no filler stats.
2. **Angled, never rounded.** Corners are square or cut at the logo's 30° (`angle-edge`). `radius-0` is the default. Rounded corners, pills and circles are off-brand.
3. **Flat colour, one gradient.** The indigo-to-magenta gradient lives **only inside the logo mark**. UI uses flat `indigo` and, sparingly, `magenta`. A purple gradient on a hero, button or heading reads as a template; we don't use one anywhere.
4. **The data is the decoration.** Real version numbers, release dates and install commands give the pages their texture. Set them in `version` and `code` mono type so they read as facts.
5. **Hairlines, not shadows.** Separate things with a 1px `line` rule or with space. No drop shadows, no glow, no glass.

## Voice

- Write like a README by someone who respects the reader's time: short declarative sentences, concrete nouns, the verb first on buttons ("Read the docs", "View on GitHub").
- Say what a thing does, not how exciting it is. "A mediator with no runtime reflection" beats "a blazing-fast, next-gen mediator".
- Sentence case everywhere: headings, buttons, nav. Never tracked capitals; no eyebrows above headings.
- "We" for PlainBytes, "you" for the reader. No emoji. No exclamation marks.
- Project names are written as the repo names them, minus the `PlainBytes.` prefix in display: **whip-hand**, **Mediation**, **System.Extensions**. Keep the full package id in install commands.
- Dates as `26 Nov 2026`. Versions exactly as tagged (`v0.11.0`, `1.2.0`).

## Colour

- Ground is `surface` (pure white / near-black). Text is `ink`; secondary text `ink-muted`.
- `indigo` is the working colour: links, the one primary button, focus ring, the active nav underline, card edge on hover. Text on an `indigo` fill is `on-indigo`.
- `magenta` is the sharp accent. Use it for **one** thing per screen: the "Latest" release marker, or the single newest item. Never as a background band, never as body text.
- `logo-indigo` and `logo-magenta` are the logo's gradient stops (`#5039f2` → `#bd00ad`, top-left to bottom-right). Use them only to draw the mark.
- `signal-ok` / `signal-fail` only for build state, and always with the word ("passing", "failing").
- `surface-sunken` holds code, install lines and version chips. `line` draws hairlines; `line-strong` borders inputs and secondary buttons.
- Dark theme is the same design at night. `indigo` and `magenta` lighten (`#8c7dff`, `#f25ce4`) and their `on-` text turns dark. Every text pair in both themes clears 4.5:1; control borders clear 3:1.

## Type

- **Archivo** (Google Fonts, 400–700) for everything you read: `display` for the landing title only, `title` for project pages, `heading` / `subheading` for sections, `body` for prose (16px, max 70 characters a line), `body-small` for meta, `label` for nav and table heads.
- **JetBrains Mono** (400, 500) for `code` blocks, install lines and every `version` number. Never for headings or labels.
- Headings are tight (`-0.02em`), heavy (650–700) and one colour. No coloured or italic words inside a heading.

## Shape and the 30° rule

- A **chamfer** cuts a corner at 30° from horizontal: run = `chamfer-s` / `chamfer-m` / `chamfer-l`, drop = run × `slope` (0.577). Build it with `clip-path: polygon(…)`, as the classes in `components/bundle.css` do.
- Buttons are plain rectangles with square corners, no chamfer. Version chips: `chamfer-s`, top-left and bottom-right. Cards and code blocks: `chamfer-m`, top-right only. The hero panel and full-width bands: `chamfer-l`, one corner.
- The **rhombus glyph** (one logo layer, 12×7) is the only bullet-like mark: language indicator, "Latest" marker. Bulleted lists in prose keep plain bullets.
- A bordered chamfered shape gets its edge from a 1px `line` wrapper (see `pb-card`), because CSS borders don't follow a clip-path.

## Space and layout

- 4px base. Card padding `space-6`; grid gutters `space-6`; between sections `space-16` on desktop, `space-12` on phone.
- Content column max 1120px; docs prose max 70 characters. Side gutter at least `space-4` on phones.
- Landing grid: project cards in `repeat(auto-fit, minmax(280px, 1fr))`, all cards equal height.
- Left-aligned. Nothing centred except a lone button in an empty state.

## Imagery and iconography

- The **PlainBytes mark** (`assets/Logos/plain-bytes-logo.png`) sits in the header at 30px and on project cards without their own mark at 40px. Give it clear space of half its width. Never recolour, outline, rotate or put it on a coloured fill other than `surface`.
- Project marks follow the same recipe: gradient hexagon outline with a gradient glyph inside (see `assets/Project marks/system-extensions.png`). A project without one uses the PlainBytes mark.
- Screenshots (whip-hand ships light and dark ones) show at their real proportions, with a `line` hairline edge, swapped to match the theme. No device frames, no tilt, no shadow.
- No icon font. Text links carry the meaning; where an icon is unavoidable (copy, external link), use a 16px single-stroke SVG in `currentColor`.

## States

- Focus: 2px solid `indigo` outline, 2px offset (`focus-width`), on every interactive element in both themes.
- Hover: links underline; primary button fills `ink`; card edge turns `indigo`. No movement, no scale.
- Motion: none beyond colour transitions under 150ms; off under `prefers-reduced-motion`.

## Components

`SiteHeader`, `Button`, `ProjectCard`, `VersionChip`, `InstallLine` and `ReleaseEntry` cover the first version of the site: landing grid, project overview, docs and changelog. Their classes are in `components/bundle.css`; each folder's README says what to pass in.
