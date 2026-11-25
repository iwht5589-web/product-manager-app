@echo off
rem =====================================================
rem  Product Manager App - Windows Launcher
rem  Double-click to start. Data stays in this PC's browser.
rem  Chinese guide: see the txt file in the same folder.
rem =====================================================
setlocal
title Product Manager App

cd /d "%~dp0..\app" || (echo [ERROR] app folder not found & pause & exit /b 1)

echo ==============================
echo   Product Manager App starting...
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

rem 4. Start local server and open browser
set PORT=4173
echo.
echo [OK] Started. Browser will open http://localhost:%PORT%
echo      Close this window to stop. Your data is kept on this PC.
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:%PORT%"
call "%NPM%" run preview -- --port %PORT% --strictPort
