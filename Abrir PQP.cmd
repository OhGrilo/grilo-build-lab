@echo off
rem Abre o PQP em http://127.0.0.1:5173. O pacote de dois cliques traz o Node.js em runtime\; sem ele, usa o instalado.
cd /d "%~dp0"
start "" http://127.0.0.1:5173
rem Codigo 75: o app se atualizou e pediu para abrir de novo. Tudo num bloco so, porque este arquivo tambem pode ser trocado.
for /l %%i in (0,0,1) do (
  if exist "runtime\node.exe" ("runtime\node.exe" scripts\servidor.mjs) else (node scripts\servidor.mjs)
  if not errorlevel 75 exit
)
