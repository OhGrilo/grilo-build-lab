// Quem a busca deixaria de lado? Roda a prévia de TODAS as habilidades de uma arma e mostra o lugar de cada uma na triagem e na prévia.
// Uso: node testes/medir-previas.mjs <classe> <ascensão> <arma> <saída.json>   (um processo só, prioridade mínima; não toca nos resultados do app)
import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import os from 'node:os'; import { readFileSync } from 'node:fs'; import { resolve } from 'node:path';
const L = createRequire(import.meta.url)('../otimizador/lista.js'), [,, c, a, arma, sai] = process.argv, t0 = Date.now(), saida = resolve(sai);
const p = spawn(L.LUAJIT, ['grilo-otimizar.lua', 'escolha', c, L.ascCalculo(a), L.ETAPA_A, saida, arma, '*', '', 'previas'], { cwd: L.POB, stdio: 'ignore', windowsHide: true });
os.setPriority(p.pid, os.constants.priority.PRIORITY_LOW);
p.on('close', cod => { if (cod) { console.log('falhou', cod); process.exit(1); } const l = JSON.parse(readFileSync(saida)).previas; console.log(`${c}/${a}/${arma}: ${l.length} habilidades em ${Math.round((Date.now() - t0) / 1000)} s`); l.forEach((x, i) => console.log(`${String(i + 1).padStart(2)} ${x.gema}${x.gasta ? ' (gasta recurso)' : ''} · triagem ${x.lugar}ª · prévia ${x.previa?.toFixed(3) ?? "falhou"} ${x.regras ? JSON.stringify(x.regras) : ""} · ${Math.round(x.segundos)} s`)); });
