---
name: python-builder
description: >-
  Scaffold and modify FastAPI (Python) Web API backends in one fixed layered structure: thin routers,
  services, async SQLAlchemy + PostgreSQL, Alembic, JWT auth, one response envelope, raised
  ApiException errors, Pydantic DTOs. Use for ANY FastAPI backend task: a new API project, adding or
  changing an endpoint, router, service, entity, schema, migration, middleware or auth, or fixing and
  refactoring existing code. Triggers on FastAPI, Python Web API, Python backend, SQLAlchemy, Alembic.
---

# python-builder

Every FastAPI project gets the same layout, conventions and code patterns. This is the Python sibling
of `dotnet-builder`: the same architecture and the same JSON contract, in idiomatic Python.

| Read | When |
|---|---|
| `references/structure.md` | **Before writing any code.** Folder tree, `main.py` order and copy-ready code for every layer |
| `references/testing.md` | Adding or changing an endpoint or job, or creating `Tests/` |
| `references/deploy.md` | Creating or changing `deploy/` |

## Golden rules

- **In an existing project, match what is there.** Mirror its naming, imports and patterns, even where
  they differ from the blueprint, and extend in the same style.
- **Don't pin dependency versions** unless a specific one is required. Use `uv add <name>` (or
  `pip install` and record it); an unpinned or `>=` spec is fine.
- **Never edit an applied migration.** Every schema or seed change gets a new one.
- **Object-storage keys are flat and never contain `/`.** Build one token such as
  `f"{prefix}-{uuid4().hex}-{filename}"` and strip path separators from user-supplied names.

## Workflow

**New project:** work through the checklist at the end of `references/structure.md`, then add `Tests/`
and `deploy/`.

**New endpoint, feature or entity:** go in layer order.
1. Entity in `src/models/entities/`, imported in that package's `__init__.py` so Alembic sees it
2. Alembic migration
3. Service in `src/services/`, with its `Depends` provider
4. DTOs in `src/models/api/dtos/{request,response}/`
5. Thin router in `src/controllers/`, added with `include_router`
6. Integration case in `Tests/api_tests.py`

**Fix or refactor:** keep the change in the layer that owns the problem.

| Problem | Layer |
|---|---|
| HTTP, routing, binding | router |
| Business logic, data access | service |
| Errors, auth, gates | middleware or dependency |
| Schema | entity + new Alembic migration |

## Conventions (non-negotiable)

### Code style
- **No explanatory comments or docstrings in code you write.** Use clear names and small functions.
  Do group long modules under short banner headers (`# --- endpoints ---`). Leave existing comments
  alone unless asked. (Comments in the blueprint's samples explain the pattern; don't copy them.)
- Async everywhere: `async def` endpoints and services, `AsyncSession`, `await` on every database call.
  No `_async` suffix.

### Endpoints
- Routers are thin; all logic lives in services. Both get their dependencies through `Depends`.
- Route prefix is `v1/api/<resource>`. Admin routers live in `controllers/admin/` behind
  `Depends(require_roles(...))`.
- **No path parameters, ever.** Routes are literal names and an id binds as a bare `id: int` query
  parameter, the only bare query scalar allowed. `@router.get("")` lists, `@router.get("/detail")` gets
  one, and update and delete use the collection path (`PUT /v1/api/employees?id=5`).
- **Model every other input:** bodies as `XxxDto`, query strings as `XxxQueryDto` via `Depends()`,
  multipart as `Form(...)`/`UploadFile` grouped in a form dependency.
- **Declare a concrete `response_model=` and return the bare DTO.** `ResponseWrapperMiddleware` adds the
  `Response[T]` envelope, so endpoints never build it. Never return `dict`, `Any` or an untyped result.
  The only exception is a binary download (`StreamingResponse`/`FileResponse`).
- Use `MessageResponse` when there is no entity to return (delete, logout).
- **Errors are raised:** `raise ApiException.create(status, msg)`. Never return an ad-hoc error shape.
- Give every route a one-line `summary="…"` in its decorator, not a docstring.

### DTOs, lists and filters
- Request and response models live in separate packages. Never use one class for both roles.
- Map with a `@classmethod from_entity` on the response DTO. **Never return an ORM entity.**
- List queries derive from `PaginationQuery` and sort through the shared `apply_sort(...)`. No
  per-endpoint `order_by` switch.
- **Filter by status or type with one optional enum** (`status: SomeEnum | None = None`), where `None`
  means all. Never add per-state flags such as `include_drafts`.

### Entities and data
- **Configure entities on the class** with `Mapped[...]`/`mapped_column(...)`, `__tablename__` and
  `__table_args__`. Let Alembic autogenerate from it; don't scatter config into migrations by hand.
- **Store every enum as `int`** (an `IntEnum` in an `Integer` column). Never as a string.
- **Audit columns are automatic.** Domain entities inherit `AuditableEntity` and a `before_flush` event
  stamps them from the JWT. Never set them by hand, use `server_default=now()`, or add fields like
  `created_by_user_id`.
- **Dates depend on who decides the value:**
  - *The server* (audit columns, `deleted_at`, "when it happened"): `datetime.now(timezone.utc)` in a
    `TIMESTAMP(timezone=True)` column. Never a bare `datetime.now()`.
  - *The user* (date of birth, joining date, invoice date): a naive value exactly as entered, in a
    `TIMESTAMP(timezone=False)` or `Date` column. Never convert it to UTC.

## Tests: integration only, never unit tests

Every project has a root `Tests/` folder with a Python runner that drives the **running** API against a
real PostgreSQL database and the real local services it calls. Never write tests that construct our
classes directly, mock their collaborators, override dependencies or swap in SQLite, **even if the project
already has a pytest unit suite**: leave those tests alone and add new coverage to the runner.

Add or update the case in the same change as the endpoint or job. Every fixed bug gets a named regression
check. Details: `references/testing.md`.

## Deploy

Every project has a root `deploy/` folder with a systemd unit and a README; create it if missing. The
app runs as a dedicated non-login user, never root, and real secrets are never committed. Details:
`references/deploy.md`.

## Verify before you say done

1. `uvicorn src.main:app` starts without import or config errors, and `GET /v1/api/health` returns 200.
2. If entities changed: `alembic revision --autogenerate -m "<name>"`, review it, then
   `alembic upgrade head`.
3. New services have a `Depends` provider and new routers are included under the right prefix.
4. `python Tests/api_tests.py` passes against a locally running instance.
