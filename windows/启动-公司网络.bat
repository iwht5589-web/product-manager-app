@echo off
rem =====================================================
rem  Product Manager App - LAN / Company Network Launcher
rem  Double-click to start; colleagues visit http://THIS-PC-IP:4173
rem  Chinese guide: see the txt file in the same folder.
rem =====================================================
setlocal
title Product Manager App - Company Network

cd /d "%~dp0..\app" || (echo [ERROR] app folder not found & pause & exit /b 1)

echo ==============================
echo   Product Manager App - LAN mode
echo ==============================

rem 1. Locate npm (system Node.js first, then Kimi runtime)
where npm >nul 2>nul
if %errorlevel%==0 (
  set "NPM=npm"
) else if exist "%LOCALAPPDATA%\Programs\Kimi\resources\resources\runtime\npm.cmd" (
  set "NPM=%LOCALAPPDATA%\Programs\Kimi\resources\resources\runtime\npm.cmd"
) else (
  echo.
  echo [ERROR] Node.js not found. Please install the LTS version from https://nodejs.org
  pause
  exit /b 1
)
echo [OK] Node.js environment found

rem 2. First run: install dependencies
if not exist node_modules (
  echo.
  echo First run: installing dependencies, about 1-3 minutes...
  call "%NPM%" install || (echo [ERROR] npm install failed & pause & exit /b 1)
)

rem 3. Build if needed (delete dist folder to force rebuild)
if not exist dist (
  echo.
  echo Building...
  call "%NPM%" run build || (echo [ERROR] build failed & pause & exit /b 1)
)

rem 4. Show LAN addresses for colleagues
set PORT=4173
echo.
echo [OK] Sharing on company network.
echo Your IPv4 addresses:
ipconfig | findstr /i "IPv4"
echo.
echo Colleagues open in browser:  http://ONE-OF-THE-IPS-ABOVE:%PORT%
echo Example: if the address is 192.168.130.83, they open http://192.168.130.83:%PORT%
echo.
echo NOTE: Keep this window and this PC on. Close window = stop sharing.
echo NOTE: If Windows Firewall pops up, click Allow access.

rem 5. Start server bound to LAN
call "%NPM%" run preview -- --port %PORT% --strictPort --host
