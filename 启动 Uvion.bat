@echo off
cd /d "%~dp0"
echo Uvion will run at http://127.0.0.1:8765
echo Keep this window open while using the app.
"C:\Program Files\nodejs\node.exe" server.mjs
pause
