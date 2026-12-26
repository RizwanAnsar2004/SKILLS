---
name: dotnet-builder
description: >-
  Scaffold and modify ASP.NET Core (.NET) Web API backends in one fixed layered structure: thin
  controllers, services, EF Core + PostgreSQL, JWT auth, one response envelope, thrown ApiException
  errors, request/response DTOs. Use for ANY .NET backend task: a new API project, adding or changing
  an endpoint, controller, service, entity, DTO, migration, middleware or auth, or fixing and
  refactoring existing C# Web API code. Triggers on .NET, dotnet, ASP.NET Core, C# Web API, EF Core.
---

# dotnet-builder

Every ASP.NET Core Web API project gets the same layout, conventions and code patterns.

| Read | When |
|---|---|
| `references/structure.md` | **Before writing any code.** Folder tree, `Program.cs` order and copy-ready code for every layer |
| `references/testing.md` | Adding or changing an endpoint, hub or job, or creating `Tests/` |
| `references/deploy.md` | Creating or changing `deploy/` |

## Golden rules

- **In an existing project, match what is there.** Mirror its naming, namespaces and patterns, even
  where they differ from the blueprint, and extend in the same style.
- **Never hardcode package versions.** Use `dotnet add package <name>` and let it resolve.
- **Never edit an old migration.** Every schema or seed change gets a new one.
- **Object-storage keys are flat and never contain `/`.** Build one token such as
  `"{prefix}-{guid}-{filename}"` and strip path separators from user-supplied names.

## Workflow

**New project:** work through the checklist at the end of `references/structure.md`, then add `Tests/`
and `deploy/`.

**New endpoint, feature or entity:** go in layer order.
1. Entity in `Src/Models/Entities/`, annotated, with a `DbSet` in `AppDbContext`
2. Migration
3. Service in `Src/Services/`, registered in `Program.cs`
4. DTOs in `Src/Models/Api/Dtos/{Request,Response}/`
5. Thin controller in `Src/Controllers/`
6. Integration case in `Tests/api_tests.py`

**Fix or refactor:** keep the change in the layer that owns the problem.

| Problem | Layer |
|---|---|
| HTTP, routing, binding | controller |
| Business logic, data access | service |
| Errors, auth, gates | middleware |
| Schema | entity + `AppDbContext` + new migration |

## Conventions (non-negotiable)

### Code style
- **No comments in code you write**: no `//` notes, block comments or XML docs. Use clear names and
  small methods, and group members with `#region … #endregion`. Leave existing comments alone unless
  asked. (Comments in the blueprint's samples explain the pattern; don't copy them.)
- File-scoped namespaces, primary-constructor injection, async everywhere with the `...Async` suffix.

### Endpoints
- Controllers are thin; all logic lives in services.
- Route prefix is `v1/api/<resource>`. Admin controllers live in `Controllers/Admin/` behind
  `[Authorize(Roles = ...)]`.
- **No path parameters, ever.** Routes are literal names and an id binds as `[FromQuery] int id`, the
  only bare query scalar allowed. `[HttpGet]` lists, `[HttpGet("detail")]` gets one, and update and
  delete use the collection path (`PUT v1/api/employees?id=5`).
- **Model every other input:** `[FromBody] XxxDto`, `[FromQuery] XxxQueryDto`, `[FromForm] XxxForm`.
- **Return the bare response model** (`Task<EmployeeDto>`, `Task<PagedResult<EmployeeDto>>`). The
  global `ResponseWrapperFilter` adds the `Response<T>` envelope, so actions never build it. Never
  return `IActionResult`, `ActionResult`, `dynamic`, `object` or an anonymous object. The only
  exception is a binary file download.
- Use `MessageResponse` when there is no entity to return (delete, logout).
- **Errors are thrown:** `throw ApiException.Create(status, msg)`. Never return an ad-hoc error shape.
- Give every action a one-line `[EndpointSummary("…")]` (`.WithSummary("…")` on minimal APIs) so it
  shows in Swagger. The attribute is in `Microsoft.AspNetCore.Http`, and Swashbuckle 7.2+/OpenAPI reads it
  automatically. Never use `///` comments for this.

### DTOs, lists and filters
- Request and response models live in separate folders. Never use one class for both roles.
- Map with a static `FromEntity` on the response DTO. **Never return an entity.**
- List queries derive from `PaginationQuery` and sort through the shared `ApplySort(...)`. No
  per-endpoint `OrderBy` switch.
- **Filter by status or type with one nullable enum** (`SomeEnum? Status`), where `null` means all.
  Never add per-state flags such as `bool IncludeDrafts`.

### Entities and data
- **Configure entities with data annotations on the class.** `OnModelCreating` is only for what
  annotations can't express: filtered indexes, explicit many-to-many join tables, `HasData` seeds.
- **Store every enum as `int`.** Never use `HasConversion<string>()`.
- **Audit columns are automatic.** Domain entities implement `IAuditableEntity` and
  `AppDbContext.SaveChanges` stamps them from the JWT. Never set them by hand, give them a database
  default, or add fields like `CreatedByUserId`.
- **Dates depend on who decides the value:**
  - *The server* (audit columns, `DeletedAt`, "when it happened"): `DateTime.UtcNow`, stored as
    `timestamptz`. Never `DateTime.Now`.
  - *The user* (date of birth, joining date, invoice date): keep it exactly as entered, in a column
    marked `[Column(TypeName = "timestamp without time zone")]`. Npgsql rejects a UTC-kind value
    there, so bind with `DateTime.SpecifyKind(value, DateTimeKind.Unspecified)`. Never call
    `.ToUniversalTime()`.

## Tests: integration only, never unit tests

Every project has a root `Tests/` folder with a Python runner that drives the **running** API against a
real PostgreSQL database and the real local services it calls. Never write tests that construct our
classes directly, mock their collaborators or use the EF in-memory provider, **even if the project
already has a unit-test project**: leave those tests alone and add new coverage to the runner.

Add or update the case in the same change as the endpoint, hub or job. Every fixed bug gets a named
regression check. Details: `references/testing.md`.

## Deploy

Every project has a root `deploy/` folder with a systemd unit and a README; create it if missing. The
app runs as a dedicated non-login user, never root, and real secrets never go in `appsettings.json`.
Details: `references/deploy.md`.

## Verify before you say done

1. `dotnet build` is clean.
2. If entities, `AppDbContext` or seeds changed: `dotnet ef migrations add <Name>`, review it, then
   `dotnet ef database update`.
3. New services are registered, and new controllers have the right prefix and namespace.
4. `python Tests/api_tests.py` passes against a locally running instance.
