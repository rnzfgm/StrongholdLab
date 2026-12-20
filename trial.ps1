$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$root = "$PSScriptRoot\output\trial"
if ($root -notlike 'D:\*') { throw 'Training requires D drive' }
New-Item -ItemType Directory -Force $root | Out-Null
foreach ($key in 'TEMP','TMP','TMPDIR','UV_CACHE_DIR','PIP_CACHE_DIR','CUDA_CACHE_PATH','TORCH_HOME','TORCHINDUCTOR_CACHE_DIR','TRITON_CACHE_DIR','XDG_CACHE_HOME','MPLCONFIGDIR','NUMBA_CACHE_DIR') {
    New-Item -ItemType Directory -Force "$root\$key" | Out-Null
    Set-Item "Env:$key" "$root\$key"
}
$env:PYTHONDONTWRITEBYTECODE='1'
$env:PYTHONUTF8='1'
$env:UV_HTTP_TIMEOUT='300'
$python="$root\venv\Scripts\python.exe"
if (!(Test-Path $python)) {
    uv venv --no-python-downloads --python 3.12 "$root\venv"
}
