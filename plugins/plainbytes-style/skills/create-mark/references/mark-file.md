# The mark file

One JSON file describes one mark. Units are those of an 800-wide canvas with the origin at the centre: x grows to the right and y grows **down**. Angles are in degrees, clockwise from the right, so 90 points down.

```json
{
  "name": "relay",
  "layers": [
    {
      "shapes": [
        { "id": "main", "shape": "gear", "at": [-80, -45], "teeth": 12, "scale": 0.85, "hole": 80 },
        { "shape": "gear", "mesh": { "with": "main", "angle": 30, "gap": 15 }, "teeth": 7, "hole": 32 }
      ]
    }
  ]
}
```

- `name`: lowercase words joined by hyphens, but not `favicon`. It names the built files.
- `layers`: drawn in order over the outline. One is enough, unless parts need their own gradient.

Unknown fields are errors. There are none for colours, the gradient's angle, or the hexagon, because those are the same in every mark. No number can be beyond 2000.

## Space to work in

The hexagon's corners are at (0, ±300) and (±255, ±150). The outline is 16 wide, so the free area ends 8 units inside that. Everything past the outline is cropped.

A circle of radius 170 at the centre fills the space well and leaves clear room around it.

## Shapes

| Shape | Fields |
|-------|--------|
| `gear` | `teeth` (5 to 60), `at` or `mesh`, optional `scale` (1), `rotate` (0) and `hole` |
| `disc` | `at`, `radius`, optional `hole` |
| `polygon` | `points`, at least three |
| `bar` | `from`, `to`, `width`, with square ends |
| `rect` | `at` (its centre), `size` as `[width, height]`, optional corner `radius` |
| `path` | `d`: SVG path data with the absolute commands `M L H V C Q A Z` |

Every shape also takes:

- `cut: true`: removes the shape from what its layer has drawn so far.
- `mirror: true`: also draws its mirror image, left to right.
- `id`: a name for a gear, so that another can mesh with it.

Shapes apply in order. A `hole` is a radius, and it removes everything in its layer drawn before it, so put the parts inside a hole after the shape that has it.

## Gears

A gear's size follows from its teeth: the outer radius is `(teeth × 12.54 + 12.5) × scale`. That is 163 for 12 teeth and 100 for 7. All teeth have the same size at the same scale, which is why gears can mesh.

- The first tooth points up. `rotate` turns the gear clockwise.
- `mesh` places a gear against an earlier one, on the side `angle` points to, and turns it so the teeth fit. It takes the earlier gear's scale. `gap` adds space between the two, and about 15 keeps the teeth from looking joined at small sizes.
- A `hole` must be smaller than the gear's body, which is `(teeth × 12.54 - 12.5) × scale`: 138 for 12 teeth and 75 for 7.
- `scale` doesn't change `hole` or `gap`. Those are always canvas units.
- Fewer teeth with a larger scale hold up better at small sizes.

## Gradients

Each layer's gradient runs from indigo at the top left to magenta at the bottom right. Leave it out at first. The default is centred on the layer's shapes, without counting cuts, and 0.7 times their length.

```json
"gradient": { "center": [0, 0], "length": 400 }
```

`length` is at least 10. Set the gradient when a part that runs into the outline pulls the centre away, or to show more or less of the change. Beyond its ends the colour stays flat, so a shorter gradient has more pure indigo and magenta.

## Paths

Use a path only when the other shapes can't draw it. For a full ellipse, draw two half arcs, and place their ends very slightly wider than the ellipse. SVG then fits the arc between them. Ends that are slightly too narrow move its centre instead:

```json
{ "shape": "path", "d": "M-100.1 0 A100 60 0 0 1 100.1 0 A100 60 0 0 1 -100.1 0 Z" }
```

## Errors, warnings and space

An **error** means that the file can't be drawn, and it names the field. **Warnings** give a position in canvas units:

Widths are measured to about half a unit, so one between 7 and 8 may pass.

| Warning | What to do |
|---------|------------|
| a part is thinner than 8 units | Make it thicker or remove it. It vanishes at small sizes |
| a gap is thinner than 8 units | Widen it or close it. It looks like a crack |
| the glyph stops less than 10 units from the outline | Run it into the outline, or move it away |

The **space** line isn't a problem in itself. It gives the smallest distance between the glyph and the outline, and where that is. Parts that touch the outline are left out.
