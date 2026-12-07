@echo off
setlocal
cd /d "%~dp0"

echo Starting SafeSpace Backend...
echo Using Maven Wrapper...

cd /d "%~dp0backend"

if not exist "mvnw.cmd" (
    echo ERROR: Maven Wrapper was not found.
    pause
    exit /b 1
)

call mvnw.cmd spring-boot:run

pause
