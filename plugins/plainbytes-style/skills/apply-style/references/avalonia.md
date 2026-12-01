# Avalonia

Vendor with `--target avalonia` into `Styles/` (or the app's existing styles folder). The file is a `ResourceDictionary` with:

- `ThemeDictionaries` `Light` and `Dark`. Each holds a `Color` and a `<Name>Brush` per colour token (`Surface`, `SurfaceBrush`, `Ink`, `InkBrush`, `Indigo`, `IndigoBrush` and so on).
- Shared `x:Double` values: `Space1` to `Space24`, `ChamferS`, `ChamferM`, `ChamferL`, `AngleEdge`, `Slope`, `Hairline`, `FocusWidth`. `CornerRadius` values `Radius0` and `Radius1`.
- `FontSans` and `FontMono`, plus for each type style (`Display`, `Title`, `Heading`, `Subheading`, `Body`, `BodySmall`, `Label`, `Code`, `Version`) the values `Type<Style>Size`, `LineHeight` and `LetterSpacing` (all in px) and a `Type<Style>Weight`.

## Wiring

1. Make the file an Avalonia resource. Add `<AvaloniaResource Include="Styles\**" />` to the csproj unless an `Assets\**`-style glob already covers it.
2. In `App.axaml`:
   ```xml
   <Application ... RequestedThemeVariant="Default">
     <Application.Resources>
       <ResourceDictionary>
         <ResourceDictionary.MergedDictionaries>
           <ResourceInclude Source="avares://<AssemblyName>/Styles/tokens.avalonia.axaml" />
         </ResourceDictionary.MergedDictionaries>
       </ResourceDictionary>
     </Application.Resources>
     <Application.Styles>
       <FluentTheme />
     </Application.Styles>
   </Application>
   ```
   `RequestedThemeVariant="Default"` follows the OS. Don't add a theme switch.
3. Use `{DynamicResource IndigoBrush}` and the other brushes so they follow the theme. Use `{StaticResource Space4}` and the other shared values for sizes.

## Fonts

`FontSans` is `Archivo, Helvetica Neue, Arial`, which resolves only when Archivo is installed. To ship it, download Archivo and JetBrains Mono from Google Fonts (both OFL) into `Assets/Fonts/`. Then override the two keys in `App.axaml` after the merged dictionary: `<FontFamily x:Key="FontSans">avares://<AssemblyName>/Assets/Fonts#Archivo</FontFamily>`. Never edit the vendored file.

## Controls

Add app-level styles that map the guide onto Fluent controls:

- `Button`: `CornerRadius="{StaticResource Radius0}"`, background `IndigoBrush`, foreground `OnIndigoBrush` for the primary class. Use `SurfaceSunkenBrush` with a `LineStrongBrush` 1px border for secondary.
- Remove `BoxShadow` and any `DropShadowEffect`.
- Text: set `FontSize`, `LineHeight`, `LetterSpacing` and `FontWeight` from the `Type*` values. Headings use `InkBrush`, and secondary text uses `InkMutedBrush`.
- Chamfered surfaces (cards, code blocks): use a `Path` or `Border` clip with a polygon. The horizontal cut is `ChamferM` and the vertical cut is `ChamferM` times `Slope`.
- Focus: a 2px `IndigoBrush` focus adorner.

Build with `dotnet build` to confirm the dictionary compiles.
