
@echo off
setlocal

echo ========================================
echo       Starting SafeSpace Backend
echo ========================================
echo.

cd /d "%~dp0backend"

if not exist "mvnw.cmd" (
    echo ERROR: Maven Wrapper was not found.
    echo Please check that the backend folder exists.
    pause
    exit /b 1
)

if not exist "serviceAccountKey.json" (
    echo ERROR: Firebase service account key was not found.
    echo Please check backend\serviceAccountKey.json
    pause
    exit /b 1
)

REM Firebase credentials
set "GOOGLE_APPLICATION_CREDENTIALS=%CD%\serviceAccountKey.json"

REM JWT secret for local development
if not defined SAFESPACE_JWT_SECRET (
    echo ERROR: SAFESPACE_JWT_SECRET is not configured.
    echo.
    echo Please set it in PowerShell before running this file:
    echo $env:SAFESPACE_JWT_SECRET = "your-secret-of-at-least-32-characters"
    echo.
    pause
    exit /b 1
)

echo Firebase credentials configured.
echo JWT secret configured.
echo Starting Spring Boot...
echo.

call mvnw.cmd spring-boot:run

echo.
echo Backend process has stopped.
pause