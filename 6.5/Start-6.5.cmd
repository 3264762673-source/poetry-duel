@echo off
where node >nul 2>nul || (echo Install Node.js 20 or newer first. & pause & exit /b 1)
node "%~dp0web-6.5\tools\launch.cjs"
if errorlevel 1 pause
