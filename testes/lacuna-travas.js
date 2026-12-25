// DEFEITO CONHECIDO, ainda fora da lista que bloqueia a publicação: a busca pega pontos da árvore que só abrem depois de outros (ex.: Path of the Renegade).
// Uso: node testes/lacuna-travas.js   Sai com 1 enquanto houver build campeã com ponto trancado.
const fs = require('fs'), path = require('path'), L = require('../otimizador/lista.js');
const lua = fs.readFileSync(path.join(__dirname, '../pob/TreeData/1_0/tree.lua'), 'utf8'), trava = new Map();
for (const m of lua.matchAll(/\n\t\t\[(\d+)\]=\{([\s\S]*?)\n\t\t\}/g)) {
  const u = /unlockConstraint=\{([\s\S]*?)\n\t\t\t\}/.exec(m[2]); if (!u) continue;
  trava.set(+m[1], { nome: (/name="([^"]*)"/.exec(m[2]) || [])[1], nos: [.../nodes=\{([\s\S]*?)\}/.exec(u[1])[1].matchAll(/=(\d+)/g)].map(x => +x[1]) });
}
if (trava.size < 100) { console.log('não li as travas da árvore:', trava.size); process.exit(2); }
let lidas = 0; const campeas = [], finalistas = [];
for (const f of fs.readdirSync(L.DIR).filter(f => f.endsWith('.json'))) {
  let r; try { r = JSON.parse(fs.readFileSync(path.join(L.DIR, f), 'utf8')); } catch { continue; } if (!r.vencedor) continue; lidas++;
  const ver = v => { const p = new Set([...(v.principal || []), ...(v.ascensao || [])].map(Number)); return [...p].filter(id => trava.has(id) && !trava.get(id).nos.every(x => p.has(x))).map(id => trava.get(id).nome); };
  const c = ver(r.vencedor); if (c.length) campeas.push(`${f.replace('.json', '')}: ${r.vencedor.gema} (${[...new Set(c)].join(', ')})`);
  for (const v of (r.finais || []).slice(1)) if (ver(v).length) finalistas.push(f);
}
console.log({ travas: trava.size, resultados: lidas, campeasComPontoTrancado: campeas.length, finalistas: finalistas.length }); campeas.forEach(x => console.log(' ', x)); process.exit(campeas.length ? 1 : 0);
