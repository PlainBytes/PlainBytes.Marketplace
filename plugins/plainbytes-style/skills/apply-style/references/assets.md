# Logos, marks and favicons

Vendor with `--target assets`. This copies `plain-bytes-logo.png` (the PlainBytes mark) and `favicon.png` (64px).

- The mark appears at 30px in a header and 40px on a card without its own mark. Clear space is half its width.
- Never recolour, outline, rotate or crop the mark. Never place it on a fill other than `surface`. The indigo-to-magenta gradient exists only inside it.
- A project mark follows the same recipe: a gradient hexagon outline with a gradient glyph inside, at the logo's 30 degree angles. See `../../style/assets/marks/system-extensions.png`. A project without one uses the PlainBytes mark. Don't invent a mark yourself. Ask for one, or use the PlainBytes mark.
- Favicons and app icons: use `favicon.png` for the web. For a desktop app icon (Avalonia, Tauri), resize `plain-bytes-logo.png` with transparent padding of an eighth of the width on each side.
- Social or Open Graph images: a `surface` background, the mark at the top left, the project name in Archivo 700 and the one-line summary in `ink-muted`. No gradient background and no screenshots with device frames.
- Screenshots show at their real proportions with a 1px `line` hairline edge, in light and dark variants swapped with `<picture>` and `prefers-color-scheme`.
