@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 24 first. & pause & exit /b 1)
if not exist dist\index.html (echo Build the app first. & pause & exit /b 1)
set ALM_LOCAL_VAULT=1
echo Local encrypted backup server ONLY - no cloud service.
echo Close any existing preview server before running this.
echo Use separate browser profiles for different people.
echo Open http://127.0.0.1:4173/settings/security in Chrome or Edge once the server is ready.
node scripts\serve-preview.mjs
pause
