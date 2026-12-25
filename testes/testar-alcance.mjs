// Joias que pegam pontos longe da árvore (pob/grilo-alcance.lua): os pontos fecham, a árvore que sobra continua ligada, trava nenhuma fecha e o ganho dito
// é maior que o mínimo. Conferido aqui sem o motor. Uso: node testes/testar-alcance.mjs   (um cálculo por vez, cerca de 10 s por classe)
import { spawnSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { readFileSync, rmSync } from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const rq = createRequire(import.meta.url), L = rq('../otimizador/lista.js'), O = rq('../otimizador/ordem.js'), Rota = rq('../motor/rota.js'), w = {};
new Function('window', readFileSync(new URL('../dados/arvore.js', import.meta.url), 'utf8'))(w); const viz = new Map(), poe = (a, b) => { if (!viz.has(a)) viz.set(a, new Set()); viz.get(a).add(b); };
for (const [a, n] of Object.entries(w.ARVORE.nos)) for (const b of n.l || []) { poe(+a, +b); poe(+b, +a); }
let ok = 0, achou = 0; const falhas = [], teste = (n, c) => { if (c) ok++; else falhas.push(n); }, lista = x => Array.isArray(x) ? x : [];
const alcanca = (t, ini) => { const v = new Set([ini]), f = [ini]; while (f.length) for (const o of viz.get(f.pop()) || []) if (t.has(o) && !v.has(o)) { v.add(o); f.push(o); } return v; };
for (const [c, a, arma] of [['Ranger', 'Deadeye', 'bow'], ['Witch', 'Infernalist', 'staff'], ['Warrior', 'Titan', 'mace2']]) {
  const de = L.arquivo(c, a, arma, '*'), sai = path.join(os.tmpdir(), `pqp-alcance-${process.pid}.json`), v = JSON.parse(readFileSync(de, 'utf8')).vencedor;
  spawnSync(L.LUAJIT, ['grilo-otimizar.lua', 'alcance', c, a, de, sai], { cwd: L.POB, stdio: 'ignore', windowsHide: true }); const r = JSON.parse(readFileSync(sai, 'utf8')); rmSync(sai);
  teste(`${a}: não testou nada`, r.testadas > 20); const T = new Set(v.principal.map(Number)), ini = +Rota.inicioDaClasse(w.ARVORE, w.ARVORE.classes.find(x => x.nome === c)), antes = alcanca(T, ini);
  for (const j of lista(r.joias)) { achou++; const n = `${a} ${j.nome} ${j.versao}`, tira = new Set(lista(j.tira).map(x => x.id)), fica = new Set([...T].filter(x => !tira.has(x))), v2 = alcanca(fica, ini);
    teste(`${n}: paga menos pontos do que pega`, tira.size >= j.pontos && j.pontos === lista(j.pega).length + j.caminho); teste(`${n}: ponto pego já estava na árvore`, lista(j.pega).every(x => !T.has(x.id)));
    teste(`${n}: solta parte da árvore`, [...antes].every(x => tira.has(x) || v2.has(x))); teste(`${n}: fecha um ponto trancado`, [...fica].every(x => !O.fechado || !T.has(x) || !O.TRAVAS.has(x) || O.TRAVAS.get(x).nos.every(y => fica.has(y) || !T.has(y))));
    teste(`${n}: ganho abaixo do mínimo`, j.valor > 0.02); }
}
teste('nenhuma joia compensou: o teste não mediu nada', achou > 0); for (const f of falhas) console.log('FALHOU:', f); console.log(`alcance: ${achou} joias que compensam, ${ok} ok, ${falhas.length} falhas`); process.exitCode = falhas.length ? 1 : 0;
