#!/usr/bin/env bash
# A repo on a feature branch with a dev-workflow progress file, one step done.
set -euo pipefail
git init -q -b main
git config user.email eval@example.com
git config user.name eval
printf 'export const load = () => ({});\n' > config.js
git add config.js && git commit -qm "Add config loader stub"
git switch -qc feature/3-config-loader
dir=".git/plainbytes-dev/feature"
mkdir -p "$dir"
cat > "$dir/3-config-loader.md" <<'MD'
# Config file loader

Branch: feature/3-config-loader
Issue: #3
Pull request: none

## Settings

- Execution: native
- Isolation: branch
- Pause before commit: no
- Fix nits: no
- Monitor PR: yes
- Checks: node --test

## Goal

Load settings from a config file instead of environment variables.

## Steps

### 1. Add the loader

- Status: done
- Commit: abc1234
- Acceptance: reads config.json
- Verify: node --test

### 2. Validate the config

- Status: todo
- Acceptance: rejects unknown keys
- Verify: node --test
MD
