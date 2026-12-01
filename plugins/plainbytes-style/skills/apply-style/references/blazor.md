# Blazor and Razor

Vendor with `--target web` (or `blazor`, which copies the same files) into `wwwroot/css/plainbytes/`, and `--target assets` into `wwwroot/img/plainbytes/`. Blazor uses the web CSS directly, and the base element mapping in [web](web.md) applies too.

## Wiring

In `Components/App.razor` (Blazor Web App) or `wwwroot/index.html` (WebAssembly standalone), inside `<head>`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;650;700&family=JetBrains+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="@Assets["css/plainbytes/tokens.css"]" />
<link rel="stylesheet" href="@Assets["css/plainbytes/components.css"]" />
<link rel="stylesheet" href="@Assets["app.css"]" />
```

Use `@Assets[...]` only where the template already uses it (.NET 9 and later). Otherwise use plain paths. Put `class="pb"` on `<body>`.

## The default template

`dotnet new blazor` ships Bootstrap, a dark gradient sidebar and rounded buttons.

- Remove the Bootstrap stylesheet link and the `wwwroot/lib/bootstrap` folder unless the app uses Bootstrap components beyond the template. If it does, keep Bootstrap and override its variables (`--bs-primary`, `--bs-body-bg`, `--bs-border-radius: 0`, `--bs-box-shadow: none`) from the tokens in `app.css`.
- Replace the sidebar gradient in `MainLayout.razor.css` with a flat `var(--surface-sunken)` panel and a `var(--line)` hairline. The gradient is off-brand.
- Turn `btn btn-primary` into `pb-btn pb-btn--primary`, and use secondary or ghost for the rest. Allow one primary per page.
- Restyle `NavMenu` like SiteHeader: label type, `ink` text, and a 2px `indigo` underline on the active link. No icons unless they carry meaning. `NavLink` adds only `.active`, so wrap it to add `aria-current`:
  ```razor
  @* NavItem.razor *@
  @inject NavigationManager Nav
  @implements IDisposable
  <NavLink href="@Href" Match="@Match" aria-current="@(IsCurrent ? "page" : null)">@ChildContent</NavLink>
  @code {
      [Parameter, EditorRequired] public string Href { get; set; } = "";
      [Parameter] public NavLinkMatch Match { get; set; } = NavLinkMatch.Prefix;
      [Parameter] public RenderFragment? ChildContent { get; set; }
      bool IsCurrent => Match == NavLinkMatch.All
          ? Nav.ToBaseRelativePath(Nav.Uri).TrimEnd('/') == Href.TrimStart('/').TrimEnd('/')
          : Nav.ToBaseRelativePath(Nav.Uri).StartsWith(Href.TrimStart('/'), StringComparison.OrdinalIgnoreCase);
      protected override void OnInitialized() => Nav.LocationChanged += Changed;
      void Changed(object? s, LocationChangedEventArgs e) => InvokeAsync(StateHasChanged);
      public void Dispose() => Nav.LocationChanged -= Changed;
  }
  ```
- `ReconnectModal`, `#blazor-error-ui` and the error boundary text: a flat `surface` panel with a `line` edge, a status in words and a primary button to retry. No spinner animation.
- Make headings sentence case, and drop the template's "Hello, world!" style exclamation marks.
- Scoped `.razor.css` files may use `var(--token)` directly.

## Components

Turn the component markup into Razor components (`Button.razor`, `VersionChip.razor` and so on) with the parameters each README lists. Keep the `pb-*` class names unchanged so updates to `components.css` apply.
