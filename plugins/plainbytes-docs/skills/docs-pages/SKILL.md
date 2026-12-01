---
name: docs-pages
description: Organise and write the docs/ pages of a PlainBytes project so they publish on the PlainBytes site, including the docs list in plainbytes.yml, page titles, ordering and links between pages. Use when adding, moving, renaming or splitting docs pages in a PlainBytes repo, or when a page is missing from, or wrongly linked on, the project's docs on plainbytes.github.io.
---

# PlainBytes docs pages

The site publishes **only** the pages listed under `docs:` in the project's `plainbytes.yml`. It reads them at the latest release tag, in the order listed. Anything else in the repo stays on GitHub, so working notes can live next to published pages.

## Layout

```
docs/
  index.md               docs home: what it is, when to use it, where to go next
  getting-started.md     install and the smallest working example
  guides/<topic>.md      one task or concept per page
  reference/<topic>.md   options, APIs, configuration
  img/                   images used by the pages
```

- The first `docs:` entry is the docs home at `/<project>/docs/`. Every other page's URL is its path minus `docs/` and `.md`, so `docs/guides/pipelines.md` becomes `/<project>/docs/guides/pipelines/`. Renaming a file changes its URL.
- Start each page with exactly one `# Title` in sentence case. The site uses it as the sidebar label, unless the manifest entry gives a `title:`.
- One topic per page. A page longer than a few screens usually wants splitting into a guide and a reference.

## The manifest list

```yaml
docs:
  - docs/index.md
  - docs/getting-started.md
  - path: docs/guides/pipelines.md
    title: Pipelines
```

When you add, move or delete a page, update this list in the same change. A listed page that doesn't exist at the release tag fails the site build for every project, so check every path.

## Links and images

- Link between pages with relative paths to the `.md` file and keep any anchor, as in `[install](getting-started.md#install)` and `[home](../index.md)`. The site rewrites links to listed pages into site URLs. Links to unlisted files go to GitHub at the release tag.
- Never write site URLs (`plainbytes.github.io/...`) or GitHub `blob/main` URLs for files in the same repo. They break across releases and previews.
- Keep images under `docs/img/` and reference them relatively. When an image shows UI, provide light and dark versions with `<picture>` (see the `readme` skill).
- Use fenced code blocks with a language so the site highlights them.

## Copy

Use sentence case headings and start instructions with a verb. Address the reader as "you". No emoji and no exclamation marks. Write dates as `26 Nov 2026` and versions exactly as tagged. Explain what a thing does and when to use it before explaining how it works.

## Checking

- Every path under `docs:` exists, and every listed page starts with `# `.
- Every relative link from a listed page points to a file that exists. Links to unlisted pages are intentional, because those pages open on GitHub.
- The `docs:` order reads as a path from first contact to reference.
