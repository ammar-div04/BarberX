@echo off
title BARBERX - add EF Core migration
cd /d "%~dp0"
set ASPNETCORE_ENVIRONMENT=Development
echo Installing / updating the dotnet-ef tool...
dotnet tool update --global dotnet-ef
set NAME=%1
if "%NAME%"=="" set NAME=InitialCreate
echo Creating migration %NAME% ...
"%USERPROFILE%\.dotnet\tools\dotnet-ef.exe" migrations add %NAME% --project src\BarberX.Infrastructure --startup-project src\BarberX.Api --output-dir Data\Migrations
echo.
echo Done. The API applies it automatically on the next run.
pause
