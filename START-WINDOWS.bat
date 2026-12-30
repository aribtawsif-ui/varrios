@echo off
cd /d "%~dp0"
title VARRIOS
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed on this computer.
  echo 1. Go to https://nodejs.org and install the LTS version.
  echo 2. Close this window and double-click START-WINDOWS.bat again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo First run: installing, this takes about a minute...
  call npm install --no-audit --no-fund
  if errorlevel 1 ( echo Install failed. Check your internet connection and try again. & pause & exit /b 1 )
)
set OPEN_BROWSER=1
node server.js
echo.
echo The server stopped. See the message above.
pause
