// Calcula a melhor build de cada arma em cada ascensão e monta os guias.
// Uso: node otimizador/rodar-armas.js [--refazer] [--completar] [--antes=pasta] [--paralelo=14] [Ascensão ...]
// A build que já existe sempre entra na disputa. --completar refaz só o que falta nela; --antes põe também as de outra pasta.
'use strict';
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { ASCENSOES, ARMA_NOME, LUAJIT, POB, DIR, arquivo, argumentos } = require('./lista.js');
const args = process.argv.slice(2);
const completar = args.includes('--completar'), refazer = completar || args.includes('--refazer');
const pasta = (args.find(a => a.startsWith('--antes=')) || '').slice(8);
const paralelo = Number((args.find(a => a.startsWith('--paralelo=')) || '').split('=')[1]) || Math.max(1, Math.floor(os.cpus().length * 0.45));
const so = args.filter(a => !a.startsWith('--'));
fs.mkdirSync(DIR, { recursive: true });
const fila = [];
for (const arma of Object.keys(ARMA_NOME)) for (const [c, a] of ASCENSOES) {
  if (a === 'Abyssal Lich' || (so.length && !so.includes(a))) continue;
  if (refazer || !fs.existsSync(arquivo(c, a, arma, '*'))) fila.push([c, a, arma]);
}
console.log('combinações na fila:', fila.length, 'ao mesmo tempo:', paralelo);
let feitas = 0; const ruins = [], total = fila.length;
function rodar([c, a, arma]) {
  return new Promise(ok => {
    const t0 = Date.now(), saida = arquivo(c, a, arma, '*'), tmp = saida + '.tmp';
    const antes = [saida, pasta && path.join(path.resolve(pasta), path.basename(saida))].filter(f => f && fs.existsSync(f));
    const p = spawn(LUAJIT, argumentos(c, a, arma, '*', tmp, antes, completar), { cwd: POB, stdio: 'ignore' });
    try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* segue na prioridade normal */ }
    const limite = setTimeout(() => p.kill(), 120 * 60 * 1000);
    p.on('close', code => {
      clearTimeout(limite);
      const bom = code === 0 && fs.existsSync(tmp);
      if (bom) fs.renameSync(tmp, saida); else { fs.rmSync(tmp, { force: true }); ruins.push(`${c}/${a}/${arma}`); }
      console.log(`${++feitas}/${total} ${c}/${a}/${arma}: ${bom ? 'ok' : 'FALHOU ' + code} em ${Math.round((Date.now() - t0) / 1000)} s`); ok();
    });
  });
}
(async () => {
  const operarios = Array.from({ length: paralelo }, async () => { while (fila.length) await rodar(fila.shift()); });
  await Promise.all(operarios);
  console.log(execFileSync(process.execPath, [path.join(__dirname, 'montar-guias.js')]).toString());
  console.log(ruins.length ? `${ruins.length} FALHARAM (ficou a build que já existia): ${ruins.join(', ')}` : 'nenhuma falha'); process.exitCode = ruins.length ? 1 : 0;
})();
