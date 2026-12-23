---
name: create-mark
description: Design a logo (mark) for a PlainBytes project that looks like part of the family, and build it as SVG, PNG and favicon files with code. The agent describes the glyph in a small file, and the script draws the hexagon, gradient and sizes the same way every time. Use when asked to create, generate, redesign or adjust a logo, icon, mark, app icon or favicon for a PlainBytes project, to make variations of one, to redraw a drifted or raster-only one, or to rebuild a mark's image files. To put an existing mark into an app or site, use apply-style instead.
---

# Create a PlainBytes mark

A PlainBytes mark is a gradient hexagon outline with one gradient glyph inside. You design the glyph as a list of shapes in a mark file. `scripts/mark.mjs` draws everything else, so the hexagon, colours, gradient angle and margins never vary. Never draw or edit the SVG or PNG by hand.

Paths below are relative to this file's folder. Resolve them from where this SKILL.md lives, not from the project's working directory. The script needs Node and nothing else.

Read [references/mark-file.md](references/mark-file.md) before you write a mark file.

## Workflow

1. **Check for a mark.** If the project already has its own, keep it, unless the person asked for a new one or a redraw. To redraw one, look at the image first and rebuild its idea, not its flaws.
2. **Find the idea.** Read the README and the name. Ask the person what the project stands for only if those don't say. Look for the one thing the project does, not its technology.
3. **Draft two or three ideas** that differ in concept, not in detail. Write each as `<name>-<idea>.mark.json` in a temporary folder, with that same name in its `name` field.
4. **Preview them** beside the PlainBytes mark:

   ```sh
   node <this skill folder>/scripts/mark.mjs preview <this skill folder>/assets/marks/plainbytes.mark.json <idea>.mark.json <idea>.mark.json --out <temporary folder>/sheet.png
   ```

   It also checks every file. Fix each `error`. Look at the place each `warning` names, and fix it or be ready to say why it stays. The `space` line says where the glyph is closest to the outline. Compare it with [the design rules](#design-rules), which ask for more than the warnings do.
5. **Look at the sheet yourself** and apply [the design rules](#design-rules) before showing it. Redo an idea that fails one.
6. **Show the sheet to the person.** Give its full path, one line on each idea, which one you would pick and why, and any warning that is left. Let the person choose. Repeat from step 3 with their changes until they do.
7. **Build the chosen one.** Save it in the project as `<project>.mark.json`, with the project's name in `name`, in the folder where the project keeps its images. If the project's checkout is on a branch with other work, use a separate git worktree on a new branch from its main branch, so that the two don't mix. Then run:

   ```sh
   node <this skill folder>/scripts/mark.mjs build <project>.mark.json --out <folder>
   ```

   It stops without writing anything when a file is already there with other content. Ask the person before you use `--force`, because it replaces those files.
8. **Report** the files, and that the mark file is the source to keep and commit. Offer to link them into the app or site, which the `apply-style` skill covers when it is installed.

## Design rules

The script can't check these. They decide whether the mark belongs to the family.

- **One idea.** A person should be able to describe the glyph in a few words, such as "two stacked layers".
- **Big and simple.** Look at the 32px picture first. A detail that disappears there needs to be larger, or gone. Aim for at least 40 units for a hole or gap that matters.
- **Solid shapes, not lines.** The glyph is heavier than the outline, which is 16 units wide.
- **Balanced.** The glyph sits on the centre, or its weight does.
- **Touch or stay clear.** A shape may run into the outline and be cropped by it. Otherwise leave at least 25 units, or 10 where only the tip of a curve comes close, as in BrittleChain. A flat edge that ends just before the outline looks like a mistake.
- **Watch the top corners.** The hexagon narrows towards the top and bottom, so a square or page shape gets cramped there first, even when its sides have plenty of room. Make it smaller or move it, until the space at the top and bottom looks even.
- **Room to breathe.** The outline stays visible all the way round. Don't fill a corner or an edge with one large solid shape.
- **Its own silhouette.** Compare it with the marks in `assets/marks/`. Avoid stock symbols: a plain gear means settings, and a circle over shoulders means a user account.
- **No letters.** The renderer has no text, and initials say nothing about the project.

At 16px every mark is hard to read, the PlainBytes one too. Don't distort the design for it.

## Commands

| Command | Does |
|---------|------|
| `mark.mjs check <file>...` | Prints errors, warnings and the space to the outline. Exits 1 on errors only |
| `mark.mjs preview <file>... --out <sheet.png>` | Draws one column per file, on the light and dark surface, from 320 to 16px |
| `mark.mjs build <file> --out <folder> [--force]` | Writes the files below |

| File | Use |
|------|-----|
| `<name>.svg` | Sites and READMEs |
| `<name>.png`, 1024px | Source for app icons, such as `tauri icon` |
| `<name>-128.png` | NuGet package icon |
| `favicon.png`, 64px | Sites |
| `favicon.ico`, 16, 32 and 48px | Sites and Windows apps |

All have a transparent background and the margin that the marks share, so don't add more or crop it.

## Examples

`assets/marks/` holds four marks to learn from. Each matches the approved image.

- `plainbytes.mark.json`: two polygons, each in its own layer with its own gradient.
- `system-extensions.mark.json`: a gear with a hub, and a bar that runs into the outline.
- `brittle-chain.mark.json`: a ring drawn as paths, with a cut through it.
- `whiphand.mark.json`: a masked gear, with a mirrored pair of smaller gears that mesh with it and are cropped by the outline.

Don't build new files for PlainBytes, System.Extensions or BrittleChain from these unless the person asks. Their published images stay the originals.
