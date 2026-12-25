@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js not found. Install Node.js 24 LTS, then reopen this script.
  pause
  exit /b 1
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=12)?0:1)"
if errorlevel 1 (
  echo Node.js 22.12 or newer required. Node.js 24 recommended.
  pause
  exit /b 1
)
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo npm.cmd not found. Repair your Node.js installation.
  pause
  exit /b 1
)
echo Installing exact versions from package-lock.json ...
call npm.cmd ci
if errorlevel 1 (
  echo Installation failed. Check your internet connection and README.md.
  pause
  exit /b 1
)
echo Open http://127.0.0.1:5173 in Chrome or Edge.
call npm.cmd run dev
pause
