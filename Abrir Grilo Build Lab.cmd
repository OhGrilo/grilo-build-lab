@echo off
rem Abre o Grilo Build Lab em http://127.0.0.1:5173 (precisa do Node.js instalado).
cd /d "%~dp0"
start "" http://127.0.0.1:5173
node scripts\servidor.mjs
