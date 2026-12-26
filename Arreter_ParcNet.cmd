@echo off
cd /d "%~dp0"
if exist var\run.lock echo stop>var\stop
