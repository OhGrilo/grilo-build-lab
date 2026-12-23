-- Grilo Build Lab: "quero trocar esta peça". Para cada peça que a pessoa usa hoje, monta a menor lista de atributos que já supera
-- a peça atual na build dela, sem perder o que sustenta a build. Tudo é medido antes de qualquer outra mudança.
-- Carregado pelo grilo-otimizar.lua; X traz as funções do otimizador.
local X = ...
local max, min, floor, ceil = math.max, math.min, math.floor, math.ceil
local nota, dps, ehp, calcular = X.nota, X.dps, X.ehp, X.calcular
local function r1(x) return floor(x * 10 + 0.5) / 10 end
local NUM = "%d+%.?%d*"
local function molde(l) return (l:gsub("%(%-?[%d%.]+%-%-?[%d%.]+%)", "#"):gsub(NUM, "#"):gsub("[+-]#", "#"):lower():gsub("^%s+", ""):gsub("%s+$", "")) end
local function piso(l) return (l:gsub("%((%-?[%d%.]+)%-%-?[%d%.]+%)", "%1")) end -- menor valor da faixa: a busca pede "a partir de"
local function valorDe(l) local a, b = l:match("(" .. NUM .. ") to (" .. NUM .. ")") if a then return (tonumber(a) + tonumber(b)) / 2 end return tonumber(l:match(NUM)) end
-- Defesa e dano da própria peça entram na busca pelo total, porque a base pode ser outra.
local function defesaLocal(l) return l:find("increased [%a ,]*Armour") or l:find("increased [%a ,]*Evasion") or l:find("increased [%a ,]*Energy Shield$") or l:find("^%+%d+ to Armour$") or l:find("^%+%d+ to Evasion Rating$") or l:find("^%+%d+ to maximum Energy Shield$") end
local function danoLocal(l) return l:find("^Adds %d+ to %d+ %a+ [Dd]amage$") or l:find("increased Physical Damage$") or l:find("increased Attack Speed$") end
-- Linhas que a conta não mede direito, mas que seguram o funcionamento da build.
local SUSTENTA = { "[Ll]eech", "Movement Speed", "to Level of all", "Charges? ", "as Extra", "[Cc]hance to", "Impale", "Wither" }
local function sustenta(l) if l:find("reduced") then return false end for _, t in ipairs(SUSTENTA) do if l:find(t) then return true end end return false end

local TEXTOS
local function idPorTexto(l, aLocal)
  if not TEXTOS then TEXTOS = {} for _, g in ipairs(require("Data.TradeSiteStats")) do for _, e in ipairs(g.entries or {}) do if e.id:find("^explicit%.") then local k = molde(e.text) TEXTOS[k] = TEXTOS[k] or e.id end end end end
  local k = molde(l)
  return aLocal and TEXTOS[k .. " (local)"] or TEXTOS[k] or TEXTOS[k .. " (local)"]
end

-- Que defesas a árvore desta build aproveita (armadura, evasão, escudo de energia). Só elas entram nas sugestões: pedir armadura
-- para quem acumula evasão é jogar fora os pontos da pessoa. nil = a árvore não investe em nenhuma, e aí vale o que a conta medir.
local DEFESAS = { Armour = "Armour", Evasion = "Evasion", EnergyShield = "Energy Shield" }
local FAMILIA
local function lerFamilia()
  local t, maior = { Armour = 0, Evasion = 0, EnergyShield = 0 }, 0
  for _, n in pairs(build.spec.allocNodes) do for _, l in ipairs(n.sd or {}) do
    if not l:find("Broken Armour") and not l:find("Break") and not l:find("[Ee]nem") then
      local pct = tonumber(l:match("^(%d+)%% increased"))
      for k, nome in pairs(DEFESAS) do if l:find(nome, 1, true) then
        if pct and not l:find("while you have Energy Shield") or pct and k ~= "EnergyShield" then t[k] = t[k] + pct
        elseif l:find("of " .. nome) or l:find("Item " .. nome) or l:find("onverts? ") or l:find("maximum " .. nome) and l:find("%% of") then t[k] = t[k] + 15 end -- vira outra coisa: desvio, limiar, mana
      end end
    end
  end end
  for _, v in pairs(t) do maior = max(maior, v) end
  FAMILIA = nil
  if maior > 0 then FAMILIA = {} for k, v in pairs(t) do FAMILIA[k] = v >= 0.3 * maior or nil end end
  for _, n in pairs(FAMILIA and build.spec.allocNodes or {}) do for _, l in ipairs(n.sd or {}) do -- Iron Reflexes: a evasão dos itens vira armadura
    local de, para = l:match("Converts? all (%a+)%s?%a* to (%a+)")
    for k, nome in pairs(DEFESAS) do for k2, nome2 in pairs(DEFESAS) do if de and nome:find("^" .. de) and nome2:find("^" .. para) and FAMILIA[k2] then FAMILIA[k] = true end end end
  end end
  return t, FAMILIA
end
local function foraDaArvore(l) -- linha de defesa que a árvore não aproveita
  if not FAMILIA then return false end
  local tem, serve = 0, 0
  for k, nome in pairs(DEFESAS) do if l:find(nome, 1, true) then tem = tem + 1 if FAMILIA[k] then serve = serve + 1 end end end
  if tem > 2 then return serve == 0 end
  return serve < tem
end
local function baseFora(it) if not FAMILIA or not it.base.armour then return false end for k in pairs(DEFESAS) do if (it.base.armour[k] or 0) > 0 and not FAMILIA[k] then return true end end return false end
-- A peça nova não precisa ter a base da de hoje: testa a melhor base de cada tipo que a árvore aproveita e fica com a que mais ajuda.
local VESTE = { Helmet = true, ["Body Armour"] = true, Gloves = true, Boots = true }
local function modelo(it, s, L, valor)
  if not VESTE[it.type or ""] or not it.base.armour then return it end
  for _, m in ipairs(it.implicitModLines or {}) do if m.extra or m.line:find("Grants Skill") or m.line:find("Impale") then return it end end
  local tipos = {}
  for chave, b in pairs(data.itemBases) do local nome = b.name or chave
    if b.type == it.base.type and b.armour and not b.hidden and not nome:find("^Runeforged") and (b.req and b.req.level or 0) <= L then
      local soma, serve = 0, true
      for k in pairs(DEFESAS) do local v = b.armour[k] or 0 if v > 0 then soma = soma + v * (k == "EnergyShield" and 3 or 1) if FAMILIA and not FAMILIA[k] then serve = false end end end
      if serve and soma > 0 then local a = tipos[b.subType or ""] if not a or soma > a.soma or soma == a.soma and nome < a.nome then tipos[b.subType or ""] = { nome = nome, soma = soma, b = b } end end
    end
  end
  local runas = {} for _, t in ipairs({ "runeModLines", "enchantModLines" }) do for _, m in ipairs(it[t] or {}) do runas[#runas + 1] = "{enchant}" .. m.line end end
  local q, melhor, mv = max(it.quality or 0, 0), nil, nil
  local function montar(nome, b)
    local d = {}
    if (b.armour.Armour or 0) > 0 then d[#d + 1] = "Armour" end if (b.armour.Evasion or 0) > 0 then d[#d + 1] = "Evasion" end if (b.armour.EnergyShield or 0) > 0 then d[#d + 1] = "Energy Shield" end
    local l = "80% increased " .. (#d == 1 and d[1] == "Evasion" and "Evasion Rating" or #d == 3 and "Armour, Evasion and Energy Shield" or table.concat(d, " and "))
    local i = new("Item"):Item(table.concat({ "Rarity: RARE", "Grilo Busca", nome, "Item Level: 82", "Quality: " .. q, "Implicits: " .. #runas }, "\n") .. "\n" .. (#runas > 0 and table.concat(runas, "\n") .. "\n" or "") .. l)
    if i.base then i:BuildModList() return i end
  end
  local ordem = {} for _, x in pairs(tipos) do ordem[#ordem + 1] = x end table.sort(ordem, function(a, b) return a.nome < b.nome end)
  for _, x in ipairs(ordem) do
    local i = montar(x.nome, x.b) local o = i and calcular({ repSlotName = s, repItem = i }) local v = o and valor(o)
    if v then X.log("base", s, x.nome, floor(dps(o)), floor(ehp(o)), o.Evasion, o.EnergyShield, o.Armour) end
    if v and (not mv or v > mv) then melhor, mv = i, v end
  end
  return melhor or it
end

-- Arma de outra base do mesmo tipo: dano maior costuma pedir mais atributo, e a conta pesa os dois.
local function modeloArma(it, s, L, valor)
  for _, m in ipairs(it.implicitModLines or {}) do if m.extra or m.line:find("Grants Skill") or m.line:find("Impale") then return it end end
  local l = {}
  for chave, b in pairs(data.itemBases) do local nome = b.name or chave
    if b.type == it.base.type and b.subType == it.base.subType and b.weapon and not b.hidden and nome ~= it.baseName and not nome:find("^Runeforged") and (b.req and b.req.level or 0) <= L and not (b.implicit and (b.implicit:find("Grants Skill") or b.implicit:find("Impale") or b.implicit:find("Cannot ", 1, true))) then
      l[#l + 1] = { nome = nome, b = b, d = ((b.weapon.PhysicalMin or 0) + (b.weapon.PhysicalMax or 0)) * (b.weapon.AttackRateBase or 1) }
    end
  end
  table.sort(l, function(a, b) if a.d ~= b.d then return a.d > b.d end return a.nome < b.nome end)
  local runas = {} for _, t in ipairs({ "runeModLines", "enchantModLines" }) do for _, m in ipairs(it[t] or {}) do runas[#runas + 1] = "{enchant}" .. m.line end end
  local function montar(nome, implicito)
    local f = {} for _, x in ipairs(runas) do f[#f + 1] = x end for _, x in ipairs(implicito) do f[#f + 1] = x end
    local i = new("Item"):Item(table.concat({ "Rarity: RARE", "Grilo Busca", nome, "Item Level: 82", "Quality: " .. max(it.quality or 0, 0), "Implicits: " .. #f }, "\n") .. "\n" .. (#f > 0 and table.concat(f, "\n") .. "\n" or "") .. "120% increased Physical Damage")
    if i.base then i:BuildModList() return i end
  end
  local daHoje = {} for _, m in ipairs(it.implicitModLines or {}) do daHoje[#daHoje + 1] = m.line end
  local melhor, mv = it, nil
  local function ve(i, devolve) local o = i and calcular({ repSlotName = s, repItem = i }) local v = o and valor(o) if v and (not mv or v > mv + 0.005) then melhor, mv = devolve, v end if v then X.log("base da arma", i.baseName, floor(dps(o)), v) end end
  ve(montar(it.baseName, daHoje), it)
  for k = 1, min(5, #l) do local im = {} for x in ((l[k].b.implicit or "") .. "\n"):gmatch("(.-)\n") do if #x > 0 then im[#im + 1] = piso(x) end end local i = montar(l[k].nome, im) ve(i, i) end
  return melhor
end
local function atributos(it, L)
  -- atributos que podem aparecer nesta base, por grupo, do menor nível ao maior
  local grupos, porMolde = {}, {}
  for nome, m in pairs(data.itemMods.Item) do
    if type(m[1]) == "string" and not m[2] and (m.type == "Prefix" or m.type == "Suffix") and (m.level or 1) * 0.8 <= L and it:GetModSpawnWeight(m) > 0 and not foraDaArvore(m[1]) then
      local hash = next(m.tradeHashes or {})
      if hash then
        local k = m.type .. "|" .. tostring(m.group)
        local g = grupos[k] or { k = k, tipo = m.type, l = {} } grupos[k] = g
        g.l[#g.l + 1] = { nivel = m.level or 1, linha = piso(m[1]), id = "explicit.stat_" .. string.format("%.0f", hash) }
        porMolde[molde(m[1])] = { g = g, id = "explicit.stat_" .. string.format("%.0f", hash) }
      end
    end
  end
  local lista = {} for _, g in pairs(grupos) do table.sort(g.l, function(a, b) if a.nivel ~= b.nivel then return a.nivel < b.nivel end return a.linha < b.linha end) lista[#lista + 1] = g end
  table.sort(lista, function(a, b) return a.k < b.k end)
  return lista, porMolde
end
local function emBranco(it, runas) -- runas: linhas no lugar das que a peça tem
  local armadura, arma = it.armourData and it.base.armour, it.base.weapon
  -- peça em branco: mesma base e mesmas runas. O implícito comum não conta (a nova pode ter outro); o que faz parte do mecanismo prende a base.
  local implic, prende = {}, false
  for _, m in ipairs(it.implicitModLines or {}) do
    if m.extra or m.line:find("Grants Skill") or m.line:find("Impale") then prende = true end
  end
  for _, m in ipairs(it.implicitModLines or {}) do if prende or armadura or arma then implic[#implic + 1] = m.line end end
  if not (armadura or arma) and not prende then implic = {} end
  local fixas = {} for _, l in ipairs(runas or {}) do fixas[#fixas + 1] = l end for _, t in ipairs(runas and {} or { "runeModLines", "enchantModLines" }) do for _, m in ipairs(it[t] or {}) do fixas[#fixas + 1] = "{enchant}" .. m.line end end
  for _, l in ipairs(implic) do fixas[#fixas + 1] = l end
  local q = max(it.quality or 0, 0)
  local function montar(linhas)
    local i = new("Item"):Item(table.concat({ "Rarity: RARE", "Grilo Busca", it.baseName, "Item Level: 82", "Quality: " .. q, "Implicits: " .. #fixas }, "\n") .. "\n" .. (#fixas > 0 and table.concat(fixas, "\n") .. "\n" or "") .. table.concat(linhas, "\n"))
    if not i.base then return nil end
    i:BuildModList() return i
  end
  return montar, prende, q
end
local function prende(it) local _, p = emBranco(it) return p end
-- linhas e totais que a busca do mercado pede para uma rara montada
local function paraBusca(it, i, l)
  local armadura, arma, q = it.armourData and it.base.armour, it.base.weapon, max(it.quality or 0, 0)
  local linhas, total, def, dano = {}, {}, false, false
  for _, x in ipairs(l) do
    if armadura and defesaLocal(x.linha) then def = true elseif arma and danoLocal(x.linha) then dano = true
    else linhas[#linhas + 1] = { linha = x.linha, id = x.id, min = valorDe(x.linha), fica = x.fica, arvore = x.arvore } end
  end
  if def or armadura and it.title == "Grilo Busca" then for k, f in pairs({ Armour = "ar", Evasion = "ev", EnergyShield = "es" }) do local v = i.armourData and i.armourData[k] or 0 if v >= 20 then total[#total + 1] = { id = f, min = floor(v / (1 + q / 100)) } end end end
  if dano then local w = i.weaponData and i.weaponData[1] or {} local f, t = w.PhysicalDPS or 0, w.TotalDPS or 0 if f > 0 then total[#total + 1] = { id = "pdps", min = floor(f / (1 + q / 100)) } end if t > 1.15 * f then total[#total + 1] = { id = "dps", min = floor(t) } end end
  table.sort(total, function(a, b) return a.id < b.id end)
  return linhas, total
end
X.F = { lerFamilia = lerFamilia, modelo = modelo, modeloArma = modeloArma, baseFora = baseFora, foraDaArvore = foraDaArvore, molde = molde, valorDe = valorDe, sustenta = sustenta, idPorTexto = idPorTexto, atributos = atributos, emBranco = emBranco, prende = prende, paraBusca = paraBusca }

return function(c)
  local res, L = c.res, c.L
  res.procurar = {}
  local soma, fam = lerFamilia()
  res.defesas = { soma = soma, serve = { Armour = not fam or fam.Armour or false, Evasion = not fam or fam.Evasion or false, EnergyShield = not fam or fam.EnergyShield or false } }
  local o0 = calcular(nil)
  local n0, d0, e0, res0, f0, esp0 = nota(o0), dps(o0), ehp(o0), c.faltaRes(o0), X.faltaAtributos(o0), o0.SpiritUnreserved or 0
  if d0 <= 0 then return end
  local function perda(o) -- quanto falta para a peça nova não piorar nada
    return 4 * max(0, 0.995 - dps(o) / d0) + 4 * max(0, 0.985 - ehp(o) / max(e0, 1)) + 0.03 * max(0, c.faltaRes(o) - res0) + 0.03 * max(0, X.faltaAtributos(o) - f0) + 0.05 * max(0, min(0, esp0) - (o.SpiritUnreserved or 0))
  end
  for _, s in ipairs(c.SLOTS) do
    local it = c.itemNoSlot(s)
    local ok, erro = pcall(function()
      if not it or not it.base then return end
      local p = { slot = s }
      local armadura, arma = it.armourData and it.base.armour, it.base.weapon
      local aLocal = (armadura or arma) and true or false
      -- o mesmo item único, com valores iguais ou melhores: mantém todas as interações
      if it.rarity == "UNIQUE" then
        local faixas, t, perfeito = {}, {}, true
        for _, u in pairs(main.uniqueDB.list) do if u.title == it.title and u.baseName == it.baseName then for _, m in ipairs(u.explicitModLines or {}) do
          local a, b = m.line:match("%((%-?[%d%.]+)%-(%-?[%d%.]+)%)") if a then faixas[molde(m.line)] = { tonumber(a), tonumber(b) } end
        end end end
        for _, m in ipairs(it.explicitModLines or {}) do
          local f, v, id = faixas[molde(m.line)], tonumber(m.line:match(NUM)), nil
          if f and v and not m.line:find("reduced") then
            id = idPorTexto(m.line, aLocal)
            if id then t[#t + 1] = { id = id, linha = m.line, min = valorDe(m.line), maximo = f[2] } if v < f[2] then perfeito = false end end
          end
        end
        p.unico = { nome = it.title, base = it.baseName, linhas = t, perfeito = (#t == 0 or perfeito) and true or false, fixo = #t == 0 }
      end
      local novo = modelo(it, s, L, function(o) return nota(o) - perda(o) end)
      local fora = baseFora(it) p.fora = fora or nil
      if novo ~= it and novo.baseName ~= it.baseName then p.exemplo = novo.baseName end
      local lista, porMolde = atributos(novo, L)
      if #lista == 0 then if p.unico then res.procurar[#res.procurar + 1] = p end return end
      local montar, prende, q = emBranco(novo)
      local function testar(linhas) local i = montar(linhas) if not i then return nil end local o = calcular({ repSlotName = s, repItem = i }) return o, i end
      -- o que sustenta a build e precisa continuar na peça nova
      local mantem, nBase = {}, { Prefix = 0, Suffix = 0 }
      do for _, m in ipairs(it.explicitModLines or {}) do
        local x = porMolde[molde(m.line)]
        if x and not foraDaArvore(m.line) and (it.rarity ~= "UNIQUE" or (valorDe(m.line) or 0) <= 1.1 * (valorDe(x.g.l[#x.g.l].linha) or 0)) and (m.extra or sustenta(m.line)) and #mantem < 3 and nBase[x.g.tipo] < 3 then
          local v = valorDe(m.line) or 0
          local linha = m.line
          if v >= 5 then linha = linha:gsub(NUM, function(n) local x = tonumber(n) * 0.9 return tostring(n:find("%.") and r1(x) or floor(x)) end, 1) end
          mantem[#mantem + 1] = { linha = linha, id = x.id, k = x.g.k, tipo = x.g.tipo, fica = true } nBase[x.g.tipo] = nBase[x.g.tipo] + 1
        end
      end end
      local function textos(t) local l = {} for _, x in ipairs(t) do l[#l + 1] = x.linha end return l end
      local function serve(o) return o and perda(o) <= 1e-6 and nota(o) >= n0 + 0.03 end
      -- quanto cada atributo ajuda a partir da peça em branco; a busca só combina os que ajudam
      local melhor
      for nivel = 2, 0, -1 do -- do atributo fácil de achar ao quase perfeito
        local escolha, n = {}, { Prefix = nBase.Prefix, Suffix = nBase.Suffix } for i, x in ipairs(mantem) do escolha[i] = x end
        local usados = {} for _, x in ipairs(mantem) do usados[x.k] = true end
        local o = testar(textos(escolha)) if not o then break end
        local v0 = nota(o) - perda(o)
        local cands = {}
        for _, g in ipairs(lista) do if not usados[g.k] then
          local x = g.l[max(1, #g.l - nivel)]
          local t = textos(escolha) t[#t + 1] = x.linha
          local oo = testar(t) local v = oo and nota(oo) - perda(oo) - v0 or 0
          if v > 0.003 then cands[#cands + 1] = { linha = x.linha, id = x.id, k = g.k, tipo = g.tipo, v = v } end
        end end
        table.sort(cands, function(a, b) if a.v ~= b.v then return a.v > b.v end return a.k < b.k end)
        while #cands > 16 do table.remove(cands) end
        while not serve(o) and #escolha < 6 do
          local mx, mv, mo = nil, 1e-4, nil
          for _, x in ipairs(cands) do if not usados[x.k] and n[x.tipo] < 3 then
            local t = textos(escolha) t[#t + 1] = x.linha
            local oo = testar(t) local v = oo and nota(oo) - perda(oo) - v0 or 0
            if v > mv then mx, mv, mo = x, v, oo end
          end end
          if not mx then break end
          escolha[#escolha + 1] = mx usados[mx.k] = true n[mx.tipo] = n[mx.tipo] + 1 o = mo v0 = nota(o) - perda(o)
        end
        local r = { l = escolha, o = o, ok = serve(o) and true or false, v = nota(o) - perda(o) }
        if not melhor or r.ok and (not melhor.ok or #r.l < #melhor.l) or not r.ok and not melhor.ok and r.v > melhor.v then melhor = r end
        if melhor.ok and #melhor.l - #mantem <= 4 then break end
      end
      if melhor and #melhor.l > #mantem then
        local l = {} for i, x in ipairs(melhor.l) do l[i] = { linha = x.linha, id = x.id, fica = x.fica } end
        if melhor.ok then
          for i = #l, 1, -1 do if not l[i].fica then local x = table.remove(l, i) local o = testar(textos(l)) if not serve(o) then table.insert(l, i, x) end end end
          -- resistência e atributo: só o tanto que a build precisa
          for _, x in ipairs(l) do if x.linha:find("Resistance") or x.linha:find("^%+%d+ to %a+$") then
            for _ = 1, 8 do
              local antes, v = x.linha, tonumber(x.linha:match("%d+"))
              if v <= 10 then break end
              x.linha = antes:gsub("%d+", tostring(v - 3), 1)
              if not serve((testar(textos(l)))) then x.linha = antes break end
            end
          end end
        end
        local o, i = testar(textos(l))
        p.supera = melhor.ok p.dano = r1(100 * (dps(o) / d0 - 1)) p.defesa = r1(100 * (ehp(o) / max(e0, 1) - 1))
        p.base = prende and it.baseName or nil
        p.linhas, p.total = {}, {}
        local soma = { def = false, dano = false }
        for _, x in ipairs(l) do
          if armadura and defesaLocal(x.linha) then soma.def = true
          elseif arma and danoLocal(x.linha) then soma.dano = true
          else p.linhas[#p.linhas + 1] = { linha = x.linha, id = x.id, min = valorDe(x.linha), fica = x.fica } end
        end
        if soma.def or armadura and p.exemplo then for k, f in pairs({ Armour = "ar", Evasion = "ev", EnergyShield = "es" }) do local v = i.armourData and i.armourData[k] or 0 if v >= 20 then p.total[#p.total + 1] = { id = f, min = floor(v / (1 + q / 100)) } end end end
        if soma.dano then local w = i.weaponData and i.weaponData[1] or {} local f, t = w.PhysicalDPS or 0, w.TotalDPS or 0 if f > 0 then p.total[#p.total + 1] = { id = "pdps", min = floor(f / (1 + q / 100)) } end if t > 1.15 * f then p.total[#p.total + 1] = { id = "dps", min = floor(t) } end end
        table.sort(p.total, function(a, b) return a.id < b.id end)
        -- linha da peça de hoje que a conta não mede e a busca não pede: a pessoa decide se abre mão
        p.semPedir = {}
        local pedidas = {} for _, x in ipairs(l) do pedidas[molde(x.linha)] = true end
        for _, m in ipairs(it.explicitModLines or {}) do if not pedidas[molde(m.line)] and (m.extra or m.line:find("Rarity of Items") or it.rarity == "UNIQUE" and sustenta(m.line)) then p.semPedir[#p.semPedir + 1] = m.line end end
      end
      -- nenhuma rara modelo supera: se a de hoje é rara, a busca pede a mesma receita dela com valores iguais ou melhores; se é única, não há troca que preste
      if p.linhas and not p.supera and not (fora and it.rarity ~= "UNIQUE") then
        if it.rarity == "UNIQUE" then
          if p.dano < -3 or p.defesa < -3 then p.linhas, p.total, p.semTroca = nil, nil, true end
        else
          p.igual, p.exemplo, p.linhas, p.total, p.semPedir = true, nil, {}, {}, {}
          local temDef, temDano = false, false
          for _, m in ipairs(it.explicitModLines or {}) do
            local x = porMolde[molde(m.line)]
            if foraDaArvore(m.line) then -- a árvore não aproveita: não pede
            elseif armadura and defesaLocal(m.line) then temDef = true elseif arma and danoLocal(m.line) then temDano = true
            else local id = x and x.id or idPorTexto(m.line, aLocal) local v = valorDe(m.line)
              if id and v and not m.line:find("reduced") and not m.line:find("Rarity of Items") then p.linhas[#p.linhas + 1] = { linha = m.line, id = id, min = v, fica = sustenta(m.line) and true or nil } else p.semPedir[#p.semPedir + 1] = m.line end
            end
          end
          if temDef then for k, f in pairs({ Armour = "ar", Evasion = "ev", EnergyShield = "es" }) do local v = it.armourData and it.armourData[k] or 0 if v >= 20 then p.total[#p.total + 1] = { id = f, min = floor(v / (1 + q / 100)) } end end end
          if temDano then local w = it.weaponData and it.weaponData[1] or {} local f, t = w.PhysicalDPS or 0, w.TotalDPS or 0 if f > 0 then p.total[#p.total + 1] = { id = "pdps", min = floor(f / (1 + q / 100)) } end if t > 1.15 * f then p.total[#p.total + 1] = { id = "dps", min = floor(t) } end end
          table.sort(p.total, function(a, b) return a.id < b.id end)
          p.dano, p.defesa = nil, nil
        end
      end
      if p.linhas or p.unico then res.procurar[#res.procurar + 1] = p end
      X.log("procurar", s, p.supera, p.dano, p.defesa, p.linhas and #p.linhas or 0)
    end)
    if not ok then X.log("erro procurar", s, erro) end
  end
end
