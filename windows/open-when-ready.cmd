@echo off
rem Wait briefly for the local server, then open the default browser.
rem Usage: open-when-ready.cmd [port]
setlocal
set PORT=%1
if "%PORT%"=="" set PORT=4173
rem Vite preview normally binds in 1-2 seconds. Avoid spawning curl/timeout
rem in a loop: on low-memory PCs that process churn can itself fail.
timeout /t 4 /nobreak >NUL
start "" http://localhost:%PORT%/
exit /b 0
