---
name: system-tester
description: >-
  QA a system whose SOURCE CODE you can read (any type: web, API, mobile, CLI, library, job, queue):
  write exhaustive scoped test cases, then, after confirmation, run them for real with evidence, file
  bugs with root causes and give a GO / NO-GO. Use for "QA my project", "test this app", "write test
  cases", "run the test cases", "system test", "is this ready to ship", release or launch readiness. If
  there is only a live URL or app and no code, use system-qa.
---

# System Tester

Two stages. **Stage 1** plans and writes the test cases. **Stage 2** runs them, only after the user says
yes. All output goes to `.system-tester/<timestamp>/` inside the project being tested.

No source code, only a live site, app or API? Use the `system-qa` skill instead.

## Hard rules (both stages)

- **Stay in scope.** Test only what exists in the codebase or the user named. Never invent features. Mark
  everything else "not covered".
- **Protect production.** Never create artifacts there (orders, sign-ups, junk records), never change or
  delete data, never run load or stress tests. Mark those cases `SKIPPED (prod-safe)` and prefer read-only
  checks.
- **Evidence or it didn't happen.** Never mark a case `PASS` without running it and capturing evidence.
  Never fake a result. Investigate every failure.

## Step 0 — Ask first

Use the question tool, skipping anything already answered:

1. **Scope:** which module, feature, flow or endpoints? Never default silently to the whole system.
2. **Environment:** production or test/dev, and how to reach it.
3. **Access:** credentials, test accounts, allowed actions, anything off-limits.

Don't continue until scope and environment are known. On **production**, turn on safe mode for the whole
run and tell the user that destructive and data-creating cases will be planned but not run.

## Step 0.5 — Detect the system type

Run the detection in `references/system-types.md` on the in-scope surfaces. Many systems are a mix (web UI
+ API + database + scheduled job), so list every type. The type decides the coverage, tools and evidence.

**Don't assume it is a web app.** A CLI, library, API-only service, ETL job or queue consumer has no
browser surface, so never use, or ask the user to install, browser automation for one.

## Stage 1 — Plan

1. Create the run folder:
   ```bash
   RUN=".system-tester/$(date +%Y-%m-%d_%H-%M-%S)"
   mkdir -p "$RUN/evidence"
   ```
2. Follow `references/test-planning.md`, limited to the agreed scope.
3. Write into `$RUN/`:
   - `TEST_CASES.md`: every scoped case (positive, negative, edge, security, API, DB, regression)
   - `TEST_SUMMARY.md`: detected types, coverage, risks, recommendations, launch readiness
   - `RELEASE_CHECKLIST.md`: launch checklist with Go/No-Go criteria
4. Tell the user where the files are, with a short coverage summary.

## Confirmation gate

Ask: **"Run these test cases now?"** On **no**, stop; the documents stay for later. On **yes**, continue
with the same `$RUN` folder, scope and environment mode.

## Stage 2 — Execute

1. Follow `references/test-execution.md`.
2. Pick tools from the detected type's row in `references/system-types.md`. Ask the user to install
   browser automation only when a web or Electron surface is in scope and none is available.
3. Save evidence (screenshots, responses, logs, query output) in `$RUN/evidence/`.
4. Write into `$RUN/`:
   - `TEST_EXECUTION_REPORT.md`: executed, passed, failed, blocked, not testable, skipped, coverage %
   - `BUG_REPORT.md`: id, severity, priority, repro, expected against actual, evidence, root cause with
     file references, suggested fix
   - `SECURITY_REPORT.md`
   - `PERFORMANCE_REPORT.md`: measurements, or a note that it was out of scope or prod-safe
   - `RELEASE_RECOMMENDATION.md`: **GO**, **GO WITH RISKS** or **NO GO**, with reasons
5. Summarise the results and the recommendation. Say plainly what was not tested.
