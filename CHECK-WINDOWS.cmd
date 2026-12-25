@echo off
setlocal
cd /d "%~dp0"
call npm.cmd run lint || goto failed
call npm.cmd run typecheck || goto failed
call npm.cmd test || goto failed
call npm.cmd run test:proxy || goto failed
call npm.cmd run test:vault || goto failed
call npm.cmd run build || goto failed
call npm.cmd run release:check || goto failed
echo All foundation checks passed.
pause
exit /b 0
:failed
echo A check failed. Give the terminal output to Codex.
pause
exit /b 1
