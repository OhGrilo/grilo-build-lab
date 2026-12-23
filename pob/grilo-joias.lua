-- Grilo Build Lab: joias. Mede cada atributo possível de joia rara na build e troca só a joia que perde.
-- Carregado pelo grilo-otimizar.lua; X traz as funções do otimizador.
local X = ...
local max, min, floor = math.max, math.min, math.floor
local nota, dps, ehp, calcular = X.nota, X.dps, X.ehp, X.calcular
local function r1(x) return floor(x * 10 + 0.5) / 10 end
local BASES = { { "Ruby", "strjewel" }, { "Emerald", "dexjewel" }, { "Sapphire", "intjewel" } }
local ROLAGEM = 0.6 -- atributo mediano: joia perfeita quase não aparece à venda
local function linhaDe(m)
  return (m[1]:gsub("%((%-?[%d%.]+)%-(%-?[%d%.]+)%)", function(a, b) a, b = tonumber(a), tonumber(b) local v = a + (b - a) * ROLAGEM return tostring(a == floor(a) and b == floor(b) and floor(v) or r1(v)) end))
end
local function serve(m, marca) for i, k in ipairs(m.weightKey or {}) do if k == marca or k == "jewel" or k == "default" then return (m.weightVal[i] or 0) > 0 end end return false end
local function raw(base, linhas) return table.concat({ "Rarity: RARE", "Grilo Joia", base, "Item Level: 82", "Implicits: 0", table.concat(linhas, "\n") }, "\n") end
local function item(base, linhas) local i = new("Item"):Item(raw(base, linhas)) if i.base then i:BuildModList() return i end end
-- Joia com linha que o Path of Building não entende, de raio ou única pode ser o que liga a build: fica.
local function intocavel(it)
  if it.rarity == "UNIQUE" or (it.base and it.base.subType) then return true end
  for _, l in ipairs(it.explicitModLines or {}) do if l.extra then return true end end
  return false
end
return function(c)
  local res = c.res res.joias = {}
  local encaixes = {}
  for id, n in pairs(build.spec.allocNodes) do
    local sl = n.type == "Socket" and build.itemsTab.sockets[id]
    if sl then local it = build.itemsTab.items[sl.selItemId] if not it or not intocavel(it) then encaixes[#encaixes + 1] = { id = id, slot = "Jewel " .. id, sl = sl, item = it } end end
  end
  if #encaixes == 0 then return end
  table.sort(encaixes, function(a, b) return a.id < b.id end)
  -- quanto vale cada atributo, medido no primeiro encaixe
  local s0 = encaixes[1].slot
  local valor = {}
  local neutra = item("Ruby", { "+1 to Strength" })
  local b0 = nota(calcular({ repSlotName = s0, repItem = neutra }))
  for nome, m in pairs(data.itemMods.Jewel) do
    if type(m[1]) == "string" and not m[2] and (m.type == "Prefix" or m.type == "Suffix") and (serve(m, "strjewel") or serve(m, "dexjewel") or serve(m, "intjewel")) then
      local l = linhaDe(m)
      local ok, v = pcall(function() return nota(calcular({ repSlotName = s0, repItem = item("Ruby", { l }) })) - b0 end)
      if ok and v > 0.002 then valor[#valor + 1] = { nome = nome, m = m, linha = l, v = v } end
    end
  end
  table.sort(valor, function(a, b) if a.v ~= b.v then return a.v > b.v end return a.nome < b.nome end)
  local cands = {}
  for _, b in ipairs(BASES) do
    local linhas, n, grupos = {}, { Prefix = 0, Suffix = 0 }, {}
    for _, x in ipairs(valor) do -- três atributos bons: quatro quase não se acham
      if #linhas < 3 and n[x.m.type] < 2 and not grupos[x.m.group] and serve(x.m, b[2]) then linhas[#linhas + 1] = x.linha n[x.m.type] = n[x.m.type] + 1 grupos[x.m.group] = true end
    end
    if #linhas >= 2 then local i = item(b[1], linhas) if i then cands[#cands + 1] = { item = i, tipo = "raro" } end end
  end
  local tenho = {} for _, it in pairs(build.itemsTab.items) do tenho[it.title or ""] = true end
  for _, u in pairs(main.uniqueDB.list) do
    local p = c.precos[(u.title or "") .. "|" .. (u.baseName or "")] or c.precos[u.title or ""]
    if u.type == "Jewel" and p and p <= c.porItem and not tenho[u.title or ""] and not c.daKeystone(u) then cands[#cands + 1] = { item = encaixes[1] and X.unicos.versao(u, function(i) return nota(calcular({ repSlotName = encaixes[1].slot, repItem = i })) end) or u, tipo = "unico", preco = p } end
  end
  table.sort(cands, function(a, b) return (a.item.title or "") .. (a.item.baseName or "") < (b.item.title or "") .. (b.item.baseName or "") end)
  -- começa pelo encaixe cuja joia menos ajuda
  for _, e in ipairs(encaixes) do e.vale = e.item and nota(calcular(nil)) - nota(calcular({ repSlotName = e.slot, repItem = neutra })) or 0 end
  table.sort(encaixes, function(a, b) if a.vale ~= b.vale then return a.vale < b.vale end return a.id < b.id end)
  local usado = {}
  for _, e in ipairs(encaixes) do
    local o0 = calcular(nil) local n0, d0, e0, res0, f0 = nota(o0), dps(o0), ehp(o0), c.faltaRes(o0), X.faltaAtributos(o0)
    local melhor
    for _, k in ipairs(cands) do if not (k.tipo == "unico" and usado[k.item.title]) then
      local ok, o = pcall(calcular, { repSlotName = e.slot, repItem = k.item })
      if ok and o and c.faltaRes(o) <= res0 and X.faltaAtributos(o) <= f0 and dps(o) >= 0.99 * d0 then
        local v = nota(o) - n0
        if v > 0.015 and (not melhor or v > melhor.v) then melhor = { k = k, v = v, dano = r1(100 * (dps(o) / max(d0, 1) - 1)), defesa = r1(100 * (ehp(o) / max(e0, 1) - 1)) } end
      end
    end end
    if melhor then
      local i = new("Item"):Item(melhor.k.item:BuildRaw()) i:BuildModList()
      build.itemsTab:AddItem(i, true) e.sl:SetSelItemId(i.id) build.itemsTab:PopulateSlots() X.reconstruir()
      if melhor.k.tipo == "unico" then usado[melhor.k.item.title] = true end
      res.joias[#res.joias + 1] = { slot = e.slot, no = e.id, antes = e.item and c.fichaItem(e.item) or nil, depois = c.fichaItem(i, melhor.k.tipo == "unico" and e.slot), tipo = melhor.k.tipo, preco = melhor.k.preco, dano = melhor.dano, defesa = melhor.defesa }
      X.log("joia", e.id, melhor.k.item.title or "", melhor.dano, melhor.defesa)
    end
  end
end
