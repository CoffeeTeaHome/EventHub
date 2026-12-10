@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start.ps1" -Production
if errorlevel 1 (
  echo.
  echo EventHub production start stopped because of an error. Read the message above.
  pause
)
endlocal
