// A árvore usada nas contas é a do jogo de hoje?
// 1. Toda ligação entre pontos do Path of Building existe no PoE2DB (dados/arvore.js), menos as que pob/grilo-arvore.lua já corta; e nada
//    ali sobra (se o Path of Building for atualizado, a linha tem de sair).
// 2. Em cada build, todo ponto da árvore é alcançado a partir do começo da classe só por pontos que a própria build pega.
// Uso: node testes/testar-arvore.js [pasta das escolhas]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const R = p => path.join(__dirname, '..', p), L = require(R('otimizador/lista.js'));
const pasta = path.resolve(process.argv[2] || R('otimizador/escolhas'));
let ok = 0; const falhas = [];
const teste = (n, c) => { if (c) ok++; else falhas.push(n); };
const w = {}; new Function('window', fs.readFileSync(R('dados/arvore.js'), 'utf8'))(w);
const N = w.ARVORE.nos;

const lua = `local t = dofile("TreeData/1_0/tree.lua")
for id, x in pairs(t.nodes) do
  for _, c in pairs(x.connections or {}) do if tonumber(id) then print("L", id, c.id) end end
  for _, c in pairs(x.classesStart or {}) do print("C", id, c) end
end
for _, p in ipairs(dofile("grilo-arvore.lua").CORTA) do print("X", p[1], p[2]) end`;
const arq = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pqp-arvore-')), 'a.lua'); fs.writeFileSync(arq, lua);
const s = spawnSync(L.LUAJIT, [arq], { cwd: R('pob'), encoding: 'utf8', maxBuffer: 1 << 26 }); fs.rmSync(path.dirname(arq), { recursive: true });
const linhas = s.stdout.trim().split(/\r?\n/).map(l => l.split('\t')), par = (a, b) => Math.min(a, b) + '|' + Math.max(a, b);
const doJogo = new Set(); for (const id in N) for (const o of N[id].l || []) doJogo.add(par(+id, +o));
const doPob = new Set(linhas.filter(l => l[0] === 'L').map(l => par(+l[1], +l[2]))), corta = new Set(linhas.filter(l => l[0] === 'X').map(l => par(+l[1], +l[2])));
const comeco = Object.fromEntries(linhas.filter(l => l[0] === 'C').map(l => [l[2], l[1]]));
teste('o Path of Building não respondeu: ' + (s.stderr || '').slice(0, 200), doPob.size > 5000);
for (const k of doPob) { const [a, b] = k.split('|'); if (N[a] && N[b]) teste(`ligação ${k} (${N[a].n} - ${N[b].n}) só existe no Path of Building`, doJogo.has(k) || corta.has(k)); }
for (const k of corta) teste(`o corte ${k} não é mais necessário`, doPob.has(k) && !doJogo.has(k));

// "Alvo sem veneno" tem de olhar se o alvo está envenenado, e não a quantidade de veneno: a troca é feita na memória, aqui numa cópia de mentira.
const prova = `modLib = { parseModCache = { a = { { { name = "AilmentMagnitude", value = 60, { type = "MultiplierThreshold", actor = "enemy", var = "PoisonStacks", threshold = 1, upper = true } } } }, b = { { { value = 5, { type = "MultiplierThreshold", actor = "enemy", var = "PoisonStacks", threshold = 3 } } } } } }
dofile("grilo-arvore.lua").aplicar({ tree = { nodes = {} }, nodes = {} })
local x, y = modLib.parseModCache.a[1][1][1], modLib.parseModCache.b[1][1][1]
print(x.type == "ActorCondition" and x.var == "Poisoned" and x.neg == true and x.threshold == nil and y.type == "MultiplierThreshold" and y.threshold == 3)
local c = loadfile("Data/ModCache.lua")() local n = 0 for l, m in pairs(c) do if l:find("not Poisoned") and m[1] then n = n + 1 end end print(n)`;
const sp = spawnSync(L.LUAJIT, ['-'], { cwd: R('pob'), encoding: 'utf8', input: prova }).stdout.trim().split(/\r?\n/);
teste('a condição "alvo sem veneno" não foi corrigida', sp[0] === 'true'); teste('nenhuma linha "not Poisoned" nos dados: confira o teste', +sp[1] > 0);

// Pontos que uma regra do jogo deixa pegar sem ligação: a árvore oculta da Oracle (The Unseen Path) e o começo de outra classe (Path Seeker).
const viz = {}; for (const k of new Set([...doJogo, ...doPob])) if (!corta.has(k)) { const [a, b] = k.split('|'); (viz[a] = viz[a] || []).push(b); (viz[b] = viz[b] || []).push(a); }
let builds = 0;
for (const f of fs.readdirSync(pasta).filter(f => f.endsWith('.json') && !f.startsWith('_') && f !== '_endgame-manifesto.json')) {
  let r; try { r = JSON.parse(fs.readFileSync(path.join(pasta, f), 'utf8')); } catch { continue; }
  const v = r.vencedor; if (!v || !v.principal) continue;
  builds++;
  const tem = new Set(v.principal.map(String)), ini = comeco[r.classe], visto = new Set([ini]), fila = [ini];
  if (JSON.stringify(v.ascensao || []).includes('Path Seeker') || (v.ascensao || []).some(i => N[i] && /Path Seeker/.test(N[i].n))) for (const c in comeco) { visto.add(comeco[c]); fila.push(comeco[c]); }
  while (fila.length) for (const o of viz[fila.pop()] || []) if (tem.has(o) && !visto.has(o)) { visto.add(o); fila.push(o); }
  const soltos = [...tem].filter(i => !visto.has(i));
  teste(`${f}: ${soltos.length} pontos sem ligação com o resto: ${soltos.slice(0, 5).map(i => `${(N[i] || {}).n} (${i})`).join(', ')}`, ini && !soltos.length);
}
for (const f of falhas.slice(0, 30)) console.log('FALHOU:', f);
console.log(`árvore: ${doPob.size} ligações e ${builds} builds conferidas, ${ok} ok, ${falhas.length} falhas`);
process.exit(falhas.length || !builds ? 1 : 0);
