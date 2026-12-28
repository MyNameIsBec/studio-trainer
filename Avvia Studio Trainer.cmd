@echo off
rem Avvia Studio Trainer su Windows: doppio clic. Si ferma con Ctrl+C o chiudendo la finestra.
setlocal
chcp 65001 >nul
title Studio Trainer
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Manca Node.js. Installa la versione LTS da https://nodejs.org e riapri questo file.
  goto errore
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)"
if errorlevel 1 (
  echo Node.js e' troppo vecchio: serve la versione 22.18 o successiva. Installa la LTS da https://nodejs.org
  goto errore
)

if exist node_modules\.package-lock.json goto avvia
echo Primo avvio: installo i componenti. Serve internet, ci vuole qualche minuto.
call npm install
if errorlevel 1 (
  echo L'installazione non e' riuscita. Controlla la connessione e riprova.
  goto errore
)

:avvia
set SO_BROWSER=1
call npm start
if errorlevel 1 goto errore
exit /b 0

:errore
echo.
pause
exit /b 1
