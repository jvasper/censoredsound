@echo off
echo Starting MusicApp...

start "Server" cmd /k "cd /d %~dp0music-app\server && node index.js"

timeout /t 2 /nobreak >nul

start "Client" cmd /k "cd /d %~dp0music-app\client && npm run dev"

timeout /t 4 /nobreak >nul

start "" "http://localhost:5173"
