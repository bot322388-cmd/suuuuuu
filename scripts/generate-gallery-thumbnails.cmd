REM Windows command wrapper for the gallery thumbnail generation script.
@echo off
powershell -ExecutionPolicy Bypass -File "%~dp0generate-gallery-thumbnails.ps1" %*
