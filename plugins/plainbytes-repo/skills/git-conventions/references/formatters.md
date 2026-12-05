# Finding a repo's checks

Use the repo's own tools only. Never add a formatter, linter or config file the repo doesn't already use. When the repo has none, say so rather than picking one.

## 1. A documented command wins

Look in this order and use the first you find:

1. `.githooks/pre-commit`, or a hook manager's config (`lefthook.yml`, `.husky/pre-commit`, `.pre-commit-config.yaml`).
2. A "before every commit" or "checks" section in `AGENTS.md`, `CLAUDE.md` or `CONTRIBUTING.md`. The marketplace's is `npm test && npm run generate && npm run validate && npm run typecheck`.
3. The CI workflow's steps in `.github/workflows/`. Run the same commands locally, in the same order.

## 2. Otherwise, detect by ecosystem

| Sign in the repo | Format | Lint | Test |
|------------------|--------|------|------|
| `*.sln`, `*.slnx`, `*.csproj` | `dotnet format` (check with `--verify-no-changes`) | Analyzers run in `dotnet build -warnaserror` when the project sets it | `dotnet test` |
| `package.json` | The `format` script, or Prettier when there's a `.prettierrc*`, or Biome when there's a `biome.json` | The `lint` script, or ESLint when there's an `eslint.config.*` | The `test` script, plus `typecheck` when present |
| `Cargo.toml` | `cargo fmt` (check with `--check`) | `cargo clippy --all-targets -- -D warnings` | `cargo test` |

Run Node tools through `npm run` or `npx` with the repo's own version, never a global install.

## 3. Generated files

If the repo generates files (manifests, tokens, clients, lock files), run its generator after formatting and commit the output with the change that caused it. In the marketplace that's `npm run generate`, and CI fails when the output is stale.

## Format only what you touched

- Prettier: `npx prettier --write <files>`
- Biome: `npx biome format --write <files>`
- dotnet: `dotnet format --include <files>`
- cargo fmt formats the whole crate, which is fine: rustfmt output is stable.

If formatting changes files you didn't otherwise touch, the repo's formatting has drifted. Commit that on its own as `Format <area> with <tool>`, so it doesn't hide inside a real change.
