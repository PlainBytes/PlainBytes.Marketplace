---
name: style-review
description: Review a project, a set of changed files or a pull request against the PlainBytes style guide and report the violations without editing anything. Use when asked to check, audit or review UI, CSS, XAML, Razor, README or docs copy for PlainBytes style compliance, or after apply-style to confirm the result.
---

# Review against the PlainBytes style

Read-only. Report the problems and leave the fixes to the person or to the `apply-style` skill.

The rules live in [the style guide](../../style/rules.md), with component specs in `../../style/components/`. Paths are relative to this file's folder.

## Scope

Review the files you were pointed at. With no pointer, review the files changed on the current branch against its base (`git diff --name-only <base>...HEAD`). Fall back to UI and docs files across the project only when the branch has no changes.

## Checks

For each file type, look for the following.

**CSS, SCSS, Tailwind classes, Razor and XAML styles**
- A gradient anywhere except inside the logo image (`linear-gradient`, `radial-gradient`, `bg-gradient-*`, `LinearGradientBrush`).
- Rounded corners on surfaces and controls (`border-radius` above 0, `rounded-*`, `CornerRadius` other than `Radius0` or `Radius1`).
- Shadows and glow (`box-shadow` used for elevation, `shadow-*`, `drop-shadow`, `BoxShadow`, `DropShadowEffect`). The inset 1px edge on `pb-btn--secondary` is allowed.
- Hard-coded colours that equal a token value. Report the token to use instead. Hard-coded colours that match no token are off-palette.
- `magenta` (or `#bd00ad` or `#f25ce4`) on more than one element per screen, as a background band, or as body text.
- A theme toggle, or a dark mode driven by anything other than `prefers-color-scheme` or the OS theme variant.
- Motion beyond colour transitions under 150ms, or transitions that ignore `prefers-reduced-motion`.
- A missing focus style, or one that isn't a 2px `indigo` outline.
- Fonts other than Archivo and JetBrains Mono, or mono type used for headings or labels.

**Copy (README, docs, UI strings, release titles)**
- Title Case or ALL CAPS headings, buttons and nav.
- Emoji and exclamation marks.
- Dates not in the `26 Nov 2026` form.
- Versions that differ from the tag (a `v` added or dropped).
- Hype words ("blazing", "next-gen", "powerful", "seamless").

**Vendored files**
- For every `.plainbytes-style.json` in the project, run `node <this skill folder>/scripts/vendor.mjs --check --dest <its folder>`. Report every file that isn't `ok`: `modified` and `missing` as findings, `outdated` as a note after the findings. If the check says it could not check for a newer version, say so in the report, because the files may be outdated.

## Report

One line per finding, grouped by file, most severe first. Use this form:

```
path/to/file.css:42  rounded corner on .card (border-radius: 8px)  use var(--radius-0); cut with pb-cut-tr if it is a card
```

End with a count per rule. If nothing is found, say which files were reviewed and that they pass.
