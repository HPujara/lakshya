@echo off
setlocal
cd /d "%~dp0"
set "AI=python"
if exist ".tmp\booster-env\Scripts\python.exe" set "AI=.tmp\booster-env\Scripts\python.exe"
if not exist "data\local\v5\nav" (
  echo Supply the pinned historical NAV snapshot first. See docs\fund-risk.md.
  exit /b 1
)
if exist ".tmp\vendor\pyarrow" set "PYTHONPATH=%CD%\.tmp\vendor;%PYTHONPATH%"
python research\intake.py || goto fail
python research\monthly.py || goto fail
python research\prepare.py || goto fail
python research\audit.py || goto fail
if exist ".tmp\vendor\pyarrow" (
  python research\columnar.py || goto fail
  if exist ".tmp\vendor\duckdb" (
    python research\reconcile.py || goto fail
  )
)
node research\goal_validation.js || goto fail
python -m unittest discover -s tests -p "test_*.py" || goto fail
set "PYTHONPATH="
"%AI%" research\fund_panel.py || goto fail
"%AI%" research\train_funds.py || goto fail
"%AI%" -m unittest discover -s tests -p test_fund_risk.py || goto fail
node --test tests\*.test.js || goto fail
python research\package_app.py || goto fail
python research\manifest.py || goto fail
echo Ready. Open Lakshya.html or run Start AI.cmd.
exit /b 0
:fail
echo Build or tests failed. See details above.
exit /b 1
