@echo off
setlocal
if exist "%~dp0runtime\node.exe" (
  "%~dp0runtime\node.exe" "%~dp0web-6.5\tools\launch.cjs" %*
  if errorlevel 1 (pause & exit /b 1)
  exit /b 0
)
where node >nul 2>nul || (echo Install Node.js 20 or newer first. & pause & exit /b 1)
node "%~dp0web-6.5\tools\launch.cjs" %*
if errorlevel 1 (pause & exit /b 1)
