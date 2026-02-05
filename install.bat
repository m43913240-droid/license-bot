@echo off
title Installing Encryption Bot Dependencies
color 0A

echo ========================================
echo    Installing Encryption Bot v2.0
echo ========================================
echo.

echo [1/4] Checking Node.js...
node --version
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed!
    echo Please install Node.js from https://nodejs.org
    pause
    exit
)

echo.
echo [2/4] Installing dependencies...
npm install

echo.
echo [3/4] Setting up database...
if not exist "database" mkdir database
if not exist "encrypted" mkdir encrypted
if not exist "temp" mkdir temp

echo.
echo [4/4] Installation complete!
echo.
echo ========================================
echo    Installation Successful!
echo    Run start.bat to launch the bot
echo ========================================
pause