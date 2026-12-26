// Endgame antes e depois de um recálculo, uma linha por ascensão, com o custo dos únicos e suportes de linhagem. Só lê.
// Uso: node otimizador/comparar-endgame.js <pasta nova> <precos.json> [pasta antiga]
'use strict';
const fs = require('fs'), path = require('path'), nova = process.argv[2], velha = process.argv[4] || path.join(__dirname, 'escolhas');
if (!nova || !process.argv[3]) { console.log('Diga a pasta nova e o arquivo de preços.'); process.exit(2); }
const P = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).itens, ler = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const n = x => Math.round(x).toLocaleString('pt-BR'), pc = (a, b) => (a / b - 1 >= 0 ? '+' : '') + (100 * (a / b - 1)).toFixed(1).replace('.', ',') + '%';
function custo(v) {
  let soma = 0; const sem = []; let raras = 0;
  for (const i of v.itensTopo || []) { const l = String(i.raw || '').split('\n'); if (!/UNIQUE/.test(l[0])) { raras++; continue; } const p = P[l[1] + '|' + l[2]] ?? P[l[1]]; if (p === undefined) sem.push(l[1]); else soma += p; }
  for (const t of (v.linhagem && v.linhagem.trocas) || []) { const p = P[t.entra]; if (p === undefined) sem.push(t.entra); else soma += p; }
  return `${soma.toFixed(1).replace('.', ',')} Div + ${raras} peças raras${sem.length ? `; sem preço: ${sem.join(', ')}` : ''}`;
}
const dados = j => { const v = j && j.vencedor; if (!v) return null; const t = v.linhagem || v.topo || v; return { v: { ...v, linhagem: v.linhagem || j.linhagem }, dps: t.dps, ehp: t.ehp }; };
console.log('| Classe | Ascensão | Habilidade anterior | Nova habilidade | DPS anterior | Novo DPS | Variação | Vida efetiva anterior | Nova vida efetiva | Custo hoje |\n|' + '---|'.repeat(10));
let mudou = 0, total = 0;
for (const f of fs.readdirSync(nova).filter(f => f.endsWith('_endgame.json') && !f.startsWith('_'))) {
  const a = dados(ler(path.join(velha, f))), b = dados(ler(path.join(nova, f))); if (!b) continue; total++;
  const [c, asc] = f.split('-'), igual = a && a.v.gema === b.v.gema && Math.round(a.dps) === Math.round(b.dps) && Math.round(a.ehp) === Math.round(b.ehp); if (!igual) mudou++;
  console.log('| ' + [c, asc, a ? `${a.v.gema} (${a.v.arma})` : 'nenhuma', igual ? 'a mesma' : `${b.v.gema} (${b.v.arma})`, a ? n(a.dps) : '-', n(b.dps), a ? pc(b.dps, a.dps) : '-', a ? n(a.ehp) : '-', n(b.ehp), custo(b.v)].join(' | ') + ' |');
}
console.log(`\n${total} ascensões comparadas, ${mudou} mudaram.`);
