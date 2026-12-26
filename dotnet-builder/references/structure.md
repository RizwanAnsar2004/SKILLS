# .NET Backend Structure Blueprint

Architecture spec for ASP.NET Core Web API projects. Follow these conventions exactly — for a new project scaffold the whole tree; for an existing project match whatever already exists here and extend in the same style.

Replace `dotnet_myapp_backend` / `dotnet-myapp-backend` with the actual project name everywhere. Do not pin package versions — install the latest stable compatible with the target SDK.

---

## 1. Stack

- **ASP.NET Core** Web API (`Microsoft.NET.Sdk.Web`), C# with `Nullable` + `ImplicitUsings` enabled.
- **PostgreSQL** via EF Core (`Npgsql.EntityFrameworkCore.PostgreSQL`), code-first migrations.
- **JWT bearer** auth (`Microsoft.AspNetCore.Authentication.JwtBearer`).
- **Redis** cache (`StackExchange.Redis`) — optional, degrades gracefully when down.
- Optional integrations added per-project (S3, email, AI, etc.).
- `global.json` pins the SDK with `rollForward: latestMajor`.

### `.csproj`

```xml
<Project Sdk="Microsoft.NET.Sdk.Web">
  <PropertyGroup>
    <TargetFramework>net<VERSION>.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
    <RootNamespace>dotnet_myapp_backend</RootNamespace>
  </PropertyGroup>
  <ItemGroup>
    <PackageReference Include="Microsoft.AspNetCore.Authentication.JwtBearer" />
    <PackageReference Include="Microsoft.EntityFrameworkCore.Design">
      <IncludeAssets>runtime; build; native; contentfiles; analyzers; buildtransitive</IncludeAssets>
      <PrivateAssets>all</PrivateAssets>
    </PackageReference>
    <PackageReference Include="Npgsql.EntityFrameworkCore.PostgreSQL" />
    <PackageReference Include="System.IdentityModel.Tokens.Jwt" />
    <PackageReference Include="Microsoft.IdentityModel.Tokens" />
    <!-- add integration packages as needed -->
  </ItemGroup>
  <ItemGroup>
    <Folder Include="Migrations\" />
  </ItemGroup>
</Project>
```

Let `dotnet add package <name>` resolve versions. Never hardcode a version unless a specific one is required.

---

## 2. Folder structure

```
ProjectRoot/
├── global.json                        # SDK pin, rollForward latestMajor
├── <project>.sln
├── Tests/                             # root-level integration tests (Python), no unit tests
│   ├── api_tests.py                  # integration runner against the running API (requests, SignalR client); PASS/FAIL/SKIP + summary
│   └── README.md                     # how to run + config
├── deploy/                           # deployment artifacts
│   ├── <app>.service                 # systemd unit — runs as a dedicated non-login app user
│   └── README.md                     # install steps (create user, publish, enable)
├── <project>/
│   ├── Program.cs                     # composition root: DI, auth, middleware pipeline
│   ├── appsettings.json               # dev config (conn string, JWT, integrations)
│   ├── appsettings.Staging.json       # env override (ASPNETCORE_ENVIRONMENT=Staging)
│   ├── <project>.csproj
│   ├── Properties/launchSettings.json
│   ├── Migrations/                     # EF Core generated — do not hand-edit
│   └── Src/
│       ├── Controllers/                # thin HTTP layer, route prefix v1/api/...
│       │   └── Admin/                  # admin-only controllers, role-gated
│       ├── Services/                   # business logic, one per domain concern
│       ├── Middlewares/                # exception handler, auth result handler, filter attrs
│       ├── Settings/                   # POCO options bound from config sections
│       ├── Utils/                      # AppDbContext, AuthUser, JwtHandler, Constants, Helpers
│       └── Models/
│           ├── Entities/               # EF entities (one file per table)
│           └── Api/
│               ├── Response.cs         # response envelope
│               ├── PagedResult.cs      # pagination envelope
│               ├── MessageResponse.cs  # typed body for no-entity actions
│               └── Dtos/
│                   ├── Request/        # ALL request models (body, query, form)
│                   └── Response/        # ALL response models (with FromEntity)
```

### Namespace convention

`RootNamespace` = `dotnet_myapp_backend`. Folders map to sub-namespaces (folder `Src/` is stripped):

| Folder | Namespace |
|---|---|
| `Src/Controllers/` | `dotnet_myapp_backend.Controllers` |
| `Src/Controllers/Admin/` | `dotnet_myapp_backend.Controllers.Admin` |
| `Src/Services/` | `dotnet_myapp_backend.Services` |
| `Src/Middlewares/` | `dotnet_myapp_backend.Middlewares` |
| `Src/Settings/` | `dotnet_myapp_backend.Settings` |
| `Src/Utils/` | `dotnet_myapp_backend.Utils` |
| `Src/Models/Entities/` | `dotnet_myapp_backend.Models.Entities` |
| `Src/Models/Api/` | `dotnet_myapp_backend.Models.Api` |
| `Src/Models/Api/Dtos/Request/` | `dotnet_myapp_backend.Models.Api.Dtos.Request` |
| `Src/Models/Api/Dtos/Response/` | `dotnet_myapp_backend.Models.Api.Dtos.Response` |

Use **file-scoped namespaces** (`namespace X;`) everywhere.

---

## 3. Program.cs — composition root

Order matters. Full pipeline pattern:

```csharp
var builder = WebApplication.CreateBuilder(args);

// Custom 401/403 body shaping
builder.Services.AddSingleton<IAuthorizationMiddlewareResultHandler, CustomAuthResultHandler>();

// CORS — AllowAll for dev
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", p => p.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

// EF Core / Postgres
builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

// JWT bearer
var jwtSettings = builder.Configuration.GetSection("JWTSettings");
var key = Encoding.ASCII.GetBytes(jwtSettings["securityKey"]!);
builder.Services.AddAuthentication(opt =>
{
    opt.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    opt.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
}).AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true, ValidateAudience = true, ValidateLifetime = true,
        ValidIssuer = jwtSettings["validIssuer"],
        ValidAudience = jwtSettings["validAudience"],
        IssuerSigningKey = new SymmetricSecurityKey(key)
    };
});

// DI registrations — lifetimes below
builder.Services.AddScoped<PasswordHasher<User>>();
builder.Services.AddScoped<JwtHandler>();
builder.Services.AddScoped<AuthUser>();
builder.Services.AddScoped<UserService>();          // ...one per service
builder.Services.AddSingleton<EmailService>();       // stateless / in-memory state → singleton

// Options binding
builder.Services.Configure<CacheSettings>(builder.Configuration.GetSection("Cache"));

// Options-as-singleton pattern (bind then resolve .Value as the singleton)
builder.Services.Configure<SomeIntegrationSettings>(builder.Configuration.GetSection("SomeIntegration"));
builder.Services.AddSingleton<SomeIntegrationSettings>(sp =>
    sp.GetRequiredService<IOptions<SomeIntegrationSettings>>().Value);

builder.Services.AddControllers(o => o.Filters.Add<ResponseWrapperFilter>());  // central success envelope
builder.Services.AddHttpContextAccessor();           // required by AuthUser

var app = builder.Build();
app.UseCors("AllowAll");
app.UseMiddleware<ExceptionHandlerMiddleware>();     // BEFORE auth, so thrown ApiExceptions become JSON
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();                                 // if rate limiting used
app.MapControllers();
app.MapGet("/v1/api/health", () => new { Status = "Running", Message = "Backend is up!" });
app.Run();
```

### DI lifetime rules

| Lifetime | When |
|---|---|
| `AddScoped` | Anything touching `AppDbContext` or per-request state (services, `AuthUser`, `JwtHandler`, `PasswordHasher`). Default choice. |
| `AddSingleton` | Stateless helpers, in-memory state stores, config-derived singletons, Redis multiplexer. |
| `AddHttpClient<T>` | Typed HTTP clients to external services; configure `BaseAddress`/`Timeout` from bound options. |

**Options-as-singleton**: for a config POCO to inject directly (not wrapped in `IOptions<>`), `Configure<T>` then `AddSingleton<T>(sp => sp.GetRequiredService<IOptions<T>>().Value)`.

---

## 4. Response envelope

Every endpoint responds with the `Response<T>` envelope, added centrally by `ResponseWrapperFilter` (§5). Clients parse `{ data, message, success, statusCode }`.

```csharp
// Src/Models/Api/Response.cs
namespace dotnet_myapp_backend.Models.Api;

public class Response<T>
{
    public T? Data { get; set; }
    public string? Message { get; set; }
    public bool Success { get; set; }
    public int StatusCode { get; set; }

    public static Response<T> CreateSuccess(T data, string? message = null, int statusCode = 200)
        => new() { Data = data, Message = message, Success = true, StatusCode = statusCode };
}
```

```csharp
// Src/Models/Api/PagedResult.cs
public class PagedResult<T>
{
    public required List<T> Items { get; set; }
    public required int Page { get; set; }
    public required int PageSize { get; set; }
    public required int Total { get; set; }
    public required bool HasMore { get; set; }
}
```

```csharp
// Src/Models/Api/MessageResponse.cs — typed body for actions that return no entity
// (delete, logout, restore-ack). Avoids Response<object> + anonymous new { }.
public class MessageResponse
{
    public string Message { get; set; } = string.Empty;
    public MessageResponse() { }
    public MessageResponse(string message) => Message = message;
}
```

### Pagination & sorting (shared)

Every paginated endpoint takes a query model deriving from a single common base, and sorts through one dynamic helper — no per-endpoint `OrderBy` switch.

```csharp
// Src/Models/Api/Dtos/Request/PaginationQuery.cs — base for all list query DTOs.
public class PaginationQuery
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? SortColumn { get; set; }              // entity property name (case-insensitive)
    public string? SortDirection { get; set; } = "desc"; // "asc" | "desc"
    public string? SearchTerm { get; set; }

    public int SafePage => PageNumber < 1 ? 1 : PageNumber;
    public int SafePageSize => PageSize is < 1 or > 100 ? 20 : PageSize;
    public int Skip => (SafePage - 1) * SafePageSize;
}

// Endpoint-specific filters extend it:
public class EmployeeListQueryDto : PaginationQuery
{
    public EmployeeStatus? Status { get; set; }             // null = all; else filter to this status
    public EmployeeRecordStatus? RecordStatus { get; set; } // null = all; 1 = Draft, 2 = Active, ...
    public bool IncludeInactive { get; set; }               // soft-delete visibility (separate concern)
}
```

**Status/category filters are an optional nullable enum, never boolean include-flags.** One `SomeEnum? Xxx` param where `null` = no filter (return all) and any value filters to it: `if (q.Xxx.HasValue) query = query.Where(e => e.Xxx == q.Xxx.Value)`. Never add per-state `bool IncludeDraft`/`IncludeArchived` toggles — one nullable enum covers every state and keeps list/export endpoints uniform. (A `bool IncludeInactive` for *soft-delete* visibility is a distinct concern and is fine.)

```csharp
// Src/Utils/QueryableExtensions.cs — dynamic, EF-translatable sort by property name.
public static class QueryableExtensions
{
    public static IQueryable<T> ApplySort<T>(
        this IQueryable<T> source, string? sortColumn, string? sortDirection, string defaultColumn)
    {
        var prop = Resolve<T>(sortColumn) ?? Resolve<T>(defaultColumn);
        if (prop is null) return source;

        var param = Expression.Parameter(typeof(T), "x");
        var body = Expression.Property(param, prop);
        var keySelector = Expression.Lambda(body, param);
        var desc = !string.Equals(sortDirection, "asc", StringComparison.OrdinalIgnoreCase);
        var method = desc ? "OrderByDescending" : "OrderBy";
        var call = Expression.Call(typeof(Queryable), method,
            [typeof(T), prop.PropertyType], source.Expression, Expression.Quote(keySelector));
        return source.Provider.CreateQuery<T>(call);
    }

    private static PropertyInfo? Resolve<T>(string? name)
    {
        if (string.IsNullOrWhiteSpace(name)) return null;
        var p = typeof(T).GetProperty(name,
            BindingFlags.Public | BindingFlags.Instance | BindingFlags.IgnoreCase);
        if (p is null) return null;
        var t = Nullable.GetUnderlyingType(p.PropertyType) ?? p.PropertyType;
        var sortable = t.IsPrimitive || t.IsEnum || t == typeof(string)
            || t == typeof(decimal) || t == typeof(DateTime)
            || t == typeof(DateTimeOffset) || t == typeof(Guid);
        return sortable ? p : null;
    }
}
```

Usage in a service list method: `query.ApplySort(q.SortColumn, q.SortDirection, "CreatedAt").Skip(q.Skip).Take(q.SafePageSize)`. An unknown/unsafe `SortColumn` silently falls back to the default column.

Controllers return the **bare** response model; the global `ResponseWrapperFilter` (§5) applies `Response<T>.CreateSuccess(...)` centrally. `Response<T>` is used directly only inside that filter and the error middleware — not in action bodies.
```csharp
public async Task<List<CourseDto>> GetAsync() => ...;   // filter → Response<List<CourseDto>>
public async Task<AuthResponseDto> LoginAsync(...) => ...; // filter → Response<AuthResponseDto>
```

---

## 5. Error handling

**Throw, don't return errors.** Business code throws `ApiException.Create(status, msg)`; middleware converts to the envelope.

```csharp
// Src/Middlewares/CustomExceptionHandler.cs
public class ExceptionHandlerMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try { await next(context); }
        catch (Exception ex)
        {
            var statusCode = ex is ApiException apiEx ? apiEx.StatusCode : 500;
            context.Response.StatusCode = statusCode;
            context.Response.ContentType = "application/json";
            var body = new Response<object> { StatusCode = statusCode, Message = ex.Message, Success = false };
            var opts = new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };
            await context.Response.WriteAsync(JsonSerializer.Serialize(body, opts));
        }
    }
}

public class ApiException(string message) : Exception(message)
{
    public int StatusCode { get; set; }
    public static ApiException Create(int statusCode, string message)
        => new(message) { StatusCode = statusCode };
}
```

Throw anywhere in services/controllers:
```csharp
if (course == null) throw ApiException.Create(404, "Course not found.");
throw ApiException.Create(401, "Invalid email or password.");
```

**Auth failures** (401/403 from the auth pipeline, not thrown) get shaped by `CustomAuthResultHandler : IAuthorizationMiddlewareResultHandler` — checks `authorizeResult.Forbidden` / `.Challenged` and writes the same `Response<object>` envelope (camelCase). Same JSON shape as thrown errors, so the client has one parser.

### Success wrapping — `ResponseWrapperFilter` (central envelope)

Controllers return bare response models; a single global MVC result filter wraps every successful JSON result in `Response<T>`. Actions never call `Response<...>.CreateSuccess(...)` — the envelope lives in exactly two places: this filter (success) and `ExceptionHandlerMiddleware` (errors).

```csharp
// Src/Middlewares/ResponseWrapperFilter.cs
public class ResponseWrapperFilter : IAsyncResultFilter
{
    public async Task OnResultExecutionAsync(ResultExecutingContext context, ResultExecutionDelegate next)
    {
        if (context.Result is ObjectResult obj
            && obj.Value is not null
            && obj.Value is not ProblemDetails            // let validation/errors pass through
            && !IsAlreadyWrapped(obj.Value.GetType()))
        {
            var statusCode = obj.StatusCode ?? StatusCodes.Status200OK;
            context.Result = new ObjectResult(Response<object>.CreateSuccess(obj.Value, null, statusCode))
            { StatusCode = statusCode };
        }
        // FileResult / EmptyResult / redirects pass straight through.
        await next();   // ResultExecutionDelegate takes no arguments
    }

    private static bool IsAlreadyWrapped(Type t)
        => t.IsGenericType && t.GetGenericTypeDefinition() == typeof(Response<>);
}
```

Register globally in `Program.cs`: `builder.Services.AddControllers(o => o.Filters.Add<ResponseWrapperFilter>())`. Because actions now return the bare DTO, the wrapper produces `{ data, message, success, statusCode }` for every endpoint uniformly. Non-JSON results (file downloads) are `FileResult`, not `ObjectResult`, so they pass through unwrapped.

---

## 6. Controllers

Thin. Constructor-inject services (primary constructor syntax). No business logic — delegate to services. Convention: private services named `_service`.

```csharp
[ApiController]
[Authorize]
[Route("v1/api/courses")]
public class CourseController(
    DomainService _domainService,
    AuthUser _authUser,
    CacheService _cache) : ControllerBase
{
    [HttpGet]
    public async Task<List<CourseDto>> GetCoursesAsync()
    {
        var domainId = _authUser.GetDomainId();
        var data = await _domainService.GetCoursesByDomainAsync(domainId);
        return data.Select(CourseDto.FromEntity).ToList();   // ResponseWrapperFilter adds the envelope
    }

    [HttpGet("chapters")]   // id via query, NOT route: GET v1/api/courses/chapters?courseId=5
    public async Task<List<ChapterDto>> GetChaptersAsync([FromQuery] int courseId) { /* ... */ }
}
```

Rules:
- **Return the concrete response model directly — never `IActionResult`/`ActionResult`/`dynamic`/`object`, and never hand-wrap in `Response<T>`.** The action's return type is the bare DTO it produces (`Task<CourseDto>`, `Task<PagedResult<CourseDto>>`, `Task<MessageResponse>`, ...). A single global **`ResponseWrapperFilter`** wraps every returned value in the `Response<T>` envelope centrally (see §5) — so actions never write `Response<...>.CreateSuccess(...)` themselves. Async, method names end `Async`.
  - **Only exception:** endpoints that return a non-JSON payload (file download/stream) return `Task<IActionResult>` with `File(...)`; the wrapper passes framework results (files, redirects, `ProblemDetails`) through untouched.
  - Success is HTTP 200. Errors are thrown as `ApiException` and shaped to the envelope by `ExceptionHandlerMiddleware`, so actions never return error shapes themselves.
- Route prefix `v1/api/<resource>`. **No path parameters — never put an id (or anything else) in the route template.** Routes are literal resource names only. Distinguish GET-one from GET-many with a literal sub-path (e.g. `[HttpGet]` = list, `[HttpGet("detail")]` = one). Update/Delete sit on the collection path keyed by a query id (`PUT v1/api/employees?id=5`).
- `[Authorize]` at class level; `[AllowAnonymous]` per-method for public endpoints (or omit `[Authorize]` on public controllers like auth).
- **Model every input and output.** Bodies bind to `[FromBody] XxxDto`; multipart uploads to `[FromForm] XxxForm`. Query filters (search, paging, flags) bind to a single `[FromQuery] XxxQueryDto`. **Resource identifiers bind as `[FromQuery] int id`** (the one allowed bare query scalar — ids are never in the route). **Never `Response<object>` with an anonymous `new { }`** — for actions with nothing else to return (delete, logout, restore-ack) return `MessageResponse`.
- Map entities → DTOs at the boundary. Never return entities.

```csharp
[HttpGet]                                                  // GET v1/api/employees  (list)
public async Task<PagedResult<EmployeeListItemDto>> ListAsync([FromQuery] EmployeeListQueryDto query)
    => await _employees.ListAsync(query);

[HttpGet("detail")]                                        // GET v1/api/employees/detail?id=5
public async Task<EmployeeDto> GetAsync([FromQuery] int id)
    => EmployeeDto.FromEntity(await _employees.GetAsync(id));

[HttpPost("documents")]                                    // POST v1/api/employees/documents?employeeId=5
public async Task<EmployeeDocumentDto> UploadAsync([FromQuery] int employeeId, [FromForm] UploadDocumentForm form)
    => EmployeeDocumentDto.FromEntity(await _documents.UploadAsync(employeeId, form.File, form.DocumentType));
// S3/object-storage keys are FLAT — never contain `/`. A slash creates a subdirectory.
// Build a single flat token and strip any path separators from user-supplied names:
//   var key = $"employee-docs-{Guid.NewGuid():N}-{Path.GetFileName(file.FileName).Replace('/', '-').Replace('\\', '-')}";

[HttpDelete]                                               // DELETE v1/api/employees?id=5
public async Task<MessageResponse> DeleteAsync([FromQuery] int id)
{
    await _employees.SoftDeleteAsync(id);
    return new MessageResponse("Deleted.");
}

// Exception: binary download stays a file/redirect result — the wrapper passes it through untouched.
[HttpGet("download")]                                      // GET v1/api/employees/download?documentId=5
public async Task<IActionResult> DownloadAsync([FromQuery] int documentId) => File(bytes, contentType, fileName);
```

### Admin controllers

Live in `Src/Controllers/Admin/`, namespace `...Controllers.Admin`, role-gated:

```csharp
[ApiController]
[Authorize(Roles = UserRolesString.AdminRoles)]   // "SuperAdmin,Admin"
[Route("v1/api/admin/courses")]
public class AdminCoursesController(CourseService _courses) : ControllerBase
{
    [HttpGet]
    public async Task<PagedResult<CourseDto>> ListAsync([FromQuery] CourseListQueryDto query)
        => await _courses.ListAsync(query);   // service does search + ApplySort + paginate
}
```

Admin-list convention: the query DTO derives from `PaginationQuery`; the **service** does `AsNoTracking()`, `EF.Functions.ILike` search on `SearchTerm`, `ApplySort(query.SortColumn, query.SortDirection, "CreatedAt")`, then `.Skip(query.Skip).Take(query.SafePageSize)` → `PagedResult<T>`. The controller stays a one-liner returning the bare `PagedResult<T>`.

---

## 7. Services

One class per domain concern (`UserService`, `CourseService`, ...). Primary constructor injects `AppDbContext` and other services. Business logic + data access live here. Throw `ApiException` for domain errors.

```csharp
public class DomainService(AppDbContext db)
{
    public async Task<List<Course>> GetCoursesByDomainAsync(int domainId)
        => await db.Courses.Where(c => c.Domains.Any(d => d.Id == domainId)).ToListAsync();

    public async Task<List<Chapter>> GetChaptersByCourseAsync(int courseId, int domainId)
    {
        var course = await db.Courses.Include(c => c.Chapters)
            .FirstOrDefaultAsync(c => c.Id == courseId && c.Domains.Any(d => d.Id == domainId));
        if (course == null) throw ApiException.Create(404, "Course not found.");
        return course.Chapters.OrderBy(ch => ch.No).ToList();
    }
}
```

Rules:
- Methods async, `...Async` suffix.
- `Include`/`ThenInclude` for eager loading; `AsNoTracking()` for read-only queries.
- `SaveChangesAsync()` after writes. Do **not** set `CreatedAt/CreatedBy/UpdatedAt/UpdatedBy` by hand — `AppDbContext` stamps auditable entities automatically (§9).
- Upsert pattern: `FirstOrDefaultAsync` → if null `AddAsync(new ...)` else mutate → `SaveChangesAsync`.
- Register in `Program.cs` (`AddScoped` default).

---

## 8. Entities

`Src/Models/Entities/`, one file per table. Plain POCOs. **Put table name and indexes as data annotations on the entity class itself** (`[Table]`, `[Index]`) — not in `AppDbContext`.

```csharp
[Table("courses")]
[Index(nameof(TenantId), nameof(Code), IsUnique = true)]
public class Course
{
    public int Id { get; set; }                         // PK by convention
    public int TenantId { get; set; }
    [MaxLength(255)] public required string Name { get; set; }
    [MaxLength(50)]  public required string Code { get; set; }
    [MaxLength(2000)] public string? Description { get; set; }   // nullable = optional column
    public ICollection<Domain> Domains { get; set; } = [];       // many-to-many nav
    public DateTime CreatedAt { get; set; }              // stamped in code (IAuditableEntity), NOT a DB default
    public DateTime? UpdatedAt { get; set; }
    public ICollection<Chapter> Chapters { get; set; } = [];     // one-to-many nav
}
```

Rules:
- `int Id` primary key.
- **`[Table("name")]`** on the class to set the DB table name (annotation, not fluent config).
- **`[Index(nameof(A), nameof(B), IsUnique = true)]`** on the class for indexes / unique constraints (composite or single). Multiple `[Index]` attributes allowed. Filtered/partial indexes that annotations can't express stay in `OnModelCreating`.
- `required` for non-null required columns; `?` nullable for optional.
- `[MaxLength(n)]` on strings to size the DB column.
- Enum properties typed as the enum — **persisted as `int` (EF default); no converter, never as string.**
- Relationships/foreign keys via `[ForeignKey(nameof(...))]` on the FK or nav property; cascade delete on a required (non-nullable) FK is EF's default — no config needed.
- Nav collections init `= []`; nav refs nullable.
- **All schema config is annotations on the entity — nothing in `OnModelCreating`.** `CreatedAt` carries no DB default; it is stamped in code (`IAuditableEntity`, §9).

---

## 9. AppDbContext

`Src/Utils/AppDbContext.cs`. Expose a `DbSet` per entity. **All schema config — table names, indexes, enums, `MaxLength`, foreign keys, cascade — lives as data annotations on the entity classes, not here.** Enums are int-based by default (no converter). Cascade delete on a required FK is EF's default. `CreatedAt` is stamped in `SaveChanges` (`IAuditableEntity`), so there is no DB default to configure. `OnModelCreating` therefore stays **empty** except for the handful of things annotations genuinely cannot express: filtered/partial indexes, explicit many-to-many join tables, and `HasData` seeds.

```csharp
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Course> Courses => Set<Course>();
    // ...one per entity

    // Override only when something can't be expressed as an annotation. If nothing needs it,
    // omit OnModelCreating entirely.
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Filtered index (annotations can't express the WHERE clause):
        modelBuilder.Entity<User>()
            .HasIndex(u => u.GoogleId).IsUnique().HasFilter("\"GoogleId\" IS NOT NULL");

        // Explicit many-to-many join table:
        modelBuilder.Entity<Course>()
            .HasMany(c => c.Domains).WithMany(d => d.Courses)
            .UsingEntity<Dictionary<string, object>>("CourseDomains",
                j => j.HasOne<Domain>().WithMany().HasForeignKey("DomainId").OnDelete(DeleteBehavior.Cascade),
                j => j.HasOne<Course>().WithMany().HasForeignKey("CourseId").OnDelete(DeleteBehavior.Cascade),
                j => j.HasKey("CourseId", "DomainId"));

        // Seed data via HasData(...) — changing seeds requires a new migration.
    }
}
```

Conventions:
- **Enums**: int-based (EF default). **No `HasConversion<string>()`, ever** — never store enums as strings.
- **Timestamps**: distinguish *system instants* from *business dates*.
  - **System instants** (`IAuditableEntity` `CreatedAt`/`UpdatedAt`, `DeletedAt`, server-stamped "happened-at" fields): stamped in code with `DateTime.UtcNow` (never `DateTime.Now`), no `HasDefaultValueSql`, stored/compared in **UTC** (`timestamptz`, the Npgsql default for `DateTime`).
  - **User-supplied business/calendar dates** (DOB, joining/invoice date, etc.): **not UTC** — map with `[Column(TypeName = "timestamp without time zone")]` and store the wall-clock value **exactly as entered**. Do **not** call `.ToUniversalTime()` on them; Npgsql rejects a UTC-kind `DateTime` for that column type, so strip the kind to `Unspecified` when binding (`DateTime.SpecifyKind(value, DateTimeKind.Unspecified)`). Rule of thumb: *server decides the value → UTC `timestamptz`; user types the value → `timestamp without time zone` as-is.*
- **Relationships / delete behavior**: `[ForeignKey]` on the entity; cascade on a required FK is the default. Optional FK that should null on parent delete → make the FK nullable (EF defaults to `SetNull`); only reach for Fluent config if you need to override the default.
- **Indexes / table name / MaxLength**: `[Index]`/`[Table]`/`[MaxLength]` annotations on the entity. Only filtered/partial indexes (`.HasFilter(...)`) that annotations can't express go in `OnModelCreating` via `HasIndex`.
- Seed data via `HasData` in `OnModelCreating` — **any seed change needs a new migration**.

### Audit columns — `IAuditableEntity` (auto-stamped from JWT)

Domain entities carry `CreatedAt`, `CreatedBy`, `UpdatedAt`, `UpdatedBy` via an interface; the `DbContext` stamps them automatically from the current user's JWT — services/controllers never set them by hand, and there are no ad-hoc `CreatedByUserId`/`UploadedByUserId` fields.

```csharp
// Src/Utils/IAuditableEntity.cs
public interface IAuditableEntity
{
    DateTime CreatedAt { get; set; }
    int? CreatedBy { get; set; }
    DateTime? UpdatedAt { get; set; }
    int? UpdatedBy { get; set; }
}
```

Inject `IHttpContextAccessor` into `AppDbContext` and override `SaveChanges`/`SaveChangesAsync`:

```csharp
public class AppDbContext(DbContextOptions<AppDbContext> options, IHttpContextAccessor? http = null)
    : DbContext(options)
{
    public override Task<int> SaveChangesAsync(CancellationToken ct = default)
    { StampAuditFields(); return base.SaveChangesAsync(ct); }
    public override int SaveChanges() { StampAuditFields(); return base.SaveChanges(); }

    private void StampAuditFields()
    {
        var userId = CurrentUserId();
        var now = DateTime.UtcNow;
        foreach (var e in ChangeTracker.Entries<IAuditableEntity>())
        {
            if (e.State == EntityState.Added)    { e.Entity.CreatedAt = now; e.Entity.CreatedBy = userId; }
            else if (e.State == EntityState.Modified) { e.Entity.UpdatedAt = now; e.Entity.UpdatedBy = userId; }
        }
    }
    private int? CurrentUserId()
    {
        var claim = http?.HttpContext?.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(claim, out var id) ? id : null;
    }
}
```

`IHttpContextAccessor` is nullable so seeding/design-time (no request) resolves a null user. Append-only log tables (e.g. `AuditLog`) that already record their own actor need not implement the interface.

---

## 10. DTOs

Split by intent into two subfolders — **all** request models under `Src/Models/Api/Dtos/Request/` (namespace `...Dtos.Request`) and **all** response models under `Src/Models/Api/Dtos/Response/` (namespace `...Dtos.Response`). Within each, group by domain (`EmployeeRequestDtos.cs`, `EmployeeResponseDtos.cs`, ...). Request models cover bodies, query strings, and form uploads; response models carry a static `FromEntity` mapper. A type that a controller both accepts and returns still belongs to whichever role it plays at that boundary — never share one class as both.

```csharp
// Request DTO — required props, [Required]/data-annotation validation
public class CreateCourseDto
{
    public required string CourseName { get; set; }
    public required string Code { get; set; }
    public required List<int> DomainIds { get; set; } = new();
}

// Response DTO — static FromEntity mapper, nested DTOs composed
public class CourseDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }

    public static CourseDto FromEntity(Course course) => new()
    {
        Id = course.Id, Name = course.Name, Description = course.Description
    };
}
```

Rules:
- Request DTOs: `required` props, `[Required]`/`[MaxLength]` annotations, sensible defaults.
- Response DTOs: `static FromEntity(entity)` returning `new()`; overloads may take resolvers/TTL for computed fields.
- Compose nested DTOs via their own `FromEntity`, null-guarded.
- Map list: `entities.Select(Dto.FromEntity).ToList()`.

---

## 11. Auth

### JwtHandler (`Src/Utils/`)
Generates tokens. Standard claims: `NameIdentifier` (user id), `Name`, `Email`, `Role`. Add custom claims only when the domain needs them.

```csharp
public string GenerateToken(User user)
{
    var claims = new List<Claim>
    {
        new(ClaimTypes.NameIdentifier, user.Id.ToString()),
        new(ClaimTypes.Name, user.FullName),
        new(ClaimTypes.Email, user.Email),
        new(ClaimTypes.Role, user.Role.ToString())
    };
    // Add project-specific custom claims here if needed (e.g. tenant/org id).
    // build SecurityTokenDescriptor with Issuer/Audience/Expires/HmacSha256, write token
}
```

### AuthUser (`Src/Utils/`, scoped)
Reads the current user from `IHttpContextAccessor`. Central place to pull `userId`, load the `User`, or read custom claims. Throws `ApiException(401/403)` on missing.

```csharp
public class AuthUser(IHttpContextAccessor _http, UserService _userService)
{
    public int? GetUserId()
    {
        var id = _http.HttpContext?.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return id != null ? int.Parse(id) : null;
    }
    public async Task<User> GetUserAsync()
    {
        var id = GetUserId() ?? throw ApiException.Create(401, "Unauthorized");
        return await _userService.GetByIdAsync(id) ?? throw ApiException.Create(401, "User not found!");
    }
}
```

Password hashing: inject `PasswordHasher<User>`, use `HashPassword` / `VerifyHashedPassword`.

### Custom authorization filters (`Src/Middlewares/`)
For entitlement/feature gates beyond roles, implement `IAsyncAuthorizationFilter` as an attribute. Resolve services from `context.HttpContext.RequestServices`, set `context.Result` to a `Response<object>` `ObjectResult` on failure.

```csharp
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public class RequiresProAttribute : Attribute, IAsyncAuthorizationFilter
{
    public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        var auth = context.HttpContext.RequestServices.GetRequiredService<AuthUser>();
        var user = await auth.GetUserAsync();
        // check entitlement; on fail:
        context.Result = new ObjectResult(new Response<object>
        { Success = false, StatusCode = 402, Message = "Subscription required" }) { StatusCode = 402 };
    }
}
```

---

## 12. Constants & enums

`Src/Utils/Constants.cs` — central enums + string-constant helpers.

```csharp
public enum UserRoles { SuperAdmin = 0, Admin = 1, User = 2 }

public static class UserRolesString                       // for [Authorize(Roles = ...)]
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Admin = "Admin";
    public const string User = "User";
    public const string AdminRoles = SuperAdmin + "," + Admin;
}

// Custom JWT claim keys, only if the project uses any (example — not required):
// public static class JwtClaims { public const string TenantId = "tenant_id"; }

public enum UserStatus { Active = 0, Inactive = 1, Suspended = 2 }
```

Enums persist as their **`int` value** (never as strings, no `HasConversion<string>()`). Keep role auth strings in a `...String` static class so `[Authorize(Roles = ...)]` and the enum stay in sync.

---

## 13. Settings POCOs

`Src/Settings/`, one per config section. Plain POCOs with sensible defaults, bound in `Program.cs` via `Configure<T>(config.GetSection("X"))`.

```csharp
public class CacheSettings
{
    public string ConnectionString { get; set; } = "localhost:6379";
    public string StartKey { get; set; } = "app-dev";
    public int DefaultTtlMinutes { get; set; } = 60;
    public bool Enabled { get; set; } = true;
}
```

Consume via `IOptions<CacheSettings>` (or the options-as-singleton pattern for direct injection).

---

## 14. Caching (optional)

`CacheService` (scoped) wraps Redis with graceful degradation: if Redis is down/disabled, falls through to the loader. Content-version namespacing lets you invalidate everything by bumping one key.

```csharp
var data = await _cache.GetOrSetAsync(
    $"courses:domain:{domainId}",
    async () => (await _domainService.GetCoursesByDomainAsync(domainId))
                 .Select(CourseDto.FromEntity).ToList(),
    TimeSpan.FromHours(6));
```

Pattern: `GetOrSetAsync(keyTail, loader, ttl?)`; `BumpContentVersionAsync()` to invalidate a whole namespace; `GetRawAsync`/`SetRawAsync`/`RemoveRawAsync` for version-independent keys. Every Redis call is try/caught and logs a warning, never throws.

---

## 15. Config (`appsettings.json`)

```json
{
  "ConnectionStrings": { "DefaultConnection": "Host=...;Database=...;Username=...;Password=..." },
  "JWTSettings": {
    "securityKey": "<long-random-secret>",
    "validIssuer": "app-api",
    "validAudience": "app-client",
    "ExpiresInMinutes": "43200"
  },
  "Cache": { "Enabled": true, "ConnectionString": "localhost:6379", "StartKey": "app-dev", "DefaultTtlMinutes": 60 }
}
```

`appsettings.Staging.json` overrides per-env (`ASPNETCORE_ENVIRONMENT=Staging`). Never commit real prod secrets — prefer user-secrets / env vars.

---

## 16. Commands (from project dir)

```bash
dotnet run                              # ASPNETCORE_ENVIRONMENT=Staging to use Staging config
dotnet build
dotnet ef migrations add <Name>         # after entity/DbContext/seed changes
dotnet ef database update
# health: GET /v1/api/health
```

---

## 17. Request lifecycle (end to end)

1. Request hits `v1/api/...` → CORS → `ExceptionHandlerMiddleware` → `UseAuthentication` (JWT validated) → `UseAuthorization` (`[Authorize]` / roles / filter attrs).
2. Controller action runs, injects services, reads current user via `AuthUser`.
3. Service does business logic + EF Core data access; throws `ApiException` on domain errors.
4. Controller maps entity → DTO (`FromEntity`) and returns the **bare** DTO (concrete `Task<TDto>`); `ResponseWrapperFilter` wraps it in `Response<T>.CreateSuccess(...)`.
5. Any thrown `ApiException` → middleware → `{ data:null, message, success:false, statusCode }` JSON.
6. Auth-pipeline 401/403 → `CustomAuthResultHandler` → same envelope shape.

**Client contract:** every response is `{ data, message, success, statusCode }` in camelCase. Build clients to branch on `success`.

---

## Checklist to scaffold a new project

- [ ] `global.json` + `.csproj` (Nullable, ImplicitUsings, packages — versions unpinned)
- [ ] `Src/` tree with the 6 subfolders + `Models/{Entities,Api,Api/Dtos}`
- [ ] `Response.cs` + `PagedResult.cs` + `MessageResponse.cs` + `PaginationQuery` + `ApplySort`
- [ ] `ExceptionHandlerMiddleware` + `ApiException` + `ResponseWrapperFilter` + `CustomAuthResultHandler`
- [ ] `AppDbContext` with DbSets + audit stamping; `OnModelCreating` only for filtered indexes, explicit join tables and seeds
- [ ] `JwtHandler` + `AuthUser` + `Constants` (roles, claims, enums)
- [ ] Settings POCOs bound in `Program.cs`
- [ ] `Program.cs` pipeline in the exact order above
- [ ] Entities → Services → DTOs → Controllers per domain
- [ ] First migration: `dotnet ef migrations add Init`
- [ ] Root `Tests/` folder: `Tests/api_tests.py` (Python integration runner against the running API with its real database and dependent services; no unit tests, no mocks of our own classes — PASS/FAIL/SKIP + summary, prints payload/expected/actual on failure, exit code = failures) + `Tests/README.md`
- [ ] Root `deploy/` folder: `deploy/<app>.service` (systemd unit running as a dedicated non-login app user, loopback bind, secrets via `Environment=`/`EnvironmentFile=`) + `deploy/README.md`
