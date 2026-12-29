@echo off
setlocal
cd /d "%~dp0"
python research\monthly.py || goto fail
python research\prepare.py || goto fail
python research\audit.py || goto fail
node research\goal_validation.js || goto fail
python -m unittest discover -s tests || goto fail
node --test tests\*.test.js || goto fail
python research\package_app.py || goto fail
python research\manifest.py || goto fail
echo Ready. Open index.html to use Lakshya.
exit /b 0
:fail
echo Build or tests failed. See details above.
pause
exit /b 1