# Review an Avalonia app

An Avalonia app gets the style from the NuGet package `PlainBytes.Ui.Avalonia`. Review the app against the package, and never add packages or edit files yourself.

## Read the package README

The package README lists every class, key and control the package sets, and it is the authority for these checks. Never take a class or key name from memory.

1. In the app's `obj/project.assets.json`, take a path from `packageFolders` and the version under `libraries` for `PlainBytes.Ui.Avalonia`.
2. Read `<packageFolder>/plainbytes.ui.avalonia/<version>/README.md`. Package folder names are lower case.
3. If the file is missing, the package isn't restored. Ask the person to run `dotnet restore`, or to build the app, and review again. Until then, report only the findings that need no README: the setup, the local copies and the fixed theme variant. If the app doesn't reference the package at all, that is a finding, and the person adds it with `dotnet add package PlainBytes.Ui.Avalonia`.
4. Also read the Avalonia section of each component README in `<ui>/components/` that has one, for the components in the reviewed files.

## Findings

**Setup**
- `<pb:PlainBytesTheme />` is missing from `App.axaml`, or comes before `<FluentTheme />`. The namespace is `xmlns:pb="using:PlainBytes.Ui"`.
- The app's Avalonia package is below 12.2.1.

**Local copies of the package**
- A `tokens.avalonia.axaml`, or a `ResourceInclude` of it. Run `node <this skill folder>/scripts/vendor.mjs --check --dest <its folder>` as the SKILL.md says. For this file it reports `outdated`, or `modified` when it was edited. In both cases tell the person to install `PlainBytes.Ui.Avalonia` with `dotnet add package PlainBytes.Ui.Avalonia`, to move the edits of a `modified` file into the app's own resources, and then to delete the file, and its `.plainbytes-style.json` if it lists nothing else. While the `ResourceInclude` stays, its old values win over the theme.
- `FontSans` or `FontMono` overridden in the app, or Archivo and JetBrains Mono files shipped with it. The package ships both fonts.
- Hand-written stand-ins for what the package has: a custom spinner, such as a rotating `Arc` or `Path`, a hand-built field of a label, a box and a hint, a status dot, a tag, a message band, an empty state, an install line or a stepper. Name the package class from the README that replaces it.

**Overrides of the package**
- App `Styles` or `ControlThemes` that restyle a control the README's "What it sets" lists, such as a `Button`, `TextBox`, `ComboBox`, `CheckBox`, `TabControl`, `ToolTip`, `Menu`, `ProgressBar` or `ScrollBar`. They undo the theme. Say which of the package's classes does the job, or that the style should go. A style that the README itself tells apps to add, such as lines between list rows, is not a finding.

**Hard-coded values**
- Hex colours and named colours in XAML. Compare them with both themes in `<ui>/dist/tokens.css`, as for CSS: a match is reported with the token and its brush, such as `{DynamicResource IndigoBrush}`, and a miss is off-palette.
- A numeric `CornerRadius`, `FontSize`, `FontFamily` or `FontWeight`, where the README's "Tokens in your own XAML" gives a token.
- A number for `Spacing` where a `Space` token exists, a `Thickness` for a border where `HairlineThickness` exists, and a `Padding` or `Margin` literal that is only left and right, where a `Space<N>Inset` token exists. An inset token is left and right only, so a `Padding` or `Margin` with a top or bottom is a note that no token fits, not a finding. An inset token on a box whose content needs a top and bottom, such as a card, is a finding: the content touches the edges.
- `BoxShadow` or `DropShadowEffect` outside a surface that floats.
- A bordered box round a panel that nobody selects or drags. `rules/apps.md` separates panels by hairlines and space, not cards.
- A spinner without the size class for where it stands, or without a word beside it or in its name.
- `StaticResource` for a brush or colour. It doesn't follow the theme variant, so it should be `DynamicResource`.
- A fixed `RequestedThemeVariant`, or a theme toggle. Light and dark follow the system.

## Ask for the rendered look

End the report by asking the person for screenshots of the app's main views, in light and dark, at a narrow window of about 390px and a wide one of about 1280px. If the project already has an `Avalonia.Headless` test project, also suggest the command that runs its screenshot test, such as `dotnet test <that project>`. Don't run it yourself, and don't add a test project: this review is read-only.

Say what a review of the files can't confirm: the padding inside boxes, that no corner is chamfered, the focus ring, whether the fonts load, and how the layout holds at both widths. These need the rendered look.
