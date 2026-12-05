# Trigger evals

These cases check that the `dev-workflow` skill loads when a multi-commit change is planned, approved, implemented or resumed, and stays out of one-commit changes. Each grader counts the skill's loads with `tool_used`.

Run them locally. Each run calls Claude as you, so they don't run in CI:

```sh
claude plugin eval plugins/plainbytes-dev --ablation none --scaffold --no-publish --threshold 0 --max-cost-usd 5
```

`--ablation none` is needed: under the default with-without mode, skill graders only report and don't count. `--scaffold` runs `continue-progress/setup/repo.sh`, which builds a repo with a progress file.

The sandbox loads this plugin alone. Other planning skills, which compete with `dev-workflow` in real sessions, aren't there, so these scores are an upper bound.

## Results

Three runs per case. A load count of 3/3 on a "should not" case is a failure.

| Case | Should load | 0.1.0 | 0.2.0 |
|------|-------------|-------|-------|
| plan-redesign | yes | 0/3 | 3/3 |
| implement-plan | yes | 3/3 | 3/3 |
| plan-approved | yes | 3/3 | 3/3 |
| continue-progress | yes | 3/3 | 3/3 |
| typo-fix | no | 0/3 | 0/3 |
| rename-variable | no | 0/3 | 0/3 |
| Score | | 0.83 | 1.00 |

Both runs used Claude Code 2.1.337 on 5 Dec 2026, and each cost about 1.50 USD. The 0.2.0 run includes the hooks, so the session start hook also fires in `continue-progress`.
