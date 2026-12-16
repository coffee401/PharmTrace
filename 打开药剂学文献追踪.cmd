@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Please install Node.js 24.22 or newer. & pause & exit /b 1)
if not exist "node_modules\@aihot\papers\package.json" (
  call npm.cmd ci --no-audit --no-fund
  if errorlevel 1 goto failed
)
if not exist "modules\papers\dist\index.html" (
  call npm.cmd run build:papers
  if errorlevel 1 goto failed
)
powershell.exe -NoProfile -Command "try { if ((Invoke-RestMethod 'http://127.0.0.1:4317/api/health' -TimeoutSec 2).site -eq 'PharmTrace') { exit 0 } } catch {} exit 1"
if errorlevel 1 (
  start "PharmTrace - close this window to stop" /min node apps/api/src/papers-local.ts
  powershell.exe -NoProfile -Command "for ($i=0; $i -lt 25; $i++) { try { if ((Invoke-RestMethod 'http://127.0.0.1:4317/api/health' -TimeoutSec 1).site -eq 'PharmTrace') { exit 0 } } catch {} Start-Sleep -Milliseconds 400 }; exit 1"
  if errorlevel 1 goto failed
)
start "" http://127.0.0.1:4317/
exit /b 0
:failed
echo PharmTrace could not start. Check the network, Node.js version and port 4317.
pause
exit /b 1
