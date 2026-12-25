@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 24 first. & pause & exit /b 1)
if not exist node_modules\zod (echo Run START-WINDOWS.cmd or npm.cmd ci first. & pause & exit /b 1)
if not exist .env.ai (echo Copy .env.example to .env.ai, configure only if you want paid API mode. & pause & exit /b 1)
node --env-file=.env.ai server/ai-proxy.mjs
pause
