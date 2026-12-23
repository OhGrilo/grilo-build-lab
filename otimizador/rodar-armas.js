// Calcula a melhor build de cada arma em cada ascensão e monta os guias.
// Uso: node otimizador/rodar-armas.js [--refazer] [--completar] [--antes=pasta] [--paralelo=14] [--so-endgame] [--armas=bow,staff] [Ascensão ...]
// Depois das armas, calcula o endgame de cada ascensão: a build mais forte entre todas as já calculadas, com itens de topo.
// A build que já existe sempre entra na disputa. --completar refaz só o que falta nela; --antes põe também as de outra pasta.
'use strict';
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { ASCENSOES, ARMA_NOME, LUAJIT, POB, DIR, arquivo, argumentos, arquivoEndgame, argumentosEndgame } = require('./lista.js');
const args = process.argv.slice(2);
const completar = args.includes('--completar'), refazer = completar || args.includes('--refazer');
const pasta = (args.find(a => a.startsWith('--antes=')) || '').slice(8);
const paralelo = Number((args.find(a => a.startsWith('--paralelo=')) || '').split('=')[1]) || Math.max(1, Math.floor(os.cpus().length * 0.45));
const so = args.filter(a => !a.startsWith('--')), soEndgame = args.includes('--so-endgame');
const soArmas = (args.find(a => a.startsWith('--armas=')) || '').slice(8).split(',').filter(Boolean);
const desde = Number((args.find(a => a.startsWith('--desde=')) || '').slice(8)) || 0; // para retomar uma leva interrompida
fs.mkdirSync(DIR, { recursive: true });
const fila = [];
for (const arma of Object.keys(ARMA_NOME)) for (const [c, a] of ASCENSOES) {
  if (a === 'Abyssal Lich' || (so.length && !so.includes(a)) || (soArmas.length && !soArmas.includes(arma))) continue;
  if (desde && fs.existsSync(arquivo(c, a, arma, '*')) && fs.statSync(arquivo(c, a, arma, '*')).mtimeMs > desde) continue; // já refeita nesta leva
  if (!soEndgame && (refazer || !fs.existsSync(arquivo(c, a, arma, '*')))) fila.push([c, a, arma]);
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
  // Endgame: todas as builds já calculadas de cada ascensão disputam com itens de topo (a árvore se redistribui com ouro).
  const filaE = ASCENSOES.filter(([c, a]) => a !== 'Abyssal Lich' && (!so.length || so.includes(a)));
  const rodarE = ([c, a]) => new Promise(ok => {
    const t0 = Date.now(), saida = arquivoEndgame(c, a), tmp = saida + '.tmp', prefixo = path.basename(arquivo(c, a, 'x', '*')).replace(/x-_melhor\.json$/, '');
    const res = fs.readdirSync(DIR).filter(f => f.startsWith(prefixo) && f.endsWith('.json') && !f.includes('_endgame')).map(f => path.join(DIR, f));
    const p = spawn(LUAJIT, argumentosEndgame(c, a, tmp, res), { cwd: POB, stdio: 'ignore' });
    try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* segue na prioridade normal */ }
    const limite = setTimeout(() => p.kill(), 120 * 60 * 1000);
    p.on('close', code => {
      clearTimeout(limite);
      const bom = code === 0 && fs.existsSync(tmp);
      if (bom) fs.renameSync(tmp, saida); else { fs.rmSync(tmp, { force: true }); ruins.push(`${c}/${a}/endgame`); }
      console.log(`endgame ${c}/${a}: ${bom ? 'ok' : 'FALHOU ' + code} em ${Math.round((Date.now() - t0) / 1000)} s`); ok();
    });
  });
  await Promise.all(Array.from({ length: paralelo }, async () => { while (filaE.length) await rodarE(filaE.shift()); }));
  console.log(execFileSync(process.execPath, [path.join(__dirname, 'montar-guias.js')]).toString());
  console.log(ruins.length ? `${ruins.length} FALHARAM (ficou a build que já existia): ${ruins.join(', ')}` : 'nenhuma falha'); process.exitCode = ruins.length ? 1 : 0;
})();
