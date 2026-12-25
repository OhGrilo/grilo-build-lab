// Há pontos da árvore que só abrem depois de outros (ex.: Path of the Renegade pede três). Este teste garante que a build nunca fica com um deles trancado.
// 1. No motor: tirar um ponto do caminho até quem destrava leva junto o ponto trancado, para toda trava da árvore comum.
// 2. Nos resultados: nenhuma build (campeã, finalista, segundo conjunto) tem ponto trancado, e a ordem de subida abre a trava antes de pegar o ponto.
// Uso: node testes/testar-travas.js [pasta das escolhas]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const R = p => path.join(__dirname, '..', p), L = require(R('otimizador/lista.js')), pasta = path.resolve(process.argv.slice(2).find(x => !x.startsWith('--')) || L.DIR);
let ok = 0; const falhas = [], teste = (n, c) => { if (c) ok++; else falhas.push(n); };

const lua = `package.path = "./lua/?.lua;./lua/?/init.lua;" .. package.path
dofile("HeadlessWrapper.lua") newBuild() runCallback("OnFrame")
local spec = build.spec dofile("grilo-arvore.lua").aplicar(spec)
for id, n in pairs(spec.nodes) do if n.unlockConstraint then print("T", id, n.dn, table.concat(n.unlockConstraint.nodes, ",")) end end
local function tem(t, x) for _, v in ipairs(t) do if v == x then return true end end return false end
local lista = {} for id, n in pairs(spec.nodes) do if n.unlockConstraint and not n.unlockConstraint.ascendancy then lista[#lista + 1] = n end end
table.sort(lista, function(a, b) return a.id < b.id end)
for _, alvo in ipairs(lista) do
  local function monta() spec:ResetNodes() spec:BuildAllDependsAndPaths()
    for _, id in ipairs(alvo.unlockConstraint.nodes) do local u = spec.nodes[id] if not u.alloc and u.path and #u.path > 0 then spec:AllocNode(u) spec:BuildAllDependsAndPaths() end end
    if not alvo.alloc and alvo.path and #alvo.path > 0 then spec:AllocNode(alvo) spec:BuildAllDependsAndPaths() end return alvo.alloc end
  if monta() then
    local ids = {} for id, n in pairs(spec.allocNodes) do if n.type ~= "ClassStart" and n.type ~= "AscendClassStart" then ids[#ids + 1] = id end end table.sort(ids)
    for _, id in ipairs(ids) do monta() local n = spec.nodes[id] if n.alloc and id ~= alvo.id then
      local avisa = tem(n.depends, alvo) spec:DeallocNode(n)
      local aberto = true for _, u in ipairs(alvo.unlockConstraint.nodes) do if not spec.nodes[u].alloc then aberto = false end end
      print("P", alvo.dn, id, (alvo.alloc and not aberto) and "ficou trancado" or "certo", (not alvo.alloc and not avisa) and "sem aviso" or "certo")
    end end
  else local todos = true for _, u in ipairs(alvo.unlockConstraint.nodes) do if not (spec.nodes[u] and spec.nodes[u].alloc) then todos = false end end print(todos and "N" or "F", alvo.dn, alvo.id) end
end`;
const arq = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pqp-travas-')), 't.lua'); fs.writeFileSync(arq, lua);
const s = spawnSync(L.LUAJIT, [arq], { cwd: R('pob'), encoding: 'utf8', maxBuffer: 1 << 27, windowsHide: true }); fs.rmSync(path.dirname(arq), { recursive: true });
const linhas = (s.stdout || '').split(/\r?\n/).map(l => l.split('\t')), trava = new Map(linhas.filter(l => l[0] === 'T').map(l => [+l[1], { nome: l[2], nos: l[3].split(',').map(Number) }]));
const podas = linhas.filter(l => l[0] === 'P');
teste(`o Path of Building não respondeu: ${trava.size} travas, ${podas.length} podas ${(s.stderr || '').slice(0, 200)}`, trava.size > 100 && podas.length > 5);
for (const l of linhas.filter(l => l[0] === 'N')) teste(`não consegui pegar ${l[1]} para testar`, false);
const fora = linhas.filter(l => l[0] === 'F').map(l => l[1]); if (fora.length) console.log('não testados no motor (quem destrava é de ascensão ou de outra regra): ' + fora.join(', '));
for (const [, nome, id, a, b] of podas) { teste(`${nome}: tirar o ponto ${id} deixou ele trancado na árvore`, a === 'certo'); teste(`${nome}: a conta da poda do ponto ${id} não inclui ele`, b === 'certo'); }

// A lista que o app usa sem o motor (otimizador/travas.json) tem de ser a mesma do Path of Building. Refazer: node testes/testar-travas.js --gravar
const comoArquivo = JSON.stringify({ fonte: 'Path of Building PoE2 (unlockConstraint)', travas: Object.fromEntries([...trava].sort((a, b) => a[0] - b[0])) }, null, 1) + '\n', arqTravas = R('otimizador/travas.json');
if (process.argv.includes('--gravar') && trava.size > 100) fs.writeFileSync(arqTravas, comoArquivo);
teste('otimizador/travas.json está velho', fs.existsSync(arqTravas) && fs.readFileSync(arqTravas, 'utf8').replace(/\r\n/g, '\n') === comoArquivo);
const { religar, tranca } = require(R('otimizador/ordem.js')), aberto = new Map(L.ASCENSOES.map(([c, a]) => { const f = path.basename(L.arquivoEndgame(c, a)), x = L.conferirEndgame(c, a); return [f, x]; }));

let builds = 0;
if (trava.size) for (const f of fs.readdirSync(pasta).filter(f => f.endsWith('.json') && f !== '_endgame-manifesto.json')) {
  let r; try { r = JSON.parse(fs.readFileSync(path.join(pasta, f), 'utf8')); } catch { continue; }
  const v = r.vencedor; if (!v) continue;
  const olha = (b, quem, asc) => {
    if (!b) return; builds++;
    const fechada = (id, t) => trava.has(id) && !trava.get(id).nos.every(x => t.has(x)), A = (b.ascensao || asc || []).map(Number);
    if (b.principal) { const p = new Set([...b.principal.map(Number), ...A]), c = [...p].filter(id => fechada(id, p)).map(id => trava.get(id).nome); teste(`${f} ${quem} ${b.gema || ''}: ponto trancado: ${[...new Set(c)].join(', ')}`, !c.length); }
    const t = new Set(A), cedo = []; for (const p of b.ordem || []) for (const id of p.caminho.map(Number)) { if (fechada(id, t)) cedo.push(trava.get(id).nome); t.add(id); }
    // Resultado antigo com a ordem errada só passa se o app o fecha, ou se o que ele entrega (com a ordem acertada) está certo, com os mesmos pontos.
    if (cedo.length && f.endsWith('_endgame.json') && quem === 'campeã') { const x = aberto.get(f), o = x && x.ok && x.eg.vencedor.ordem, pts = l => l.flatMap(p => p.caminho.map(Number)).sort((m, n) => m - n).join(); if (x && !x.ok || o && !tranca(o, A).length && pts(o) === pts(b.ordem)) { console.log(`${f}: o arquivo tem a ordem errada; ${x.ok ? 'o app mostra a ordem acertada, com os mesmos pontos' : 'o app não mostra este resultado'}`); cedo.length = 0; } }
    teste(`${f} ${quem} ${b.gema || ''}: a ordem de subida pega antes de abrir a trava: ${[...new Set(cedo)].join(', ')}`, !cedo.length);
  };
  olha(v, 'campeã'); (r.finais || []).forEach((x, i) => olha(x, 'finalista ' + i));
}
for (const f of falhas.slice(0, 40)) console.log('FALHOU:', f);
console.log(`travas: ${trava.size} pontos trancados, ${podas.length} podas e ${builds} builds conferidas, ${ok} ok, ${falhas.length} falhas`);
process.exit(falhas.length || !builds ? 1 : 0);
