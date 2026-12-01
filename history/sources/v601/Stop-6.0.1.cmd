@echo off
"%~dp0runtime\node.exe" "%~dp0web-6.0.1\tools\stop.cjs"
if errorlevel 1 pause
