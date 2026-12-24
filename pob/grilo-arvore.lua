-- Ligações da árvore que o Path of Building desta cópia ainda traz e o jogo já corrigiu. Não mexe nos arquivos dele: corta a
-- ligação na memória, logo depois de abrir a build. Cada linha diz de onde veio a prova. testes/testar-arvore.js compara todas as
-- ligações do Path of Building com as do PoE2DB e acusa se aparecer outra, ou se alguma daqui deixar de ser necessária.
local CORTA = {
  { 37084, 58815 }, -- roda do Greatsword: "Fixed a bug where Passives could skip being allocated on the Greatsword Notable Passive wheel" (histórico do Greatsword no PoE2DB, 1.0.0C)
}
local function tira(lista, serve) for i = #(lista or {}), 1, -1 do if serve(lista[i]) then table.remove(lista, i) end end end
local M = { CORTA = CORTA }
-- "on targets that are not Poisoned" (Low Tolerance, First Sting): o Path of Building lê "com até 1 veneno" e só desliga se alguém digitar
-- a quantidade. O texto do jogo pede alvo sem veneno, e um chefe que apanha de veneno está sempre envenenado. Troca a condição na memória.
local function arruma(lista)
  for _, m in ipairs(type(lista) == "table" and lista or {}) do for _, t in ipairs(type(m) == "table" and m or {}) do
    if type(t) == "table" and t.type == "MultiplierThreshold" and t.actor == "enemy" and t.var == "PoisonStacks" and t.upper and t.threshold == 1 then
      t.type, t.var, t.neg, t.threshold, t.upper = "ActorCondition", "Poisoned", true, nil, nil
    end
  end end
end
function M.aplicar(spec)
  for _, x in pairs(modLib.parseModCache) do if type(x) == "table" then arruma(x[1]) end end
  for _, ns in ipairs({ spec.tree.nodes, spec.nodes }) do for _, n in pairs(ns) do arruma(n.modList) end end
  for _, p in ipairs(CORTA) do for k = 1, 2 do
    local a, b = p[k], p[3 - k]
    local t, n = spec.tree.nodes[a], spec.nodes[a]
    if t then tira(t.linkedId, function(x) return x == b end) end
    if n then tira(n.linked, function(x) return x.id == b end) end
  end end
end
return M
