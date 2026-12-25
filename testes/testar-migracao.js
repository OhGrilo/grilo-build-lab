// O caminho da build da campanha até a do endgame: todo guia que troca de build tem um caminho calculado para os resultados de hoje, e cada caminho dito
// "fecha" é conferido de novo aqui, sem o motor: pontos ligados, travas, total, e as compras na ordem. Uso: node testes/testar-migracao.js
'use strict';
const fs = require('fs'), path = require('path'), R = p => path.join(__dirname, '..', p), L = require(R('otimizador/lista.js')), M = require(R('otimizador/migrar.js')), O = require(R('otimizador/ordem.js')), Rota = require(R('motor/rota.js'));
const w = {}; new Function('window', fs.readFileSync(R('dados/arvore.js'), 'utf8'))(w); const nos = w.ARVORE.nos, viz = new Map(), poe = (a, b) => { if (!viz.has(a)) viz.set(a, new Set()); viz.get(a).add(b); };
for (const [a, n] of Object.entries(nos)) for (const b of n.l || []) { poe(+a, +b); poe(+b, +a); }
let ok = 0, mudam = 0, abertos = 0; const falhas = [], teste = (n, c) => { if (c) ok++; else falhas.push(n); };
for (const [c, a] of L.ASCENSOES) {
  const g = M.campanha(c, a), e = L.conferirEndgame(c, a).eg; if (!g || !e || M.igual(g.r.vencedor, e.vencedor)) continue; mudam++;
  const m = M.lerMigracao(c, a); teste(`${a}: sem caminho calculado para os resultados de hoje (node otimizador/migrar.js)`, m); if (!m) continue;
  teste(`${a}: caminho que não fecha tem de dizer o motivo`, m.fecha ? !m.pendente.length : m.pendente.length > 0); if (!m.fecha) { abertos++; continue; }
  const A = new Set([...g.r.vencedor.principal, ...g.r.vencedor.ascensao].map(Number)), B = new Set([...e.vencedor.principal, ...e.vencedor.ascensao].map(Number)), tem = new Set(A);
  for (const id of [].concat(m.arvore.tirar || [])) tem.delete(+id);
  const pegar = [].concat(m.arvore.pegar || []).map(Number); for (const id of pegar) tem.delete(id); // os que caíram e voltam
  const total = Math.max(A.size, B.size); let solto = [], preso = [], passou = false;
const comeco = [+Rota.inicioDaClasse(w.ARVORE, w.ARVORE.classes.find(x => x.nome === c)), ...Object.keys(nos).filter(id => nos[id].a && nos[id].f & 16).map(Number)]; for (const id of comeco) tem.add(id);
  pegar.forEach(id => { if (![...(viz.get(id) || [])].some(v => tem.has(v))) solto.push(id); if (O.TRAVAS.has(id) && !O.TRAVAS.get(id).nos.every(x => tem.has(x))) preso.push(id); tem.add(id); if (tem.size - comeco.length > total) passou = true; });
  teste(`${a}: pontos soltos na troca: ${solto.join(', ')}`, !solto.length); teste(`${a}: ponto trancado cedo: ${preso.join(', ')}`, !preso.length); teste(`${a}: passa do total de pontos`, !passou);
  teste(`${a}: a árvore do fim não é a da build nova`, [...B].every(id => tem.has(id)) && [...tem].every(id => B.has(id) || comeco.includes(id)));
  teste(`${a}: no fim falta atributo ou o dano é zero`, m.depoisDaTroca.falta <= 0.01 && m.depoisDaTroca.dps > 0 && m.farm.falta <= 0.01);
  const K = m.trocarDepois, x = K ? m.compras[K - 1] : { farm: m.farm, nova: m.nova }; teste(`${a}: manda trocar para uma build com menos dano`, x.nova.dps >= x.farm.dps);
  teste(`${a}: manda trocar com defesa baixa demais`, x.nova.ehp >= Math.min(0.9 * x.farm.ehp, 104000)); teste(`${a}: peça sem lugar na ordem de vestir`, m.compras.slice(0, K).every(q => m.vestir.includes(q.slot)));
}
teste('nenhum guia troca de build: o teste não mediu nada', mudam > 0);
for (const f of falhas) console.log('FALHOU:', f); console.log(`migração: ${mudam} ascensões trocam de build, ${mudam - abertos} caminhos fecham, ${ok} ok, ${falhas.length} falhas`); process.exitCode = falhas.length ? 1 : 0;
