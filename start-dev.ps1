$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:APP_ENV = 'development'
if (-not (Test-Path -LiteralPath '.venv\Scripts\python.exe')) { throw 'Create .venv and install requirements.txt first. See README.md.' }
& '.venv\Scripts\python.exe' -m alembic upgrade head
if ($LASTEXITCODE -ne 0) { throw 'Database migration failed' }
& '.venv\Scripts\python.exe' -m uvicorn backend.main:app --host 127.0.0.1 --port 8001
