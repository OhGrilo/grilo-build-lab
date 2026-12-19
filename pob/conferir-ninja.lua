local ARQ = arg and arg[1]
package.path = "./lua/?.lua;./lua/?/init.lua;" .. package.path
dofile("HeadlessWrapper.lua")
local caminho = ARQ
local f = io.open(caminho, "rb"); local xml = f:read("*a"); f:close()
-- valores salvos pelo poe.ninja
local salvo = {}
for k, v in xml:gmatch('<PlayerStat stat="([^"]+)" value="([^"]+)"') do salvo[k] = tonumber(v) end
loadBuildFromXML(xml, "ninja")
build.buildFlag = true; runCallback("OnFrame")
local o = build.calcsTab.mainOutput
local campos = {"CombinedDPS","TotalDPS","AverageDamage","Speed","CritChance","Life","Spirit","SpiritUnreserved","Armour","Evasion","DeflectionRating","TotalEHP","PhysicalMaximumHitTaken","FireMaximumHitTaken","ColdMaximumHitTaken","LightningMaximumHitTaken","ChaosMaximumHitTaken","Str","Dex","Int","LifeLeechGainRate","LifeRegenRecovery","FireResist","ColdResist","LightningResist","ChaosResist","EffectiveMovementSpeedMod","LifeCost"}
local ruins = 0
print(string.format("%-26s %14s %14s %8s", "stat", "poe.ninja", "local", "dif%"))
for _, c in ipairs(campos) do
  local a, b = salvo[c], o[c]
  if a or b then
    local d = (a and b and a ~= 0) and (b - a) / math.abs(a) * 100 or 0
    if math.abs(d) > 0.5 then ruins = ruins + 1 end
    print(string.format("%-26s %14s %14s %7.2f%%%s", c, tostring(a and string.format("%.2f",a)), tostring(b and string.format("%.2f",b)), d, math.abs(d) > 0.5 and "  <<" or ""))
  end
end
print("campos fora (>0,5%):", ruins)
local g = build.skillsTab.socketGroupList[build.mainSocketGroup]
print("habilidade principal:", g and g.displayLabel)
local tot, iguais, dif = 0, 0, {}
for k, a in pairs(salvo) do
  local b = o[k]; local nome = k
  if k:match("^Spec:") then b = nil end
  if type(b) == "number" then
    tot = tot + 1
    if math.abs(b - a) <= math.max(0.01, math.abs(a) * 0.001) then iguais = iguais + 1 else dif[#dif+1] = string.format("%s ninja=%.3f local=%.3f", k, a, b) end
  end
end
print(string.format("TODOS OS CAMPOS: %d comparados, %d iguais", tot, iguais))
for _, d in ipairs(dif) do print("  DIF", d) end
-- outras habilidades listadas no poe.ninja
for i, gr in ipairs(build.skillsTab.socketGroupList) do
  if gr.label == nil or true then
    build.mainSocketGroup = i; build.buildFlag = true; runCallback("OnFrame")
    local m = build.calcsTab.mainOutput
    local v = (m.CombinedDPS or 0) > 0 and m.CombinedDPS or (m.TotalDPS or 0)
    if v > 0 then print(string.format("  grupo %d %-28s Combined %.0f Total %.0f AvgHit %.0f Dur %s", i, tostring(gr.displayLabel), m.CombinedDPS or 0, m.TotalDPS or 0, m.AverageHit or m.AverageDamage or 0, tostring(m.Duration))) end
  end
end
