# Set up a repo

This guide takes a new or existing repo to the PlainBytes standard and puts it on the PlainBytes site. It uses three plugins: `plainbytes-repo`, `plainbytes-docs` and `plainbytes-site`. Each step works on its own, so skip what you already have.

## 1. Add the standard files

```text
Bring this repo up to PlainBytes standards.
```

The `repo-scaffold` skill adds the missing files, such as the licence, security policy, issue templates and Dependabot config. It never overwrites a file. When one already exists, it tells you how it differs from the template.

It can also change the repo's GitHub settings, such as branch protection and release rules. Those affect everyone, so it shows you the changes and waits for your go-ahead. They need admin rights on the repo.

## 2. Add CI and publishing

```text
Set up CI and publishing for this repo.
```

The `ci-workflows` skill adds GitHub Actions workflows for .NET, Node or Rust: tests on every pull request, security checks, and publishing to NuGet, npm or crates.io when you publish a GitHub release.

## 3. Write the README and docs

```text
Write the README, then organise the docs pages.
```

The `readme` skill writes a README that also works as the project's overview page on the site. The `docs-pages` skill organises `docs/` and lists the published pages in `plainbytes.yml`. Pages that aren't listed stay on GitHub only.

## 4. Join the site

```text
Put this project on the PlainBytes site.
```

The `site-onboard` skill writes `plainbytes.yml`, which says how the project appears, and adds a workflow that refreshes the site after each release. It then lists the steps that only a site maintainer can do.

## 5. Publish a release

```text
Draft the release notes for the next version.
```

The `release-notes` skill writes the title and notes. The site reads the README, docs and `plainbytes.yml` at the latest release tag, so changes to them show up with the next release, not when they are merged.
