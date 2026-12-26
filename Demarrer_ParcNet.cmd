@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
title ParcNet - Gestion et suivi des equipements reseau
set "PHP=C:\xampp\php\php.exe"
if not exist "%PHP%" set "PHP=php"
"%PHP%" demarrage.php --open
if errorlevel 1 pause
