---
name: site-onboard
description: Add a project to the PlainBytes site (plainbytes.github.io), or update how it appears there. Writes the project's plainbytes.yml manifest and the notify-site release workflow, then lists the steps a site maintainer must do. Use when asked to put a repo on the PlainBytes site, add or fix plainbytes.yml, change a project's summary, install line, mark, docs list or site link on the site, or make releases refresh the site.
---

# Put a project on the PlainBytes site

The site at https://plainbytes.github.io is built from the `PlainBytes/PlainBytes.github.io` repo. For each project it reads the GitHub releases (drafts and pre-releases are skipped, and the newest is the latest). It then reads `plainbytes.yml`, `README.md` and the listed docs pages **at the latest release tag**. Changes to these files show on the site with the next release, not on merge.

Assets are relative to this file's folder:

- `assets/plainbytes.yml`: the annotated manifest template.
- `assets/plainbytes.schema.json`: its JSON schema. Unknown keys are errors.
- `assets/notify-site.yml`: the workflow that tells the site a release was published.

## Steps

1. **Read the project.** Gather the facts for the manifest from the repo, not from guesses:
   - `name`: the repo name minus `PlainBytes.` (whip-hand, Mediation, System.Extensions).
   - `summary`: one plain sentence saying what it does. Start from the GitHub description or the README's first paragraph, and follow the copy rules below.
   - `language`: from the source files, written like `C#` or `TypeScript · Rust`.
   - `install` and `package`: from the packaging metadata, such as `PackageId` in the `.csproj` (NuGet: `dotnet add package <id>`; without a `PackageId` the id is the packable project's file name, e.g. `PlainBytes.Mediation.Mediator.csproj`) or `name` in `package.json` (npm: `npm install <name>`). Leave both out if the project doesn't publish a package. The site then links to the release downloads.
   - `mark`: a repo path to a square project mark, only if one exists. Never draw one. Without it the site uses the PlainBytes mark.
   - `site`: the project's own website, such as a component catalogue or a playground, only if one is published. Link the tool page itself (`https://plainbytes.github.io/PlainBytes.Ui/components/`), not a landing page. Give a short `label` for the link (`{ url, label }`); a bare URL is labelled "Website". It must be `https://`. See [Library sites](#library-sites).
   - `docs`: only pages that exist under `docs/`, in reading order. The first is the docs home. Leave `docs` out when there are none. Only listed pages are published, so internal notes stay private.
   Ask the person only for what the repo can't answer, usually the summary wording.
2. **Write `plainbytes.yml`** at the repo root. Start from `assets/plainbytes.yml`, keep its first comment line (the `$schema` pointer), and delete the optional keys you don't use. Each `docs` entry is a path string, or `{ path, title }` when the page's first `# ` heading isn't the title you want.
3. **Validate it** against `assets/plainbytes.schema.json`. Use a YAML-aware editor or any JSON-schema validator. Check that every `docs` path and the `mark` path exist in the repo.
4. **Add the release hook.** Copy `assets/notify-site.yml` to `.github/workflows/notify-site.yml` unchanged. It sends a `project-released` dispatch to the site when a release is published.
5. **Hand over the maintainer steps.** These need access you may not have. Print them for the person:
   - Add the repo to `projects.yml` in `PlainBytes/PlainBytes.github.io`. Remove its `fallback:` block there once this manifest is in a release. If the project has a `site` and it should show before the next release, set the same `site:` on its `projects.yml` entry; remove it once the release is out (the site build says when).
   - Give the repo access to the `SITE_DISPATCH_TOKEN` organisation secret (a fine-grained token that can write to `PlainBytes.github.io` contents).
   - Publish a release. The site rebuilds from it. The nightly rebuild at 03:17 UTC also picks it up if the dispatch is missed.

## Library sites

A project's own website is a tool, not a second home page. The PlainBytes site owns the project's overview (its README), docs and changelog. When the project has a site, check it against this list and tell the person what's missing:

- **No landing page.** The site's root redirects to the tool page, and `site:` links the tool page.
- **A link back.** The site links to the project's page on plainbytes.github.io for the overview, docs and changelog.
- **Search.** The site builds a [Pagefind](https://pagefind.app/) index into `<site root>/pagefind/` and tags its indexed pages with the filters `project` (the manifest `name`) and `type` (such as `Catalogue`). It adds the `pb-search` box from `@plainbytes/ui` with `https://plainbytes.github.io/pagefind/` in `data-merge`. The PlainBytes site finds the index from the `site:` link and merges it into its own search, with no change on the site. The Ui catalogue (`site/` in PlainBytes.Ui) is the reference.

## Copy rules for the manifest

Use sentence case and one sentence for `summary`, with no emoji, no exclamation marks and no hype words. Write install commands exactly as a person would type them, with the full package id. The README and docs pages are rendered on the site too. The `readme` and `docs-pages` skills from the plainbytes-docs plugin cover them.

## Updating an existing project

Edit `plainbytes.yml` and re-validate. Tell the person the change appears after the next release. If they need it sooner, a maintainer can run the site's Deploy workflow, but it still reads the latest release tag.

## For maintainers of this skill

`assets/plainbytes.schema.json` and `assets/notify-site.yml` are copies of the files in the site repo's `templates/` folder, which generates the schema from its own code. Update them from the site whenever the site's manifest schema changes. The marketplace tests compare the copies when both repos are checked out side by side.
