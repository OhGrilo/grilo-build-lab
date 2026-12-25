// Quem gasta carga só sai da disputa livre quando a habilidade que junta a carga, sozinha, chegou até o fim e rende igual ou mais.
// Uso: node testes/testar-coadjuvante.js [pasta de resultados]   Sem a pasta, confere só a regra (rápido, sem Path of Building).
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const L = require('../otimizador/lista.js'), POB = path.join(__dirname, '../pob');
let ok = 0, falhas = 0; const teste = (n, c, d) => { if (c) ok++; else { falhas++; console.log('FALHA', n, d === undefined ? '' : JSON.stringify(d)); } };
// O mesmo arquivo que o motor carrega, com casos montados à mão. Os nomes A e B são de propósito: a regra não pode conhecer habilidade nenhuma.
const lua = `
local M = assert(loadfile("grilo-ciclo.lua"))({})
local function gasta(dela, nota, x) local c = { gema = "A", nota = nota, ciclo = { dps = 100, dela = dela, enquanto = { gema = "B" } } } for k, v in pairs(x or {}) do c[k] = v end return c end
local function comum(gema, nota, x) local c = { gema = gema, nota = nota } for k, v in pairs(x or {}) do c[k] = v end return c end
local function sai(c, ...) local l = { c, ... } if not M.coadjuvante then return "sem regra" end return M.coadjuvante(c, l) and "sai" or "fica" end
print("ajudante fora da disputa", sai(gasta(49.6, 19.78), comum("C", 19.6)), "fica")
print("ajudante rende menos", sai(gasta(40, 19.5), comum("B", 19.3)), "fica")
print("ajudante rende mais", sai(gasta(10, 19.5), comum("B", 19.6)), "sai")
print("empate exato", sai(gasta(10, 19.5), comum("B", 19.5)), "sai")
print("faz a maior parte", sai(gasta(60, 19.5), comum("B", 19.6)), "fica")
print("ajudante com atributo faltando", sai(gasta(10, 19.5), comum("B", 19.6, { faltaAtributos = 5 })), "fica")
print("ajudante de outro caminho", sai(gasta(10, 19.5), comum("B", 19.6, { vida1 = true })), "fica")
print("ajudante que tambem gasta", sai(gasta(10, 19.5), comum("B", 19.6, { ciclo = { dps = 1 } })), "fica")
print("sem fonte nao e assunto desta regra", sai(gasta(10, 19.5, { ciclo = { semFonte = true } }), comum("B", 19.6)), "fica")
print("quem nao gasta", sai(comum("B", 19.5), comum("B", 19.6)), "fica")
local function estado(l, g) for _, x in ipairs(l) do if x.gema == g then return x.estado end end end
if not M.decisoes then print("estados", "sem lista", "impossivel pendente pendente avaliada avaliada") else
  local t = { { e = { gema = "A" }, notaP = 17 }, { e = { gema = "P" }, notaP = 16 }, { e = { gema = "Q" } }, { e = { gema = "I" }, notaP = 15 } }
  local d = M.decisoes(t, { comum("C", 19.6) }, { { f = gasta(10, 19.5), por = comum("B", 19.6) } }, { I = "semFonte" })
  print("estados", table.concat({ estado(d, "I"), estado(d, "P"), estado(d, "Q"), estado(d, "A"), estado(d, "C") }, " "), "impossivel pendente pendente avaliada avaliada")
  -- a campeã é medida de novo sem os efeitos depois de ganhar (19,3): a lista usa a nota da disputa (19,8)
  local m = M.decisoes({}, { comum("C", 19.3), comum("D", 19.6) }, {}, {}, 19.8) print("mesma regua", m[1].nota .. " " .. m[2].motivo, "19.8 nota menor que a da campeã")
end`;
const arq = path.join(require('os').tmpdir(), `pqp-coadjuvante-${process.pid}.lua`); fs.writeFileSync(arq, lua);
const r = spawnSync(L.LUAJIT, [arq], { cwd: POB, encoding: 'utf8', windowsHide: true }); fs.rmSync(arq);
teste('a regra carrega sem o Path of Building', r.status === 0, (r.stderr || String(r.error || '')).slice(0, 300));
for (const l of (r.stdout || '').split(/\r?\n/).filter(Boolean)) { const [n, veio, quer] = l.split('\t'); teste(n, veio === quer, { veio, quer }); }
const motor = fs.readFileSync(path.join(POB, 'grilo-otimizar.lua'), 'utf8');
teste('a busca usa esta regra', /ciclo\.coadjuvante\(/.test(motor) && !/\(c\.dela or 0\) < 0\.5 \* c\.dps/.test(motor));
// Com resultados novos: nenhuma descartada pode ter nota maior que a campeã, e todo candidato diz em que estado ficou.
if (process.argv[2]) for (const f of fs.readdirSync(process.argv[2]).filter(f => /_melhor\.json$/.test(f))) {
  const x = JSON.parse(fs.readFileSync(path.join(process.argv[2], f), 'utf8')); if (!x.vencedor) continue; const d = x.decisoes || [], v = L.comNota(x.vencedor);
  teste(f + ': diz o estado de cada candidata', d.length > 0 && d.every(y => ['avaliada', 'pendente', 'impossivel'].includes(y.estado) && y.motivo) && x.triagem.every(t => d.some(y => y.gema === t.gema)));
  teste(f + ': a campeã aparece com a nota da disputa', d.filter(y => y.motivo === 'campeã').length === 1 && d.every(y => y.estado !== 'avaliada' || y.vida1 || /falta atributo/.test(y.motivo) || y.nota <= d.find(z => z.motivo === 'campeã').nota + 1e-9));
  teste(f + ': nenhuma descartada rende mais que a campeã', d.every(y => !y.cortada || y.nota <= v + 0.03), d.filter(y => y.cortada));
}
console.log(`${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
