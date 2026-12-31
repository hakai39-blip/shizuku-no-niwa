@echo off
cd /d "%~dp0"
start "" http://localhost:5230/
node serve.mjs
pause
