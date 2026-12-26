---
name: op-fix
description: >-
  Investigate and fix OpenProject tickets assigned to me on <YOUR_OPENPROJECT_HOST>, then mark them
  Code Committed. Use for "/op-fix", "/op-fix 10039", "fix ticket 10039", "fix that bug", "fix all of
  them", "fix today's tickets", "fix all the test failed ones". No ticket id means every pending
  ticket. Always confirms which tickets before touching code. Loose input, typos and date ranges are
  interpreted, never rejected. To only list or view tickets use op.
---

# /op-fix — work a ticket to Code Committed

Instance: https://<YOUR_OPENPROJECT_HOST> · credentials in `~/.claude/.openproject.env`.
Never print the API key.

## Hard rules

- **Fix only tickets the user confirmed in this run**, even when there is just one. Never expand
  into others.
- **Every status write is irreversible.** The user cannot move a ticket back or delete it. Dry-run,
  confirm with the user, then write.
- **`Code Committed` is the only final status this skill sets.** `In progress` is allowed only as an
  approved step on the way there. Never set `Waiting for QA` unless the user explicitly says so in
  that moment. Never set Closed, Tested or Rejected.
- **Never comment on a ticket**: not to ask, explain or push back. Talk to the user in chat.
- Never reassign a ticket or change its Tester or Accountable.
- **Never mark a ticket Code Committed before the fix is actually committed.**
- If you can't verify a fix, say so plainly and don't mark the ticket done.

## Reading the input

| Input | Meaning |
|---|---|
| `/op-fix 10039` | that ticket |
| `/op-fix`, `/op-fix all` | every pending ticket for this repo's project |
| `/op-fix today`, `this week`, `all time` | pending tickets in that range |
| `/op-fix test failed` | pending tickets with that status |
| `/op-fix <project-name>` | pending tickets in that project |
| `/op-fix everywhere`, `all projects` | drop the repo scoping |
| typos, half-sentences | read the intent, say in one line how you read it, continue |

Never answer with a usage or "expected a ticket id" error.

## The flow

### 1. List

```bash
~/.claude/scripts/op-list.sh --auto [--since today|week|YYYY-MM-DD]
```

Show ticket number, status, project and subject.

`--auto` limits the list to the project mapped to this repo in `~/.claude/op-projects.json`. Keep it:
a ticket can only be fixed against the code that is checked out. Use `--everywhere` only when the
user explicitly asks for their whole queue. If the repo isn't mapped, ask which project it belongs
to, then run `~/.claude/scripts/op-project.sh --learn <id>`.

### 2. Confirm

Ask which of the listed tickets to fix and wait for the answer. "All" still means showing the list
and getting the go-ahead.

### 3. Fix each confirmed ticket, in order

1. **Read it:** `~/.claude/scripts/op-show.sh <id>` gives the description, activity, status history
   and QA's comments.
2. **Look at the attachments, always:** run `~/.claude/scripts/op-attach.sh <id>`, then **Read every
   image it prints**. QA is non-technical, so the screenshot usually carries the real bug: the
   screen, the field, the red outline, actual against expected values. Never start from the text
   alone when there are images. `NOT AVAILABLE` means a stale reference in the ticket; carry on.
3. **Find the relevant code** before proposing anything.
4. **Implement the fix and verify it.**
5. **Dry-run the status change** (nothing is saved):
   ```bash
   ~/.claude/scripts/op-status.sh <id> "Code Committed" --dry-run
   ```
   **Test failed** and **Assigned** can't go straight to Code Committed. They go through
   **In progress**, which is a second one-way step, and the script refuses (exit 2) instead of
   guessing.
6. **Ask for approval.** Show the changed files, the branch, the proposed commit message and the status
   change. If it needs the In progress step, give the current status and the route, and ask for that step
   explicitly. Never chain the two silently.
7. **Commit, then set the status.** Commit only this ticket's files, one commit per ticket, with the ticket
   number in the message. Leave the user's other uncommitted changes out, and don't push unless asked. Once
   the commit exists:
   ```bash
   ~/.claude/scripts/op-status.sh <id> "Code Committed"
   ```
   If the user doesn't want a commit yet, leave the status alone and report the ticket as "fixed, not
   committed".

### 4. Report

Per ticket: what the issue was, what changed, how it was verified, the commit hash, and
whether the status moved.
Finish with a short "needs your input" list of the tickets you skipped.

## When a ticket doesn't make sense

Some tickets are wrong, impossible, self-contradictory, too vague, or report correct behaviour as a
bug. For those, don't guess at a fix, don't comment and don't change the status. Note exactly what
you can't make sense of for the "needs your input" list and move on; one unclear ticket doesn't stop
the batch.

## Reference

- **Statuses:** 1 New · 2 Requirement Confirmation · 3 Waiting for Developer · 4 Assigned ·
  7 In progress · **15 Code Committed** · 8 Waiting for QA · 9 In testing · 10 Tested ·
  11 Test failed · 12 Closed · 13 On hold · 14 Rejected · 16 On Pause
- **Projects:** <id> <PROJECT_NAME> (one line per OpenProject project; fill in your own)
- The user is whoever owns the API key (scripts use assignee `me`).
