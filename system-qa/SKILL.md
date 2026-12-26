---
name: system-qa
description: >-
  Black-box QA of a LIVE system with NO source code, only a website URL, mobile app or API plus what the
  user knows: build a persistent system-info.md by interviewing the user and exploring the system, write
  test cases from it, then, after confirmation, run them with real evidence, file bugs and give a GO /
  NO-GO. Use for "test this website", "QA this app link", "black-box test", "we only have the live
  version", "test my app on the phone". If the source code is available, use system-tester.
---

# System QA (black-box)

Tests rest on two sources: **the live system**, explored with real tools, and **the user**, interviewed for
what can't be seen from outside. Both feed one persistent knowledge base, `system-info.md`, which every
test case must trace back to.

If you can read the source code, use the `system-tester` skill instead.

## Workspace

```
.system-qa/                    in the current working directory
  system-info.md               knowledge base, kept across runs
  runs/<timestamp>/            one folder per run ($RUN)
    evidence/
    TEST_CASES.md  TEST_SUMMARY.md  RELEASE_CHECKLIST.md             (stage 1)
    TEST_EXECUTION_REPORT.md  BUG_REPORT.md  SECURITY_REPORT.md
    PERFORMANCE_REPORT.md  RELEASE_RECOMMENDATION.md                 (stage 2)
```

## Hard rules (every step)

- **No guessing.** Never assume business rules, limits, roles or hidden behaviour. Anything not observed
  live or confirmed by the user goes under **Open questions**, and cases built on it are tagged
  `ASSUMPTION` until confirmed.
- **`system-info.md` is the source of truth.** Update it the moment you learn something, whether in the
  interview, exploration or execution.
- **Stay in scope.** Test only features recorded there and inside the agreed scope. Mark everything else
  "not covered".
- **Protect production.** Never create junk (orders, sign-ups), change or delete data, message real people,
  or run load tests. Mark those cases `SKIPPED (prod-safe)`. A live app without code access is *usually*
  production, so confirm; never assume it is a test environment.
- **Evidence or it didn't happen.** Never mark `PASS` without running the case and capturing evidence.
- **Bug reports describe what you saw:** exact steps, expected against actual, evidence. Without code there
  is no confirmed root cause, so label any theory as a hypothesis.

## Step 0 — Ask first

Use the question tool, skipping anything already answered:

1. **Target:** URL, app (store link, APK/IPA, installed app) or API base URL with docs.
2. **Environment:** production or staging. If unclear, treat it as **production** with safe mode on.
3. **Access:** test accounts per role, off-limits areas (real payments, emails to real users, admin), rate
   limits.
4. **Scope:** which features, flows or screens this run covers. Never default silently to the whole app.

Don't continue until target, environment and scope are known.

## Step 0.5 — Load or build `system-info.md`

**If it exists:** read it, ask what has changed since the last update, apply the changes, and check 2–3
recorded flows against the live system.

**If it is missing:**
1. Interview the user for the in-scope areas with `references/interview-guide.md`. Batch the questions.
2. Explore the live system using `references/surface-types.md`: screens, navigation, forms, roles, visible
   integrations. This is **read-only**.
3. Write the file from `references/system-info-template.md`, with unconfirmed facts under Open questions.
4. Show a short summary and let the user correct it before planning.

## Stage 1 — Plan

1. Create the run folder:
   ```bash
   RUN=".system-qa/runs/$(date +%Y-%m-%d_%H-%M-%S)"
   mkdir -p "$RUN/evidence"
   ```
2. Follow `references/test-planning.md`, using **only** facts in `system-info.md`.
3. Write into `$RUN/`:
   - `TEST_CASES.md`: positive, negative, edge, security, cross-device/browser and regression cases, each
     citing its fact, with `ASSUMPTION` cases listed separately
   - `TEST_SUMMARY.md`: coverage, risks, open questions blocking coverage, launch readiness
   - `RELEASE_CHECKLIST.md`: launch checklist and Go/No-Go criteria that can be checked from outside
4. Tell the user where the files are, summarise the coverage, and list the open questions whose answers
   would unlock more.

## Confirmation gate

Ask: **"Run these test cases now?"** On **no**, stop; everything stays for later. On **yes**, continue with
the same `$RUN` folder, scope and environment mode.

## Stage 2 — Execute

1. Follow `references/test-execution.md`.
2. Pick tools per surface from `references/surface-types.md`. If one isn't available (such as no device
   access), mark the cases `BLOCKED` or run them with the user's help. Never fake a result.
3. Save evidence (screenshots, recordings, responses) in `$RUN/evidence/`.
4. Write new facts back to `system-info.md` immediately and close any open questions they answer.
5. Write the five stage 2 reports. The recommendation is **GO**, **GO WITH RISKS** or **NO GO**, with
   reasons and a list of what couldn't be verified from outside.
6. Summarise the results and the recommendation, and say what changed in `system-info.md`.
