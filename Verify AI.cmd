@echo off
setlocal
cd /d "%~dp0"
for /f "delims=" %%a in ('python -c "import sys; print(sys.executable)"') do set "AI=%%a"
if exist ".tmp\booster-env\Scripts\python.exe" set "AI=.tmp\booster-env\Scripts\python.exe"
if not defined LAKSHYA_OLLAMA_MODEL set "LAKSHYA_OLLAMA_MODEL=qwen2.5:3b"
if not exist "data\local\v5\last-run.txt" (
 echo Complete the research build first.
 exit /b 1
)
"%AI%" -c "import mlflow" >nul 2>&1
if errorlevel 1 (
 echo Installing the MLflow tracking dependency in the selected Python environment...
 python -m pip --python "%AI%" install "mlflow>=3.5,<4" || exit /b 1
)
"%AI%" research\train_funds.py --sync-last || exit /b 1
where ollama >nul 2>&1
if errorlevel 1 (
 echo Install Ollama for Windows from https://ollama.com/download/windows and start the app.
 exit /b 1
)
ollama show "%LAKSHYA_OLLAMA_MODEL%" >nul 2>&1
if errorlevel 1 (
 echo Downloading the configured model into the local Ollama library...
 ollama pull "%LAKSHYA_OLLAMA_MODEL%" || exit /b 1
)
echo Running 150 prompts with the installed model. This can take a while.
"%AI%" -m research.eval_llm || exit /b 1
echo The results are in data\local\v5\llm-eval.json.
exit /b 0
