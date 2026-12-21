-- Grilo Build Lab: tira do Path of Building o texto de todas as peças do jogo e o que ele entende de cada linha.
-- Uso (dentro de pob/): luajit grilo-etiquetas.lua <saida.json>
-- Peças: pontos da árvore, pontos de ascensão, gemas, suportes, itens únicos e atributos de item.
-- Para cada linha: o texto, as condições que o Path of Building marca (o que a linha PRECISA),
-- o nome das regras que ela mexe (o que AUMENTA) e se ele entendeu a linha. O "dá" sai do texto, em scripts/gerar-etiquetas.mjs.
package.path = "./lua/?.lua;./lua/?/init.lua;" .. package.path
local saida = ...
dofile("HeadlessWrapper.lua")
local json = require("dkjson")

local NOME_TIPO = {} for nome, n in pairs(SkillType) do NOME_TIPO[n] = nome end

-- Condição marcada pelo Path of Building numa regra: tipo, nome e, se for do inimigo, "inimigo".
local function marcas(lista)
  local out, visto = {}, {}
  local function poe(s) if not visto[s] then visto[s] = true out[#out + 1] = s end end
  for _, m in ipairs(lista or {}) do
    for _, t in ipairs(m) do
      if type(t) == "table" and t.type then
        local quem = (t.actor == "enemy" or t.type == "ActorCondition" and t.actor ~= "player") and "inimigo" or "eu"
        local vars = t.varList or { t.var }
        if t.type == "SkillType" then poe("SkillType:" .. tostring(NOME_TIPO[t.skillType] or t.skillType))
        elseif t.type == "SkillName" then poe("SkillName:" .. tostring(t.skillName or (t.skillNameList and table.concat(t.skillNameList, "|")) or ""))
        elseif t.type == "Condition" or t.type == "ActorCondition" or t.type == "Multiplier" or t.type == "MultiplierThreshold" or t.type == "PerStat" or t.type == "StatThreshold" then
          for _, v in ipairs(vars) do if v then poe(t.type .. ":" .. quem .. ":" .. tostring(v)) end end
          if t.stat then poe(t.type .. ":" .. quem .. ":" .. tostring(t.stat)) end
        end
      end
    end
  end
  return out
end
local function regras(lista)
  local out, visto = {}, {}
  for _, m in ipairs(lista or {}) do
    local n = m.name
    if n == "Keystone" and type(m.value) == "string" then n = "Keystone:" .. m.value end
    if n and not visto[n] then visto[n] = true out[#out + 1] = n end
  end
  return out
end
local function linha(texto, lista, extra)
  return { texto = texto, marcas = marcas(lista), regras = regras(lista), entendida = not extra and lista and #lista > 0 or false }
end

local pecas = {}
-- 1. Árvore e ascensões: o Path of Building já guarda cada linha lida.
do
  local juntas = {}
  for id, n in pairs(build.spec.tree.nodes) do
    if n.sd and #n.sd > 0 and n.dn then
      local tipo = n.ascendancyName and "ascensao" or "no"
      local chave = tipo .. "|" .. n.dn .. "|" .. table.concat(n.sd, "/")
      local p = juntas[chave]
      if not p then
        p = { tipo = tipo, nome = n.dn, ascensao = n.ascendancyName, notavel = n.isNotable or nil, keystone = n.isKeystone or nil, ids = {}, linhas = {} }
        for i, texto in ipairs(n.sd) do local m = n.mods and n.mods[i] or {} p.linhas[#p.linhas + 1] = linha(texto, m.list, m.extra) end
        juntas[chave] = p pecas[#pecas + 1] = p
      end
      p.ids[#p.ids + 1] = id
    end
  end
end
-- 2. Gemas e suportes: descrição e tipos de habilidade (o jogo marca "gasta carga", "precisa de carga" etc.).
do
  local visto = {}
  for _, g in pairs(data.gems) do
    local e = g.grantedEffect
    if e and not e.hidden and g.name and not g.name:find("DNT") and not visto[g.name] then
      visto[g.name] = true
      local tipos = {} for t in pairs(e.skillTypes or {}) do tipos[#tipos + 1] = tostring(NOME_TIPO[t] or t) end table.sort(tipos)
      local stats = {} for _, s in ipairs(e.stats or {}) do stats[#stats + 1] = s end
      for _, set in pairs(e.statSets or {}) do for _, c in ipairs(set.constantStats or {}) do stats[#stats + 1] = c[1] end for _, s in ipairs(set.stats or {}) do stats[#stats + 1] = s end end
      pecas[#pecas + 1] = { tipo = e.support and "suporte" or "gema", nome = g.name, arma = g.weaponRequirements, tags = g.tagString, tiposHabilidade = tipos, statsInternos = stats,
        linhas = { { texto = e.description or "", marcas = {}, regras = {}, entendida = false } } }
    end
  end
end
-- 3. Itens únicos: lidos como item, linha por linha.
do
  local visto = {}
  for tipo, lista in pairs(data.uniques) do
    for _, raw in ipairs(lista) do
      local ok, it = pcall(function() local i = new("Item"):Item(raw) i:BuildModList() return i end)
      if ok and it and it.title and not visto[it.title] then
        visto[it.title] = true
        local p = { tipo = "unico", nome = it.title, base = it.baseName, linhas = {} }
        for _, grupo in ipairs({ it.implicitModLines or {}, it.explicitModLines or {} }) do
          for _, l in ipairs(grupo) do p.linhas[#p.linhas + 1] = linha(l.line, l.modList, l.extra) end
        end
        pecas[#pecas + 1] = p
      end
    end
  end
end
-- 4. Atributos de item (raros, joias, runas, frascos...): cada texto lido pelo leitor do Path of Building.
do
  local visto = {}
  for fonte, mods in pairs(data.itemMods) do
    for _, m in pairs(mods) do
      for _, texto in ipairs(m) do
        local limpo = texto:gsub("%((%-?[%d%.]+)%-(%-?[%d%.]+)%)", "%2")
        if not visto[limpo] then
          visto[limpo] = true
          local lista, extra = modLib.parseMod(limpo)
          pecas[#pecas + 1] = { tipo = "atributo", nome = limpo, fonte = fonte, linhas = { linha(limpo, lista, extra) } }
        end
      end
    end
  end
end

table.sort(pecas, function(a, b) if a.tipo ~= b.tipo then return a.tipo < b.tipo end return a.nome < b.nome end)
local f = assert(io.open(saida, "wb")) f:write(json.encode({ patch = build.spec.tree.treeVersion or "", pecas = pecas })) f:close()
print("pecas", #pecas)
