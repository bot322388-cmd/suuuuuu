REM Windows command wrapper for the image optimization script.
@echo off
powershell -ExecutionPolicy Bypass -File "%~dp0optimize-images.ps1" %*
