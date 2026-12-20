---
name: release-notes
description: Write GitHub release notes and release titles for a PlainBytes project so they read well in the project's changelog on the PlainBytes site. Use when drafting or editing a GitHub release, writing a changelog entry, choosing a release title, or when a project's changelog on plainbytes.github.io looks noisy or wrong.
---

# PlainBytes release notes

The site's changelog page shows every published GitHub release, newest first. It skips drafts and pre-releases and marks only the newest as "Latest". Each entry shows:

- the tag
- the release date
- the release title, only when it differs from the tag
- the notes, rendered as Markdown
- a compare link to the previous release

## GitHub's generated notes are fine

When you use "Generate release notes", the site tidies them:

- It removes the `## What's Changed` heading.
- It turns `* Title by @user in https://github.com/<repo>/pull/75` into `* Title (#75)`, with `#75` linking to the pull request.
- It removes the `## New Contributors` section and the `**Full Changelog**: ...` line. The site adds its own compare link.
- When nothing is left, it shows "No notes for this release."

So pull request titles become the changelog. Make them good: sentence case, verb first, and what changed for the user ("Add IndexOf for spans", "Fix crash when the config file is empty"). Avoid branch names and internal jargon ("Feature/mobile UI"). The `git-conventions` skill in the plainbytes-repo plugin has the full rules.

### Sections from labels

When the repo has a `.github/release.yml`, which the `repo-scaffold` skill adds, the generated notes come in sections by pull request label:

| Label | Section |
|-------|---------|
| `breaking` | Breaking |
| `feature` | Added |
| `fix` | Fixed |
| `docs` | Docs |
| `dependencies` | Dependencies |
| `skip-changelog` | Left out |

The site keeps those `###` headings. Before generating notes, check that every merged pull request since the last release has one of these labels. Otherwise it lands in an "Other Changes" section. Fix the label on the pull request, then generate the notes again.

## Hand-written notes

Use these for releases that need explaining, such as breaking changes and migrations:

```markdown
### Breaking

- `Send` now returns `ValueTask`. Replace `.Result` calls with `await`. (#81)

### Added

- `IndexOf` for spans (#78)

### Fixed

- Crash when the config file is empty (#80)
```

- Use only the sections that have entries, in this order: Breaking, Added, Changed, Fixed, Removed.
- Write one line per change, ending with the pull request number when there is one.
- Put upgrade steps under Breaking, with a code example where it helps.

## Titles, tags and dates

- Tag exactly the way the project already does. whip-hand uses `v0.11.0`. Mediation and System.Extensions use `1.2.0`. Never mix the two styles within a project, because the site shows tags verbatim.
- Leave the release title empty or equal to the tag unless it adds meaning, such as a short sentence-case summary of the headline change ("Span support").
- Mark pre-releases (`-rc.1`, `-beta`) as pre-release on GitHub. Otherwise they show as Latest on the site.

## Don't

- Don't edit old releases to restyle them. Their history is part of the record. Fix wording only when it's wrong.
- No emoji, exclamation marks or hype words ("huge", "blazing").
- Don't paste the whole CHANGELOG.md into each release. Paste just that version's section.
- Don't put session links in release notes, as the `git-conventions` skill says.

If the project also keeps a `CHANGELOG.md`, give each version the same sections and wording there, so the two never disagree.
