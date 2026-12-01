---
name: readme
description: Write or restructure a PlainBytes project README so it reads well on GitHub and renders cleanly as the project's overview page on the PlainBytes site. Use when asked to write, rewrite, tidy or review a README for a PlainBytes repo, or when a README's header, badges, screenshots or links look wrong on plainbytes.github.io.
---

# PlainBytes README

The README does two jobs. It's the repo's front page on GitHub, and it's the overview page on the PlainBytes site. The site renders the README **at the latest release tag**, with these changes:

- It drops the first line when it is a `# ` title, plus any lines right after it that hold only badges (images, or linked images) or are blank. The site shows the name, summary, version and install line itself, so those don't need repeating in the body.
- Relative links to docs pages listed in `plainbytes.yml` become site docs pages. Other relative links go to GitHub at the release tag, and relative images are copied onto the site. Absolute URLs, `mailto:` links and `#anchors` are left as they are.

## Shape

```markdown
# <Name>

[![build](...)](...) [![nuget](...)](...)

<One sentence: what it does, for whom.>

## Install

<one command, full package id>

## Use

<The smallest example that does something real, in a fenced code block with a language.>

<A few short paragraphs or a list of what it does and does not do.>

## Docs

- [Getting started](docs/getting-started.md)
- [<guide>](docs/guides/<guide>.md)

## License

<Licence name>. See [LICENSE](LICENSE).
```

- Keep badges on the line or lines straight after the title, and nowhere else. A badge line with any other text on it isn't removed.
- The opening sentence can match `summary` in `plainbytes.yml`, but doesn't have to. The site shows `summary` above the README.
- Link to docs with relative paths (`docs/getting-started.md#install`). The site rewrites them. Never link to `plainbytes.github.io`, or to `github.com/.../blob/main/...` for files in the same repo.
- Screenshots: commit light and dark versions and use a `<picture>` element so both GitHub and the site swap them with the theme:
  ```html
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/main-dark.png">
    <img alt="<what the screen shows>" src="docs/img/main-light.png">
  </picture>
  ```
  No device frames, no animated GIFs over a few seconds, and no images hosted elsewhere when they can live in the repo.
- Use code fences with a language (`csharp`, `ts`, `sh`). The site highlights them.
- Long material (configuration reference, design notes, contributing) belongs in `docs/` or `CONTRIBUTING.md`. A long README makes a long overview page.

## Copy

Use sentence case headings. Write "we" for PlainBytes and "you" for the reader. Say what it does, not how exciting it is. No emoji (including in headings and in badge alt text) and no exclamation marks. Write dates as `26 Nov 2026` and versions exactly as tagged.

## Checking

- The first line is `# <Name>`. Only badge lines or blank lines come between it and the first sentence.
- Every relative link and image path exists in the repo.
- Every docs page you link to is listed in `plainbytes.yml` `docs:`. If it isn't, you're happy for it to open on GitHub.
- It reads well with the title and badges removed, because that's what the site shows.
