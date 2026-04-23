@echo off
echo ============================================
echo   Lazymeet - Generate Extension Icons
echo ============================================
echo.
echo This script creates placeholder icons.
echo For production, replace with proper designed icons.
echo.

set ICON_DIR=%~dp0..\..\apps\extension\public\icons
if not exist "%ICON_DIR%" mkdir "%ICON_DIR%"

echo Creating placeholder SVG icons...
echo Note: Chrome requires PNG icons. Use a tool to convert SVGs to PNGs.
echo For development, you can use any 16x16, 48x48, 128x128 PNG files.
echo.
echo Place your icon files at:
echo   %ICON_DIR%\icon-16.png
echo   %ICON_DIR%\icon-48.png
echo   %ICON_DIR%\icon-128.png
echo.
echo Done. For now, creating minimal valid PNGs...

REM Create minimal 1x1 pixel PNG files as placeholders
REM In practice, you'd use proper icons
powershell -Command "$bytes = [Convert]::FromBase64String('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAADklEQVQ4jWNgGAWDAwAACBAAAU9nxGUAAAAASUVORK5CYII='); [IO.File]::WriteAllBytes('%ICON_DIR%\icon-16.png', $bytes)"
powershell -Command "$bytes = [Convert]::FromBase64String('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAADklEQVQ4jWNgGAWDAwAACBAAAU9nxGUAAAAASUVORK5CYII='); [IO.File]::WriteAllBytes('%ICON_DIR%\icon-48.png', $bytes)"
powershell -Command "$bytes = [Convert]::FromBase64String('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAADklEQVQ4jWNgGAWDAwAACBAAAU9nxGUAAAAASUVORK5CYII='); [IO.File]::WriteAllBytes('%ICON_DIR%\icon-128.png', $bytes)"

echo Placeholder icons created.
