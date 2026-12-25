@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js not found. Install Node.js 24 or open public\preview\step04-prototype.html.
  pause
  exit /b 1
)
if not exist dist\index.html (
  echo Prebuilt dist is missing. Use START-WINDOWS.cmd then npm run build.
  pause
  exit /b 1
)
echo Open http://127.0.0.1:4173 in Chrome or Edge.
set ALM_LOCAL_VAULT=0
node scripts\serve-preview.mjs
pause
