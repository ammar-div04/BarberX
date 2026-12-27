# BarberX — Barber Booking Platform

A full-stack barber appointment booking platform built with **ASP.NET Core (C#)**, **Entity Framework Core** and **SQL Server**, with a modern single-page front end and an interactive **Three.js** 3D scene.

Customers find a barber, pick a service and book a free time slot. Barbers manage their schedule and requests, salon owners follow their business, and admins manage the platform.

> Arabic documentation: [README.ar.md](README.ar.md)

---

## Features

- **Role-based accounts:** customer, barber, salon owner and platform admin, secured with **JWT** authentication and hashed passwords (PBKDF2).
- **Smart booking:** search barbers by name, salon or service, view free slots per day, and book with a note.
- **No double booking:** enforced in the database with a filtered unique index and a serializable transaction, and covered by automated tests.
- **Barber dashboard:** today's appointments, pending requests, accept / decline / suggest another time, mark completed or no-show, and set working hours and breaks per day.
- **Salon owner dashboard:** monthly revenue, customers, barber performance and approval of new barbers.
- **Real-time updates** with **SignalR** (slots, requests and chat).
- **Messaging and notifications** between customers and barbers.
- **Waitlist, loyalty and reviews**, plus a barber photo gallery.
- **Reminders** through a background worker (WhatsApp / SMS integration, optional).
- **3D animated UI** built with Three.js.

## Tech Stack

| Layer | Technologies |
|---|---|
| Back end | C#, ASP.NET Core Web API (.NET 10), Entity Framework Core, JWT, SignalR, Serilog |
| Database | SQL Server (tables, constraints, views, stored procedures) |
| Front end | HTML, CSS, JavaScript (SPA), Three.js |
| Testing & DevOps | xUnit tests, Docker / Docker Compose |
| Architecture | Clean Architecture: Domain, Application, Infrastructure, API |

## Project Structure

```
BarberX.sln
├── src/
│   ├── BarberX.Domain          # Entities
│   ├── BarberX.Application     # Business logic: booking, slots, loyalty, waitlist
│   ├── BarberX.Infrastructure  # EF Core, SQL Server, JWT, messaging, background worker
│   └── BarberX.Api             # Web API, SignalR hub, front end (wwwroot)
├── tests/BarberX.Tests         # Slot calculation, loyalty and double-booking tests
├── database/                   # Full SQL script and ready-made reports
└── docs/                       # Deployment and integrations guides
```

## Getting Started

**Requirements:** .NET 10 SDK and SQL Server LocalDB (included with Visual Studio).

```bash
dotnet run --project src/BarberX.Api
```

Then open `https://localhost:7180`. On first run the database is created and filled with realistic demo data.

Other options:

```bash
dotnet test                 # run all tests
docker compose up --build   # SQL Server + app on http://localhost:8080
```

On Windows you can also double-click `run-barberx.bat`, or open `BarberX.sln` in Visual Studio and press Run.

### Demo accounts

All demo accounts use the password `Barber123!` (local demo data only).

| Role | Email |
|---|---|
| Customer | customer@barberx.demo |
| Barber | barber1@barberx.demo |
| Salon owner | owner@barberx.demo |
| Admin | admin@barberx.demo |

## Configuration

Settings live in `src/BarberX.Api/appsettings.json`. For production, copy `appsettings.Production.example.json` to `appsettings.Production.json` and set your own connection string and JWT key. That file is ignored by Git. See [docs/DEPLOY.md](docs/DEPLOY.md).

## Author

**Ammar Ahmad Miqdady** — Junior Full-Stack / .NET Developer
migdadyammar7@gmail.com
