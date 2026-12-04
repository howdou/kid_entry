@echo off
chcp 65001 >nul
cd /d "%~dp0"

set PORT=8080
echo ==================================================
echo   記憶翻翻樂 - 本機遊戲伺服器啟動中...
echo ==================================================
echo.
echo   電腦遊玩網址：http://localhost:%PORT%
echo   (如果要關閉伺服器，直接關掉這個視窗或按 Ctrl+C)
echo.

REM 先開瀏覽器
start "" "http://localhost:%PORT%"

REM 優先使用內建 PowerShell 靜態網頁伺服器（不需要另外裝 Python 或 Node）
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port %PORT%
pause
