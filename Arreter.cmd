@echo off
cd /d "%~dp0"
docker compose stop
if errorlevel 1 (
 echo Arret incomplet. Verifiez Docker Desktop.
 pause
 exit /b 1
)
echo Services arretes. Donnees conservees.
