@echo off
"%~dp0runtime\node.exe" "%~dp0web-6.4test\tools\stop.cjs"
if errorlevel 1 pause
