---
name: op
description: >-
  List my pending OpenProject tickets on <YOUR_OPENPROJECT_HOST>, or open one ticket by number.
  Use for "/op", "my tickets", "my tasks", "what's assigned to me", "what's pending", "op 10039",
  "show ticket 10039", "op today", "op this week", "op all time". A bare number opens that ticket;
  any other text lists or searches, and odd input is interpreted, never rejected. Only reads
  tickets; to fix them use op-fix.
---

# /op — my pending tickets

Instance: https://<YOUR_OPENPROJECT_HOST> · credentials in `~/.claude/.openproject.env`.
Never print the API key or write it into a repo.

## Hard rules

- **Never post a comment on a ticket**: no status note, question or summary. QA reads them and is
  not technical. Raise anything unclear with the user in chat.
- **Never change a status here.** The only status change allowed is `Code Committed` after a fix,
  through `op-fix`. Never set `Waiting for QA` unless the user explicitly says to.
- Never reassign, close, or change Tester or Accountable.
- Opening a ticket is not permission to start fixing it.

## Reading the input

| Input | Do |
|---|---|
| `/op` | list pending tickets for this repo's project, all time |
| `/op 10039`, `/op #10039`, `/op 10039 fix` | open that ticket |
| `/op today`, `/op this week`, `/op all time` | list for that date range |
| `/op <project-name>` | list that project (`--project <id>`, ids below) |
| `/op everything`, "all projects", "my whole queue" | list with `--everywhere` |
| `/op bugs`, typos, half-sentences | list, filtered by the most likely meaning |

**Never answer with a usage or "expected a number" error.** If the input is ambiguous, run the
default list and say in one line how you read it.

## Listing

```bash
~/.claude/scripts/op-list.sh --auto                     # default: pending, this repo's project
~/.claude/scripts/op-list.sh --auto --since today       # or: week, 2026-09-01
~/.claude/scripts/op-list.sh --auto --all               # any status, incl. Waiting for QA
~/.claude/scripts/op-list.sh --project 30               # a named project
~/.claude/scripts/op-list.sh --everywhere               # all projects, only when asked
```

- **Pass `--auto` unless the user names a project or asks for all of them.** It limits the list to
  the project mapped to the current repo.
- **Pending** = New, Requirement Confirmation, Waiting for Developer, Assigned, In progress,
  **Test failed**, **Code Committed**. It leaves out Waiting for QA, In testing, Tested, Closed,
  Rejected, On hold and On Pause; use `--all` only when the user asks for those.
- Date ranges filter on the **updated** date.
- Show ticket number, status and subject on every row. The user picks by number, so never
  summarise the numbers away.

### Repo → project mapping

`~/.claude/op-projects.json` maps repos to projects (e.g. two repos can both
28). Matching ignores case and checks the git remote, folder name and full path.

```bash
~/.claude/scripts/op-project.sh             # which project is this repo?
~/.claude/scripts/op-project.sh --list      # the whole mapping
~/.claude/scripts/op-project.sh --learn 28  # remember this repo as project 28
```

In an unmapped repo, `--auto` falls back to all projects and prints a note. Pass the note on, ask
which project the repo belongs to, then run `--learn`. Never guess a mapping.

## Opening one ticket

```bash
~/.claude/scripts/op-show.sh 10039      # fields, description, attachments, activity
~/.claude/scripts/op-attach.sh 10039    # download attachments and print their paths
```

If there are attachments, download them and **Read every image before summarising**. The screenshot
usually carries the real detail: which screen, which field, what is outlined in red. Describe what
you see instead of listing filenames.

## Reference

- **Projects:** <id> <PROJECT_NAME> (one line per OpenProject project; fill in your own)
- **Types:** 1 New Requirement · 7 Bug · 8 Change Request · 9 Module · 10 User Story
- **Statuses:** 1 New · 2 Requirement Confirmation · 3 Waiting for Developer · 4 Assigned ·
  7 In progress · 15 Code Committed · 8 Waiting for QA · 9 In testing · 10 Tested ·
  11 Test failed · 12 Closed · 13 On hold · 14 Rejected · 16 On Pause
- **Fields:** Tester = `customField1` · Accountable = `responsible`
- The user is whoever owns the API key (scripts use assignee `me`).
