-- PQP: joias que deixam pegar pontos longe da árvore, sem ligar o caminho (From Nothing e Controlled Metamorphosis).
-- Medida pelo ganho líquido: cada ponto novo, e o caminho até o encaixe, é pago tirando da árvore os pontos que menos rendem.
-- Não muda a build: só mede com a calculadora. Keystone fica fora, porque a regra dela muda o resto da build e precisa de busca própria.
local X = ...
local nota, dps, ehp, calcular = X.nota, X.dps, X.ehp, X.calcular
local function r1(x) return math.floor(x * 10 + 0.5) / 10 end
local MAX_PONTOS, MAX_CAMINHO, MINIMO = 8, 8, 0.02
local ANEIS = { "Very Small", "Small", "Medium-Small", "Medium", "Medium-Large", "Large", "Very Large", "Massive" }
local function item(linhas) local i = new("Item"):Item(table.concat(linhas, "\n")) if not i.base then return nil end i:BuildModList() return i end
local function comum(n) return n and not n.alloc and not n.ascendancyName and (n.type == "Notable" or n.type == "Normal") and not (n.isAttribute and true) and X.aberto(build.spec, n) end

return function(precos)
  local o0 = calcular(nil)
  local n0, d0, e0, f0 = nota(o0), dps(o0), ehp(o0), X.faltaAtributos(o0)
  local res = { hoje = { dps = d0, ehp = e0 }, testadas = 0, joias = {} }
  -- o que sai para pagar: ramos inteiros, do que menos rende por ponto
  local ramos = {}
  for _, n in pairs(build.spec.allocNodes) do if not n.ascendancyName and (n.type == "Normal" or n.type == "Notable") and n.depends and #n.depends > 0 and #n.depends <= 4 then
    local t, ok = {}, true for _, d in ipairs(n.depends) do t[d] = true if d.type == "Keystone" or d.type == "Socket" or d.ascendancyName then ok = false end end
    if ok then ramos[#ramos + 1] = { n = n, t = t, k = #n.depends, v = (n0 - nota(calcular({ removeNodes = t }))) / #n.depends } end
  end end
  table.sort(ramos, function(a, b) if a.v ~= b.v then return a.v < b.v end return a.n.id < b.n.id end)
  -- Tirar dois ramos pode soltar o que cada um sozinho não soltava, e fechar um ponto trancado: confere a árvore que sobra.
  local function ligados(fora)
    local visto, fila = {}, {}
    for _, n in pairs(build.spec.allocNodes) do if n.type == "ClassStart" then visto[n] = true fila[#fila + 1] = n end end
    while #fila > 0 do local n = table.remove(fila) for _, o in ipairs(n.linked or {}) do if o.alloc and not visto[o] and not (fora and fora[o]) and not o.ascendancyName then visto[o] = true fila[#fila + 1] = o end end end
    return visto
  end
  local antes = ligados(nil)
  local function inteira(fora, caminho)
    local v = ligados(fora) for n in pairs(antes) do if not fora[n] and not v[n] then return false end end
    for _, n in pairs(build.spec.allocNodes) do if n.unlockConstraint and not fora[n] then for _, id in ipairs(n.unlockConstraint.nodes or {}) do local o = build.spec.nodes[id] if o and fora[o] then return false end end end end
    if #caminho > 0 then local toca = false for _, p in ipairs(caminho) do for _, o in ipairs(p.linked or {}) do if v[o] then toca = true end end end return toca end
    return true
  end
  local function pagar(quantos, caminho)
    local fora, k = {}, 0
    for _, r in ipairs(ramos) do if k >= quantos then break end
      local novo = 0 for d in pairs(r.t) do if not fora[d] then novo = novo + 1 end end
      if novo > 0 then
        local novos = {} for d in pairs(r.t) do if not fora[d] then fora[d] = true novos[#novos + 1] = d end end
        if inteira(fora, caminho) then k = k + novo else for _, d in ipairs(novos) do fora[d] = nil end end
      end
    end
    return k >= quantos and fora or nil, k
  end
  local encaixes = {} -- já pegos e os três mais perto
  local perto = {}
  for id, n in pairs(build.spec.nodes) do if n.type == "Socket" and not n.ascendancyName and build.itemsTab.sockets[id] then
    if n.alloc then encaixes[#encaixes + 1] = { n = n, caminho = {} } elseif n.path and #n.path > 0 and #n.path <= MAX_CAMINHO then perto[#perto + 1] = { n = n, caminho = n.path } end
  end end
  table.sort(encaixes, function(a, b) return a.n.id < b.n.id end)
  table.sort(perto, function(a, b) if #a.caminho ~= #b.caminho then return #a.caminho < #b.caminho end return a.n.id < b.n.id end)
  for i = 1, math.min(3, #perto) do encaixes[#encaixes + 1] = perto[i] end
  if #encaixes == 0 then return res end
  -- valor de cada ponto sozinho, uma vez só
  local valor = {}
  local function vale(n) if valor[n.id] == nil then valor[n.id] = nota(calcular({ addNodes = { [n] = true } })) - n0 end return valor[n.id] end
  local function testar(nome, texto, it, enc, alcance)
    local bons = {}
    for id in pairs(alcance or {}) do local n = build.spec.nodes[id] if comum(n) and vale(n) > 0.001 then bons[#bons + 1] = n end end
    if #bons == 0 then return end
    table.sort(bons, function(a, b) if valor[a.id] ~= valor[b.id] then return valor[a.id] > valor[b.id] end return a.id < b.id end)
    local melhor
    for k = 1, math.min(MAX_PONTOS, #bons) do
      local entra = {} for _, p in ipairs(enc.caminho) do entra[p] = true end for i = 1, k do entra[bons[i]] = true end
      local custo = 0 for _ in pairs(entra) do custo = custo + 1 end
      local sai, pago = pagar(custo, enc.caminho)
      if sai then
        res.testadas = res.testadas + 1
        local ok, o = pcall(calcular, { addNodes = entra, removeNodes = sai, repSlotName = "Jewel " .. enc.n.id, repItem = it })
        if ok and o and X.faltaAtributos(o) <= f0 + 0.01 then
          local v = nota(o) - n0
          if not melhor or v > melhor.v then melhor = { v = v, k = k, custo = custo, sai = sai, dps = dps(o), ehp = ehp(o) } end
        end
      end
    end
    if melhor and (not res.melhor or melhor.v > res.melhor.valor) then res.melhor = { nome = nome, versao = texto, valor = melhor.v, dano = r1(100 * (melhor.dps / math.max(d0, 1) - 1)), defesa = r1(100 * (melhor.ehp / math.max(e0, 1) - 1)), pontos = melhor.custo } end -- a que chegou mais perto, mesmo sem compensar
    if melhor and melhor.v > MINIMO then
      local pega, tira = {}, {} for i = 1, melhor.k do pega[i] = { id = bons[i].id, nome = bons[i].dn, linhas = bons[i].sd } end
      for n in pairs(melhor.sai) do tira[#tira + 1] = { id = n.id, nome = n.dn } end table.sort(tira, function(a, b) return a.id < b.id end)
      local atual = build.itemsTab.items[(build.itemsTab.sockets[enc.n.id] or {}).selItemId or 0]
      res.joias[#res.joias + 1] = { nome = nome, versao = texto, encaixe = enc.n.id, caminho = #enc.caminho, sai = atual and (atual.title or atual.name) or nil, pega = pega, tira = tira, pontos = melhor.custo, valor = melhor.v,
        dano = r1(100 * (melhor.dps / math.max(d0, 1) - 1)), defesa = r1(100 * (melhor.ehp / math.max(e0, 1) - 1)), dps = melhor.dps, ehp = melhor.ehp, preco = precos and precos[nome] or nil }
    end
  end
  for _, nome in ipairs(data.keystones) do local ks = build.spec.tree.keystoneMap[nome]
    if ks and ks.nodesInRadius then
      local it = item({ "Rarity: UNIQUE", "From Nothing", "Diamond", "Limited to: 1", "Radius: Small", "Implicits: 0", "Passives in radius of " .. nome .. " can be Allocated without being connected to your tree" })
      if it and it.jewelRadiusIndex then testar("From Nothing", nome, it, encaixes[1], ks.nodesInRadius[it.jewelRadiusIndex]) end -- a posição do encaixe não importa: fica no mais barato
    end
  end
  for _, enc in ipairs(encaixes) do for _, anel in ipairs(ANEIS) do
    local it = item({ "Rarity: UNIQUE", "Controlled Metamorphosis", "Diamond", "Limited to: 1", "Radius: Variable", "Implicits: 0", "Only affects Passives in " .. anel .. " Ring", "Passives in Radius can be Allocated without being connected to your tree", "-12% to all Elemental Resistances" })
    local n = it and it.jewelRadiusIndex and build.spec.nodes[enc.n.id].nodesInRadius
    if n then testar("Controlled Metamorphosis", anel .. " Ring", it, enc, n[it.jewelRadiusIndex]) end
  end end
  table.sort(res.joias, function(a, b) if a.valor ~= b.valor then return a.valor > b.valor end return a.versao < b.versao end)
  for i = #res.joias, 6, -1 do res.joias[i] = nil end
  return res
end
