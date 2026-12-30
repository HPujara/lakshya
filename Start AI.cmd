@echo off
setlocal
cd /d "%~dp0"
set "AI=python"
if exist ".tmp\booster-env\Scripts\python.exe" set "AI=.tmp\booster-env\Scripts\python.exe"
if not exist "..\Lakshya.html" (
  echo Build the local application first.
  exit /b 1
)
echo Open http://127.0.0.1:8765 in your browser. Press Ctrl+C to stop.
echo Ollama mode requires a running local model. Default model is qwen2.5:3b.
"%AI%" -m research.service
exit /b %ERRORLEVEL%
