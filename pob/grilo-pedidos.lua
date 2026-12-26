-- PQP: "quero exatamente isto". A pessoa diz o que o personagem precisa ter (velocidade, imunidade, resistência, atributo, qualquer linha do jogo),
-- o que é obrigatório e o que é só preferência, e o que não pode piorar. Aqui o app procura quem dá aquilo em TODAS as fontes (peça rara, único, runa,
-- joia, ponto da árvore, unção), combina, veste de verdade no personagem inteiro e devolve o que mediu. Nenhuma fonte é aceita só pelo texto: se a
-- conta não confirma, ela vai para a lista de descartadas com o motivo. Carregado pelo grilo-ofertas.lua.
local X, H, O = ...
local max, min, floor, log = math.max, math.min, math.floor, math.log
local dps, ehp, calcular = X.dps, X.ehp, X.calcular
local I, F = O.interno, X.F
local P = {}
local function r1(x) return floor(x * 10 + 0.5) / 10 end
local function molde(l) return F.molde(l) end
local function valorDe(l) return F.valorDe(l) or 0 end

---------------------------------------------------------------- o que dá para pedir
-- le: quanto o personagem tem. peca: linhas que dão isso numa peça (molde do texto do jogo). pal: palavras que uma fonte precisa ter no texto.
local function resist(nome, campo) return { nome = "Resistência a " .. nome[1], un = "%", le = function(o) return o[campo] or 0 end, pal = { nome[2] .. " Resistance", nome[2] ~= "Chaos" and "Elemental Resistances" or "all Resistances", "all Resistances" }, peca = { "#% to " .. nome[2]:lower() .. " resistance", nome[2] ~= "Chaos" and "#% to all elemental resistances" or nil } } end
local function simples(nome, campo, pal, peca, un) return { nome = nome, un = un or "", le = function(o) return o[campo] or 0 end, pal = pal, peca = peca } end
local function imune(nome, k, pal) return { nome = "Imunidade a " .. nome, un = "%", imune = true, alvo = 100, le = function(o) return min(100, o[k .. "AvoidChance"] or 0) end, pal = pal } end
local function bandeira(nome, k, pal) return { nome = "Imunidade a " .. nome, un = "%", imune = true, alvo = 100, le = function(o) return o[k] and 100 or 0 end, pal = pal } end
local MED = {
  movimento = { nome = "Velocidade de movimento", un = "%", le = function(o) return 100 * ((o.MovementSpeedMod or 1) - 1) end, pal = { "Movement Speed" }, peca = { "#% increased movement speed" } },
  imune_congelamento = imune("congelamento", "Freeze", { "Frozen", "Freeze", "Elemental Ailment" }),
  imune_lentidao = imune("lentidão do frio (Chill)", "Chill", { "Chill", "Elemental Ailment" }),
  imune_choque = imune("choque", "Shock", { "Shock", "Elemental Ailment" }),
  imune_queimadura = imune("queimadura", "Ignite", { "Ignite", "Elemental Ailment" }),
  imune_sangramento = imune("sangramento", "Bleed", { "Bleed", "Corrupted Blood" }),
  imune_veneno = imune("veneno", "Poison", { "Poison" }),
  imune_atordoamento = imune("atordoamento leve (Light Stun)", "Stun", { "Stun" }),
  imune_maim = bandeira("Maim", "MaimImmunity", { "Maim" }),
  imune_hinder = bandeira("Hinder", "HinderImmunity", { "Hinder" }),
  imune_corrupted_blood = bandeira("Corrupted Blood", "CorruptedBloodImmunity", { "Corrupted Blood" }),
  res_fogo = resist({ "fogo", "Fire" }, "FireResist"), res_frio = resist({ "frio", "Cold" }, "ColdResist"), res_raio = resist({ "raio", "Lightning" }, "LightningResist"), res_caos = resist({ "caos", "Chaos" }, "ChaosResist"),
  forca = simples("Força", "Str", { "Strength", "Attributes" }, { "# to strength", "# to all attributes" }),
  destreza = simples("Destreza", "Dex", { "Dexterity", "Attributes" }, { "# to dexterity", "# to all attributes" }),
  inteligencia = simples("Inteligência", "Int", { "Intelligence", "Attributes" }, { "# to intelligence", "# to all attributes" }),
  vida = simples("Vida", "Life", { "Life" }, { "# to maximum life" }),
  escudo = simples("Escudo de energia", "EnergyShield", { "Energy Shield" }, { "# to maximum energy shield" }),
  mana = simples("Mana", "Mana", { "Mana" }, { "# to maximum mana" }),
  armadura = simples("Armadura", "Armour", { "Armour" }, { "# to armour" }),
  evasao = simples("Evasão", "Evasion", { "Evasion" }, { "# to evasion rating" }),
  desvio = simples("Chance de desviar (Deflect)", "DeflectChance", { "Deflect", "Evasion" }, nil, "%"),
  bloqueio = simples("Chance de bloquear", "EffectiveBlockChance", { "Block" }, nil, "%"),
  espirito = simples("Espírito", "Spirit", { "Spirit" }, { "# to spirit" }),
  regenVida = simples("Vida recuperada por segundo", "LifeRegenRecovery", { "Life", "Regenerat" }, { "# life regeneration per second" }),
  dano = { nome = "Dano da habilidade principal", un = "", le = dps, pal = { "Damage", "Critical", "Attack Speed", "Cast Speed", "Level of all", "Penetrat" } },
  vidaEfetiva = { nome = "Vida efetiva", un = "", le = ehp, pal = { "Life", "Armour", "Evasion", "Energy Shield", "Resistance", "Damage taken", "Block", "Deflect" } },
}
local PRESERVA = { "vidaEfetiva", "vida", "escudo", "armadura", "evasao", "desvio", "res_fogo", "res_frio", "res_raio", "res_caos", "espiritoLivre" }
local ESPIRITO = { nome = "Espírito livre", un = "", le = function(o) return o.SpiritUnreserved or 0 end }
local function med(id) return id == "espiritoLivre" and ESPIRITO or MED[id] end
-- Uma linha qualquer da base do jogo: soma o que as peças vestidas e a árvore dão com aquele texto.
local function daLinha(texto)
  local k = molde(texto)
  return { nome = texto, un = "", linha = k, pal = { (k:gsub("#", ""):gsub("%%", ""):gsub("^%s+", ""):gsub("%s+$", ""):match("([%a][%a' ]+[%a])") or k) }, peca = { k } }
end
local function soma(it, moldes) local v = 0 for _, l in ipairs(it and I.linhasTodas(it) or {}) do local k = molde(l) for _, m in ipairs(moldes) do if k == m then v = v + (k:find("#", 1, true) and valorDe(l) or 1) * (l:find("reduced") and -1 or 1) end end end return v end
local function doPersonagem(k) -- soma da linha no personagem inteiro
  local v = 0
  for _, s in ipairs(O.posicoes()) do v = v + soma(H.itemNoSlot(s), { k }) end
  for _, n in pairs(build.spec.allocNodes) do for _, l in ipairs(n.sd or {}) do if molde(l) == k then v = v + (k:find("#", 1, true) and valorDe(l) or 1) end end end
  return v
end
local function serveEm(onde, s) return not onde or onde == s or onde == "Anel" and s:find("^Ring") or onde == "Arma" and s:find("^Weapon") or onde == "Joia" and s:find("^Jewel") end

---------------------------------------------------------------- a resposta
function P.responder(pedido)
  local inicio = os.time()
  I.fotografar()
  F.lerFamilia()
  O.arvore = build.spec:CreateUndoState()
  local L, o0, d0, e0 = build.characterLevel, O.o0, max(1, dps(O.o0)), max(1, ehp(O.o0))
  local limitePontos do local u, _, _, _, a, b, c = build.spec:CountAllocNodes() limitePontos = u - a - b - c + max(a, b, c) end
  local function pontos() local u, _, _, _, a, b, c = build.spec:CountAllocNodes() return u - a - b - c + max(a, b, c) end
  local travado = {} for _, s in ipairs(pedido.travados or {}) do travado[s] = true end
  local lugares = {} for _, s in ipairs(O.posicoes()) do if not travado[s] and not (s:find("^Jewel") and travado.Joia) then lugares[#lugares + 1] = s end end
  local EX = {}
  for _, e in ipairs(pedido.exigencias or {}) do
    local m = e.linha and daLinha(e.linha) or MED[e.id]
    if m then EX[#EX + 1] = { id = e.id or "linha", m = m, onde = e.onde, min = m.alvo or tonumber(e.min) or 1, obrigatorio = e.tipo ~= "preferencial" } end
  end
  -- Quanto de uma exigência existe no personagem (ou na peça pedida). o = conta já feita.
  local function tem(e, o)
    if e.onde and e.m.peca then local v for _, s in ipairs(O.posicoes()) do if serveEm(e.onde, s) then local it = H.itemNoSlot(s) if it then local x = soma(it, e.m.peca) v = max(v or x, x) end end end return v or 0 end
    if e.m.linha then return doPersonagem(e.m.linha) end
    local v = e.m.le(o) return v == v and v < 1e12 and v or 0
  end
  -- O que não pode piorar: o valor de hoje, com a folga pedida. Resistência acima do teto não precisa ser guardada.
  local folga, guarda = (tonumber(pedido.folga) or 3) / 100, {}
  local jaPede = {} for _, e in ipairs(EX) do if not e.onde then jaPede[e.id] = true end end
  for _, id in ipairs(pedido.preservar or PRESERVA) do local m = med(id)
    if m and not jaPede[id] then local v = m.le(o0) if v == v and v < 1e12 then
      if id:find("^res_") then v = min(v, 75) guarda[#guarda + 1] = { id = id, m = m, hoje = v, min = v } elseif id == "espiritoLivre" then guarda[#guarda + 1] = { id = id, m = m, hoje = v, min = min(v, 0) } elseif v > 0 then guarda[#guarda + 1] = { id = id, m = m, hoje = v, min = v * (1 - folga) } end
    end end
  end
  local falta0 = X.faltaAtributos(o0)
  local imunes0 = {} for id, m in pairs(MED) do if m.imune and m.le(o0) >= 100 then imunes0[#imunes0 + 1] = id end end
  -- Nota de uma situação: perder o mínimo de dano, com as exigências e o que se preserva pesando muito mais.
  local function valor(o, so)
    local v = log(max(1, dps(o))) + 0.15 * log(max(1, ehp(o)))
    for _, e in ipairs(EX) do local t = tem(e, o) if t < e.min - 0.01 then v = v - (e.obrigatorio and 4 or 0.4) * (e.min - t) / max(1, math.abs(e.min)) end end
    if so then return v end
    for _, g in ipairs(guarda) do local t = g.m.le(o) if t < g.min - 0.01 then v = v - 0.02 - 3 * (g.min - t) / max(g.id:find("^res_") and 75 or 1, math.abs(g.min)) end end
    v = v - 0.05 * max(0, X.faltaAtributos(o) - falta0)
    for _, id in ipairs(imunes0) do if MED[id].le(o) < 100 then v = v - 1 end end
    return v
  end
  local function castigo(o) return valor(o) - log(max(1, dps(o))) - 0.15 * log(max(1, ehp(o))) end
  local function hoje() return calcular(nil) end

  ---------------------------------------------------------------- fontes
  local descartadas, vistasD = {}, {}
  local function descarta(e, nome, linha, motivo) local k = e.id .. nome .. linha if not vistasD[k] and #descartadas < 60 then vistasD[k] = true descartadas[#descartadas + 1] = { exigencia = e.m.nome, nome = nome, linha = linha, motivo = motivo } end end
  local function fala(e, linhas) for _, l in ipairs(linhas) do for _, p in ipairs(e.m.pal) do if l:lower():find(p:lower(), 1, true) then return l end end end end
  local CONDICAO = { " if ", " while ", " when ", " during ", " for %d+ second", " after ", " for each ", " per " }
  local function condicao(l) for _, c in ipairs(CONDICAO) do if (" " .. l:lower() .. " "):find(c) then return true end end return false end
  local function copia(it) return new("Item"):Item(it:BuildRaw()) end
  local function falaDeImunidade(l) l = l:lower() return l:find("immun") or l:find("cannot be") or l:find("avoid") end
  -- mede uma troca (ov) e guarda como fonte se ela aumenta o que foi pedido
  local function provar(e, f, ov, lista)
    local ok, o = pcall(calcular, ov) if not ok or not o then return end
    local t
    if e.m.linha then t = soma(ov.repItem, e.m.peca) - soma(H.itemNoSlot(ov.repSlotName), e.m.peca) + doPersonagem(e.m.linha) elseif e.onde and e.m.peca then t = soma(ov.repItem, e.m.peca) else t = tem(e, o) end
    local antes = tem(e, o0)
    if t > antes + 0.01 then f.ganho, f.fica, f.resolve, f.custo = t - antes, t, t >= e.min - 0.01, valor(o0, true) - valor(o, true) f.nota = valor(o) lista[#lista + 1] = f
      if f.linha and condicao(f.linha) then f.condicao = f.linha end
    elseif f.linha and (not e.m.imune or falaDeImunidade(f.linha)) then descarta(e, f.nome, f.linha, e.m.imune and (condicao(f.linha) and "só vale às vezes" or "não dá esta imunidade") or "fica em " .. r1(t) .. e.m.un .. ", e você já tem " .. r1(antes) .. e.m.un) end
  end
  local todosUnicos
  local function temPreco(u) return not pedido.precos or not next(pedido.precos) or pedido.precos[(u.title or "") .. "|" .. (u.baseName or "")] or pedido.precos[u.title or ""] end
  local function unicos()
    if not todosUnicos then todosUnicos = {} for _, u in pairs(main.uniqueDB.list) do if u.base then todosUnicos[#todosUnicos + 1] = u end end
      table.sort(todosUnicos, function(a, b) return (a.title or "") .. (a.baseName or "") < (b.title or "") .. (b.baseName or "") end) end
    return todosUnicos
  end
  local function copiasDe(titulo, fora) local n = 0 for s, x in pairs(O.original) do if s ~= fora and x and x.title == titulo then n = n + 1 end end return n end
  local function preco(u) local p = pedido.precos and (pedido.precos[(u.title or "") .. "|" .. (u.baseName or "")] or pedido.precos[u.title or ""]) return p end
  -- Runa "Legacy of X" é forjada: um Aldur's Legacy e o único X. Sem preço pronto, vale a soma dos dois.
  local function precoRuna(nome) local p = pedido.precos or {} if p[nome] then return p[nome] end local x = nome:match("^Legacy of (.+)$") return x and p["Aldur's Legacy"] and p[x] and p["Aldur's Legacy"] + p[x] or nil end
  local function comRuna(it, i, nome) local c = copia(it) c.runes[i] = nome c:UpdateRunes() c:BuildAndParseRaw() c:BuildModList() return c end
  local function comUncao(it, no) local c = copia(it) c.enchantModLines = { { enchant = true, line = "Allocates " .. no.dn } } c:BuildAndParseRaw() c:BuildModList() return c end
  local function fontesDe(e)
    local t = {}
    -- únicos
    local semPreco = 0
    if pedido.unicos ~= false then for _, u in ipairs(unicos()) do
      local todas = {} for _, m in ipairs(u.explicitModLines or {}) do if m.line then todas[#todas + 1] = m.line end end for _, m in ipairs(u.implicitModLines or {}) do if m.line then todas[#todas + 1] = m.line end end
      local l = fala(e, todas)
      if l and (not e.m.imune or falaDeImunidade(l) or (function() for _, x in ipairs(todas) do if fala(e, { x }) and falaDeImunidade(x) then l = x return true end end end)()) then
        local joia
        for _, s in ipairs(lugares) do if serveEm(e.onde, s) and not (joia and s:find("^Jewel")) then
          local atual = O.original[s]
          if I.cabe(u, s) and not (atual and atual.title == u.title) and not (s:find("^Weapon") and atual and (atual.type ~= u.type or (atual.base.subType or "") ~= (u.base.subType or ""))) and copiasDe(u.title, s) < (I.limiteDe(u) or 99) and (u.requirements and u.requirements.level or 0) <= L then
            if s:find("^Jewel") then joia = true end
            -- único sem preço não é medido, mas a pessoa fica sabendo que ele existe
            local tp, ok, i = temPreco(u)
            if tp then ok, i = pcall(X.unicos.versao, u, function(x) return valor(calcular({ repSlotName = s, repItem = x })) end)
            elseif semPreco < 8 then semPreco = semPreco + 1 descarta(e, u.title, l, "existe, mas não tem preço no poe.ninja agora: pode não haver nenhum à venda") end
            if ok and i then provar(e, { tipo = "unico", slot = s, item = i, nome = u.title, base = u.baseName, linha = l, preco = preco(u) }, { repSlotName = s, repItem = i }, t) end
          end
        end end
      end
    end end
    -- runas e núcleos nos encaixes das peças de hoje
    for _, s in ipairs(lugares) do local it = O.original[s]
      if it and serveEm(e.onde, s) and (it.itemSocketCount or 0) > 0 then
        local tipo, especifico = it:GetSocketedAugmentTypes()
        local nomes = {} for nome in pairs(data.itemMods.Runes) do nomes[#nomes + 1] = nome end table.sort(nomes)
        for _, nome in ipairs(nomes) do local r = data.itemMods.Runes[nome]
          for _, chave in ipairs(especifico and especifico ~= tipo and { especifico, tipo } or { tipo }) do local x = r[chave]
            local l = x and fala(e, x)
            if l and (not e.m.imune or falaDeImunidade(l)) and (x.levelReq or 0) <= L then
              local ja = 0
              if x.limitId then for s2, i2 in pairs(O.original) do for k, n2 in ipairs(i2 and i2.runes or {}) do local r2 = data.itemMods.Runes[n2] for _, y in pairs(r2 or {}) do if type(y) == "table" and y.limitId == x.limitId then ja = ja + 1 break end end end end end
              if x.limitId and ja >= (x.limit or 1) then descarta(e, nome, l, "o personagem já usa outra runa do mesmo limite") else
                local melhor
                for k = 1, it.itemSocketCount do
                  local certo, novo = pcall(comRuna, it, k, nome)
                  if certo and novo then local ok, o = pcall(calcular, { repSlotName = s, repItem = novo }) local v = ok and o and valor(o) if v and (not melhor or v > melhor.v) then melhor = { v = v, item = novo, tira = it.runes and it.runes[k] } end end
                end
                if melhor then provar(e, { tipo = "runa", slot = s, item = melhor.item, nome = nome, linha = l, tira = melhor.tira and melhor.tira ~= "None" and melhor.tira or nil, naPeca = it.title or it.name, preco = precoRuna(nome), presa = x.isSocketBound or nil, feita = nome:match("^Legacy of (.+)$") }, { repSlotName = s, repItem = melhor.item }, t) end
              end
            end
          end
        end
      end
    end
    -- pontos da árvore: unção no amuleto e caminho pago com pontos que rendem menos
    if not e.onde or e.onde == "Amulet" then
      local am = not travado.Amulet and O.original.Amulet
      local perto = {}
      for id, n in pairs(build.spec.nodes) do
        if (n.type == "Notable" or n.type == "Keystone" or n.type == "Normal") and not n.ascendancyName and not n.alloc and n.sd then
          local l = fala(e, n.sd)
          if l and (not e.m.imune or falaDeImunidade(l)) then
            if am and not am.corrupted and n.recipe and #n.recipe > 0 then local certo, novo = pcall(comUncao, am, n) if certo and novo then provar(e, { tipo = "uncao", slot = "Amulet", item = novo, nome = n.dn, linha = l, naPeca = am.title or am.name }, { repSlotName = "Amulet", repItem = novo }, t) end end
            if not e.onde and pedido.arvore ~= false then
              if n.path and #n.path <= 6 then perto[#perto + 1] = { n = n, custo = #n.path, l = l } elseif e.m.imune then descarta(e, n.dn, l, "longe demais na árvore (" .. (n.path and #n.path or "sem caminho") .. " pontos)") end
            end
          end
        end
      end
      table.sort(perto, function(a, b) if a.custo ~= b.custo then return a.custo < b.custo end return a.n.id < b.n.id end)
      for k = 1, min(12, #perto) do local x = perto[k]
        local set = {} for _, p in ipairs(x.n.path) do set[p] = true end
        local ok, o = pcall(calcular, { addNodes = set })
        if ok and o then local tt = tem(e, o) if tt > tem(e, o0) + 0.01 and not e.m.linha then t[#t + 1] = { tipo = "ponto", no = x.n.id, nome = x.n.dn, linha = x.l, pontos = x.custo, ganho = tt - tem(e, o0), fica = tt, resolve = tt >= e.min - 0.01, custo = 0.01 * x.custo, nota = valor(o) - 0.02 * x.custo, condicao = condicao(x.l) and x.l or nil } elseif e.m.imune then descarta(e, x.n.dn, x.l, "só vale às vezes") end end
      end
    end
    table.sort(t, function(a, b) if a.resolve ~= b.resolve then return a.resolve end if a.nota ~= b.nota then return a.nota > b.nota end return a.nome < b.nome end)
    return t
  end
  -- Que linhas de peça rara dão isto, e em que posição (o maior valor de cada uma no nível do personagem)
  local listas = {}
  local function listaDe(s, it)
    local k = s .. "|" .. (it.baseName or "") if listas[k] then return listas[k] end
    if s:find("^Jewel") then
      local t = {}
      for _, m in pairs(data.itemMods.Jewel) do if type(m[1]) == "string" and not m[2] and (m.type == "Prefix" or m.type == "Suffix") and next(m.tradeHashes or {}) and it:GetModSpawnWeight(m) > 0 then
        local l = m[1]:gsub("%((%-?[%d%.]+)%-(%-?[%d%.]+)%)", "%1") t[#t + 1] = { k = m.type .. "|" .. tostring(m.group) .. l, tipo = m.type, l = { { linha = l, id = "explicit.stat_" .. string.format("%.0f", next(m.tradeHashes)), nivel = 1 } } } end end
      table.sort(t, function(a, b) return a.k < b.k end) listas[k] = t return t
    end
    local t = F.atributos(it, L) listas[k] = t return t
  end
  local function raraPode(s) local it = O.original[s] return it and it.base and not F.prende(it) end
  local function linhasRaras(e)
    local t = {}
    for _, s in ipairs(lugares) do if serveEm(e.onde, s) and raraPode(s) then
      for _, g in ipairs(listaDe(s, O.original[s])) do local x = g.l[#g.l]
        local serve = e.m.peca and (function() for _, m in ipairs(e.m.peca) do if molde(x.linha) == m then return true end end end)() or not e.m.peca and fala(e, { x.linha }) and (not e.m.imune or falaDeImunidade(x.linha))
        if serve then t[#t + 1] = { slot = s, linha = x.linha, max = valorDe(x.linha) } end
      end
    end end
    table.sort(t, function(a, b) if a.max ~= b.max then return a.max > b.max end return a.slot < b.slot end)
    return t
  end

  ---------------------------------------------------------------- peça rara sob medida, com o resto do personagem como estiver agora
  local modelos = {}
  local function montarRara(s)
    local velho = O.original[s] local ehJoia = s:find("^Jewel")
    local base = velho
    if not ehJoia then modelos[s] = modelos[s] or F.modelo(velho, s, L, valor) or velho base = modelos[s] end
    local montar = ehJoia and function(l) local i = new("Item"):Item("Rarity: RARE\nGrilo Busca\n" .. velho.baseName .. "\nItem Level: 82\nImplicits: 0\n" .. table.concat(l, "\n")) if i.base then i:BuildModList() return i end end or F.emBranco(base)
    local lista, usadas, n, grupos, teto = listaDe(s, base), {}, { Prefix = 0, Suffix = 0 }, {}, ehJoia and 2 or 3
    local function textos(extra, fora) local t = {} for i, x in ipairs(usadas) do if i ~= fora then t[#t + 1] = x.linha end end if extra then t[#t + 1] = extra end return t end
    local function medir(l) if #l == 0 then return nil end local i = montar(l) if not i then return nil end local antes = H.itemNoSlot(s)
      local o = calcular({ repSlotName = s, repItem = i }) local v = valor(o)
      -- exigência "nesta peça" se lê na peça, e a conta acima ainda via a de antes
      for _, e in ipairs(EX) do if e.m.peca and (e.onde or e.m.linha) and (not e.onde or serveEm(e.onde, s)) then local peso = (e.obrigatorio and 4 or 0.4) / max(1, math.abs(e.min))
        local t0 = tem(e, o) local t1 = e.onde and (function() local v2 = soma(i, e.m.peca) for _, s2 in ipairs(O.posicoes()) do if s2 ~= s and serveEm(e.onde, s2) then v2 = max(v2, soma(H.itemNoSlot(s2), e.m.peca)) end end return v2 end)() or t0 - soma(antes, e.m.peca) + soma(i, e.m.peca)
        v = v + peso * (max(0, e.min - t0) - max(0, e.min - t1)) end end
      return v, i end
    local atual, serve
    for passo = 1, 2 * teto do
      local melhor
      local vistas1 = passo == 1 and {} or nil
      for _, g in ipairs(serve or lista) do if n[g.tipo] < teto and not grupos[g.k] then
        local x = g.l[#g.l] if valorDe(x.linha) > 0 then local ok, v = pcall(medir, textos(x.linha)) if ok and v then if vistas1 then vistas1[#vistas1 + 1] = { g = g, v = v } end if not melhor or v > melhor.v then melhor = { v = v, g = g, i = #g.l, linha = x.linha, id = x.id, fica = (function() for _, e in ipairs(EX) do if e.onde and serveEm(e.onde, s) then for _, p in ipairs(e.m.peca or {}) do if molde(x.linha) == p then return true end end end end end)() } end end end
      end end
      -- a primeira volta mede todas; as seguintes, só as que mexem em alguma coisa nesta build
      if vistas1 and #vistas1 > 0 then
        table.sort(vistas1, function(a, b) if a.v ~= b.v then return a.v > b.v end return a.g.k < b.g.k end)
        local pior = vistas1[#vistas1].v serve = {} for _, y in ipairs(vistas1) do if y.v > pior + 0.001 and #serve < 16 then serve[#serve + 1] = y.g end end
      end
      if not melhor or atual and melhor.v < atual + 0.002 then break end
      usadas[#usadas + 1] = melhor grupos[melhor.g.k] = true n[melhor.g.tipo] = n[melhor.g.tipo] + 1 atual = melhor.v
    end
    if #usadas == 0 then return nil end
    -- o mínimo que já resolve: linha que não faz falta sai, e cada uma desce de nível enquanto o resultado não cai
    for i = #usadas, 1, -1 do if #usadas > 1 then local v = medir(textos(nil, i)) if v and v > atual - 0.004 then atual = v table.remove(usadas, i) end end end
    for _, x in ipairs(usadas) do
      while x.i > 1 do local guarda = x.linha x.linha = x.g.l[x.i - 1].linha local v = medir(textos()) if v and v > atual - 0.004 then x.i = x.i - 1 x.id = x.g.l[x.i].id atual = max(atual, v) else x.linha = guarda break end end
    end
    local v, i = medir(textos())
    local linhas, total = {}, {}
    if ehJoia then for _, x in ipairs(usadas) do linhas[#linhas + 1] = { linha = x.linha, id = x.id, min = valorDe(x.linha), fica = x.fica } end else linhas, total = F.paraBusca(base, i, usadas) end
    -- a conta supõe as runas de hoje também na peça nova: quem compra precisa saber, porque runa posta não sai da peça antiga
    local runas = {} if not ehJoia then for _, t in ipairs({ "runeModLines", "enchantModLines" }) do for _, m in ipairs(base[t] or {}) do if not m.line:find("^Bonded") then runas[#runas + 1] = m.line end end end end
    return { tipo = "rara", runas = #runas > 0 and runas or nil, runasNomes = #runas > 0 and velho.runes and #velho.runes > 0 and velho.runes or nil, slot = s, item = i, nome = "Rara", base = base.baseName, linhas = linhas, total = total, texto = textos(), nota = v }
  end

  ---------------------------------------------------------------- vestir, conferir e desfazer
  local function restaurar(slots) build.spec:RestoreUndoState(O.arvore) build.spec:BuildAllDependsAndPaths() for s in pairs(slots) do I.trocar(s, O.original[s]) end build.spec:RestoreUndoState(O.arvore) build.spec:BuildAllDependsAndPaths() X.reconstruir() I.seguir() end
  local function pegarPonto(f) -- o caminho até o ponto, pago com as pontas da árvore que menos rendem
    local n = build.spec.nodes[f.no] if not n or not n.path then return false end
    local meus = {} for _, p in ipairs(n.path) do meus[p] = true end
    build.spec:AllocNode(n) build.spec:BuildAllDependsAndPaths() X.reconstruir()
    f.sai = {}
    while pontos() > limitePontos do
      local pior
      for _, x in pairs(build.spec.allocNodes) do if not x.ascendancyName and x.type ~= "ClassStart" and x.type ~= "Socket" and x.type ~= "Keystone" and (x.allocMode or 0) == 0 and not meus[x] and x.depends and #x.depends == 1 then
        local ok, o = pcall(calcular, { removeNodes = { [x] = true } }) local v = ok and o and valor(o) if v and (not pior or v > pior.v or v == pior.v and x.id < pior.x.id) then pior = { v = v, x = x } end
      end end
      if not pior then return false end
      f.sai[#f.sai + 1] = { id = pior.x.id, nome = pior.x.dn } build.spec:DeallocNode(pior.x) build.spec:BuildAllDependsAndPaths() X.reconstruir()
    end
    return true
  end
  local function confere(o)
    local st, obrig, pref = {}, true, 0
    for _, e in ipairs(EX) do local t = tem(e, o) local ok = t >= e.min - 0.01 st[#st + 1] = { id = e.id, nome = e.m.nome, un = e.m.un, onde = e.onde, obrigatorio = e.obrigatorio, alvo = e.min, antes = r1(e.antes), depois = r1(t), ok = ok } if not ok then if e.obrigatorio then obrig = false else pref = pref + 1 end end end
    local perdas = {}
    for _, g in ipairs(guarda) do local t = g.m.le(o) if t < g.min - 0.01 then perdas[#perdas + 1] = { id = g.id, nome = g.m.nome, un = g.m.un, antes = r1(g.hoje), depois = r1(t) } end end
    for _, id in ipairs(imunes0) do if MED[id].le(o) < 100 then perdas[#perdas + 1] = { id = id, nome = MED[id].nome, un = "%", antes = 100, depois = r1(MED[id].le(o)) } end end
    local fa = X.faltaAtributos(o) - falta0
    local conj = I.faltas(nil, O.sets)
    for set, x in pairs(conj) do for k, v in pairs(x.falta or {}) do local a = (((O.falta0 or {})[set] or {}).falta or {})[k] or 0 if v > a then perdas[#perdas + 1] = { id = "requisito", nome = "Atributo exigido no conjunto " .. set, un = " " .. k, antes = -a, depois = -v } end end end
    if fa > 0.01 and #perdas == 0 then perdas[#perdas + 1] = { id = "requisito", nome = "Atributo exigido", un = "", antes = 0, depois = -fa } end
    return st, obrig, pref, perdas
  end
  for _, e in ipairs(EX) do e.antes = tem(e, o0) end
  -- Anúncios de verdade contra o mesmo pedido: as outras trocas da solução já vestidas, cada anúncio entra no lugar da peça-modelo.
  if pedido.conferir then
    local mexe, out = { [pedido.conferir] = true }, {}
    for _, t in ipairs(pedido.base or {}) do if t.slot ~= pedido.conferir then mexe[t.slot or 0] = t.slot and true or nil P.aplicar(t) end end
    for i, a in ipairs(pedido.itens or {}) do
      local it = I.montar(a)
      if not it then out[i] = { erro = "item" } elseif not I.cabe(it, pedido.conferir) then out[i] = { erro = "espaco" } else
        local ok, r = pcall(function()
          I.trocar(pedido.conferir, it) local o = hoje() local st, obrig, pref, perdas = confere(o)
          return { item = I.ficha(it), exigencias = st, atende = obrig, preferenciaisFora = pref, perdas = perdas, dano = r1(100 * (dps(o) / d0 - 1)), vida = r1(100 * (ehp(o) / e0 - 1)), nota = valor(o), cru = it:BuildRaw(), semEfeito = I.semEfeito(it) }
        end)
        out[i] = ok and r or { erro = "conta" } if not ok then io.stderr:write("conferir " .. i .. ": " .. tostring(r) .. "\n") end
      end
    end
    restaurar(mexe)
    return { itens = out, hoje = O.hoje }
  end

  -- Ordem segura: em que sequência vestir sem que falte atributo no meio.
  local function ordem(trocas)
    local pecas = {} for _, t in ipairs(trocas) do if t.slot then pecas[#pecas + 1] = t end end
    if #pecas < 2 then return pecas[1] and { pecas[1].slot } or {} end
    local melhor
    local function tenta(feitas, resta, pior)
      if melhor and pior >= melhor.pior then return end
      if #resta == 0 then melhor = { pior = pior, l = { unpack(feitas) } } return end
      for i, t in ipairs(resta) do
        I.trocar(t.slot, t.item)
        local f = max(0, X.faltaAtributos(hoje()) - falta0)
        local r2 = {} for j, y in ipairs(resta) do if j ~= i then r2[#r2 + 1] = y end end
        feitas[#feitas + 1] = t.slot tenta(feitas, r2, max(pior, f)) feitas[#feitas] = nil
        I.trocar(t.slot, O.original[t.slot])
        if melhor and melhor.pior <= 0.01 then return end
      end
    end
    if #pecas <= 4 then tenta({}, pecas, 0) end
    return melhor and melhor.l or nil, melhor and melhor.pior or nil
  end

  ---------------------------------------------------------------- combinar
  local grupos, porEx = {}, {}
  for k, e in ipairs(EX) do
    local f = fontesDe(e) e.fontes = f
    local raras = linhasRaras(e)
    porEx[k] = { nome = e.m.nome, onde = e.onde, obrigatorio = e.obrigatorio, alvo = e.min, antes = r1(e.antes), ja = e.antes >= e.min - 0.01, fontes = {}, raras = {} }
    for i = 1, min(12, #f) do local x = f[i] porEx[k].fontes[i] = { tipo = x.tipo, slot = x.slot, nome = x.nome, linha = x.linha, fica = r1(x.fica), resolve = x.resolve, condicao = x.condicao, preco = x.preco, pontos = x.pontos, naPeca = x.naPeca } end
    for i = 1, min(8, #raras) do porEx[k].raras[i] = raras[i] end
    if e.antes < e.min - 0.01 then
      local g, usados, nR = {}, {}, 0
      -- soluções prontas, no máximo duas por posição, para haver caminhos diferentes
      for _, x in ipairs(f) do local c = (x.slot or "arvore") if x.resolve and (usados[c] or 0) < 2 and nR < 5 then usados[c] = (usados[c] or 0) + 1 nR = nR + 1 g[#g + 1] = { x } end end
      if #raras > 0 then local vistos = {} for _, r in ipairs(raras) do if not vistos[r.slot] and #g < 8 then vistos[r.slot] = true g[#g + 1] = { rara = r.slot } if e.m.peca and #vistos == 0 and not e.onde then end end end end
      -- várias fontes parciais somadas (chance de evitar, resistência)
      if #g == 0 and #f > 0 then local s, soma2, cheio = {}, e.antes, {} for _, x in ipairs(f) do local c = x.slot or x.nome if not cheio[c] and soma2 < e.min then cheio[c] = true s[#s + 1] = x soma2 = soma2 + x.ganho end end if #s <= 3 then g[#g + 1] = s end end
      if #g == 0 then g[1] = {} porEx[k].semFonte = true end
      if not e.obrigatorio then g[#g + 1] = {} end
      grupos[#grupos + 1] = g
    end
  end
  local combos = { {} }

  for _, g in ipairs(grupos) do local t = {} for _, c in ipairs(combos) do for _, op in ipairs(g) do local n = {} for _, x in ipairs(c) do n[#n + 1] = x end n[#n + 1] = op t[#t + 1] = n end end combos = t while #combos > 200 do table.remove(combos) end end
  -- As mais promissoras primeiro: menos peças novas e menos perda medida em cada fonte. O tempo acaba antes das piores, e a resposta diz quantas ficaram.
  local peso = {} for i, c in ipairs(combos) do local v = 0.001 * i for _, op in ipairs(c) do if op.rara then v = v + 0.05 else for _, f in ipairs(op) do v = v + max(-0.2, min(3, f.custo or 0)) + (f.tipo == "runa" and 0 or 0.05) end end end peso[c] = v end
  table.sort(combos, function(a, b) return peso[a] < peso[b] end)
  local fontesEm, medidas, fora = os.time() - inicio, 0, 0
  local limite = tonumber(pedido.tempo) or 90
  local parte = pedido.parte or { 1, 1 }
  local sol, vistas = {}, {}
  for ic, c in ipairs(combos) do if (ic - 1) % parte[2] == parte[1] - 1 and #grupos > 0 then
    if os.time() - inicio - fontesEm > limite then fora = fora + 1 goto proxima end
    medidas = medidas + 1
    do
    local usado, trocas, raras, conflito = {}, {}, {}, false
    for _, op in ipairs(c) do
      if op.rara then raras[op.rara] = true else for _, f in ipairs(op) do local s = f.slot
        if s then if usado[s] and usado[s] ~= f.item then conflito = true else usado[s] = f.item end end
        trocas[#trocas + 1] = f end end
    end
    for s in pairs(raras) do if usado[s] then conflito = true end end
    if not conflito then
      local mexe = {}
      local ok, erro = pcall(function()
        local lista, mapa = {}, {}
        for _, f in ipairs(trocas) do
          if f.tipo == "ponto" then local g = {} for k, v in pairs(f) do g[k] = v end if not pegarPonto(g) then return end lista[#lista + 1] = g
          elseif not mapa[f.slot] then mapa[f.slot] = true mexe[f.slot] = true I.trocar(f.slot, f.item) lista[#lista + 1] = f end
        end
        local function rara(s) mexe[s] = true local r = montarRara(s) if not r then return false end I.trocar(s, r.item) for i = #lista, 1, -1 do if lista[i].slot == s then table.remove(lista, i) end end lista[#lista + 1] = r return true end
        local ordemR = {} for s in pairs(raras) do ordemR[#ordemR + 1] = s end table.sort(ordemR)
        for _, s in ipairs(ordemR) do if not rara(s) then return end end
        -- Ainda falta algo do que se queria preservar? Refaz outra peça rara para cobrir, até duas.
        for _ = 1, 2 do
          local o = hoje() local _, obrig, _, perdas = confere(o)
          if obrig and #perdas == 0 then break end
          local v0, c0, melhor = valor(o), castigo(o), nil
          -- onde a peça de hoje menos segura a build: só as três melhores posições são montadas de verdade
          local onde = {} for _, s in ipairs(lugares) do local it = O.original[s] if not mexe[s] and raraPode(s) and it.rarity ~= "UNIQUE" and not s:find("^Weapon") then
            local certo, vazio = pcall(calcular, { repSlotName = s, repItem = nil }) onde[#onde + 1] = { s = s, v = (certo and vazio and valor(vazio) or -99) + (s:find("^Jewel") and -0.5 or 0) } end end
          table.sort(onde, function(a, b) if a.v ~= b.v then return a.v > b.v end return a.s < b.s end)
          for k = 1, min(3, #onde) do local s = onde[k].s do
            local antes = H.itemNoSlot(s) local r = montarRara(s) if r and r.nota and r.nota > v0 + 0.02 and (not melhor or r.nota > melhor.nota) and castigo(calcular({ repSlotName = s, repItem = r.item })) > c0 + 0.01 then melhor = r end
          end end
          if not melhor then break end
          mexe[melhor.slot] = true I.trocar(melhor.slot, melhor.item) lista[#lista + 1] = melhor
        end
        local o = hoje()
        local st, obrig, pref, perdas = confere(o)
        local chave = {} for _, x in ipairs(lista) do chave[#chave + 1] = (x.slot or "") .. x.tipo .. x.nome end table.sort(chave) chave = table.concat(chave, "|")
        if vistas[chave] then return end vistas[chave] = true
        local r = { exigencias = st, atende = obrig, preferenciaisFora = pref, perdas = perdas, dano = r1(100 * (dps(o) / d0 - 1)), vida = r1(100 * (ehp(o) / e0 - 1)), numeros = I.numeros(o), trocas = {}, nota = valor(o) }
        restaurar(mexe) -- daqui em diante, o personagem de antes: é com ele que cada peça nova tem de ser vestida
        for _, x in ipairs(lista) do
          local it = x.item local de = x.slot and O.original[x.slot]
          r.trocas[#r.trocas + 1] = { tipo = x.tipo, slot = x.slot, nome = x.nome, base = x.base, linha = x.linha, linhas = x.linhas, total = x.total, texto = x.texto, condicao = x.condicao, preco = x.preco, cru = it and it:BuildRaw() or nil, runas = x.runas, runasNomes = x.runasNomes, tira = x.tira, presa = x.presa, feita = x.feita, naPeca = x.naPeca, no = x.no, pontos = x.pontos, sai = x.sai, antes = I.ficha(de), depois = I.ficha(it),
            naoVeste = it and (function() local certo, v = pcall(I.vestindo, x.slot) if not certo then return nil end local e2 = I.exigencia(it, v.mult, nil, x.slot) for _, k in ipairs({ "Str", "Dex", "Int" }) do if e2[k] > v.atr[k] + 0.01 then return { atributo = k, pede = e2[k], tem = floor(v.atr[k]) } end end end)() or nil,
            perdeHabilidades = de and it and (function() local tem2, t2 = {}, {} for _, h in ipairs(I.concede(it)) do tem2[h] = true end for _, h in ipairs(I.concede(de)) do if not tem2[h] then t2[#t2 + 1] = h end end return #t2 > 0 and t2 or nil end)() or nil }
        end
        r.ordem, r.faltaNoMeio = ordem(lista)
        sol[#sol + 1] = r
      end)
      if not ok then io.stderr:write("pedido " .. ic .. ": " .. tostring(erro) .. "\n") end
      restaurar(mexe)
    end
    end
    ::proxima::
  end end
  table.sort(sol, function(a, b) if a.atende ~= b.atende then return a.atende end if (#a.perdas == 0) ~= (#b.perdas == 0) then return #a.perdas == 0 end return a.nota > b.nota end)
  while #sol > 12 do table.remove(sol) end
  local fim = hoje()
  return { hoje = O.hoje, nivel = L, exigencias = porEx, jaAtende = #grupos == 0, solucoes = sol, descartadas = descartadas, combinacoes = #combos, medidas = medidas, semTempo = fora, segundos = { fontes = fontesEm, total = os.time() - inicio }, voltou = math.abs(dps(fim) - d0) < 0.01 * d0 and math.abs(ehp(fim) - e0) < 0.01 * e0 }
end
P.MED = MED
-- Veste uma troca já escolhida: a peça (texto do Path of Building ou do anúncio) ou os pontos que entram e saem.
function P.aplicar(t)
  if t.no then
    local n = build.spec.nodes[t.no] assert(n and (n.alloc or n.path), "ponto") if not n.alloc then build.spec:AllocNode(n) build.spec:BuildAllDependsAndPaths() end
    for _, s in ipairs(t.sai or {}) do local x = build.spec.nodes[s.id] if x and x.alloc then build.spec:DeallocNode(x) build.spec:BuildAllDependsAndPaths() end end
    X.reconstruir() I.seguir() return
  end
  local it if t.cru then it = new("Item"):Item(t.cru) assert(it and it.base, "peça") it:BuildModList() else it = assert(I.montar(t), "peça") end
  assert(I.cabe(it, t.slot), "espaço") I.trocar(t.slot, it)
end
-- "Já comprei": devolve o personagem com as trocas feitas, para tudo ser calculado de novo em cima dele.
function P.equipar(pedido)
  I.fotografar()
  local antes = O.hoje
  for _, t in ipairs(pedido.trocas or {}) do P.aplicar(t) end
  local o = calcular(nil)
  return { xml = build:SaveDB("pqp"), antes = antes, depois = I.numeros(o), falta = X.faltaAtributos(o) }
end
return P
