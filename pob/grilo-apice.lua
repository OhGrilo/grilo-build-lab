-- Grilo Build Lab: "Máximo poder". Os outros planos trocam uma peça de cada vez, então nunca soltam a peça que segura os atributos
-- da build (ex.: Astramentis com Giant's Blood). Aqui o conjunto inteiro muda junto: primeiro o mais forte possível, depois o
-- atributo que faltar é reposto onde custa menos (pontos "Atributo" da árvore, runas, linhas das raras) e por fim sai a ordem de
-- troca em que nada desliga no caminho. Carregado pelo grilo-otimizar.lua; X traz as funções do otimizador e F as do grilo-procurar.lua.
local X, F = ...
local max, min, floor, ceil = math.max, math.min, math.floor, math.ceil
local dps, ehp, calcular, log = X.dps, X.ehp, X.calcular, X.log
local function r1(x) return floor(x * 10 + 0.5) / 10 end
local ATR, NOME = { "Str", "Dex", "Int" }, { Str = "Strength", Dex = "Dexterity", Int = "Intelligence" }
local RUNA = { Str = "Greater Robust Rune", Dex = "Greater Adept Rune", Int = "Greater Resolve Rune" }
local SEGUNDOS = 260 -- passou disso, não começa outra opção
local function daAtributo(l) return l:find("to Strength") or l:find("to Dexterity") or l:find("to Intelligence") or l:find("to all Attributes") or l:find("reduced Attribute Requirements") end
local function soltaAtributo(l) return daAtributo(l) and true or false end

-- q: { c = contexto do plano, regra, rara, unico, valor, colocar, defeito = ajusta como a falta de atributo pesa }
return function(q)
  local c, inicio = q.c, os.clock()
  local SLOTS = c.SLOTS
  local oIni, uIni = calcular(nil), build.spec:CreateUndoState()
  local atr0 = X.faltaAtributos(oIni)

  -- pontos "Atributo" da árvore (+5 cada): mudar de um para outro só custa ouro, então valem como reserva
  local function nos()
    local n = { Str = 0, Dex = 0, Int = 0, total = 0 }
    for _, nd in pairs(build.spec.allocNodes) do if nd.isAttribute then
      n.total = n.total + 1
      local t = table.concat(nd.sd or {}, " ")
      if not t:find("any Attribute") then for _, k in ipairs(ATR) do if t:find(NOME[k]) then n[k] = n[k] + 1 end end end
    end end
    return n
  end
  local n = nos()
  -- o RestoreUndoState não desfaz a troca de um ponto "Atributo": guarda e devolve à mão
  local function escolhas()
    local t = {}
    for id, nd in pairs(build.spec.allocNodes) do if nd.isAttribute then local x = table.concat(nd.sd or {}, " ") if not x:find("any Attribute") then for i, k in ipairs(ATR) do if x:find(NOME[k]) then t[id] = i end end end end end
    return t
  end
  uIni = { u = uIni, e = escolhas() }
  local function falta(o) -- atributo que falta mesmo depois de usar todos os pontos da árvore
    local pede = 0
    for _, k in ipairs(ATR) do pede = pede + ceil(max(0, (o["Req" .. k] or 0) - ((o[k] or 0) - 5 * n[k])) / 5 - 1e-9) end
    return max(0, 5 * (pede - n.total))
  end
  local peso = 0.03
  q.defeito(function(o) return peso * max(0, falta(o) - atr0) end)
  local function semPeso(o) local p = peso peso = 0 local v = q.valor(o, dps(oIni)) peso = p return v end
  local function voltarArvore(u) build.spec:RestoreUndoState(u.u) for id, i in pairs(u.e) do build.spec:SwitchAttributeNode(id, i) end build.spec:BuildAllDependsAndPaths() X.reconstruir() n = nos() end

  ---------------------------------------------------------------- estado de cada espaço
  local soquetes = {} -- só armas e armaduras; os da peça de hoje
  for _, s in ipairs(SLOTS) do local it = c.original[s] if it and it.base and (it.base.weapon or it.base.armour) then soquetes[s] = min(2, it.itemSocketCount or #(it.runes or {})) end end
  local function comRunas(it, trocas) -- cópia da peça com as runas trocadas: { [encaixe] = nome }
    local i = new("Item"):Item(it:BuildRaw())
    for k, nome in pairs(trocas) do i.runes[k] = nome end
    i:UpdateRunes() i:BuildModList()
    return i
  end
  local function linhasRuna(s, trocas) -- linhas que as runas dão, para pôr numa rara nova
    local i, t = comRunas(c.original[s], trocas), {}
    for _, x in ipairs({ "runeModLines", "enchantModLines" }) do for _, m in ipairs(i[x] or {}) do t[#t + 1] = "{enchant}" .. m.line end end
    return t
  end
  local est = {}
  local function montar(s, e)
    if e.tipo == "raro" then local t = {} for _, x in ipairs(e.l) do t[#t + 1] = x.linha end return F.emBranco(e.modelo, next(e.runas) and linhasRuna(s, e.runas) or nil)(t) end
    if e.tipo == "hoje" then if next(e.runas) then return comRunas(c.original[s], e.runas) end return c.original[s] end
    return e.item
  end
  local function por(s, e) est[s] = e q.colocar(s, montar(s, e)) end
  local function medir(s, e) local ok, i = pcall(montar, s, e) if not ok or not i then return nil end local ok2, o = pcall(calcular, { repSlotName = s, repItem = i }) return ok2 and o or nil end
  local function copia(e, extra) local t = {} for k, v in pairs(e) do t[k] = v end t.l = {} for i, x in ipairs(e.l or {}) do t.l[i] = x end t.runas = {} for k, v in pairs(e.runas) do t.runas[k] = v end for k, v in pairs(extra or {}) do t[k] = v end return t end
  local function zerar() voltarArvore(uIni) for _, s in ipairs(SLOTS) do if c.original[s] then por(s, { tipo = "hoje", runas = {}, l = {} }) end end end

  -- a melhor peça do espaço, com o resto do conjunto como está
  local function trocar(s, veta, folga, obriga)
    if not c.original[s] or q.regra[s].travada then return end
    local o = calcular(nil) local d = dps(o) c.vAgora = q.valor(o, d)
    local runas = est[s].runas
    local m = q.rara(s, d, next(runas) and linhasRuna(s, runas) or nil, veta)
    local novo, v
    if m then novo, v = { tipo = "raro", runas = runas, modelo = m.modelo, l = m.l, quase = m.quase }, m.v end
    local usados = {} for z, e in pairs(est) do if z ~= s and e.tipo == "unico" then usados[e.item.title or ""] = true end end
    local u = q.unico(s, d, usados)
    if u and (not v or u.s > v) then novo, v = { tipo = "unico", item = u.item, preco = u.preco, nivel = u.nivel, runas = {}, l = {} }, u.s end
    local hoje = c.original[s]
    local piso = est[s].tipo ~= "hoje" and folga or hoje.rarity == "UNIQUE" and 0.06 or 0.03
    if novo and (v - c.vAgora > piso or obriga and est[s].tipo == "hoje") then
      por(s, novo) log("apice", s, novo.tipo, r1(100 * (dps(calcular(nil)) / max(d, 1) - 1)), "falta", falta(calcular(nil)), "ganho", v - c.vAgora)
      return true
    end
  end

  -- repõe o atributo que falta pela troca mais barata de cada vez
  local function repor(veta, solta)
    for _ = 1, 24 do
      local o0 = calcular(nil) local f0 = falta(o0)
      if f0 <= atr0 then return true end
      local v0, melhor = semPeso(o0), nil
      local function testar(s, e, oque)
        local o = medir(s, e) if not o then return end
        local ganho = f0 - max(atr0, falta(o)) if ganho <= 0 then return end
        local custo = max(0.0005, v0 - semPeso(o)) / ganho
        if not melhor or custo < melhor.custo then melhor = { custo = custo, s = s, e = e, oque = oque } end
      end
      for _, s in ipairs(SLOTS) do local e = est[s] if e then
        if e.tipo == "raro" then
          local cont, usados = { Prefix = 0, Suffix = 0 }, {}
          local lista, porMolde = F.atributos(e.modelo, c.L)
          for _, x in ipairs(e.l) do local g = porMolde[F.molde(x.linha)] x.tipo = x.tipo or g and g.g.tipo or "Suffix" cont[x.tipo] = cont[x.tipo] + 1 usados[x.k or g and g.g.k or ""] = true end
          for _, g in ipairs(lista) do
            local x = g.l[max(1, #g.l - 1)] -- a sexta linha só entra se for para segurar a build
            if daAtributo(x.linha) and not usados[g.k] and not (veta and veta(s, x.linha)) then
              local linha = { linha = x.linha, id = x.id, k = g.k, tipo = g.tipo }
              if #e.l < 6 and cont[g.tipo] < 3 then local t = copia(e) t.l[#t.l + 1] = linha testar(s, t, x.linha)
              else for i, y in ipairs(e.l) do if not y.fica and not daAtributo(y.linha) and (y.tipo == g.tipo or cont[g.tipo] < 3) then local t = copia(e) t.l[i] = linha testar(s, t, x.linha) end end end
            end
          end
        end
        -- runa: na peça nova, ou na de hoje se ela não for corrompida
        if e.tipo == "raro" or e.tipo == "hoje" and not c.original[s].corrupted then
          for k = 1, soquetes[s] or 0 do if not e.runas[k] then
            local ja = (c.original[s].runes or {})[k]
            for _, a in ipairs(ATR) do if (o0["Req" .. a] or 0) > 0 and ja ~= RUNA[a] then local t = copia(e) t.runas[k] = RUNA[a] testar(s, t, RUNA[a]) end end
          end end
        end
        if e.tipo ~= "hoje" and not (solta and solta[s]) then testar(s, { tipo = "hoje", runas = {}, l = {} }, "volta a de hoje") end
      end end
      if not melhor then return false end
      log("repor", melhor.s, melhor.oque, "falta", f0, "custo", melhor.custo)
      por(melhor.s, melhor.e)
    end
    return falta(calcular(nil)) <= atr0
  end
  local function acertar() X.acertar(true) n = nos() end
  -- linha ou runa de atributo que sobrou sai, se a build ficar melhor e continuar ligada
  local function enxugar()
    for _, s in ipairs(SLOTS) do local e = est[s] if e and next(e.runas) then for k in pairs(copia(e).runas) do
      local t = copia(est[s]) t.runas[k] = nil local o = medir(s, t)
      if o and falta(o) <= atr0 and semPeso(o) > semPeso(calcular(nil)) then por(s, t) end
    end end end
  end

  ---------------------------------------------------------------- ordem de troca sem desligar nada
  local function ordemSegura(uFim)
    local passos, itens = {}, {}
    local n1 = nos() voltarArvore(uIni) local n0 = nos()
    if n0.Str ~= n1.Str or n0.Dex ~= n1.Dex or n0.Int ~= n1.Int then passos[#passos + 1] = "arvore" end
    for _, s in ipairs(SLOTS) do if est[s] and (est[s].tipo ~= "hoje" or next(est[s].runas)) then itens[s] = build.itemsTab.items[build.itemsTab.slots[s].selItemId] passos[#passos + 1] = s end end
    for s in pairs(itens) do q.colocar(s, c.original[s]) end
    local function vai(p, ida, semConta) if p == "arvore" then voltarArvore(ida and uFim or uIni) else q.colocar(p, ida and itens[p] or c.original[p], semConta) end end
    local function tenta(l)
      for _, p in ipairs(l) do vai(p, true, true) end
      X.reconstruir()
      local o = calcular(nil) local serve, v = X.faltaAtributos(o) <= atr0 + 0.01, semPeso(o)
      for _, p in ipairs(l) do vai(p, false, true) end -- a conta só é refeita quando alguém vai ler o resultado
      return serve and v or nil
    end
    local ordem = {}
    while #passos > 0 do
      local grupo, mv
      local function ve(l) local v = tenta(l) if v and (not mv or v > mv) then grupo, mv = l, v end end
      for _, p in ipairs(passos) do ve({ p }) end
      if not grupo then for i = 1, #passos do for j = i + 1, #passos do ve({ passos[i], passos[j] }) end end end
      if not grupo then for i = 1, #passos do for j = i + 1, #passos do for k = j + 1, #passos do ve({ passos[i], passos[j], passos[k] }) end end end end
      grupo = grupo or passos
      local resto = {} local dentro = {} for _, p in ipairs(grupo) do dentro[p] = true vai(p, true) end
      for _, p in ipairs(passos) do if not dentro[p] then resto[#resto + 1] = p end end
      passos = resto
      local o = calcular(nil) ordem[#ordem + 1] = { trocas = grupo, dps = dps(o), ehp = ehp(o) }
    end
    return ordem, n0, n1
  end

  local function ficha(id)
    local o, uFim = calcular(nil), { u = build.spec:CreateUndoState(), e = escolhas() }
    local p = { id = id, depois = c.resumo(nil), valor = semPeso(o), gasto = 0, raros = 0, itens = {}, runas = {}, atributos = c.atributos(o) }
    for _, s in ipairs(SLOTS) do local e = est[s] if e then
      if e.tipo ~= "hoje" then
        local it = build.itemsTab.items[build.itemsTab.slots[s].selItemId]
        local f = { slot = s, tipo = e.tipo, preco = e.preco, nivel = e.nivel, quase = e.quase or nil, item = c.fichaItem(it, e.tipo == "unico" and s) }
        local oh = calcular({ repSlotName = s, repItem = c.original[s] })
        f.dano, f.defesa = r1(100 * (dps(o) / max(dps(oh), 1) - 1)), r1(100 * (ehp(o) / max(ehp(oh), 1) - 1))
        if e.tipo == "unico" then p.gasto = p.gasto + e.preco f.varia = e.item.hasAltVariant and true or nil else
          p.raros = p.raros + 1
          f.linhas, f.total = F.paraBusca(e.modelo, it, e.l)
          if e.modelo.baseName ~= c.original[s].baseName then f.exemplo = e.modelo.baseName end
          f.base = (q.regra[s].base or F.prende(c.original[s])) and c.original[s].baseName or nil
        end
        p.itens[#p.itens + 1] = f
      end
      for k, nome in pairs(e.runas) do local sai = (c.original[s].runes or {})[k] p.runas[#p.runas + 1] = { slot = s, runa = nome, sai = sai ~= "None" and sai or nil, naDeHoje = e.tipo == "hoje" or nil } end
    end end
    local ok, ordem, n0, n1 = pcall(ordemSegura, uFim)
    if ok then p.ordem, p.nos = ordem, { antes = n0, depois = n1 } else log("erro ordem", ordem) end
    for i, x in ipairs(p.ordem or {}) do for _, s in ipairs(x.trocas) do for _, f in ipairs(p.itens) do if f.slot == s then f.ordem = i end end end end
    return p
  end

  ---------------------------------------------------------------- as opções
  local ordemSlots = { "Weapon 1", "Weapon 2", "Amulet", "Gloves", "Ring 1", "Ring 2", "Body Armour", "Boots", "Belt", "Helmet" }
  local res = { opcoes = {}, amarras = {} }
  zerar()
  -- peça que segura a build só pelo atributo: sem ela, algo desliga. É a que precisa sair, com reposição, para a build crescer.
  local solta, temSolta = {}, false
  do local a = c.atributos(oIni) for _, i in ipairs(a.itens) do local f = {} for _, k in ipairs(ATR) do if a.exige[k] > 0 then local x = i.total[k] - (a.tem[k] - a.exige[k]) if x > 0 then f[k] = ceil(x) end end end
    if next(f) and not q.regra[i.slot].travada then res.amarras[#res.amarras + 1] = { slot = i.slot, nome = i.nome, falta = f } if not i.slot:find("^Weapon") then solta[i.slot] = true temSolta = true end end
  end end
  -- o conjunto mais forte, quase sem olhar o atributo: mostra também quanto falta para ele funcionar
  peso = 0
  for _, s in ipairs(ordemSlots) do local ok, e = pcall(trocar, s, nil, 0.01) if not ok then log("erro apice", s, e) end end
  do local o = calcular(nil)
    res.sonho = { dps = dps(o), falta = {} }
    for _, k in ipairs(ATR) do local x = (o["Req" .. k] or 0) - (o[k] or 0) if x > 0 then res.sonho.falta[k] = ceil(x) end end
  end
  local sonho = {} for s, e in pairs(est) do sonho[s] = copia(e) end
  local ehArma = function(s) return s:find("^Weapon") and c.original[s] and c.original[s].base.weapon and true or false end
  local MODOS = {
    { id = "livre" },
    { id = "solta", solta = solta },
    { id = "puro", veta = function(s, l) return ehArma(s) and soltaAtributo(l) end },
    { id = "soltaPuro", solta = solta, veta = function(s, l) return ehArma(s) and soltaAtributo(l) end },
    { id = "arma", veta = function(s, l) return not ehArma(s) and soltaAtributo(l) end },
  }
  local vistos = {}
  local function assina() local t = {} for _, s in ipairs(SLOTS) do local e = est[s] if e then for _, x in ipairs(e.l) do if daAtributo(x.linha) then t[#t + 1] = s .. x.linha end end end end return table.concat(t, "|") end
  local function atrNaArma() for s, e in pairs(est) do if ehArma(s) then for _, x in ipairs(e.l) do if daAtributo(x.linha) then return true end end end end return false end
  local function foraDaArma() for s, e in pairs(est) do if not ehArma(s) then for _, x in ipairs(e.l) do if daAtributo(x.linha) then return true end end end end return false end
  local pular = { solta = not temSolta or nil, soltaPuro = not temSolta or nil }
  -- c.apiceModo: este processo faz uma opção só, e o servidor junta as cinco com as mesmas regras de pular e de repetida (scripts/partes.mjs)
  local so, sinais = c.apiceModo, { temSolta = temSolta }
  for _, modo in ipairs(MODOS) do if not pular[modo.id] and (so == modo.id or not so and os.clock() - inicio < SEGUNDOS) then
    local ok, erro = pcall(function()
      peso = 0.03
      voltarArvore(uIni)
      for _, s in ipairs(SLOTS) do if sonho[s] then
        local e = copia(sonho[s])
        if modo.veta then for i = #e.l, 1, -1 do if modo.veta(s, e.l[i].linha) then table.remove(e.l, i) end end end
        por(s, e)
      end end
      if modo.solta then peso = 0 for _, s in ipairs(SLOTS) do if solta[s] then trocar(s, nil, 0, true) end end peso = 0.03 end
      local fechou = repor(modo.veta, modo.solta)
      if fechou then
        acertar()
        for _, s in ipairs(ordemSlots) do trocar(s, modo.veta, 0.008) end -- agora com o atributo valendo: cada peça de novo, em cima das outras
        enxugar() acertar()
        if X.faltaAtributos(calcular(nil)) > atr0 + 0.01 then fechou = repor(modo.veta, modo.solta) acertar() end
      end
      local o = calcular(nil)
      log("opção", modo.id, fechou, floor(dps(o)), floor(ehp(o)), X.faltaAtributos(o), c.faltaRes(o))
      sinais.naArma, sinais.fora, sinais.todas = atrNaArma(), foraDaArma(), true
      for s in pairs(solta) do if est[s].tipo == "hoje" then sinais.todas = false end end
      if modo.id == "solta" and not atrNaArma() then pular.soltaPuro = true end
      if not fechou or X.faltaAtributos(o) > atr0 + 0.01 or c.faltaRes(o) > c.faltaRes(oIni) then
        res.naoFecha = res.naoFecha or {} res.naoFecha[#res.naoFecha + 1] = modo.id return
      end
      if modo.id == "livre" then
        if not atrNaArma() then pular.puro = true end
        if not foraDaArma() then pular.arma = true end
        local todas = true for s in pairs(solta) do if est[s].tipo == "hoje" then todas = false end end if todas then pular.solta = true if pular.puro then pular.soltaPuro = true end end
      end
      local a = assina() for s in pairs(solta) do a = a .. est[s].tipo end sinais.assina = a if vistos[a] then return end vistos[a] = true
      local p = ficha(modo.id)
      for s in pairs(solta) do if est[s].tipo ~= "hoje" then p.solta = true end end
      p.armaPura = not atrNaArma() or nil
      res.opcoes[#res.opcoes + 1] = p
    end)
    if not ok then log("erro opção", modo.id, erro) end
  end end
  q.defeito(nil)
  voltarArvore(uIni)
  for _, s in ipairs(SLOTS) do if c.original[s] then q.colocar(s, c.original[s]) end end
  table.sort(res.opcoes, function(a, b) if a.valor ~= b.valor then return a.valor > b.valor end return a.id < b.id end)
  if so then res.sinais = sinais end
  log("apice pronto", #res.opcoes, floor(os.clock() - inicio), "s")
  return res
end
