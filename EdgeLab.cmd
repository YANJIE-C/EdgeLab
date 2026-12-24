@echo off
setlocal
set "PWSH=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\powershell\pwsh.exe"
if not exist "%PWSH%" (
  where pwsh.exe >nul 2>&1 && set "PWSH=pwsh.exe" || set "PWSH=powershell.exe"
)
"%PWSH%" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "%~dp0tools\launch.ps1" %*
endlocal
