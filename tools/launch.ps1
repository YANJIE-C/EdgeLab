param(
  [switch] $NoWindow,
  [switch] $ChooseStart,
  [switch] $Stop,
  [switch] $InstallShortcut,
  [string] $ShortcutDir = '',
  [string] $ShortcutName = 'EdgeLab'
)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
Set-Location -LiteralPath $root
$port = if ($env:EDGELAB_PORT) { [int]$env:EDGELAB_PORT } else { 17640 }
$url = "http://127.0.0.1:$port"
$node = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
$pwsh = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\native\powershell\pwsh.exe'
if (-not (Test-Path -LiteralPath $pwsh)) { $pwsh = (Get-Process -Id $PID).Path }
$httpExtra = if ($PSVersionTable.PSVersion.Major -ge 7) { @{ NoProxy = $true } } else { @{} }
function Get-EdgeLabStatus {
  try {
    return Invoke-RestMethod -Uri "$url/health" -TimeoutSec 2 @httpExtra -ErrorAction Stop
  } catch { return $null }
}
try {
  if ($InstallShortcut) {
    $desktop = if ($ShortcutDir) { [IO.Path]::GetFullPath($ShortcutDir) } else { [Environment]::GetFolderPath('Desktop') }
    if (-not (Test-Path -LiteralPath $desktop)) { $null = New-Item -ItemType Directory -Force -Path $desktop }
    $linkFile = Join-Path $desktop ($ShortcutName + '.lnk')
    $shell = New-Object -ComObject WScript.Shell
    if (Test-Path -LiteralPath $linkFile) {
      $existing = $shell.CreateShortcut($linkFile)
      if ($existing.WorkingDirectory -and ($existing.WorkingDirectory.TrimEnd('\') -ine $root.TrimEnd('\'))) {
        $leaf = Split-Path -Leaf $root
        $linkFile = Join-Path $desktop ("$ShortcutName ($leaf).lnk")
      }
    }
    $shortcut = $shell.CreateShortcut($linkFile)
    $shortcut.TargetPath = $pwsh
    $shortcut.Arguments = '-NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $PSCommandPath + '"'
    $shortcut.WorkingDirectory = $root
    $shortcut.Description = 'EdgeLab · 多工科实训、源码精读、实验台、论文与面试工作台'
    $icon = Join-Path $root 'assets\EdgeLab.ico'
    if (Test-Path -LiteralPath $icon) { $shortcut.IconLocation = $icon + ',0' }
    $shortcut.Save()
    Write-Output $linkFile
    return
  }
  $status = Get-EdgeLabStatus
  if ($status -and $status.app -ne 'EdgeLab') { throw '此本地端口已被其他应用占用。' }
  if ($Stop) {
    if ($status -and $status.app -eq 'EdgeLab') {
      $index = (Invoke-WebRequest -Uri "$url/" @httpExtra -UseBasicParsing -TimeoutSec 4).Content
      $match = [regex]::Match($index,'name="edgelab" content="([0-9a-f]+)"')
      if (-not $match.Success) { throw '未能识别本机 EdgeLab 服务。' }
      $null = Invoke-RestMethod -Method Post -Uri "$url/api/shutdown" @httpExtra -Headers @{'X-EdgeLab'=$match.Groups[1].Value} -ContentType 'application/json' -Body '{"stop":true}'
      Write-Output 'EdgeLab 已停止。'
    }
    return
  }
  if (-not $status) {
    if (-not (Test-Path -LiteralPath $node)) { $node = (Get-Command node.exe -ErrorAction Stop).Source }
    if (-not (Test-Path -LiteralPath (Join-Path $root 'dist\app.js'))) {
      $build = Start-Process -FilePath $node -ArgumentList 'tools/build.mjs' -WorkingDirectory $root -WindowStyle Hidden -PassThru -Wait
      if ($build.ExitCode -ne 0) { throw '页面构建没有完成，请运行 node tools/build.mjs 查看具体信息。' }
    }
    $log = Join-Path $root '.local'
    $null = New-Item -ItemType Directory -Force -Path $log
    $service = Start-Process -FilePath $node -WorkingDirectory $root -ArgumentList 'server.mjs' -WindowStyle Hidden -PassThru -RedirectStandardError (Join-Path $log 'service-error.log') -RedirectStandardOutput (Join-Path $log 'service.log')
    foreach ($n in 1..30) {
      Start-Sleep -Milliseconds 220
      $status = Get-EdgeLabStatus
      if ($status -and $status.app -eq 'EdgeLab' -and $status.ready) { break }
      if ($service.HasExited) { break }
    }
    if (-not $status -or $status.app -ne 'EdgeLab') { throw '本地学习服务未启动，请查看 EdgeLab\.local\service-error.log。' }
  }
  $entry = if ($ChooseStart) { "$url/#start" } else { "$url/" }
  if (-not $NoWindow) {
    $edge = @(
      (Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Microsoft\Edge\Application\msedge.exe'),
      (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'),
      (Join-Path $env:LOCALAPPDATA 'Microsoft\Edge\Application\msedge.exe')
    ) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if ($edge) {
      Start-Process -FilePath $edge -ArgumentList @("--app=$entry",'--window-size=1490,940','--start-maximized')
    } else {
      Start-Process -FilePath $entry
    }
  }
  Write-Output $entry
} catch {
  if ($NoWindow -or $Stop -or $InstallShortcut) { throw }
  Add-Type -AssemblyName PresentationFramework
  [void][Windows.MessageBox]::Show($_.Exception.Message,'EdgeLab')
  exit 1
}
