REM Staged Windows command wrapper for generate gallery thumbnails.
@echo off
powershell -ExecutionPolicy Bypass -File "%~dp0generate-gallery-thumbnails.ps1" %*
