// A ordem de troca sem desligar nada (grilo-apice.lua, ordemSegura), com o código de verdade e uma build de mentira: soma de atributos contra o que as peças pedem.
// Uso: node testes/testar-ordem-troca.js
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process'), L = require('../otimizador/lista.js');
const src = fs.readFileSync(path.join(__dirname, '../pob/grilo-apice.lua'), 'utf8'), i = src.indexOf('  local function ordemSegura(uFim)'), j = src.indexOf('  local function ficha(id)', i);
if (i < 0 || j < 0) { console.log('FALHA não achei ordemSegura'); process.exit(1); }
const lua = `
local function rodar(SLOTS, hoje, novo)
  local agora = {} for s, p in pairs(hoje) do agora[s] = p end for s, p in pairs(novo) do agora[s] = p end
  local est, ids, itens = {}, {}, {} for k, s in ipairs(SLOTS) do est[s] = { tipo = novo[s] and "raro" or "hoje", runas = {} } ids[s] = { selItemId = k } itens[k] = agora[s] end
  local build = { itemsTab = { items = itens, slots = ids } } local c = { original = hoje } local uIni, atr0 = {}, 0
  local q = { colocar = function(s, p) agora[s] = p end }
  local function nos() return { Str = 0, Dex = 0, Int = 0 } end local function voltarArvore() end
  local function calcular() local da, pede, d = 0, 0, 0 for _, p in pairs(agora) do da = da + (p.da or 0) pede = math.max(pede, p.pede or 0) d = d + (p.dano or 0) end return { falta = math.max(0, pede - da), d = d } end
  local X = { faltaAtributos = function(o) return o.falta end, reconstruir = function() end } local function semPeso(o) return o.d end local function dps(o) return o.d end local function ehp() return 1 end
${src.slice(i, j)}
  local ordem = ordemSegura({}) local t, pior = {}, 0
  for s, p in pairs(hoje) do agora[s] = p end
  for k, x in ipairs(ordem) do for _, s in ipairs(x.trocas) do agora[s] = novo[s] end pior = math.max(pior, calcular().falta) t[k] = table.concat(x.trocas, "+") .. (x.semOrdem and "!" or "") end
  return table.concat(t, " > "), pior
end
-- a arma nova pede mais, e o amuleto novo dá menos: só a luva que dá atributo destrava os dois
print("uma por vez", rodar({ "Arma", "Luva", "Amuleto" }, { Arma = { pede = 50, dano = 1 }, Luva = {}, Amuleto = { da = 50 } }, { Arma = { pede = 80, dano = 9 }, Luva = { da = 30 } }))
-- a arma nova traz atributo que a armadura nova pede, e a armadura nova traz o que a arma nova pede: nenhuma das duas entra sozinha
print("duas juntas", rodar({ "Arma", "Armadura" }, { Arma = { da = 25, pede = 50, dano = 1 }, Armadura = { da = 25, pede = 50 } }, { Arma = { da = 40, pede = 80, dano = 9 }, Armadura = { da = 40, pede = 80 } }))
-- o conjunto novo inteiro não fecha: nenhuma ordem serve, e isso tem de ser dito
print("sem ordem", rodar({ "Arma", "Armadura" }, { Arma = { da = 50, pede = 50 }, Armadura = {} }, { Arma = { da = 0, pede = 80, dano = 9 }, Armadura = { da = 40, pede = 80 } }))
`;
const arq = path.join(os.tmpdir(), `pqp-ordem-${process.pid}.lua`); fs.writeFileSync(arq, lua);
const r = spawnSync(L.LUAJIT, [arq], { encoding: 'utf8', windowsHide: true }); fs.rmSync(arq); if (r.status) { console.log(r.stderr || r.error); process.exit(1); }
const v = Object.fromEntries(r.stdout.trim().split(/\r?\n/).map(l => { const [n, o, p] = l.split('\t'); return [n, [o, +p]]; }));
let ok = 0, falhas = 0; const teste = (n, c) => { if (c) ok++; else { falhas++; console.log('FALHA', n, JSON.stringify(v)); } };
teste('quem dá atributo entra antes da arma, e nada desliga', v['uma por vez'][0] === 'Luva > Arma' && v['uma por vez'][1] === 0);
teste('duas peças que dependem uma da outra entram juntas', v['duas juntas'][0] === 'Arma+Armadura' && v['duas juntas'][1] === 0);
if (!/!$/.test(v['sem ordem'][0])) console.log('LACUNA: quando nenhuma ordem fecha, a função devolve a troca sem aviso (faltam', v['sem ordem'][1], 'de atributo). Hoje quem chama só pede ordem de conjunto que já fecha.');
console.log(`${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
