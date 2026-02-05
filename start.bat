@echo off
title Encryption Bot v2.0
color 0B

echo ========================================
echo       Encryption Bot v2.0
echo ========================================
echo.
echo Starting bot and dashboard...
echo.

start /B node index.js
timeout /t 2 /nobreak >nul
start /B node dashboard/server.js

echo.
echo Bot is running!
echo Dashboard: http://localhost:3000
echo.
echo Press any key to stop...
pause >nul

taskkill /f /im node.exe