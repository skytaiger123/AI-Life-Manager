@echo off
setlocal
cd /d "%~dp0"
echo AI Life Manager - GitHub first upload
echo Target: https://github.com/skytaiger123/AI-Life-Manager
echo No force push. Upload source only. No credentials are embedded.
where git >nul 2>&1 || (echo Install Git for Windows first: https://git-scm.com/download/win & pause & exit /b 1)
choice /C YN /M "Confirm this is your repository and you want to upload"
if errorlevel 2 exit /b 0
if not exist .git (
  git init -b main || goto failed
)
git config user.name >nul 2>&1 || (echo Set your Git user.name first, then retry. & goto failed)
git config user.email >nul 2>&1 || (echo Set your Git user.email first, then retry. & goto failed)
git remote get-url origin >nul 2>&1
if errorlevel 1 (
  git remote add origin https://github.com/skytaiger123/AI-Life-Manager.git || goto failed
)
for /f "delims=" %%R in ('git remote get-url origin') do set "ORIGIN=%%R"
if not "%ORIGIN%"=="https://github.com/skytaiger123/AI-Life-Manager.git" (
  echo Unexpected Git remote. Stop to protect your repository.
  goto failed
)
git add . || goto failed
git diff --cached --quiet
if errorlevel 1 (
  git commit -m "AI Life Manager V1.5.1 source import" || goto failed
)
git push -u origin main || goto failed
echo Upload completed. Verify your files at:
echo https://github.com/skytaiger123/AI-Life-Manager
pause
exit /b 0
:failed
echo Upload not completed. Check the message above. Never force-push.
pause
exit /b 1
