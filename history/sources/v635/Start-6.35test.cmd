@echo off
"%~dp0runtime\node.exe" "%~dp0web-6.35test\tools\launch.cjs"
if errorlevel 1 pause
