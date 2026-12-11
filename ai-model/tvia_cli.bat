@echo off
chcp 65001 >nul
cd /d "%~dp0"
set PYTHONIOENCODING=utf-8
python -X utf8 tvia_cli.py %*
if errorlevel 1 pause
