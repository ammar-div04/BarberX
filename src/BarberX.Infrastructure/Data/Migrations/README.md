# EF Core Migrations

Create the first migration once (from the solution folder), or run `add-migration.bat`:

```
dotnet tool update --global dotnet-ef
dotnet ef migrations add InitialCreate --project src/BarberX.Infrastructure --startup-project src/BarberX.Api --output-dir Data/Migrations
```

From then on the API applies pending migrations automatically at startup (`Database.MigrateAsync()`).
After changing an entity: `dotnet ef migrations add <Name> ...` with the same arguments.

> If a BarberXDb database was already created before the first migration (by `EnsureCreated`),
> delete it first (SSMS → right-click BarberXDb → Delete) so the migration can create it.
