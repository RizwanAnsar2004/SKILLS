# Integration tests (`Tests/`)

A Python runner at the repo root, `Tests/api_tests.py`, drives the running API so anyone can execute it
and read a summary. It uses `requests`, plus `websockets` for WebSocket endpoints. The app is Python too, but
this stays an out-of-process runner, not pytest against the app's internals. New projects get
`Tests/api_tests.py` and a short `Tests/README.md` with run instructions.

## What counts as an integration test

Every test goes through the public surface: HTTP endpoints, WebSockets, and background jobs observed
through their effects. The real wiring runs underneath: the `main.py` app factory, middleware, `Depends`
providers, JWT auth, Pydantic validation, SQLAlchemy on a real PostgreSQL database at the latest Alembic
revision, Redis, and the downstream services the app calls (our other services, storage, AI), running locally.

Not allowed: constructing services directly, `unittest.mock`/`pytest-mock`/`monkeypatch`,
`app.dependency_overrides`, in-process `TestClient`/`ASGITransport`, a SQLite stand-in for PostgreSQL, or
asserting on internals.

## Data and externals

- **Create data through the API** (log in for tokens, create records via endpoints) or with a seed that
  runs the app's own migrations. Use unique values such as timestamps so the suite can be re-run.
- **Assert on what the API returns afterwards:** read back, list, the next call's behaviour. A read-only
  SQL query is acceptable only for something the API doesn't expose.
- **Swap only what can't run locally** (a paid third-party API, a payment gateway), and only at its
  network edge: a local stub server or the provider's sandbox. Never fake our own classes. If it isn't
  reachable, `SKIP` the case; don't fail it.

## Runner behaviour

- Print `[PASS]`, `[FAIL]` or `[SKIP]` per check, then `SUMMARY: N passed, M failed, K skipped`.
- On failure, print the **request payload**, the **expected** outcome and the **actual** outcome.
- Exit code = number of failures, so CI can gate on it.
- Configure with `--base` or env vars (`*_BASE`, admin credentials).
- Force UTF-8 stdout and turn off ANSI colours when not on a TTY (Windows-safe).

## Coverage

- Per endpoint: at least one positive case plus the key negative and authorization cases.
- Per bug ever fixed: a regression check named after it (`BUG-01 …`).
