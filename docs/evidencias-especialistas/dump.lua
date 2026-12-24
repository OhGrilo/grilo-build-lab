package.path = "./lua/?.lua;./lua/?/init.lua;" .. package.path
local saida = arg[1]

dofile("HeadlessWrapper.lua")
local json = require("dkjson")
local inv = {} for k, v in pairs(SkillType) do inv[v] = k end
local function exp(l) local r = {} for i, x in ipairs(l or {}) do r[i] = inv[x] or tostring(x) end return setmetatable(r, { __jsontype = "array" }) end
local function set(l) local r = {} for k, v in pairs(l or {}) do if v then r[#r + 1] = inv[k] or tostring(k) end end table.sort(r) return setmetatable(r, { __jsontype = "array" }) end
local t = { gems = {}, skills = {} }
for id, g in pairs(data.gems) do
  t.gems[id] = { name = g.name, efeito = g.grantedEffectId, extra = setmetatable({}, { __jsontype = "array" }), str = g.reqStr, dex = g.reqDex, int = g.reqInt, tier = g.Tier, familia = g.gemFamily, tipo = g.gemType, tags = g.tagString, max = g.naturalMaxLevel, variante = g.variantId }
  for i = 1, 9 do local e = g["additionalGrantedEffectId" .. i] if e then table.insert(t.gems[id].extra, e) end end
end
for id, s in pairs(data.skills) do
  local niveis = {} for n, l in pairs(s.levels or {}) do if type(n) == "number" and n <= 20 then niveis[tostring(n)] = { req = l.levelRequirement, cd = l.cooldown, esp = l.spiritReservationFlat, mana = l.cost and l.cost.Mana } end end
  t.skills[id] = { name = s.name, sup = s.support and true or false, tipos = set(s.skillTypes), min = set(s.minionSkillTypes), req = exp(s.requireSkillTypes), exc = exp(s.excludeSkillTypes), add = exp(s.addSkillTypes), nao = s.cannotBeSupported and true or false, ign = s.ignoreMinionTypes and true or false, desc = s.description, niveis = niveis, cast = s.castTime }
end
local f = io.open(saida, "wb") f:write(json.encode(t)) f:close()
print("ok")
