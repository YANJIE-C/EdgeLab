# Optional, local-only Python environment for the uv, scikit-learn and API lessons.
# Never write into a global interpreter or the existing PyTorch environment.
[CmdletBinding()]
param([string]$Python='python')
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$dir=Join-Path $root '.local/tools/toolkit'
if(Test-Path -LiteralPath $dir){throw 'The toolkit directory already exists. To use another environment set EDGELAB_TOOLKIT_PYTHON.'}
& $Python -I -B -c "import sys; sys.exit(0 if (3, 12) <= sys.version_info[:2] < (3, 14) else 1)"
if($LASTEXITCODE){throw 'Choose a Python 3.12 or 3.13 interpreter.'}
& $Python -I -B -m venv $dir
if($LASTEXITCODE){throw 'Unable to create the toolkit environment.'}
$exe=Join-Path $dir 'Scripts/python.exe'
if(!(Test-Path -LiteralPath $exe)){$exe=Join-Path $dir 'bin/python'}
& $exe -I -B -m pip --disable-pip-version-check install --only-binary=:all: --no-input 'uv==0.14.0' 'numpy==2.5.5' 'scikit-learn==1.10.0' 'fastapi==0.168.5' 'httpx2==2.18.2'
if($LASTEXITCODE){throw 'Install failed. Review the pip output and the new virtual environment.'}
& $exe -I -B -m pip --disable-pip-version-check check
if($LASTEXITCODE){throw 'Verify dependencies in the toolkit environment.'}
& $exe -I -B -c "from fastapi.testclient import TestClient; import sklearn, numpy, uv, httpx2; print('EdgeLab toolkit ready')"
if($LASTEXITCODE){throw 'Could not import all toolkit dependencies.'}
