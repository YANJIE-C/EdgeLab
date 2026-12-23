@echo off
setlocal
set "PWSH=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\powershell\pwsh.exe"
if not exist "%PWSH%" set "PWSH=pwsh.exe"
"%PWSH%" -NoProfile -NonInteractive -File "%~dp0tools\backup.ps1"
if errorlevel 1 (pause & exit /b 1)
if not defined EDGELAB_HOME start "" explorer.exe "%~dp0.local\backups"
endlocal
