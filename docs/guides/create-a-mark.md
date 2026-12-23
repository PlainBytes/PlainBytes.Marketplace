# Create a mark

A mark is a project's logo: a gradient hexagon outline with one glyph inside. The `create-mark` skill in the `plainbytes-style` plugin designs one with you and builds the files. Code draws it, so every mark has the same hexagon, colours and margins.

## Design it

```text
Create a logo for this project.
```

The agent reads the project and draws two or three ideas. It shows them on one sheet beside the PlainBytes mark, on light and dark, from large down to 16px. Pick one, or ask for changes in your own words:

```text
Make the main gear larger and add a small one on each side.
```

Judge the ideas at 32px as well as at full size. That is where weak ones fall apart.

## Get the files

Once you choose, the agent writes these to your project:

| File | Use |
|------|-----|
| `<name>.svg` | Sites and READMEs |
| `<name>.png` | Source for app icons, 1024px |
| `<name>-128.png` | NuGet package icon |
| `favicon.png` and `favicon.ico` | Sites and apps |
| `<name>.mark.json` | The source of the mark |

Commit the mark file with the images. It holds the whole design as a short list of shapes, and the images can be built again from it. The agent asks before it replaces an image that is already there.

## Change it later

Ask for the change, and the agent edits the mark file and builds the images again:

```text
Give our mark fewer teeth so it reads better as a favicon.
```

## Use it

To put the mark into an app or site, ask the agent to use it as the icon. See [Style a project](style-a-project.md).
