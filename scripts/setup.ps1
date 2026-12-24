<#
.SYNOPSIS
  EdgeLab Windows One-Click Setup & Optional Full Ecosystem Installer
  Works on BOTH Windows PowerShell 5.1 and PowerShell 7+.

.DESCRIPTION
  Minimal mode (default): Zero external tools required (no VS Code, no Zotero, no Codex/Gemini, no C++ compiler).
  Installs/checks Node.js >= 20, installs npm/pnpm packages (including built-in WASM C++17 compiler & Monaco),
  builds EdgeLab, and launches http://127.0.0.1:17640/.

  Full mode (-Full): Also installs/configures VS Code + curated extensions, Zotero 7 + stages the bundled
  EdgeLab-for-Zotero-1.2.1.xpi bridge plugin, installs Google-signed Antigravity CLI (Gemini), installs
  the VS Code Codex extension (openai.chatgpt), and creates a Desktop shortcut.

.EXAMPLE
  # Minimal 3-minute setup (works even from an empty folder via irm | iex):
  irm https://raw.githubusercontent.com/YANJIE-C/EdgeLab/main/scripts/setup.ps1 | iex

.EXAMPLE
  # Full ecosystem setup inside cloned repo:
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\setup.ps1 -Full
#>
[CmdletBinding()]
param(
  [switch]$Full,
  [switch]$WithVSCode,
  [switch]$WithZotero,
  [switch]$WithGemini,
  [switch]$Shortcut,
  [switch]$NoShortcut,
  [switch]$NoStart,
  [switch]$DryRun,
  [string]$TargetDir = 'EdgeLab',
  [string]$RepoUrl = 'https://github.com/YANJIE-C/EdgeLab.git'
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

if ($Full) {
  $WithVSCode = $true
  $WithZotero = $true
  $WithGemini = $true
  $Shortcut = $true
}

function Write-Step([string]$Msg) {
  Write-Host ("`n==> " + $Msg) -ForegroundColor Cyan
}
function Write-Ok([string]$Msg) {
  Write-Host ("  [OK] " + $Msg) -ForegroundColor Green
}
function Write-WarnMsg([string]$Msg) {
  Write-Host ("  [!]  " + $Msg) -ForegroundColor Yellow
}

function Refresh-SessionPath {
  $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $user = [Environment]::GetEnvironmentVariable('Path', 'User')
  $extra = @(
    (Join-Path $env:ProgramFiles 'nodejs'),
    (Join-Path $env:ProgramFiles 'Git\cmd'),
    (Join-Path $env:LOCALAPPDATA 'Programs\Microsoft VS Code\bin'),
    (Join-Path $env:ProgramFiles 'Microsoft VS Code\bin'),
    (Join-Path $env:APPDATA 'npm')
  ) | Where-Object { $_ -and (Test-Path -LiteralPath $_) }
  $env:PATH = (($extra + @($user, $machine)) -join ';')
}

function Has-Winget {
  return [bool](Get-Command winget -ErrorAction SilentlyContinue)
}

function Install-WingetPkg([string]$Id, [string]$Label) {
  if ($DryRun) {
    Write-Ok "[DryRun] winget install -e --id $Id ($Label)"
    return $true
  }
  if (-not (Has-Winget)) {
    Write-WarnMsg "未检测到 winget，请手动安装 $Label 后重试。"
    return $false
  }
  Write-Host ("  正在通过 winget 安装 " + $Label + " (" + $Id + ") ...")
  & winget install -e --id $Id --accept-source-agreements --accept-package-agreements --silent
  if ($LASTEXITCODE -ne 0) {
    Write-WarnMsg "$Label 自动安装未完成（退出码 $LASTEXITCODE），可稍后手动安装，不影响 EdgeLab 核心功能。"
    return $false
  }
  Refresh-SessionPath
  Write-Ok "$Label 安装完成"
  return $true
}

function Find-NodeExe {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidates = @(
    (Join-Path $env:ProgramFiles 'nodejs\node.exe'),
    (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe'),
    (Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe')
  )
  return ($candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1)
}

function Find-VsCodeCli {
  $cmd = Get-Command code -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidates = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\Microsoft VS Code\bin\code.cmd'),
    (Join-Path $env:ProgramFiles 'Microsoft VS Code\bin\code.cmd')
  )
  return ($candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1)
}

function Find-ZoteroExe {
  $candidates = @(
    (Join-Path $env:ProgramFiles 'Zotero\zotero.exe'),
    'C:\Program Files (x86)\Zotero\zotero.exe',
    (Join-Path $env:LOCALAPPDATA 'Zotero\zotero.exe')
  )
  return ($candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1)
}

Write-Host '============================================================' -ForegroundColor Magenta
Write-Host '  EdgeLab 一键部署工具 (Windows)' -ForegroundColor Magenta
Write-Host ("  模式：" + $(if ($Full) { '完全体（核心 + VS Code 插件 + Zotero 插件 + Gemini CLI）' } else { '精简极速版（仅需 Node.js，零外部依赖即可运行）' })) -ForegroundColor Magenta
Write-Host '============================================================' -ForegroundColor Magenta

# 1. Locate or clone EdgeLab repository
Write-Step '1/5 定位或克隆 EdgeLab 仓库'
$repoRoot = $null
if ($PSScriptRoot -and (Test-Path -LiteralPath (Join-Path $PSScriptRoot '..\package.json'))) {
  $repoRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
} elseif (Test-Path -LiteralPath (Join-Path (Get-Location) 'package.json')) {
  $pkgText = Get-Content -LiteralPath (Join-Path (Get-Location) 'package.json') -Raw
  if ($pkgText -match '"name"\s*:\s*"edgelab-studio"') {
    $repoRoot = (Get-Location).Path
  }
}

if (-not $repoRoot) {
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    [void](Install-WingetPkg 'Git.Git' 'Git')
  }
  if (-not $DryRun -and -not (Get-Command git -ErrorAction SilentlyContinue)) {
    throw '未找到 Git，请先安装 Git (https://git-scm.com/) 后重试。'
  }
  $dest = [IO.Path]::GetFullPath((Join-Path (Get-Location) $TargetDir))
  if (Test-Path -LiteralPath (Join-Path $dest 'package.json')) {
    Write-Ok "检测到已有目录：$dest"
  } elseif ($DryRun) {
    Write-Ok "[DryRun] git clone $RepoUrl $dest"
  } else {
    & git clone $RepoUrl $dest
    if ($LASTEXITCODE -ne 0) { throw "克隆仓库失败：$RepoUrl" }
    Write-Ok "已克隆到 $dest"
  }
  $repoRoot = $dest
} else {
  Write-Ok "已在 EdgeLab 仓库目录：$repoRoot"
}

if (-not $DryRun) {
  Set-Location -LiteralPath $repoRoot
}

# 2. Ensure Node.js >= 20
Write-Step '2/5 检查 Node.js >= 20'
$nodeExe = Find-NodeExe
$nodeMajor = 0
if ($nodeExe) {
  $ver = (& $nodeExe -v) -replace '^v', ''
  $nodeMajor = [int]($ver.Split('.')[0])
  Write-Ok "检测到 Node.js v$ver ($nodeExe)"
}
if ($nodeMajor -lt 20) {
  Write-WarnMsg '需要 Node.js >= 20，正在尝试自动安装 Node.js LTS ...'
  [void](Install-WingetPkg 'OpenJS.NodeJS.LTS' 'Node.js LTS')
  $nodeExe = Find-NodeExe
  if (-not $DryRun -and -not $nodeExe) {
    throw '未检测到 Node.js >= 20，请从 https://nodejs.org/ 安装 LTS 版本后重新运行本脚本。'
  }
}
if ($nodeExe) {
  $nodeDir = Split-Path -Parent $nodeExe
  if ($env:PATH -notlike "*$nodeDir*") { $env:PATH = "$nodeDir;$env:PATH" }
}

# 3. Install dependencies & build frontend
Write-Step '3/5 安装依赖与构建前端（含内置 WASM C++17 编译器与 Monaco）'
$pnpmCmd = Get-Command pnpm -ErrorAction SilentlyContinue
if ($DryRun) {
  Write-Ok '[DryRun] 安装依赖 (pnpm / npm) 并执行 node tools/build.mjs'
} else {
  if ($pnpmCmd) {
    Write-Host '  使用 pnpm 安装依赖...'
    & $pnpmCmd.Source install --frozen-lockfile --ignore-scripts
    if ($LASTEXITCODE -ne 0) {
      Write-WarnMsg 'pnpm 锁文件安装重试为常规 pnpm install...'
      & $pnpmCmd.Source install --ignore-scripts
    }
  } else {
    $npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if (-not $npmCmd) { $npmCmd = Get-Command npm -ErrorAction Stop }
    Write-Host '  使用 npm 安装依赖（如需更快可安装 pnpm）...'
    & $npmCmd.Source install --ignore-scripts --no-audit --no-fund
  }
  if ($LASTEXITCODE -ne 0) { throw '依赖安装失败，请检查网络连接或 npm 镜像源。' }

  & $nodeExe 'tools/build.mjs'
  if ($LASTEXITCODE -ne 0) { throw '前端构建失败。' }
  Write-Ok '依赖安装与前端构建完成！'
}

# 4. Optional ecosystem setup (VS Code + extensions, Zotero + XPI, Gemini agy, Desktop shortcut)
Write-Step '4/5 可选生态与插件配置'

# 4a. VS Code & curated extensions
$codeCli = Find-VsCodeCli
if ($WithVSCode -and -not $codeCli) {
  [void](Install-WingetPkg 'Microsoft.VisualStudioCode' 'Visual Studio Code')
  $codeCli = Find-VsCodeCli
}
if ($codeCli -and ($WithVSCode -or $Full)) {
  $extScript = Join-Path $repoRoot 'plugins\vscode\install-extensions.ps1'
  if ($DryRun) {
    Write-Ok "[DryRun] 同步内置推荐 VS Code 插件 ($extScript)"
  } elseif (Test-Path -LiteralPath $extScript) {
    Write-Host '  正在同步 EdgeLab 推荐的 VS Code 插件（C++ / CMake / clangd / Python / Remote-SSH / Codex）...'
    try {
      & $extScript
      Write-Ok 'VS Code 推荐插件同步完成！'
    } catch {
      Write-WarnMsg ("部分 VS Code 插件安装失败，稍后可在 EdgeLab 设置 -> VS Code 插件中一键补装：" + $_.Exception.Message)
    }
  }
} elseif ($codeCli) {
  Write-Ok '检测到已安装 VS Code（如需一键同步内置插件，下次可加 -WithVSCode 或在软件设置内同步）。'
} else {
  Write-Ok '未安装 VS Code：EdgeLab 内置完整 Monaco 代码编辑器，可直接开箱使用。'
}

# 4b. Zotero 7 & bundled bridge XPI
$zoteroExe = Find-ZoteroExe
if ($WithZotero -and -not $zoteroExe) {
  [void](Install-WingetPkg 'DigitalScholar.Zotero' 'Zotero 7')
  $zoteroExe = Find-ZoteroExe
}
$xpiPath = Join-Path $repoRoot 'plugins\zotero\EdgeLab-for-Zotero-1.2.1.xpi'
if ($zoteroExe -and (Test-Path -LiteralPath $xpiPath)) {
  Write-Ok "检测到 Zotero，内置桥接插件就绪：$xpiPath"
  Write-Host '  -> 在 Zotero 中启用：设置 -> 高级 -> 勾选「允许此计算机上的其他应用程序与 Zotero 通信」'
  Write-Host '  -> 安装插件：工具 -> 插件 -> 齿轮 -> Install Add-on From File -> 选择上述 .xpi 文件'
} elseif (-not $zoteroExe) {
  Write-Ok '未安装 Zotero：EdgeLab 论文库仍支持本地书架与示例文库；随时可运行 -WithZotero 安装。'
}

# 4c. Gemini Antigravity CLI (Google signed local-only install)
if ($WithGemini) {
  $agyScript = Join-Path $repoRoot 'tools\install-agy.ps1'
  if ($DryRun) {
    Write-Ok "[DryRun] 安装官方签名的 Antigravity CLI (Gemini): $agyScript"
  } elseif (Test-Path -LiteralPath $agyScript) {
    Write-Host '  正在安装并校验官方 Antigravity CLI (Gemini，仅存于 .local/tools/agy)...'
    try {
      & $agyScript
      Write-Ok 'Antigravity CLI 就绪！首次使用请运行：.\.local\tools\agy\agy.exe login && node tools/mentor-setup.mjs --gemini'
    } catch {
      Write-WarnMsg ("Antigravity CLI 安装跳过：" + $_.Exception.Message)
    }
  }
}

# 4d. Desktop Shortcut (created by default; pass -NoShortcut to skip)
if (-not $NoShortcut -or $Shortcut) {
  $launchScript = Join-Path $repoRoot 'tools\launch.ps1'
  if ($DryRun) {
    Write-Ok "[DryRun] 创建桌面快捷方式 ($launchScript -InstallShortcut)"
  } elseif (Test-Path -LiteralPath $launchScript) {
    try {
      $lnk = & $launchScript -InstallShortcut
      Write-Ok "已创建桌面快捷方式：$lnk（双击即可启动 EdgeLab）"
    } catch {
      Write-WarnMsg ("快捷方式跳过（可稍后双击 Create-Shortcut.cmd 或在设置中生成）：" + $_.Exception.Message)
    }
  }
}

# 5. Doctor summary & optional auto-launch
Write-Step '5/5 环境自检与启动'
if ($DryRun) {
  Write-Ok '[DryRun] 全部步骤校验完成，未对系统做任何写入。'
  exit 0
}

& $nodeExe 'tools/doctor.mjs'

if (-not $NoStart) {
  $launchScript = Join-Path $repoRoot 'tools\launch.ps1'
  if (Test-Path -LiteralPath $launchScript) {
    Write-Host "`n正在启动 EdgeLab 并打开浏览器..." -ForegroundColor Green
    & $launchScript
  } else {
    Write-Host "`n请运行 npm start 启动 EdgeLab（http://127.0.0.1:17640/）。" -ForegroundColor Green
  }
}
