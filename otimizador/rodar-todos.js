// Roda o otimizador para todas as classes e ascensões (3 ao mesmo tempo) e monta os guias.
// Uso: node otimizador/rodar-todos.js [--refazer] [Ascensão ...]
'use strict';
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
// O pacote de dois cliques traz o LuaJIT em runtime/; quem instalou pelo winget usa o da pasta de programas.
const LUAJIT = process.env.LUAJIT || [path.join(__dirname, '..', 'runtime', 'luajit', 'luajit.exe'), path.join(process.env.LOCALAPPDATA || '', 'Programs/LuaJIT/bin/luajit.exe')].find(p => require('fs').existsSync(p)) || 'luajit';
const POB = path.join(__dirname, '..', 'pob');
const DIR = path.join(__dirname, 'resultados');
const ETAPA_A = path.join(__dirname, 'etapaA.json');
const PARALELO = 3;

const ASCENSOES = [
  ['Witch', 'Infernalist'], ['Witch', 'Blood Mage'], ['Witch', 'Lich'], ['Witch', 'Abyssal Lich'],
  ['Ranger', 'Deadeye'], ['Ranger', 'Pathfinder'], ['Duelist', 'Master at Arms'], ['Duelist', 'Knight'],
  ['Shadow', 'Assassin'], ['Shadow', 'Infiltrator'], ['Warrior', 'Titan'], ['Warrior', 'Warbringer'], ['Warrior', 'Smith of Kitava'],
  ['Sorceress', 'Stormweaver'], ['Sorceress', 'Chronomancer'], ['Sorceress', 'Disciple of Varashta'],
  ['Huntress', 'Amazon'], ['Huntress', 'Spirit Walker'], ['Huntress', 'Ritualist'],
  ['Mercenary', 'Tactician'], ['Mercenary', 'Witchhunter'], ['Mercenary', 'Gemling Legionnaire'],
  ['Monk', 'Martial Artist'], ['Monk', 'Invoker'], ['Monk', 'Acolyte of Chayula'], ['Druid', 'Oracle'], ['Druid', 'Shaman']
];

const args = process.argv.slice(2);
const refazer = args.includes('--refazer');
const so = args.filter(a => !a.startsWith('--'));
fs.mkdirSync(DIR, { recursive: true });
const arq = (c, a) => path.join(DIR, `${c}-${a.replace(/[^A-Za-z]/g, '')}.json`);
const fila = ASCENSOES.filter(([c, a]) => (!so.length || so.includes(a)) && (refazer || !fs.existsSync(arq(c, a))));
console.log('ascensões na fila:', fila.length);

function rodar([classe, asc]) {
  return new Promise(ok => {
    const t0 = Date.now();
    const p = spawn(LUAJIT, ['grilo-otimizar.lua', 'ascensao', classe, asc, ETAPA_A, arq(classe, asc)], { cwd: POB, stdio: ['ignore', 'ignore', 'ignore'] });
    const limite = setTimeout(() => { console.log(`${classe}/${asc}: passou de 15 min, encerrado`); p.kill(); }, 15 * 60 * 1000);
    p.on('close', code => { clearTimeout(limite); console.log(`${classe}/${asc}: ${code === 0 ? 'ok' : 'falhou ' + code} em ${Math.round((Date.now() - t0) / 1000)} s`); ok(); });
  });
}

(async () => {
  const trabalhando = new Set();
  for (const item of fila) {
    const pr = rodar(item).then(() => trabalhando.delete(pr));
    trabalhando.add(pr);
    if (trabalhando.size >= PARALELO) await Promise.race(trabalhando);
  }
  await Promise.all(trabalhando);
  const { execFileSync } = require('child_process');
  console.log(execFileSync(process.execPath, [path.join(__dirname, 'montar-guias.js')]).toString());
})();
