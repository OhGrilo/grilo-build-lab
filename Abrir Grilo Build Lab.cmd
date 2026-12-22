@echo off
rem Abre o Grilo Build Lab em http://127.0.0.1:5173. O pacote de dois cliques traz o Node.js em runtime\; sem ele, usa o instalado.
cd /d "%~dp0"
start "" http://127.0.0.1:5173
if exist "runtime\node.exe" ("runtime\node.exe" scripts\servidor.mjs) else (node scripts\servidor.mjs)
