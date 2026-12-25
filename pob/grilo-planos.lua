-- Grilo Build Lab: os dois planos de "Melhorar a build atual". Para cada espaço, acha a melhor peça de custo-benefício e a melhor
-- de alto investimento, medidas na build real. Dano primeiro; depois resistências e vida efetiva. O que liga a peça à árvore fica.
-- Carregado pelo grilo-otimizar.lua; X traz as funções do otimizador e F as do grilo-procurar.lua.
local X, F, apice = ...
local max, min, floor = math.max, math.min, math.floor
local nota, dps, ehp, calcular, log = X.nota, X.dps, X.ehp, X.calcular, X.log
local function r1(x) return floor(x * 10 + 0.5) / 10 end
-- teto: Divines por único. Cada receita é { nível, atributos bons juntos }; nível 2 = terceiro melhor da lista, comum à venda; 0 = o melhor.
-- Vale a primeira receita que supera a peça de hoje, da mais fácil de achar à mais difícil.
local PLANOS = {
  { id = "alto", sobeNivel = true, receitas = { { 1, 5 }, { 0, 5 } }, peso = function(p) return 0.008 * math.log(1 + p) end },
  { id = "custo", teto = 3, receitas = { { 2, 4 }, { 2, 5 }, { 1, 4 } }, enxuga = true, peso = function(p) return 0.02 * p end },
}
local APICE = { sobeNivel = true, sobeTudo = true, receitas = { { 1, 5 } } } -- atributos altos, e o nível de habilidade no topo: é o teto da build
return function(c)
  local L, res, itemNoSlot = c.L, c.res, c.itemNoSlot
  F.lerFamilia()
  local ligadas = c.ligadas or {}
  local oIni = calcular(nil)
  if dps(oIni) <= 0 then return nil end
  local res0, atr0, esp0, e0 = c.faltaRes(oIni), X.faltaAtributos(oIni), min(0, oIni.SpiritUnreserved or 0), ehp(oIni)
  local ci = oIni.ChaosInoculation
  local defeito -- o "máximo poder" troca o conjunto inteiro e pesa a falta de atributo do jeito dele
  -- resistência que falta vale menos que dano, mas nunca pode piorar em relação a hoje
  local function valor(o, dAgora)
    local v = nota(o) - 0.006 * c.faltaRes(o) + (ci and 0 or 0.0008 * max(-60, min(75, o.ChaosResist or 0)))
    return v - 0.03 * max(0, c.faltaRes(o) - res0) - (defeito and defeito(o) or 0.03 * max(0, X.faltaAtributos(o) - atr0)) - 0.05 * max(0, esp0 - (o.SpiritUnreserved or 0))
      - 4 * max(0, 0.995 - dps(o) / max(dAgora, 1)) - 4 * max(0, 0.95 - ehp(o) / max(e0, 1))
  end
  local function respeita(o) return c.faltaRes(o) <= res0 and X.faltaAtributos(o) <= atr0 + 0.01 and (o.SpiritUnreserved or 0) >= esp0 end

  -- o que cada peça de hoje tem de passar para a substituta
  local regra, meus = {}, {}
  for _, s in ipairs(c.SLOTS) do
    local it = itemNoSlot(s)
    if it and it.base then
      meus[it.title or it.name or ""] = true
      local r = { fica = {}, travada = nil }
      local lig = {} for _, x in ipairs(ligadas[s] or {}) do lig[F.molde(x)] = true end
      for _, t in ipairs({ "implicitModLines", "explicitModLines" }) do for _, m in ipairs(it[t] or {}) do
        local liga = lig[F.molde(m.line)]
        if it.rarity == "UNIQUE" then
          if liga then r.travada = "arvore" elseif not r.travada and (m.extra or F.sustenta(m.line)) then r.travada = "efeito" end
        elseif t == "explicitModLines" and (liga or m.line:find("[Ll]eech") or m.line:find("Movement Speed") or F.sustenta(m.line)) and #r.fica < 3 then
          r.fica[#r.fica + 1] = { linha = m.line, arvore = liga and true or nil }
        elseif liga then r.base = true end
      end end
      regra[s] = r
    else regra[s] = { fica = {} } end
  end

  local function unicoServe(item, s)
    local r, tem = regra[s], {}
    for _, t in ipairs({ "implicitModLines", "explicitModLines" }) do for _, m in ipairs(item[t] or {}) do tem[F.molde(m.line)] = true end end
    local it = itemNoSlot(s)
    if it and F.prende(it) and it.baseName ~= item.baseName or r.base and it.baseName ~= item.baseName then return false end
    for _, x in ipairs(r.fica) do if not tem[F.molde(x.linha)] then return false end end
    return true
  end

  -- a melhor rara deste plano para o espaço, partindo da peça em branco
  local modelos = {}
  local function modeloDe(s, dAgora)
    local it = c.original[s]
    if not modelos[s] then modelos[s] = regra[s].base and it or F.modelo(it, s, L, function(o) return valor(o, dAgora) end) end
    return modelos[s]
  end
  local function rara(s, plano, dAgora, runas, veta)
    local it = c.original[s] if not it or not it.base then return nil end
    it = modeloDe(s, dAgora)
    local lista, porMolde = F.atributos(it, L) if #lista == 0 then return nil end
    local montar = F.emBranco(it, runas)
    local function testar(l) local t = {} for _, x in ipairs(l) do t[#t + 1] = x.linha end local i = montar(t) if not i then return nil end return calcular({ repSlotName = s, repItem = i }), i end
    local melhor
    for _, rec in ipairs(plano.receitas) do
      local nivel, maximo = rec[1], rec[2]
      local l, n, usados = {}, { Prefix = 0, Suffix = 0 }, {}
      for _, x in ipairs(regra[s].fica) do
        local g = porMolde[F.molde(x.linha)]
        local linha, v = x.linha, F.valorDe(x.linha) or 0
        if v >= 5 then linha = linha:gsub("%d+%.?%d*", function(a) local y = tonumber(a) * 0.9 return tostring(a:find("%.") and r1(y) or floor(y)) end, 1) end
        -- "+N em habilidades": no alto investimento pede o nível que se acha nas armas caras, não só o da peça de hoje
        if plano.sobeNivel and g and linha:find("to Level of all") then local t = g.g.l[max(1, #g.g.l - (plano.sobeTudo and 0 or nivel))].linha if (F.valorDe(t) or 0) > v then linha = t end end
        local tipo = g and g.g.tipo or "Suffix"
        l[#l + 1] = { linha = linha, id = g and g.id or F.idPorTexto(linha, it.armourData or it.base.weapon), fica = true, arvore = x.arvore } n[tipo] = n[tipo] + 1
        if g then usados[g.g.k] = true end
      end
      local o = testar(l) if not o then break end
      local v0, cands = valor(o, dAgora), {}
      for _, g in ipairs(lista) do if not usados[g.k] and not (veta and veta(s, g.l[1].linha)) then
        local x = g.l[max(1, #g.l - (plano.sobeTudo and g.l[1].linha:find("to Level of all") and 0 or nivel))] l[#l + 1] = x
        local oo = testar(l) l[#l] = nil
        local v = oo and valor(oo, dAgora) - v0 or 0
        if v > 0.003 then cands[#cands + 1] = { linha = x.linha, id = x.id, k = g.k, tipo = g.tipo, v = v } end
      end end
      table.sort(cands, function(a, b) if a.v ~= b.v then return a.v > b.v end return a.k < b.k end)
      while #cands > (plano.sobeTudo and 9 or 12) do table.remove(cands) end
      while #l < maximo do
        local mx, mv = nil, 0.006
        for _, x in ipairs(cands) do if not usados[x.k] and n[x.tipo] < 3 then
          l[#l + 1] = x local oo = testar(l) l[#l] = nil
          local v = oo and valor(oo, dAgora) - v0 or 0
          if v > mv then mx, mv = x, v end
        end end
        if not mx then break end
        l[#l + 1] = mx usados[mx.k] = true n[mx.tipo] = n[mx.tipo] + 1 v0 = v0 + mv
      end
      if plano.enxuga then -- cada atributo pedido encarece: sai o que quase não ajuda
        for i = #l, 1, -1 do if not l[i].fica then local x = table.remove(l, i) local oo = testar(l) local v = oo and valor(oo, dAgora) or -1e9 if v < v0 - 0.01 then table.insert(l, i, x) else v0 = v end end end
      end
      local of, item = testar(l)
      local v = of and valor(of, dAgora)
      if v and (not melhor or v > melhor.v) then melhor = { v = v, o = of, item = item, l = l, tipo = "raro", modelo = it, quase = nivel == 0, facil = nivel == 2 } end
      if melhor and respeita(melhor.o) and melhor.v > c.vAgora + 0.03 then break end
    end
    return melhor
  end

  local function colocar(s, item, semConta)
    if not item then build.itemsTab.slots[s]:SetSelItemId(0) else
      if not item.id or not build.itemsTab.items[item.id] then build.itemsTab:AddItem(item, true) end
      build.itemsTab.slots[s]:SetSelItemId(item.id) end
    build.itemsTab:PopulateSlots() if not semConta then X.reconstruir() end
  end

  local function fazer(plano, primeiros, soMedir)
    local feito, nomes = {}, {}
    local function melhorDe(s)
      local o = calcular(nil) local d = dps(o) c.vAgora = valor(o, d)
      local r = regra[s] if r.travada then return nil end
      local it = itemNoSlot(s)
      local piso = it and it.rarity == "UNIQUE" and 0.1 or 0.03 -- único pode ter efeito que o número não mostra
      local m
      for _, u in ipairs(c.unicos) do if u.slot == s and not meus[u.item.title or ""] and not nomes[u.item.title or ""] and (not plano.teto or u.preco <= plano.teto) and unicoServe(u.item, s) then
        local ok, oo = pcall(calcular, { repSlotName = s, repItem = u.item })
        if ok and oo and respeita(oo) then
          local v = valor(oo, d)
          if v - c.vAgora > piso and (not m or v - plano.peso(u.preco) > m.s) then m = { v = v, s = v - plano.peso(u.preco), o = oo, item = u.item, tipo = "unico", preco = u.preco, nivel = u.nivel } end
        end
      end end
      local x = rara(s, plano, d)
      if x and respeita(x.o) and x.v - c.vAgora > piso and (not m or x.v > m.s) then m = x end
      if m then m.ganho = m.v - c.vAgora m.dano = r1(100 * (dps(m.o) / max(d, 1) - 1)) m.defesa = r1(100 * (ehp(m.o) / max(ehp(o), 1) - 1)) end
      return m
    end
    -- primeira volta só para saber a ordem: quem rende mais entra primeiro, e os outros são medidos de novo em cima dele
    local ordem = {}
    if soMedir then -- parte paralela: só quanto cada espaço rende sozinho
      local g = {}
      for _, s in ipairs(c.espacos) do local ok, m = pcall(melhorDe, s) if not ok then log("erro plano", plano.id, s, m) end g[s] = ok and m and m.ganho or false end
      return g
    end
    for i, s in ipairs(c.SLOTS) do local ok, m
      if primeiros and primeiros[s] ~= nil then ok, m = true, primeiros[s] and { ganho = primeiros[s] } or nil else ok, m = pcall(melhorDe, s) end if not ok then log("erro plano", plano.id, s, m) elseif m then ordem[#ordem + 1] = { s = s, g = m.ganho, i = i } end end
    table.sort(ordem, function(a, b) if a.g ~= b.g then return a.g > b.g end return a.i < b.i end)
    for k, x in ipairs(ordem) do
      local ok, m = pcall(melhorDe, x.s)
      if not ok then log("erro plano", plano.id, x.s, m) elseif m then
        local copia = new("Item"):Item(m.item:BuildRaw()) copia:BuildModList()
        colocar(x.s, copia)
        m.copia, m.ordem = copia, k feito[x.s] = m
        if m.tipo == "unico" then nomes[m.item.title or ""] = true end
        log("plano", plano.id, x.s, m.item.title or m.item.name, m.preco, m.dano, m.defesa)
      end
    end
    return feito
  end

  if c.soApice then -- o conjunto inteiro é um cálculo à parte: o servidor roda os dois ao mesmo tempo
    local pecaArma = {} -- no conjunto inteiro a arma pode ter outra base do mesmo tipo
    local ok, r = pcall(apice, { c = c, regra = regra, valor = valor, colocar = colocar, defeito = function(f) defeito = f end,
      rara = function(s, d, runas, veta)
        if not pecaArma[s] then pecaArma[s] = true if c.original[s].base.weapon and not regra[s].base then modelos[s] = F.modeloArma(c.original[s], s, L, function(o) return valor(o, d) - 0.002 * X.faltaAtributos(o) end) end end
        return rara(s, APICE, d, runas, veta)
      end,
      unico = function(s, d, usados)
        local m
        for _, u in ipairs(c.unicos) do if u.slot == s and not meus[u.item.title or ""] and not usados[u.item.title or ""] and unicoServe(u.item, s) then
          local certo, oo = pcall(calcular, { repSlotName = s, repItem = u.item })
          if certo and oo then local v = valor(oo, d) - PLANOS[1].peso(u.preco) if not m or v > m.s then m = { s = v, item = u.item, preco = u.preco, nivel = u.nivel } end end
        end end
        return m
      end })
    defeito = nil
    for s in pairs(pecaArma) do if c.original[s].base.weapon then modelos[s] = nil end end
    if not ok then log("erro máximo poder", r) end
    return ok and r or nil
  end

  -- Todo único que supera a peça de hoje, trocando só ela, sem corte de preço: os planos escolhem uma peça por espaço, e a pessoa pode preferir o único.
  -- O que só tira resistência entra também, com o quanto repor em outra peça: atributo e Espírito que faltam desligam a build, então esses não.
  local function unicosBons()
    local o = calcular(nil) local d, e, n0 = dps(o), ehp(o), nota(o) local v0, lista = valor(o, d), {}
    for _, s in ipairs(c.SLOTS) do if not regra[s].travada then
      local l = {}
      for _, u in ipairs(c.unicos) do if u.slot == s and not meus[u.item.title or ""] and unicoServe(u.item, s) then
        local ok, oo = pcall(calcular, { repSlotName = s, repItem = u.item })
        if ok and oo and respeita(oo) then local v = valor(oo, d) - v0 if v > 0.03 then l[#l + 1] = { u = u, v = v, o = oo } end
        elseif ok and oo and X.faltaAtributos(oo) <= atr0 + 0.01 and (oo.SpiritUnreserved or 0) >= esp0 and dps(oo) >= 0.995 * d and ehp(oo) >= 0.9 * e then
          local falta = c.faltaRes(oo) - res0 local v = nota(oo) - n0 - 0.004 * falta
          if falta <= 75 and v > 0.05 then l[#l + 1] = { u = u, v = v, o = oo, falta = falta } end
        end
      end end
      table.sort(l, function(a, b) if a.v ~= b.v then return a.v > b.v end return (a.u.item.title or "") < (b.u.item.title or "") end)
      -- os três que mais rendem e, se nenhum deles for barato, o melhor de até 3 Divines
      local fica, barato = {}, nil
      for i, x in ipairs(l) do if i <= 3 then fica[#fica + 1] = x end if not barato and x.u.preco <= PLANOS[2].teto then barato = i end end
      if barato and barato > 3 then fica[#fica + 1] = l[barato] end
      for _, x in ipairs(fica) do lista[#lista + 1] = { slot = s, tipo = "unico", repor = x.falta and math.ceil(x.falta) or nil, preco = x.u.preco, nivel = x.u.nivel, varia = x.u.item.hasAltVariant and true or nil, dano = r1(100 * (dps(x.o) / max(d, 1) - 1)), defesa = r1(100 * (ehp(x.o) / max(e, 1) - 1)), item = c.fichaItem(x.u.item, s) } end
    end end
    return lista
  end

  if c.espacos then return fazer(PLANOS[2], nil, true) end
  if c.soPlano == "unicos" then return { unicos = unicosBons() } end -- só esta parte, para teste
  local planos, feitos = {}, {}
  if c.emPartes then -- o alto investimento sai em outro processo; a base modelo de cada peça tem de ser escolhida na build de hoje, antes de qualquer troca
    local d = dps(calcular(nil))
    for _, s in ipairs(c.SLOTS) do if not regra[s].travada and c.original[s] and c.original[s].base then local ok, e = pcall(modeloDe, s, d) if not ok then log("erro base", s, e) end end end
  end
  for _, plano in ipairs(PLANOS) do if (not c.soPlano or c.soPlano == plano.id) and not (c.emPartes and plano.id ~= "custo") then
    local certo, bons = true, nil
    if plano.id == "alto" then certo, bons = pcall(unicosBons) if not certo then log("erro únicos", bons) bons = nil end end
    local feito = fazer(plano, plano.id == "custo" and c.primeiros() or nil)
    feitos[plano.id] = feito
    local p = { depois = c.resumo(nil), gasto = 0, raros = 0, itens = {}, unicos = bons }
    for _, s in ipairs(c.SLOTS) do local m = feito[s] if m then
      local f = { slot = s, tipo = m.tipo, preco = m.preco, nivel = m.nivel, dano = m.dano, defesa = m.defesa, ordem = m.ordem, quase = m.quase or nil, facil = m.facil or nil, item = c.fichaItem(m.copia, m.tipo == "unico" and s) }
      if m.tipo == "unico" then p.gasto = p.gasto + m.preco f.varia = m.item.hasAltVariant and true or nil else
        p.raros = p.raros + 1
        f.linhas, f.total = F.paraBusca(modelos[s] or c.original[s], m.copia, m.l)
        if modelos[s] and modelos[s].baseName ~= c.original[s].baseName then f.exemplo = modelos[s].baseName end
        f.fora = F.baseFora(c.original[s]) or nil
        f.base = (regra[s].base or F.prende(c.original[s])) and c.original[s].baseName or nil
      end
      p.itens[#p.itens + 1] = f
    end end
    planos[plano.id] = p
    if plano.id ~= "custo" then
      for s in pairs(feito) do colocar(s, c.original[s]) end
    end
    if c.soPlano then return p end
  end end
  planos.travadas = {}
  for _, s in ipairs(c.SLOTS) do if regra[s].travada then planos.travadas[#planos.travadas + 1] = { slot = s, motivo = regra[s].travada } end end
  res.planos = planos
  return feitos.custo -- as peças de custo-benefício ficam na build: joias, suportes e passivas são medidos em cima delas
end
