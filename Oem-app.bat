@echo off
title OEM Comparator Manager

:menu
cls
echo ==========================================
echo       OEM Parameter Matrix Launcher
echo ==========================================
echo   1. Start Backend and Frontend
echo   2. Stop Backend and Frontend
echo   3. Restart Both
echo   4. Exit
echo ==========================================
set /p choice=Choose an option (1-4): 

if "%choice%"=="1" goto start_all
if "%choice%"=="2" goto stop_all
if "%choice%"=="3" goto restart_all
if "%choice%"=="4" exit
goto menu

:start_all
echo.
echo Starting Node.js Backend (port 3000)...
start "OEM-Backend" /D "%~dp0backend" cmd /k "node server.js"
timeout /t 2 /nobreak >nul

echo Starting Angular Frontend (port 4200)...
start "OEM-Frontend" /D "%~dp0frontend" cmd /k "npx ng serve --proxy-config proxy.conf.json --open"

echo.
echo Both servers started! Browser will open http://localhost:4200 shortly.
pause
goto menu

:stop_all
echo.
echo Stopping Backend (port 3000) and Frontend (port 4200)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000 " ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":4200 " ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
taskkill /FI "WINDOWTITLE eq OEM-Backend*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq OEM-Frontend*" /T /F >nul 2>&1

echo.
echo Both servers stopped.
pause
goto menu

:restart_all
call :stop_silent
goto start_all

:stop_silent
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000 " ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":4200 " ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
taskkill /FI "WINDOWTITLE eq OEM-Backend*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq OEM-Frontend*" /T /F >nul 2>&1
timeout /t 1 /nobreak >nul
exit /b
