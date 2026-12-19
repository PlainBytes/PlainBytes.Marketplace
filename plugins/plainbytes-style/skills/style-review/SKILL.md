---
name: style-review
description: Review a project, a set of changed files or a pull request against the PlainBytes style guide and report the violations without editing anything. Use when asked to check, audit or review UI, CSS, XAML, Razor, README or docs copy for PlainBytes style compliance, or after apply-style to confirm the result.
---

# Review against the PlainBytes style

Read-only. Report the problems and leave the fixes to the person or to the `apply-style` skill.

## Read the guide first

The npm package `@plainbytes/ui` holds the style guide. Review against it, never from memory.

1. Run `node <this skill folder>/scripts/ui.mjs --latest --project <project>`, with the folder that holds this SKILL.md and the folder of the app or site under review. It prints one JSON line, and its `folder` is `<ui>` below.
2. If it exits 1, don't review. If the package is declared but not installed, or its copy is incomplete, ask the person to install the project's dependencies. Otherwise say that you could not review, and report the script's message.
3. Read `<ui>/rules/README.md`. For an app, which people work in rather than read, also read `<ui>/rules/apps.md`. Where the two differ, the second wins for apps.
4. List `<ui>/components/` for the component names, then read `<ui>/components/<Name>/README.md` for each component in the reviewed files. To find the component behind a `pb-*` class, search the `preview.html` files next to the READMEs.

## Scope

Review the files you were pointed at. With no pointer, review the files changed on the current branch against its base (`git diff --name-only <base>...HEAD`). Fall back to UI and docs files across the project only when the branch has no changes.

## Checks

Look for the following. Skip the style files that `.plainbytes-style.json` lists, because the last check covers them.

**CSS, SCSS, Tailwind classes, Razor and XAML styles**
- A gradient anywhere except inside the logo image (`linear-gradient`, `radial-gradient`, `bg-gradient-*`, `LinearGradientBrush`).
- Corners (`border-radius`, `rounded-*`) that don't use the radius token the rules give for that element. Pills and circles (`999px`, `50%`, `rounded-full`) are always findings. In XAML, a `CornerRadius` that isn't a `Radius*` resource.
- Shadows and glow (`box-shadow`, `shadow-*`, `drop-shadow`, `BoxShadow`, `DropShadowEffect`). Allowed are `shadow-overlay` on surfaces that float, such as menus, dialogs, popovers, tooltips and toasts, and inset edges that draw a border.
- Hard-coded colours. Compare them with both themes in `<ui>/dist/tokens.css`. If one equals a token value, report the token with the matching role. If it matches none, it is off-palette.
- `magenta`, or its value from tokens.css, used in a way that the Colour section of the rules doesn't allow.
- A theme toggle, or a dark mode driven by anything other than `prefers-color-scheme` or the OS theme variant.
- Motion that the States section of the rules doesn't allow, or that ignores `prefers-reduced-motion`. The package's spinners are allowed in apps.
- A missing focus style, or one that differs from the States section and the component's README. In Blazor, `outline: none` on `h1:focus` is not a finding, because the router focuses the heading on page load.
- Fonts other than Archivo and JetBrains Mono, or mono type used for headings or labels. Loading them from Google Fonts is not a finding in a project that doesn't install the package.
- `pb-*` markup that goes against its component's README.

**Copy (README, docs, UI strings, release titles)**
- Anything that goes against the Voice section of the rules. Check headings, buttons, nav, dates, versions and project names.
- Hype words ("blazing", "next-gen", "powerful", "seamless", "simply").

**Vendored files**
- For every `.plainbytes-style.json` in the project, run `node <this skill folder>/scripts/vendor.mjs --check --dest <its folder>`. It exits 1 when any file isn't `ok`, which is a normal result. Report each of those files: `modified` and `missing` as findings, `outdated` as a note after the findings. If the check says it could not check for a newer version, say so in the report, because the files may be outdated. If it prints a message without any file lines, report that message as it is.

## Report

One line per finding, grouped by file, most severe first. Use this form:

```
path/to/file.css:42  pill corners on .tag (border-radius: 999px)  use var(--radius-s)
```

End with a count per rule. If nothing is found, say which files were reviewed and that they pass.

Then say which `version` of the guide you used, and add a note when one of these holds. Notes don't count as violations.

- `source` is `cache`: npm could not be reached, so the guide may be old.
- `latest` is newer than `version`: the project installs an older version. One note is enough.
- `source` is `installed` and `latest` is `null`: you could not check for a newer version.
