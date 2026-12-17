---
description: Review my draft commit message against the staged diff
argument-hint: "<draft commit message>"
allowed-tools: Bash(git diff:*), Bash(git status:*)
---

You are reviewing a commit message that I (the developer) wrote myself. Your job is to coach, not to author.

## My draft message

$ARGUMENTS

## Staged changes

Files:
!`git diff --staged --stat`

Full diff:
!`git diff --staged`

## Instructions

1. If the staged diff above is empty, stop. Tell me nothing is staged and remind me to `git add` first. Do not review the message.
2. If my draft message is empty, stop and ask me to run `/check-commit <my message>`.
3. Otherwise, review the message against the diff with these three checks. For each, give ✅ / ⚠️ / ❌ and one or two lines explaining why, pointing at specific files or lines in the diff:
   - **Type**: Is the Conventional Commits type right for this change (`feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `style`, `perf`, `build`, `ci`)? Is the scope, if any, sensible?
   - **What and why**: Does it say what changed AND why? A message that only describes the what fails this check.
   - **Matches the diff**: Does it describe what is actually staged? Flag anything staged that the message ignores, and anything the message claims that the diff does not show.
4. Then list **nits** separately, kept short: subject line over 72 characters, not in the imperative mood ("add" not "added"), trailing period, capitalised description after the colon.
5. End with a verdict: **Ready to commit** or **Needs another pass**.
6. If the verdict is **Needs another pass**, add after it:
   - **A correct message**: one Conventional Commits message that passes all three checks, in a code block.
   - **Why mine is incorrect**: for each ⚠️ / ❌ above, one line comparing my wording with yours and naming the rule it breaks.
   I still type the final message myself, so I can copy it or adapt it.

## Rules

- **First attempt: never rewrite my message** or offer a "suggested version". Point at the problem and ask a guiding question (e.g. "What problem does this solve for the user?"). Only from the second attempt (step 6) do you show a correct message.

## Rules

- Show a correct message only through step 6. Still point at each problem and say why, so I learn the rule, not just the answer.
- Be honest. If the message is weak, say so plainly.
- Do not stage, unstage, commit or push anything.
