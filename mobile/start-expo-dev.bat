@echo off
setlocal
cd /d "%~dp0"

echo Detecting Wi-Fi IPv4 address...

for /f %%A in ('powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias Wi-Fi).IPAddress"') do set "IP=%%A"

if not defined IP (
    echo ERROR: Could not detect Wi-Fi IPv4 address.
    pause
    exit /b 1
)

set "EXPO_PUBLIC_API_URL=http://%IP%:8080"
echo Using API: %EXPO_PUBLIC_API_URL%
echo Starting SafeSpace Development App...

call npx expo start --dev-client --clear

pause
