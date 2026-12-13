@echo off
cd /d "%~dp0"
set "HOST_PORT=18081"
set "APP_URL=http://localhost:18081"
docker compose -p a11yscan-public up --build -d
if errorlevel 1 goto failed
for /L %%i in (1,1,45) do (
  curl.exe -fsS -o NUL http://localhost:18081/ 2>NUL && goto ready
  timeout /t 1 /nobreak >NUL
)
:failed
docker compose -p a11yscan-public logs --tail 10
pause
exit /b 1
:ready
start "" "http://localhost:18081/"
