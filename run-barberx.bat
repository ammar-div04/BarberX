@echo off
title BARBERX - Barber Booking
cd /d "%~dp0"
set ASPNETCORE_ENVIRONMENT=Development
echo ==============================================
echo   BARBERX : restoring packages and building...
echo   (first time takes 1-2 minutes)
echo ==============================================
dotnet dev-certs https --trust
dotnet restore BarberX.sln
if errorlevel 1 goto fail

rem ---- first run only: create the EF Core migration "InitialCreate" ----
if exist "src\BarberX.Infrastructure\Data\Migrations\*_InitialCreate.cs" goto build
echo.
echo   Creating the first database migration (InitialCreate)...
dotnet tool update --global dotnet-ef
"%USERPROFILE%\.dotnet\tools\dotnet-ef.exe" migrations add InitialCreate --project src\BarberX.Infrastructure --startup-project src\BarberX.Api --output-dir Data\Migrations
if errorlevel 1 goto fail

:build
dotnet build BarberX.sln --no-restore
if errorlevel 1 goto fail
echo.
echo   Starting the server. The site opens in your browser in a few seconds.
echo   Keep this window open while you use the site. Close it to stop the server.
echo.
start "" /min cmd /c "timeout /t 15 /nobreak & start https://localhost:7180"
cd /d "%~dp0src\BarberX.Api"
dotnet run --no-build --launch-profile https
goto end
:fail
echo.
echo   SOMETHING FAILED - take a screenshot of this window and send it to Claude.
:end
pause
