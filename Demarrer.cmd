@echo off
setlocal
cd /d "%~dp0"
set "HOST_PORT=18081"
set "APP_URL=http://localhost:18081"
docker info >nul 2>&1 || goto docker
docker compose version >nul 2>&1 || goto docker
docker compose up -d --wait --wait-timeout 40 || goto failed
for /L %%i in (1,1,25) do (
  curl.exe -fsS --max-time 2 -o NUL http://localhost:18081/dashboard/ 2>NUL && goto ready
  ping -n 2 127.0.0.1 >NUL
)
:failed
echo Echec de A11y Scan. Verifiez le port 18081 et les journaux.
docker compose ps
docker compose logs --tail 8 app worker
pause
exit /b 1
:docker
echo Ouvrez Docker Desktop et attendez le demarrage du moteur Linux.
pause
exit /b 1
:ready
echo A11y Scan est disponible sur http://localhost:18081/
start "" "http://localhost:18081/"
exit /b 0
