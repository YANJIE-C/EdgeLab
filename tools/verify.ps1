# Manual verification. The commands are deliberately serial because some UI
# suites use fixed local ports. Never use an existing learner profile here.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$localNpm = Join-Path $root '.local\team-tools\node_modules\.bin\npm.cmd'
$npm = Get-Command -Name 'npm.cmd' -ErrorAction SilentlyContinue | Select-Object -First 1
$pnpm = Get-Command -Name 'pnpm.cmd' -ErrorAction SilentlyContinue | Select-Object -First 1
$runner = if (Test-Path -LiteralPath $localNpm) { $localNpm } elseif ($npm) { $npm.Source } elseif ($pnpm) { $pnpm.Source } else { throw 'Install npm or pnpm and Node.js for this Windows checkout.' }
$env:EDGELAB_NO_MENTOR_SYNC = '1'
$env:EDGELAB_ZOTERO_PORT = '23998'
$env:npm_config_audit = 'false'
$env:npm_config_fund = 'false'
$env:npm_config_update_notifier = 'false'
$directory = Join-Path $root ('.local\checks\' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
$null = [IO.Directory]::CreateDirectory($directory)
Push-Location -LiteralPath $root
try {
  $runs = @()
  foreach ($task in @('lint','build','test','test:ui','test:cpp-ui','test:desk')) {
    $log = Join-Path $directory ($task.Replace(':','-')+'.log')
    $start = [DateTime]::UtcNow
    Write-Output ("Running " + [IO.Path]::GetFileName($runner) + " run " + $task)
    & $runner run $task *> $log
    $result = $LASTEXITCODE
    $runs += @{task=$task;runner=[IO.Path]::GetFileName($runner);exitCode=$result;durationSeconds=[Math]::Round(([DateTime]::UtcNow-$start).TotalSeconds,2)}
    ConvertTo-Json -InputObject $runs | Set-Content -LiteralPath (Join-Path $directory 'checks.json') -Encoding utf8
    if ($result -ne 0) {
      Get-Content -LiteralPath $log -Tail 25
      throw "Check failed. See $log"
    }
    Write-Output "$task passed"
  }
  Write-Output ("6/6 passed. Local logs in "+$directory)
} finally { Pop-Location }
