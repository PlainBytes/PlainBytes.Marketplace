# Avalonia

An Avalonia app gets the style from the NuGet package `PlainBytes.Ui.Avalonia`: the tokens, the fonts and the look of the controls. Nothing is copied into the project, and `vendor.mjs` has no Avalonia target. Components are classes on stock controls, such as `Classes="primary"` on a `Button`.

Read the package's README for every class, key and control. It is the authority, and it changes with the package. Read it each time, and never copy it into the project or this skill.

## Install

1. Find the Avalonia version in the app's csproj, or in `Directory.Packages.props` or `Directory.Build.props` when the versions are set there. If it is below 12.2.1, stop before changing anything. Say that the package needs Avalonia 12.2.1 or later, and offer the upgrade as its own change. Go on only when the person agrees and it is done.
2. In the app project's folder, run `dotnet add package PlainBytes.Ui.Avalonia`. Give it no version: the command picks the latest, and it also updates a copy that is already there.
3. In `App.axaml`, add the namespace `xmlns:pb="using:PlainBytes.Ui"` to the `Application` element, and `<pb:PlainBytesTheme />` right after `<FluentTheme />`:
   ```xml
   <Application.Styles>
     <FluentTheme />
     <pb:PlainBytesTheme />
   </Application.Styles>
   ```
   The app's own styles come after both. Leave `RequestedThemeVariant` at `Default` or unset, so light and dark follow the system. Don't add a theme switch.
4. Restore, with `dotnet restore` or a build. Then read the package README:
   - In `obj/project.assets.json`, take a path from `packageFolders` and the version under `libraries` for `PlainBytes.Ui.Avalonia`.
   - Read `<packageFolder>/plainbytes.ui.avalonia/<version>/README.md`. Package folder names are lower case.
5. Read `<ui>/rules/README.md` and `<ui>/rules/apps.md`, because an Avalonia app is an app, and the second wins where they differ. Then read the Avalonia section of each component README in `<ui>/components/` that has one, for the components you touch. Not every component README has one, and the package README is the authority where the two differ.

## Replace vendored tokens

This applies when the app has a `tokens.avalonia.axaml` copied by an earlier version of this skill. Every key it holds also exists in the package, so `{DynamicResource IndigoBrush}` and `{StaticResource Radius0}` keep resolving once the file is gone. While the `ResourceInclude` stays, the old values win over the theme's, so the old look stays. Do these in order:

1. Run `node <this skill folder>/scripts/vendor.mjs --check --dest <the folder of the file>`. It prints `outdated` for an untouched copy, and `modified` for one that was edited. It exits 1 either way.
2. If it is `modified`, or the folder has no `.plainbytes-style.json`, don't delete it yet. Find the edits, as [web](web.md#find-the-edits-in-a-copy) says for a stylesheet, and move them into the app's own resource file, after the theme. Keep only the keys that still differ from the package's.
3. Remove the `ResourceInclude` of `tokens.avalonia.axaml` from `App.axaml`, and the `ResourceDictionary` around it if nothing else is in it.
4. Delete `tokens.avalonia.axaml`. Delete `.plainbytes-style.json` too if it lists nothing else.
5. Remove `<AvaloniaResource Include="Styles\**" />` from the csproj only when nothing else is in that folder or uses that glob.
6. Remove the `FontSans` and `FontMono` overrides in `App.axaml`, and the Archivo and JetBrains Mono files that the app downloaded. The package ships both fonts, as `FontSans` and `FontMono`. Check that nothing else in the app points at the deleted files.

## Replace hand-written styles

Compare the app's own `Styles` and `ControlThemes` with the "What it sets" section of the package README. For a control it lists, delete the app's style, or cut it down to what the package doesn't do, and use the classes the README names. For example a hand-made primary button style becomes `Classes="primary"`. Take class names only from the README. If the README has no class for what the app needs, leave the control with the theme's look and don't invent a class.

Replace what the app writes by hand:

- Hard-coded colours, corner radii, font sizes, families, `Spacing` and border thicknesses become `DynamicResource` tokens, in the form the README's "Tokens in your own XAML" shows. A `Space<N>Inset` token is left and right only, and the package has no all-round space token. So a `Padding` or `Margin` with a top or bottom, such as a box's `Padding="16"`, stays a literal from the space scale. Never put an inset token on a box with content at its top or bottom: the README's example `Border` pads only its sides, and copied onto a box it makes the content touch the edges. Use `DynamicResource` for brushes so they follow the theme variant, not `StaticResource`.
- Compare each hex colour with the colours in `<ui>/dist/tokens.css`, and use the token with the matching role.
- Remove `BoxShadow` and `DropShadowEffect`, except on surfaces that float.
- Replace hand-built labels with hints, spinners, statuses, tags, message bars and empty states by the package's version of each, as the README shows it. Give a spinner the size class the README names for where it stands, such as `l` for a panel that is loading, and a word beside it or in its name.
- A bordered box round a panel is a card. In an app, `rules/apps.md` separates panels by hairlines and space, so keep a box only for something people select or drag.
- Delete a theme toggle, and a fixed `RequestedThemeVariant`.

A control or pattern that the package has no component for, such as a breadcrumb bar, stays in the app, built from tokens with `DynamicResource`. Then suggest it as an issue on PlainBytes.Ui, as "Elements the guide has no component for" in `SKILL.md` says. Don't copy a package control's style into the app to get it.

## Verify

- Run `dotnet build`. Fix every error and warning that your change caused.
- Run `node <this skill folder>/scripts/vendor.mjs --check --dest <folder>` for any `.plainbytes-style.json` that is left. It should find none for Avalonia.
- Look at the app rendered, in light and dark, at a narrow and a wide window. If you can't run the app, say so, and ask the person for screenshots. Check the fonts, the padding inside boxes, the corners from the radius scale with no chamfer, the focus ring and the spinners.
