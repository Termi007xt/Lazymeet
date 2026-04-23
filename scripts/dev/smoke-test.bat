@echo off
echo ============================================
echo   Lazymeet - Smoke Test
echo ============================================
echo.

echo [1/5] Checking API server health...
curl -s http://localhost:3001/api/health >nul 2>&1
if %errorlevel% neq 0 (
  echo FAIL: API server not reachable at http://localhost:3001
  echo Start it with: pnpm dev:server
) else (
  echo PASS: API server is running
  curl -s http://localhost:3001/api/health
  echo.
)
echo.

echo [2/5] Checking transcription worker...
curl -s http://localhost:8321/health >nul 2>&1
if %errorlevel% neq 0 (
  echo WARN: Transcription worker not reachable at http://localhost:8321
  echo Start it with: pnpm dev:worker
) else (
  echo PASS: Transcription worker is running
)
echo.

echo [3/5] Checking FFmpeg...
"%FFMPEG_PATH%\ffmpeg.exe" -version >nul 2>&1
if %errorlevel% neq 0 (
  echo WARN: FFmpeg not found at FFMPEG_PATH
  echo Check your .env configuration
) else (
  echo PASS: FFmpeg is available
)
echo.

echo [4/5] Checking Ollama...
curl -s http://localhost:11434/api/version >nul 2>&1
if %errorlevel% neq 0 (
  echo INFO: Ollama not running (optional - rule-based extraction will be used)
) else (
  echo PASS: Ollama is available
)
echo.

echo [5/5] Creating test session...
curl -s -X POST http://localhost:3001/api/sessions/start -H "Content-Type: application/json" -d "{\"title\":\"Smoke Test Session\"}" 2>nul
echo.
echo.
echo Listing sessions:
curl -s http://localhost:3001/api/sessions 2>nul
echo.
echo.

echo ============================================
echo   Smoke test complete
echo ============================================
