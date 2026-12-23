-- Usado por testes/testar-ligacoes.js: monta situações de mentira (sem calcular dano) e devolve quais efeitos grilo-ligar.lua liga.
package.path = "./lua/?.lua;./lua/?/init.lua;" .. package.path
local json = require("dkjson")
local f = assert(io.open(arg[1], "rb")) local casos = json.decode(f:read("*a")) f:close()
local sai = {}
local function item(linhas) local t = { explicitModLines = {} } for _, l in ipairs(linhas or {}) do t.explicitModLines[#t.explicitModLines + 1] = { line = l } end return t end
for i, c in ipairs(casos) do
  local gema = { enabled = true, nameSpec = "Teste", gemData = { name = "Teste", tagString = c.tags or (c.magia and "Spell") or "Attack, Melee", gemType = "Attack", grantedEffect = { description = c.desc or "" } } }
  local grupo = { enabled = true, gemList = { gema } }
  for _, s in ipairs(c.suportes or {}) do grupo.gemList[#grupo.gemList + 1] = { enabled = true, nameSpec = s, gemData = { name = s, grantedEffect = { support = true } } } end
  local grupos = { grupo } for _, g in ipairs(c.outras or {}) do grupos[#grupos + 1] = { enabled = true, gemList = { { enabled = true, nameSpec = g.nome, gemData = { name = g.nome, tagString = "Buff", gemType = "Buff", grantedEffect = { description = g.desc } } } } } end
  local slots, itens = { ["Weapon 1"] = { selItemId = 1 } }, { { base = { type = c.arma or "Dagger" } } }
  for s, l in pairs(c.itens or {}) do itens[#itens + 1] = item(l) slots[s] = { selItemId = #itens } end
  local nos = {} for k, l in ipairs(c.pontos or {}) do nos[k] = { id = k, dn = "P" .. k, type = "Notable", sd = { l } } end
  local o = { Speed = 1.5, CritChance = 5 } for k, v in pairs(c.saida or {}) do o[k] = v end
  build = { skillsTab = { socketGroupList = grupos }, mainSocketGroup = 1, itemsTab = { slots = slots, items = itens }, spec = { allocNodes = nos, nodes = nos }, calcsTab = { mainOutput = o } }
  local M = assert(loadfile("grilo-ligar.lua"))({ log = function() end, grupo = function() return grupo end, dps = function() return 0 end })
  M.lerAlocados()
  local rem = c.tira and {} for _, k in ipairs(c.tira or {}) do rem[nos[k]] = true end
  local firme, rajada = M.estadosDe(o, { removeNodes = rem, repSlotName = c.troca and c.troca.slot, repItem = c.troca and item(c.troca.linhas) })
  firme._, rajada._ = false, false -- garante objeto mesmo vazio
  sai[i] = { firme = firme, rajada = rajada }
end
print(json.encode(sai))
