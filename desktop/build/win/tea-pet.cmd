@echo off
rem Windows: shipped as resources\bin\tea-pet.cmd. Configured but UNTESTED on Windows.
setlocal
set ELECTRON_RUN_AS_NODE=1
"%~dp0..\..\Tea Pet Studio.exe" "%~dp0..\app.asar\dist-electron\cli.js" %*
