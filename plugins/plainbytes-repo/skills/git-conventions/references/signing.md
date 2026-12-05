# Signing commits

The `protected` ruleset from the `repo-scaffold` skill sets `required_signatures`, so every commit that lands on the default branch must be signed. GitHub signs the merge and squash commits it makes when a pull request merges. You still need to sign your own commits, because a merge commit keeps them in the history.

SSH signing is the simplest, because most people already have an SSH key for GitHub.

## Set it up once

```sh
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/id_ed25519.pub
git config --global commit.gpgsign true
git config --global tag.gpgsign true
```

Then add the same public key on GitHub as a **signing key**: **Settings → SSH and GPG keys → New SSH key**, key type "Signing Key". An authentication key alone isn't enough, even when it's the same key. You can do it from the command line, which needs the `admin:ssh_signing_key` scope:

```sh
gh auth refresh -s admin:ssh_signing_key
gh ssh-key add ~/.ssh/id_ed25519.pub --type signing --title "<machine name>"
```

To check signatures locally, list the keys you trust in an allowed signers file:

```sh
echo "$(git config user.email) $(cat ~/.ssh/id_ed25519.pub)" >> ~/.ssh/allowed_signers
git config --global gpg.ssh.allowedSignersFile ~/.ssh/allowed_signers
```

## Check

```sh
git log --show-signature -1
```

It should say `Good "git" signature`. On GitHub, the commit shows as "Verified" once it's pushed.

## When a commit isn't signed

- Sign the commits on your own branch again by rebasing them: `git rebase --exec 'git commit --amend --no-edit -S' origin/main`, then `git push --force-with-lease`. Do this before review starts, as section 3 of the skill says.
- After review starts, squash-merge the pull request instead. GitHub signs the squash commit.
- A workflow that pushes commits with `GITHUB_TOKEN` through git makes unsigned commits. Have it open a pull request instead, or commit through the GitHub API, which signs the commit.

GPG keys work too. Set `gpg.format openpgp` and `user.signingkey` to the key id, and add the public key on GitHub as a GPG key.
