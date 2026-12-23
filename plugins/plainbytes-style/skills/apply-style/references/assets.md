# Logos, marks and favicons

Vendor with `--target assets`, also in a project that installs `@plainbytes/ui`. This copies `<ui>/assets/logos/plain-bytes-logo.png` (the PlainBytes mark) and `<ui>/assets/logos/favicon.png` (64px).

The "Imagery and iconography" section of `<ui>/rules/README.md` covers the sizes, clear space and handling of the mark, project marks, app icons and screenshots. It leaves out the following:

- A project with its own mark keeps it. `<ui>/assets/marks/system-extensions.png` shows what one looks like. Don't draw a mark by hand. When the person wants one, use the `create-mark` skill, if it is installed. Otherwise use the PlainBytes mark.
- Favicons: use `favicon.png`, or the project's own mark if it has one.
- Desktop app icons (Avalonia, Tauri): resize the mark from `plain-bytes-logo.png`, or the project's own.
- Social or Open Graph images: a `surface` background, the mark at the top left, the project name in Archivo 700 and the one-line summary in `ink-muted`.
