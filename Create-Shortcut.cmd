@echo off
setlocal
set "PWSH=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\powershell\pwsh.exe"
if not exist "%PWSH%" (
  where pwsh.exe >nul 2>&1 && set "PWSH=pwsh.exe" || set "PWSH=powershell.exe"
)
echo 正在生成 EdgeLab 桌面快捷方式...
"%PWSH%" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "%~dp0tools\launch.ps1" -InstallShortcut
if %ERRORLEVEL% equ 0 (
  echo.
  echo [OK] 桌面快捷方式已创建！以后可直接双击桌面上的 EdgeLab 图标启动。
) else (
  echo.
  echo [!] 创建快捷方式未完成，请检查权限或直接双击 EdgeLab.cmd 启动。
)
pause
endlocal
