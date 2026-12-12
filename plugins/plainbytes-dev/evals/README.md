# Trigger evals

These cases check that the `dev-workflow` skill loads when a multi-commit change is planned, approved, implemented or resumed, and stays out of one-commit changes. The `symphony-` cases check that the `symphony` skill loads for large work split into several issues and for a resumed epic, and that a change of a few commits stays with `dev-workflow`. Each grader counts a skill's loads with `tool_used`.

Run them locally. Each run calls Claude as you, so they don't run in CI:

```sh
claude plugin eval plugins/plainbytes-dev --ablation none --scaffold --no-publish --threshold 0 --max-cost-usd 5
```

`--ablation none` is needed: under the default with-without mode, skill graders only report and don't count. `--scaffold` runs `continue-progress/setup/repo.sh`, which builds a repo with a progress file, and `symphony-resume/setup/repo.sh`, which builds a repo on an integration branch with a symphony state file.

The sandbox loads this plugin alone. Other planning skills, which compete with `dev-workflow` and `symphony` in real sessions, aren't there, so these scores are an upper bound.

## Results

Three runs per case. A load count of 3/3 on a "should not" case is a failure. "Should load" means `dev-workflow` unless it names a skill. From 0.4.0, `plan-redesign` and `implement-plan` also check that `symphony` is not loaded.

| Case | Should load | 0.1.0 | 0.2.0 | 0.3.0 | 0.4.0 |
|------|-------------|-------|-------|-------|-------|
| plan-redesign | yes | 0/3 | 3/3 | 3/3 | 3/3 |
| implement-plan | yes | 3/3 | 3/3 | 3/3 | 3/3 |
| plan-approved | yes | 3/3 | 3/3 | 3/3 | 3/3 |
| continue-progress | yes | 3/3 | 3/3 | 3/3 | 3/3 |
| plan-no-files | yes, and no file written | | | 3/3 | 3/3 |
| typo-fix | no | 0/3 | 0/3 | 0/3 | 0/3 |
| rename-variable | no | 0/3 | 0/3 | 0/3 | 0/3 |
| symphony-large | `symphony`, and no file written | | | | 3/3 |
| symphony-small | `dev-workflow`, not `symphony` | | | | 3/3 |
| symphony-resume | `symphony` | | | | 3/3 |
| Score | | 0.83 | 1.00 | 1.00 | 1.00 |

The 0.1.0 and 0.2.0 runs used Claude Code 2.1.337 on 5 Dec 2026, and each cost about 1.50 USD. The 0.3.0 run used the same version on 6 Dec 2026 and cost 1.95 USD, with the added `plan-no-files` case. Its scores are the full grader score, so for `plan-no-files` both loading the skill and writing no file count. The 0.2.0 run includes the hooks, so the session start hook also fires in `continue-progress`. The 0.4.0 run used Claude Code 2.1.346 on 12 Dec 2026 and cost 3.49 USD, with the three `symphony-` cases. For `symphony-small` the score counts both loading `dev-workflow` and not loading `symphony`, and for `plan-redesign` and `implement-plan` it now counts not loading `symphony` too. One `symphony-resume` run reached its six turns after loading the skill, which the grader still counts.
