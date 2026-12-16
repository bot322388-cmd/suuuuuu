REM Staged Windows command wrapper for optimize images.
@echo off
powershell -ExecutionPolicy Bypass -File "%~dp0optimize-images.ps1" %*
