@echo off
"%~dp0runtime\node.exe" "%~dp0web-6.35test\tools\stop.cjs"
if errorlevel 1 pause
