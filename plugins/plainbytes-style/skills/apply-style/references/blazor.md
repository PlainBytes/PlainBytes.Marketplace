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

Use `@Assets[...]` only where the template already uses it (.NET 9 and later). Otherwise use plain paths. Put `class="pb"`, or `class="pb pb-app"` in an app, on `<body>`.

## The default template

`dotnet new blazor` ships Bootstrap, a dark gradient sidebar and rounded buttons.

- Remove the Bootstrap stylesheet link and the `wwwroot/lib/bootstrap` folder unless the app uses Bootstrap components beyond the template. If it does, keep Bootstrap and override its variables (`--bs-primary`, `--bs-body-bg`, `--bs-border-radius`, `--bs-box-shadow`) from the tokens in `app.css`.
- Rebuild `MainLayout` and `NavMenu` from the AppShell component, or from SiteHeader for a site, and delete the sidebar gradient in `MainLayout.razor.css`.
- Turn `btn btn-primary` into `pb-btn pb-btn--primary`, and use secondary or ghost for the rest.
- Keep `NavLink`, which sets `aria-current="page"` on the active link by itself. Use `<NavLink class="pb-side__item" ...>` in AppShell and a plain `NavLink` in the nav of SiteHeader.
- Keep the template's `h1:focus { outline: none; }` in `app.css`, but write it as `.pb h1:focus`, or the package's focus ring wins. The router focuses the `h1` on every page load, and it isn't a control.
- Restyle `ReconnectModal` as the Dialog component, and `#blazor-error-ui` and the error boundary text as a MessageBar. Keep the ids and the `components-*` state classes in `ReconnectModal`, because the template's script and CSS use them. Give the status in words and a button to retry. Replace the template's own animation with the package's Spinner in an app, or with nothing on a site.
- Fix the template's copy too, such as "Hello, world!".
- Scoped `.razor.css` files may use `var(--token)` directly.

## Components

Turn the component markup into Razor components (`Button.razor`, `VersionChip.razor` and so on) with the parameters each README lists. Keep the `pb-*` class names unchanged so updates to `components.css` apply.
