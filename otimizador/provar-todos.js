// Mede, em cada build já calculada, o que se perde sem cada peça (pontos, suportes e itens). O resto do resultado não muda.
// Uso: node otimizador/provar-todos.js [--refazer] [--paralelo=8]
'use strict';
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { LUAJIT, POB, DIR, ascCalculo } = require('./lista.js');
const args = process.argv.slice(2), refazer = args.includes('--refazer');
const paralelo = Number((args.find(a => a.startsWith('--paralelo=')) || '').split('=')[1]) || Math.max(1, Math.floor(os.cpus().length / 4));
const ler = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const fila = fs.readdirSync(DIR).filter(f => f.endsWith('.json') && !f.includes('_endgame')).map(f => path.join(DIR, f)).filter(f => { const v = ler(f).vencedor; return v && (refazer || !v.prova); });
// Mesmo formato que o Lua grava, para o histórico do Git mostrar só o que mudou.
const texto = (x, n = 0) => {
  const i = '  '.repeat(n + 1), q = '  '.repeat(n);
  if (Array.isArray(x)) return '[' + x.map(y => texto(y, n + 1)).join(',') + ']';
  if (!x || typeof x !== 'object') return JSON.stringify(x);
  const k = Object.keys(x); return k.length ? '{\n' + k.map(a => `${i}${JSON.stringify(a)}:${texto(x[a], n + 1)}`).join(',\n') + `\n${q}}` : '{}';
};
const total = fila.length, ruins = []; let feitas = 0;
const rodar = f => new Promise(fim => {
  const r = ler(f), tmp = f.replace(/\.json$/, '.p.tmp');
  const p = spawn(LUAJIT, ['grilo-otimizar.lua', 'provar', r.classe, ascCalculo(r.ascensao), f, tmp], { cwd: POB, stdio: 'ignore', windowsHide: true });
  try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* segue na prioridade normal */ }
  const limite = setTimeout(() => p.kill(), 180e3);
  p.on('close', c => {
    clearTimeout(limite); let bom = false;
    try { const n = ler(tmp).vencedor; if (c === 0 && n.prova && n.gema === r.vencedor.gema) { r.vencedor.prova = n.prova; if (n.variantes) r.vencedor.variantes = n.variantes; fs.writeFileSync(f, texto(r)); bom = true; } } catch { /* fica como estava */ }
    fs.rmSync(tmp, { force: true }); if (!bom) ruins.push(path.basename(f));
    if (++feitas % 25 === 0 || feitas === total) console.log(`${feitas}/${total}`); fim();
  });
});
Promise.all(Array.from({ length: paralelo }, async () => { while (fila.length) await rodar(fila.shift()); })).then(() => { console.log(`${total - ruins.length} ok, ${ruins.length} falhas`, ruins.join(' ')); process.exit(ruins.length ? 1 : 0); });
