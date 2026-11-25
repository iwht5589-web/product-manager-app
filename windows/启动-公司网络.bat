@echo off
rem =====================================================
rem  Product Manager App - LAN / Company Network Launcher
rem  Double-click to start; colleagues visit http://THIS-PC-IP:4173
rem  Chinese guide: see the txt file in the same folder.
rem
rem  NOTE: this launcher starts Vite with node.exe directly
rem  instead of npm -> cmd -> node, so it still works when
rem  Windows is low on memory (fewer process creations).
rem =====================================================
setlocal
title Product Manager App - Company Network

cd /d "%~dp0..\app" || (echo [ERROR] app folder not found & pause & exit /b 1)

echo ==============================
echo   Product Manager App - LAN mode
echo ==============================

rem 1. Locate node.exe (system Node.js first, then Kimi runtime)
set "NODE="
if exist "%ProgramFiles%\nodejs\node.exe" set "NODE=%ProgramFiles%\nodejs\node.exe"
if not defined NODE if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE=%ProgramFiles(x86)%\nodejs\node.exe"
if not defined NODE if exist "%LOCALAPPDATA%\Programs\Kimi\resources\resources\runtime\node.exe" set "NODE=%LOCALAPPDATA%\Programs\Kimi\resources\resources\runtime\node.exe"
if not defined NODE for /f "delims=" %%i in ('where node.exe 2^>nul') do if not defined NODE set "NODE=%%i"
if not defined NODE (
  echo.
  echo [ERROR] Node.js not found. Please install the LTS version from https://nodejs.org
  pause
  exit /b 1
)
for %%i in ("%NODE%") do set "NODE_DIR=%%~dpi"
set "PATH=%NODE_DIR%;%PATH%"
echo [OK] Node.js found

rem 2. First run: install dependencies
if not exist node_modules (
  echo.
  echo First run: installing dependencies, about 1-3 minutes...
  set "NPM=%NODE_DIR%npm.cmd"
  if not exist "%NPM%" set "NPM="
  if not defined NPM for /f "delims=" %%i in ('where npm.cmd 2^>nul') do if not defined NPM set "NPM=%%i"
  if not defined NPM (
    echo [ERROR] npm not found. Please reinstall Node.js from https://nodejs.org
    pause
    exit /b 1
  )
  call "%NPM%" install
  if errorlevel 1 (
    echo [ERROR] npm install failed
    pause
    exit /b 1
  )
)

rem 3. Build only when dist is missing or a source file is newer.
rem    (delete the dist folder to force a rebuild)
if not exist "dist\index.html" goto :do_build

"%NODE%" -e "const fs=require('fs'),p=require('path');const idx='dist/index.html';const t=fs.statSync(idx).mtimeMs;const list=[];function walk(d){if(!fs.existsSync(d))return;const es=fs.readdirSync(d,{withFileTypes:true});for(const e of es){const f=p.join(d,e.name);if(e.isDirectory())walk(f);else list.push(f)}}walk('src');walk('public');const cf=['index.html','package.json','package-lock.json','vite.config.ts','tailwind.config.js','postcss.config.js','components.json','tsconfig.json','tsconfig.app.json','tsconfig.node.json'];for(const f of cf){if(fs.existsSync(f))list.push(f)}const newer=list.some(function(f){return Math.sign(fs.statSync(f).mtimeMs-t)===1});const lowMem=Math.sign(require('os').freemem()-262144000)===-1;if(newer&&lowMem){console.log('[WARN] Windows is low on memory: keeping the current build. Close some apps to refresh it.');process.exit(1)}process.exit(newer?0:1)"
set "CHK=%errorlevel%"
if "%CHK%"=="0" goto :do_build
if "%CHK%"=="1" goto :build_ready
echo [WARN] Could not check source files (code %CHK%). Using the existing build.

:build_ready
rem 4. Show LAN addresses for colleagues (no ipconfig, no garbled output)
set PORT=4173
echo.
echo [OK] Sharing on company network.
echo Your IPv4 addresses:
"%NODE%" -e "const os=require('os');const n=os.networkInterfaces();for(const k of Object.keys(n)){for(const a of n[k]){if(a.family==='IPv4'&&!a.internal)console.log('   '+k+': '+a.address)}}"
echo.
echo Colleagues open in browser:  http://ONE-OF-THE-IPS-ABOVE:%PORT%
echo Example: if the address is 192.168.130.83, they open http://192.168.130.83:%PORT%
echo.
echo NOTE: Keep this window and this PC on. Close window = stop sharing.
echo NOTE: If Windows Firewall pops up, click Allow access.

rem 5. Start server bound to LAN
"%NODE%" "node_modules\vite\bin\vite.js" preview --port %PORT% --strictPort --host
set "SRVERR=%errorlevel%"

echo.
if "%SRVERR%"=="8" (
  echo [ERROR] Windows reported insufficient memory ^(error 8^).
  echo         Close browsers / chat apps, or restart this PC,
  echo         then double-click this file again.
) else (
  echo [STOPPED] The server has stopped. If you did not close it on purpose,
  echo           screenshot this window and send it for troubleshooting.
)
pause
exit /b 0

:do_build
echo.
echo Building...
"%NODE%" "node_modules\typescript\bin\tsc" -b
set "BLDERR=%errorlevel%"
if not "%BLDERR%"=="0" goto :build_failed
"%NODE%" "node_modules\vite\bin\vite.js" build
set "BLDERR=%errorlevel%"
if not "%BLDERR%"=="0" goto :build_failed
goto :build_ready

:build_failed
echo.
if "%BLDERR%"=="8" (
  echo [ERROR] Windows reported insufficient memory while building ^(error 8^).
  echo         Close browsers / chat apps, or restart this PC, then try again.
) else (
  echo [ERROR] Build failed ^(code %BLDERR%^).
)
echo         Delete the "dist" folder to force a clean rebuild.
pause
exit /b 1
