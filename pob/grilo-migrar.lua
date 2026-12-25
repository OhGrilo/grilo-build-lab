-- Da build da campanha para a do endgame, quando são builds diferentes: até quando farmar com a primeira, o que comprar para usar já, o que guardar,
-- em que compra vale trocar, e a sequência da troca conferida passo a passo (árvore ligada, travas, pontos, atributos, Espírito).
-- Só diz que a sequência fecha se todas as conferências passaram; o que não deu para conferir vai em "pendente".
return function(X)
  local M = {}
  local dps, ehp, calcular = X.dps, X.ehp, X.calcular
  local function r1(x) return math.floor(x * 10 + 0.5) / 10 end
  local function foto(o) o = o or calcular(nil) return { dps = dps(o), ehp = ehp(o), nota = X.nota(o), falta = X.faltaAtributos(o), espiritoLivre = o.SpiritUnreserved or 0, fogo = o.FireResist, frio = o.ColdResist, raio = o.LightningResist, caos = o.ChaosResist, Str = o.Str, Dex = o.Dex, Int = o.Int } end
  local function item(raw) local i = new("Item"):Item(raw) i:BuildModList() return i end
  local function no(id) return build.spec.nodes[id] end
  local function conta() local n, a = 0, 0 for _, x in pairs(build.spec.allocNodes) do if x.type ~= "ClassStart" and x.type ~= "AscendClassStart" then if x.ascendancyName then a = a + 1 else n = n + 1 end end end return n, a end
  local function semAtributosTopo(v) local g = {} for k, x in pairs(v) do g[k] = x end g.itensTopo = nil g.atributosFim = nil return g end
  local function ligado(n) for _, o in ipairs(n.linked) do if o.alloc then return true end end return n.type == "ClassStart" or n.type == "AscendClassStart" end
  local function legal(p, base) -- uma foto que o jogo aceita: sem atributo nem Espírito faltando além do que a build já tinha
    return p.falta <= 0.01 and p.espiritoLivre >= math.min(0, base and base.espiritoLivre or 0)
  end

  function M.rodar(classe, asc, A, eg, saida)
    local B, topo = eg.vencedor, {}
    for _, p in ipairs(eg.escada.passos) do for _, t in ipairs(B.itensTopo) do if t.slot == p.slot then topo[#topo + 1] = t end end end
    local res = { classe = classe, ascensao = asc, de = { arma = A.arma, gema = A.gema, vida1 = A.vida1 or nil, pacote = A.pacote }, para = { arma = B.arma, gema = B.gema, vida1 = B.vida1 or nil, pacote = B.pacote }, compras = {}, pendente = {}, conferencias = 0 }
    local function confere(certo, texto) res.conferencias = res.conferencias + 1 if not certo then res.pendente[#res.pendente + 1] = texto end return certo end

    -- 1) a build de farm, peça por peça: o que do endgame já melhora a de hoje
    X.montar(classe, asc, semAtributosTopo(A), true)
    local a0 = foto() res.farm = a0
    confere(legal(a0), "a build de farm já começa com atributo ou Espírito faltando")
    local A1, porSlot = a0, {}
    for i, t in ipairs(topo) do
      local c = { ordem = i, slot = t.slot, base = t.base, unico = t.unico, linhas = t.linhas }
      local arma = t.slot:find("Weapon") ~= nil
      if arma then c.guardar, c.motivo = true, "é a arma da build nova"
      else
        local ok, o = pcall(calcular, { repSlotName = t.slot, repItem = item(t.raw) })
        local p = ok and foto(o)
        if not p then c.guardar, c.motivo = true, "o cálculo não abriu esta peça na build de farm"
        elseif not legal(p, A1) then c.guardar, c.motivo = true, "na build de farm faltaria atributo ou Espírito"
        elseif p.dps < 0.97 * A1.dps then c.guardar, c.motivo = true, "na build de farm perde dano"
        elseif p.ehp < 0.97 * A1.ehp then c.guardar, c.motivo = true, "na build de farm perde defesa"
        elseif p.dps < 1.01 * A1.dps and p.ehp < 1.01 * A1.ehp then c.guardar, c.motivo = true, "na build de farm não muda nada"
        else X.equipar({ t }) X.reconstruir() A1 = foto() c.usarJa, c.dano, c.defesa = true, r1(100 * (A1.dps / a0.dps - 1)), r1(100 * (A1.ehp / a0.ehp - 1)) end
      end
      c.farm = { dps = A1.dps, ehp = A1.ehp, nota = A1.nota } porSlot[t.slot] = c res.compras[i] = c
    end

    -- 2) a build nova com o que já foi comprado, para achar em que compra a troca passa a valer
    X.montar(classe, asc, semAtributosTopo(B), true)
    local b0 = foto() res.nova = b0
    confere(legal(b0), "a build nova com itens comuns não fecha atributo ou Espírito")
    -- "segura": mais dano e quase a mesma defesa. Acima de 104 mil a vida efetiva já sobra (a mesma régua da busca) e não segura mais a troca.
    local function vale(b, a) return b.dps >= a.dps and b.ehp >= math.min(0.9 * a.ehp, 104000) and legal(b) end
    if vale(b0, a0) then res.trocarDepois = 0 end
    if b0.nota > a0.nota and legal(b0) then res.melhorDesde = 0 end -- já rende mais no equilíbrio, mesmo com menos defesa
    for i, t in ipairs(topo) do
      X.equipar({ t }) X.reconstruir() X.acertar()
      local b = foto() res.compras[i].nova = { dps = b.dps, ehp = b.ehp, falta = b.falta }
res.compras[i].fecha = legal(b)
      if not res.melhorDesde and legal(b) and b.nota > res.compras[i].farm.nota then res.melhorDesde = i end
      if not res.trocarDepois and vale(b, res.compras[i].farm) then res.trocarDepois = i end
    end
    for i, c in ipairs(res.compras) do if not c.fecha then -- esta peça sozinha desliga outra: fica guardada até a compra que repõe o que falta
      for j = i + 1, #res.compras do if res.compras[j].fecha then c.soCom = j break end end
      confere(c.soCom, "com " .. (c.unico or c.base) .. " a build nova fica com atributo ou Espírito faltando, e nenhuma compra seguinte repõe")
    end end
    confere(res.trocarDepois ~= nil, "a build nova não alcança a de farm em dano e defesa com nenhuma das compras")
    local K = res.trocarDepois or #topo

    -- 3) o dia da troca: árvore de A até a de B, sem ponto solto, sem trancado fora de hora e sem passar do total
    X.montar(classe, asc, semAtributosTopo(B), true)
    local quer, pecas = {}, {} for id, n in pairs(build.spec.allocNodes) do if n.type ~= "ClassStart" and n.type ~= "AscendClassStart" then quer[id] = true end end
    local totalB, ascB = conta()
    for s, it in pairs(X.vestidos()) do pecas[s] = it end
    for i = 1, K do pecas[topo[i].slot] = topo[i].raw end
    X.montar(classe, asc, semAtributosTopo(A), true)
    local totalA, ascA = conta()
    local tinha = {} for id, n in pairs(build.spec.allocNodes) do tinha[id] = true end
    local sai, volta = {}, 0
    local function tira(n) build.spec:DeallocNode(n) build.spec:BuildAllDependsAndPaths() end
    local mudou = true
    while mudou do mudou = false -- da ponta para dentro: tira quem não está na árvore nova e não segura ninguém
      local ids = {} for id in pairs(build.spec.allocNodes) do ids[#ids + 1] = id end table.sort(ids)
      for _, id in ipairs(ids) do local n = no(id)
        if n.alloc and not quer[id] and n.type ~= "ClassStart" and n.type ~= "AscendClassStart" and #(n.depends or {}) <= 1 then tira(n) sai[#sai + 1] = id mudou = true end
      end
    end
    for _, n in pairs(build.spec.allocNodes) do if not quer[n.id] and n.type ~= "ClassStart" and n.type ~= "AscendClassStart" and n.alloc then sai[#sai + 1] = n.id end end
    -- o que sobrou preso entre pontos comuns às duas: sai junto com o que ele segura, e o comum volta depois
    local ids = {} for id in pairs(build.spec.allocNodes) do ids[#ids + 1] = id end table.sort(ids)
    for _, id in ipairs(ids) do local n = no(id) if n.alloc and not quer[id] and n.type ~= "ClassStart" and n.type ~= "AscendClassStart" then tira(n) end end
    for id in pairs(quer) do if tinha[id] and not no(id).alloc then volta = volta + 1 end end
    for id, n in pairs(build.spec.allocNodes) do confere(quer[id] or n.type == "ClassStart" or n.type == "AscendClassStart", "sobrou ponto antigo na árvore: " .. tostring(n.dn)) end
    local entra, cedo, solto = {}, 0, 0
    local function pega(id)
      local n = no(id) if not n or n.alloc or not quer[id] then return end
      if not X.aberto(build.spec, n) then cedo = cedo + 1 return end
      if not ligado(n) then solto = solto + 1 return end
      n.alloc = true build.spec.allocNodes[id] = n entra[#entra + 1] = id
    end
    for _, l in ipairs({ B.ordem or {}, B.ordemAsc or {} }) do for _, p in ipairs(l) do for _, id in ipairs(p.caminho) do pega(id) end end end
    cedo, solto = 0, 0 -- o que a ordem gravada não alcançou (ponto comum que caiu, ponto de atributo do fim): entra do que já está ligado para fora
    local andou = true while andou do andou = false local l = {} for id in pairs(quer) do if not no(id).alloc then l[#l + 1] = id end end table.sort(l) for _, id in ipairs(l) do local antes = #entra pega(id) if #entra > antes then andou = true end end end
    build.spec:BuildAllDependsAndPaths()
    local faltam = 0 for id in pairs(quer) do if not no(id).alloc then faltam = faltam + 1 end end
    local n, a = conta()
    confere(faltam == 0, faltam .. " pontos da árvore nova não encaixam ligados")
    confere(n == totalB and n <= totalA and a <= math.max(ascA, ascB), "a árvore nova gasta mais pontos do que a antiga devolve (" .. n .. " de " .. totalA .. ")")
    res.arvore = { sai = #sai + volta, entra = #entra, voltam = volta, comuns = n + a - #entra, total = totalA, tirar = sai, pegar = entra }

    -- 4) as peças, uma por vez, cada uma só quando o personagem já cumpre o que ela pede
    X.montar(classe, asc, semAtributosTopo(B), true)
    local s = {} for slot in pairs(pecas) do s[#s + 1] = slot end table.sort(s)
    for _, slot in ipairs(s) do X.equipar({ { slot = slot, raw = pecas[slot] } }) end X.reconstruir() X.acertar() -- os pontos de atributo ficam como o conjunto pronto pede; custam nada e vêm antes das peças
    for _, slot in ipairs(s) do X.tirar(slot) end
    local gemas = {} for _, g in ipairs(build.skillsTab.socketGroupList) do for _, x in ipairs(g.gemList or {}) do gemas[#gemas + 1] = { x, x.enabled } x.enabled = false end end -- as gemas entram depois das peças: aqui só conta o que cada peça pede
    X.reconstruir()
    local vestir, restam = {}, s
    while #restam > 0 do
      local achou
      for i, slot in ipairs(restam) do -- a conta é do personagem inteiro: há pontos e peças que mudam o que cada item pede
        if not (slot == "Weapon 2" and pecas["Weapon 1"] and not vestir["Weapon 1"]) then
          local ok, o = pcall(calcular, { repSlotName = slot, repItem = item(pecas[slot]) })
          if ok and X.faltaAtributos(o) <= 0.01 and (o.SpiritUnreserved or 0) >= math.min(0, calcular(nil).SpiritUnreserved or 0) then achou = i break end
        end
      end
      if not achou then break end
      local slot = table.remove(restam, achou) X.equipar({ { slot = slot, raw = pecas[slot] } }) X.reconstruir() vestir[#vestir + 1] = slot vestir[slot] = true
    end
    for _, x in ipairs(gemas) do x[1].enabled = x[2] end X.reconstruir()
    confere(#restam == 0, "não achei ordem para vestir: " .. table.concat(restam, ", "))
    X.acertar()
    local fim = foto() res.vestir = {} for _, x in ipairs(vestir) do res.vestir[#res.vestir + 1] = x end
    confere(legal(fim), "no fim da troca falta atributo ou Espírito") confere(fim.dps > 0, "no fim da troca a habilidade não causa dano")
    res.depoisDaTroca = fim
    if K > 0 then confere(math.abs(fim.dps - res.compras[K].nova.dps) <= 0.02 * res.compras[K].nova.dps, "a troca passo a passo não chegou no mesmo número da conta direta") end
    res.fecha = #res.pendente == 0
    X.gravar(saida, res)
  end
  return M
end
