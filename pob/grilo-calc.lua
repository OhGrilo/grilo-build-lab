-- Grilo Build Lab: calcula uma build no Path of Building sem janela.
-- Uso: luajit grilo-calc.lua <job.json> <saida.json>
-- job: { level, className, ascendName, nodes = {hash...}, weaponSets = {[hash]=set}, groups = {texto...}, items = {{slot, raw}...}, config = {var=valor} }
package.path = "./lua/?.lua;./lua/?/init.lua;" .. package.path
local entrada, saida = ...
dofile("HeadlessWrapper.lua")
local json = require("dkjson")

local function ler(caminho) local f = assert(io.open(caminho, "rb")); local t = f:read("*a"); f:close(); return t end
local job = assert(json.decode(ler(entrada)))
local jobs = job.jobs or { job }
local resultados = {}

local CAMPOS = { "TotalDPS", "CombinedDPS", "FullDPS", "AverageHit", "Speed", "CritChance", "HitChance",
  "Life", "EnergyShield", "Evasion", "Armour", "Spirit", "SpiritUnreserved", "Str", "Dex", "Int",
  "ReqStr", "ReqDex", "ReqInt", "TotalEHP", "FireResist", "ColdResist", "LightningResist", "ChaosResist",
  "Mana", "ManaUnreserved", "MovementSpeedMod", "PassivePointsToWeaponSetPoints", "ExtraPoints" }

for n, j in ipairs(jobs) do
  newBuild()
  build.characterLevel = j.level or 90
  build.characterLevelAutoMode = false
  local tree = build.spec.tree
  local classId = tree.classNameMap[j.className]
  local asc = tree.ascendNameMap[j.ascendName]
  local hashes = {}
  for _, h in ipairs(j.nodes or {}) do hashes[#hashes + 1] = tonumber(h) end
  local sets = {}
  for h, s in pairs(j.weaponSets or {}) do sets[tonumber(h)] = s end
  build.spec:ImportFromNodeList(nil, classId, asc and asc.ascendClassId or 0, 0, hashes, sets, {}, {}, "1_0")
  for _, it in ipairs(j.items or {}) do
    local item = new("Item"):Item(it.raw)
    if item.base then
      build.itemsTab:AddItem(item, true)
      if build.itemsTab.slots[it.slot] then build.itemsTab.slots[it.slot]:SetSelItemId(item.id) end
    end
  end
  build.itemsTab:PopulateSlots()
  for k, v in pairs(j.config or {}) do build.configTab.input[k] = v end
  build.configTab:BuildModList()
  for _, texto in ipairs(j.groups or {}) do build.skillsTab:PasteSocketGroup(texto) end
  build.buildFlag = true
  runCallback("OnFrame")
  local r = { nome = j.nome, alocados = 0, grupos = {} }
  for _ in pairs(build.spec.allocNodes) do r.alocados = r.alocados + 1 end
  -- Cada grupo como habilidade principal.
  for gi, grupo in ipairs(build.skillsTab.socketGroupList) do
    build.mainSocketGroup = gi
    build.buildFlag = true
    runCallback("OnFrame")
    local o = build.calcsTab.mainOutput or {}
    local g = { indice = gi, nome = grupo.displayLabel or grupo.label, gemas = {} }
    for _, gem in ipairs(grupo.gemList) do g.gemas[#g.gemas + 1] = { nome = gem.nameSpec, ok = gem.gemData ~= nil } end
    for _, c in ipairs(CAMPOS) do if type(o[c]) == "number" then g[c] = o[c] end end
    r.grupos[#r.grupos + 1] = g
  end
  resultados[#resultados + 1] = r
end

local f = assert(io.open(saida, "wb"))
f:write(json.encode({ resultados = resultados }, { indent = true }))
f:close()
print("ok", #resultados)
