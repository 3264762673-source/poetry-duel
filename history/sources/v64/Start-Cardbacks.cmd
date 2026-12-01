@echo off
"%~dp0runtime\node.exe" "%~dp0web-6.4-cardbacks\tools\launch.cjs"
if errorlevel 1 pause
