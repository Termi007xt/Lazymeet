@echo off
echo ============================================
echo   Lazymeet - Development Setup
echo ============================================
echo.

echo [1/6] Checking prerequisites...
where pnpm >nul 2>&1 || (echo ERROR: pnpm not found. Install with: npm i -g pnpm && exit /b 1)
where python >nul 2>&1 || (echo WARNING: Python not found. Transcription worker will not work.)
echo Prerequisites OK.
echo.

echo [2/6] Installing Node.js dependencies...
cd /d "%~dp0..\.."
call pnpm install
echo.

echo [3/6] Creating .env files from examples...
if not exist "apps\server\.env" copy "apps\server\.env.example" "apps\server\.env"
if not exist "apps\web\.env" copy "apps\web\.env.example" "apps\web\.env"
if not exist "services\transcription-worker\.env" copy "services\transcription-worker\.env.example" "services\transcription-worker\.env"
echo .env files created (edit them to customize).
echo.

echo [4/6] Creating data directories...
if not exist "data\sessions" mkdir "data\sessions"
if not exist "data\temp" mkdir "data\temp"
echo.

echo [5/6] Generating extension icons...
call scripts\build\generate-icons.bat
echo.

echo [6/6] Building extension...
call pnpm --filter @lazymeet/extension build
echo.

echo ============================================
echo   Setup complete!
echo ============================================
echo.
echo To set up the Python worker:
echo   cd services\transcription-worker
echo   python -m venv .venv
echo   .venv\Scripts\activate
echo   pip install -r requirements.txt
echo.
echo To start development:
echo   pnpm dev:server    (API server on :3001)
echo   pnpm dev:web       (Web UI on :5173)
echo   pnpm dev:worker    (Transcription worker on :8321)
echo.
echo To load the Chrome extension:
echo   1. Open chrome://extensions
echo   2. Enable Developer mode
echo   3. Click "Load unpacked"
echo   4. Select: apps\extension\dist
echo.
