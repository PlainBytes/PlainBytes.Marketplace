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

**Avalonia:** an app with `*.axaml` files or an `Avalonia` package reference uses the NuGet package `PlainBytes.Ui.Avalonia`, not copied files. Read its README and review it as [avalonia](references/avalonia.md) says, in addition to the checks below. Don't install anything: if the package isn't restored, ask the person to restore it.

A project **installs the package** when it is a web project built with a bundler or framework, and the `package.json` that builds it, the nearest one at or above its folder, lists `@plainbytes/ui`. Blazor and plain HTML without a bundler never do, whatever `package.json` is near them: they use copied files.

## Scope

Review the files you were pointed at. With no pointer, review the files changed on the current branch against its base (`git diff --name-only <base>...HEAD`). Fall back to UI and docs files across the project only when the branch has no changes.

## Checks

Look for the following. Skip copied style files, because the last check covers them: those that a `.plainbytes-style.json` lists, and any `tokens.css` or `components.css` whose first line names `@plainbytes/ui` or `plainbytes-style`.

**CSS, SCSS, Tailwind classes, Razor and XAML styles**
- A gradient anywhere except inside the logo image (`linear-gradient`, `radial-gradient`, `bg-gradient-*`, `LinearGradientBrush`).
- Corners (`border-radius`, `rounded-*`) that don't use the radius token the rules give for that element. Pills and circles (`999px`, `50%`, `rounded-full`) are always findings. In XAML, a `CornerRadius` that isn't a `Radius*` resource.
- Shadows and glow (`box-shadow`, `shadow-*`, `drop-shadow`, `BoxShadow`, `DropShadowEffect`). Allowed are `shadow-overlay` on surfaces that float, such as menus, dialogs, popovers, tooltips and toasts, and inset edges that draw a border.
- Hard-coded colours. Compare them with both themes in `<ui>/dist/tokens.css`. If one equals a token value, report the token with the matching role. If it matches none, it is off-palette.
- `magenta`, or its value from tokens.css, used in a way that the Colour section of the rules doesn't allow.
- A theme toggle, or a dark mode driven by anything other than `prefers-color-scheme` or the OS theme variant.
- Motion that the States section of the rules doesn't allow, or that ignores `prefers-reduced-motion`. The package's spinners are allowed in apps.
- A missing focus style, or one that differs from the States section and the component's README. In Blazor, `outline: none` on `h1:focus` is not a finding, because the router focuses the heading on page load.
- Fonts other than Archivo and JetBrains Mono, or mono type used for headings or labels. A Google Fonts link or import is a finding only in a project that installs the package.
- `pb-*` markup that goes against its component's README.

**Copy (README, docs, UI strings, release titles)**
- Anything that goes against the Voice section of the rules. Check headings, buttons, nav, dates, versions and project names.
- Hype words ("blazing", "next-gen", "powerful", "seamless", "simply").

**Vendored files**
- In a project that installs the package, a copied `tokens.css` or `components.css` is a finding, with or without a `.plainbytes-style.json`. Report it once per folder, and leave out the `outdated` notes for those two files. Copied logos are fine.
- In an Avalonia app, a `tokens.avalonia.axaml` is a local copy of the package: report it as [avalonia](references/avalonia.md) says, whatever its `vendor.mjs --check` status.
- In any other project, copies are right. If a folder of copies has no `.plainbytes-style.json`, add a note that they can't be checked for edits.
- For every `.plainbytes-style.json` in the project, run `node <this skill folder>/scripts/vendor.mjs --check --dest <its folder>`. It exits 1 when any file isn't `ok`, which is a normal result. Report each of those files: `modified` and `missing` as findings, `outdated` as a note after the findings. If the check says it could not check for a newer version, say so in the report, because the files may be outdated. If it prints a message without any file lines, report that message as it is.

## Report

One line per finding, grouped by file, most severe first. Use this form:

```
path/to/file.css:42  pill corners on .tag (border-radius: 999px)  use var(--radius-s)
```

End with a count per rule. If nothing is found, say which files were reviewed and that they pass.

For an Avalonia app, end by asking for the rendered look, as [avalonia](references/avalonia.md#ask-for-the-rendered-look) says.

**A control or pattern with no shared component:** when the app hand-writes one that the style package (`@plainbytes/ui` or `PlainBytes.Ui.Avalonia`) has no component for, `apply-style` builds it from tokens in the app and `style-review` reports it. Then draft an issue for `PlainBytes/PlainBytes.Ui` for the person, with a sentence-case title, what it is for, where the app uses it, and that it needs a web and an Avalonia side. Show the command, `gh issue create -R PlainBytes/PlainBytes.Ui --title "<title>" --body-file <file>`, and file it only when the person asks. Never present a local copy as shared.

Then say which `version` of the guide you used, and add a note when one of these holds. Notes don't count as violations.

- `source` is `cache`: npm could not be reached, so the guide may be old.
- `latest` is newer than `version`: the guide came from an older installed version. One note is enough.
- `source` is `installed` and `latest` is `null`: you could not check for a newer version.
