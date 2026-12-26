-- PQP: ofertas reais para "Melhorar a build atual". Duas contas, sem escolher nada aqui (quem escolhe é motor/ofertas.js):
--   candidatos: o que limita cada posição, quanto cada atributo rende nela e quanto cada único renderia, sem corte de preço;
--   simular: cada anúncio entra no personagem inteiro, no lugar da peça antiga, e a conta devolve FATOS (números, requisitos, o que se perdeu).
-- Carregado pelo grilo-mudar.lua; X traz as funções do otimizador e H as do grilo-mudar.lua.
local X, H = ...
local max, min, floor = math.max, math.min, math.floor
local dps, ehp, calcular = X.dps, X.ehp, X.calcular
local ATR = { "Str", "Dex", "Int" }
local O = {}
local function num(v) return type(v) == "number" and v == v and v < 1e14 and v > -1e14 and v or nil end
local function linhaDoMod(m) return itemLib.applyRange and m.range and itemLib.applyRange(m.line, m.range, m.valueScalar) or m.line end
-- Todas as linhas que valem no item, sem o limite de 12 da ficha da tela.
local function linhasTodas(it)
  local t = {}
  for _, g in ipairs({ "enchantModLines", "implicitModLines", "runeModLines", "explicitModLines" }) do for _, m in ipairs(it and it[g] or {}) do
    if m.line and (not it.CheckModLineVariant or it:CheckModLineVariant(m)) then t[#t + 1] = linhaDoMod(m) end
  end end
  return t
end
local function semEfeito(it) -- linhas que o cálculo não entende: o ganho não conta com elas
  local t = {}
  for _, g in ipairs({ "enchantModLines", "implicitModLines", "runeModLines", "explicitModLines" }) do for _, m in ipairs(it and it[g] or {}) do
    if m.line and m.extra and (not it.CheckModLineVariant or it:CheckModLineVariant(m)) and H.ignorada(m.line) then t[#t + 1] = m.line end
  end end
  return t
end
-- Conjuntos de armas em uso: o da habilidade principal e os que têm arma.
local function conjuntos()
  local t = {}
  for n, s in ipairs({ "Weapon 1", "Weapon 1 Swap", "Weapon 1 Set 3" }) do
    local a, b = build.itemsTab.slots[s], build.itemsTab.slots[(s:gsub("Weapon 1", "Weapon 2"))]
    if n == 1 or a and (a.selItemId or 0) > 0 or b and (b.selItemId or 0) > 0 then t[#t + 1] = n end
  end
  return t
end
local function com(ov, set) local t = {} for k, v in pairs(ov or {}) do t[k] = v end t.weaponSet = set return t end
-- Falta de atributo em cada conjunto de armas (a arma de preparo também tem de continuar ligada).
local function faltas(ov, sets)
  local r = {}
  for _, n in ipairs(sets) do
    local ok, o = pcall(calcular, com(ov, n))
    if ok and o then local f = {} for _, k in ipairs(ATR) do local v = (o["Req" .. k] or 0) - (o[k] or 0) if v > 0.01 then f[k] = math.ceil(v) end end r[tostring(n)] = { falta = f, espirito = num(o.SpiritUnreserved) } end
  end
  return r
end
local IMUNE = { Bleed = "sangramento", Poison = "veneno", Ignite = "queimadura", Freeze = "congelamento", Chill = "lentidão do frio", Shock = "choque", Curse = "maldição", Stun = "atordoamento", Blind = "cegueira", Silence = "silêncio" }
local function numeros(o)
  local r = H.resumo(o)
  r.res = { fogo = num(o.FireResistTotal), frio = num(o.ColdResistTotal), raio = num(o.LightningResistTotal), caos = num(o.ChaosResistTotal) }
  r.maximas = { fogo = num(o.FireResistMax), frio = num(o.ColdResistMax), raio = num(o.LightningResistMax), caos = num(o.ChaosResistMax) }
  r.vidaLivre, r.manaLivre = num(o.LifeUnreserved), num(o.ManaUnreserved)
  r.custoMana, r.voltaMana = num(o.ManaPerSecondHasCost and o.ManaPerSecondCost or 0), num((o.ManaRegenRecovery or 0) + (o.ManaLeechGainRate or 0) + (o.ManaOnHitRate or 0))
  r.custoVida, r.voltaVida = num(o.LifePerSecondHasCost and o.LifePerSecondCost or 0), num((o.LifeRegenRecovery or 0) + (o.LifeLeechGainRate or 0) + (o.LifeOnHitRate or 0))
  r.area = num(o.AreaOfEffectRadiusMetres or o.AreaOfEffectRadius) r.projeteis = num(o.ProjectileCount)
  r.imunes = {}
  for k, nome in pairs(IMUNE) do if (o[k .. "AvoidChance"] or 0) >= 100 then r.imunes[#r.imunes + 1] = nome end end
  for k, nome in pairs({ CorruptedBloodImmunity = "Corrupted Blood", MaimImmunity = "Maim", HinderImmunity = "Hinder", KnockbackImmunity = "empurrão" }) do if o[k] then r.imunes[#r.imunes + 1] = nome end end
  table.sort(r.imunes)
  r.efeitoMaldicao = num(o.CurseEffectOnSelf)
  return r
end
-- Tirar ou pôr uma peça muda a lista de habilidades (as que a peça concede entram e saem), e a principal muda de número: segue a mesma habilidade.
local function seguirPrincipal(gr, parte)
  for i, g in ipairs(build.skillsTab.socketGroupList) do if g == gr then
    if build.mainSocketGroup ~= i or g.mainActiveSkill ~= parte then build.mainSocketGroup = i g.mainActiveSkill = parte X.reconstruir() end
    return
  end end
  error("a habilidade principal saiu junto com a peça")
end
local function trocarDeVerdade(s, it)
  local gr = O.principal
  local sl = build.itemsTab.slots[s]
  if it and not (it.id and build.itemsTab.items[it.id]) then build.itemsTab:AddItem(it, true) end
  sl:SetSelItemId(it and it.id or 0)
  -- Sem PopulateSlots: com a mão principal vazia, ele esvazia também a outra arma de duas mãos (Giant's Blood) e a conta seguia sem ela.
  -- Com a arma principal fora, o Path of Building passa a habilidade para outro conjunto e a deixa lá: volta ao conjunto de antes.
  build.itemsTab.activeItemSet.weaponSet = O.conjunto
  for g, n in pairs(O.usa) do for k, v in pairs(n) do g[k] = v[1] end end
  build.spec:BuildAllDependsAndPaths() X.reconstruir()
  for g, n in pairs(O.usa) do for k, v in pairs(n) do g[k] = v[1] end end
  seguirPrincipal(gr, O.parte)
end
local function nosHoje() local t = {} for id in pairs(build.spec.allocNodes) do t[id] = true end return t end
-- Atributos que sobram com a posição vazia. Uma peça que desliga por causa disso leva embora os atributos que ela dava: repete até parar.
-- É com isto que a peça nova tem de ser vestida: o bônus dela mesma não conta.
local vazias = {}
local function atributosVestindo(s)
  if vazias[s] then return vazias[s] end
  local fora, o = {}, nil
  local desc = {}
  trocarDeVerdade(s, nil)
  for _ = 1, 8 do
    o = calcular(nil)
    local caiu
    for _, s2 in ipairs(H.SLOTS) do local it = H.itemNoSlot(s2)
      if it and it.requirements and not caiu then for _, k in ipairs(ATR) do
        local pede = o[k .. "RequirementsOn" .. s2] or 0
        if pede > (o[k] or 0) + 0.01 then caiu = { s2, it } end
      end end
    end
    if not caiu then break end
    fora[#fora + 1] = caiu desc[#desc + 1] = caiu[2].title or caiu[2].name
    trocarDeVerdade(caiu[1], nil)
  end
  local r = { atr = { Str = o.Str or 0, Dex = o.Dex or 0, Int = o.Int or 0 }, mult = o.GlobalWeaponAttributeRequirements or 1, desligam = desc, fora = fora }
  for i = #fora, 1, -1 do trocarDeVerdade(fora[i][1], fora[i][2]) end
  trocarDeVerdade(s, O.original[s])
  vazias[s] = r
  return r
end
-- Com a peça nova no lugar, o que desligou volta sozinho? Se uma peça só liga com o atributo de outra que também está desligada, ninguém volta.
local function religam(s, it, desligam)
  if not desligam or #desligam == 0 then return nil end
  local fora = {} for _, x in ipairs(desligam) do fora[#fora + 1] = x end
  for _, x in ipairs(fora) do trocarDeVerdade(x[1], nil) end
  trocarDeVerdade(s, it)
  local mudou = true
  while mudou and #fora > 0 do
    mudou = false
    for i = #fora, 1, -1 do
      local o = calcular(nil) local e = O.exigencia(fora[i][2], o.GlobalWeaponAttributeRequirements or 1, calcular({ repSlotName = fora[i][1], repItem = fora[i][2] }), fora[i][1])
      local liga = true for _, k in ipairs(ATR) do if e[k] > (o[k] or 0) + 0.01 then liga = false end end
      if liga then trocarDeVerdade(fora[i][1], fora[i][2]) table.remove(fora, i) mudou = true end
    end
  end
  local presas = {} for _, x in ipairs(fora) do presas[#presas + 1] = x[2].title or x[2].name end
  for _, x in ipairs(desligam) do trocarDeVerdade(x[1], O.original[x[1]]) end
  trocarDeVerdade(s, O.original[s])
  return #presas > 0 and presas or nil
end
local function exigencia(it, mult, o, s)
  local r = {}
  for _, k in ipairs(ATR) do
    local v = o and o[k .. "RequirementsOn" .. s] or 0
    if v <= 0 then v = (it.requirements and it.requirements[k:lower() .. "Mod"] or 0) * (it.base.weapon and mult or 1) end
    r[k] = floor(v + 0.5)
  end
  return r
end
O.exigencia = exigencia
local LIMITE
local function limiteDe(it) -- "Limited to: 1" nem sempre vem no texto do anúncio: vale o do jogo
  if it.limit then return it.limit end
  if not LIMITE then LIMITE = {} for _, u in pairs(main.uniqueDB.list) do if u.limit and u.title then LIMITE[u.title] = u.limit end end end
  return it.rarity == "UNIQUE" and LIMITE[it.title or ""] or nil
end
local function posicoes(pede)
  local t = {}
  for _, s in ipairs(H.SLOTS) do t[#t + 1] = s end
  if build.itemsTab.slots["Ring 3"] and (H.itemNoSlot("Ring 3") or build.calcsTab.mainEnv and build.calcsTab.mainEnv.modDB:Flag(nil, "AdditionalRingSlot")) then t[#t + 1] = "Ring 3" end
  local ids = {} for id, n in pairs(build.spec.allocNodes) do if n.type == "Socket" and build.itemsTab.sockets[id] then ids[#ids + 1] = id end end
  table.sort(ids) for _, id in ipairs(ids) do t[#t + 1] = "Jewel " .. id end
  if not pede then return t end
  local r = {} for _, s in ipairs(t) do for _, p in ipairs(pede) do if p == s or p == "Joia" and s:find("^Jewel") or p == "Anel" and s:find("^Ring") or p == "Arma" and s:find("^Weapon") then r[#r + 1] = s break end end end
  return r
end
O.posicoes = posicoes
local function ficha(i) return i and { nome = i.title or i.name, base = i.baseName, raridade = i.rarity, tipo = i.type, sub = i.base and i.base.subType, linhas = linhasTodas(i), semEfeito = semEfeito(i), nivel = i.requirements and i.requirements.level or 0 } or nil end
local function concede(it) local t = {} for _, g in ipairs(it and it.grantedSkills or {}) do local ge = data.skills[g.skillId] t[#t + 1] = ge and ge.name or tostring(g.skillId) end return t end
-- Habilidades que o par de armas dá (Parry, por exemplo): dependem das duas mãos juntas, e o texto da peça sozinho não basta.
local function doPar(s, it)
  local lado, resto = s:match("^Weapon ([12])(.*)$") if not lado then return {} end
  local outra = H.itemNoSlot("Weapon " .. (lado == "1" and "2" or "1") .. resto)
  local a, b if lado == "1" then a, b = itemLib.getDefaultSkills(it, outra) else a, b = itemLib.getDefaultSkills(outra, it) end
  local t = {} for _, l in ipairs({ a or {}, b or {} }) do for _, g in ipairs(l) do if g and g.name then t[g.name] = true end end end
  return t
end
local function pontosDaPeca(it) local t = {} for _, l in ipairs(linhasTodas(it)) do if l:find("^Allocates ") then t[#t + 1] = l end end return t end

-- Tudo o que a build usa, com o texto: serve para saber quem cria e quem gasta cada recurso (inclusive nos outros conjuntos de armas).
local function pecas()
  local t = {}
  for _, s in ipairs(posicoes()) do local it = O.original[s] if it then t[#t + 1] = { slot = s, nome = it.title or it.name, linhas = linhasTodas(it) } end end
  for _, s in ipairs({ "Weapon 1 Swap", "Weapon 2 Swap", "Weapon 1 Set 3", "Weapon 2 Set 3" }) do local it = H.itemNoSlot(s) if it then t[#t + 1] = { slot = s, nome = it.title or it.name, linhas = linhasTodas(it) } end end
  for _, n in pairs(build.spec.allocNodes) do if n.sd and #n.sd > 0 and not n.isAttribute and n.type ~= "Socket" then t[#t + 1] = { nome = n.dn, linhas = n.sd } end end
  for _, gr in ipairs(build.skillsTab.socketGroupList) do if gr.enabled then for _, g in ipairs(gr.gemList or {}) do local ge = g.gemData and g.gemData.grantedEffect if ge and g.enabled ~= false then t[#t + 1] = { nome = g.gemData.name, gema = not ge.support or nil, linhas = { ge.description or "" } } end end end end
  table.sort(t, function(a, b) if a.nome ~= b.nome then return a.nome < b.nome end return (a.slot or "") < (b.slot or "") end)
  return t
end
local function fotografar()
  O.principal = build.skillsTab.socketGroupList[build.mainSocketGroup] O.parte = O.principal.mainActiveSkill
  O.conjunto = build.itemsTab.activeItemSet.weaponSet O.usa = {} for _, g in ipairs(build.skillsTab.socketGroupList) do local t = {} for _, k in ipairs({ "usingSkillSet", "set1", "set2", "set3" }) do t[k] = { g[k] } end O.usa[g] = t end
  O.original = {} for _, s in ipairs(posicoes()) do O.original[s] = H.itemNoSlot(s) end
  O.sets = conjuntos() O.o0 = calcular(nil) O.nos = nosHoje() O.falta0 = faltas(nil, O.sets)
  O.hoje = numeros(O.o0)
end
-- A peça medida numa posição. real = troca de verdade, para pegar o que a troca derruba na árvore (joia que liga pontos, por exemplo).
local function medirEm(it, s, real)
  local atual = O.original[s]
  local ov = { repSlotName = s, repItem = it }
  local o = calcular(ov)
  local r = { slot = s, antes = ficha(atual), numeros = numeros(o), conjuntos = faltas(ov, O.sets) }
  r.outroTipo = s:find("Weapon") and atual and (atual.type ~= it.type or (atual.base.subType or "") ~= (it.base.subType or "")) or nil
  -- nível, vestir e limite de cópias
  local v = atributosVestindo(s)
  r.pede, r.vestindo, r.desligam = exigencia(it, v.mult, o, s), v.atr, #v.desligam > 0 and v.desligam or nil
  local lim = limiteDe(it)
  if lim then local n = 1 for s2, x in pairs(O.original) do if s2 ~= s and x and (x.title or "") == (it.title or "") then n = n + 1 end end if n > lim then r.limite = { copias = n, maximo = lim } end end
  -- o que sai junto com a peça antiga
  r.perdeHabilidades = {} do local tem = {} for _, n in ipairs(concede(it)) do tem[n] = true end for _, n in ipairs(concede(atual)) do if not tem[n] then r.perdeHabilidades[#r.perdeHabilidades + 1] = n tem[n] = true end end
    local fica = doPar(s, it) for n in pairs(doPar(s, atual)) do if not fica[n] and not tem[n] then r.perdeDoPar = r.perdeDoPar or {} r.perdeDoPar[#r.perdeDoPar + 1] = n end end if r.perdeDoPar then table.sort(r.perdeDoPar) end end
  local k0, k1 = atual and H.daKeystone(atual), H.daKeystone(it)
  if k0 ~= k1 then r.perdeKeystone, r.ganhaKeystone = k0, k1 end
  r.perdePontos = {} do local tem = {} for _, l in ipairs(pontosDaPeca(it)) do tem[l] = true end for _, l in ipairs(pontosDaPeca(atual)) do if not tem[l] then r.perdePontos[#r.perdePontos + 1] = l end end end
  if real then
    trocarDeVerdade(s, it)
    local o2 = calcular(nil)
    r.real = { dps = dps(o2), ehp = ehp(o2) }
    r.arvoreCai = {} for id in pairs(O.nos) do if not build.spec.allocNodes[id] then local n = build.spec.nodes[id] r.arvoreCai[#r.arvoreCai + 1] = n and n.dn or tostring(id) end end
    if #r.arvoreCai > 0 then build.spec:RestoreUndoState(O.arvore) end
    trocarDeVerdade(s, atual)
    r.presas = religam(s, it, v.fora)
  end
  return r
end

local function montarItem(a)
  local ok, it = pcall(function() return new("Item"):Item(a.topo .. "\n--------\n" .. table.concat(a.linhas, "\n") .. (a.corrompido and "\n--------\nCorrupted" or "")) end)
  if not ok or not it or not it.base then return nil end
  it:BuildModList() return it
end
local function cabe(it, s)
  local ok, sim = pcall(function() return build.itemsTab.slots[s] and build.itemsTab:IsItemValidForSlot(it, s) end)
  return ok and sim and not (s == "Weapon 2" and not O.original[s]) and not (s:find("^Weapon") and not O.original[s])
end

-- O personagem está como antes? Se uma medição parou no meio, veste tudo de novo e refaz a árvore. Devolve false só se nem assim voltou.
local function igual() local ok, o = pcall(calcular, nil) return ok and math.abs(dps(o) - dps(O.o0)) < 0.01 * max(1, dps(O.o0)) and math.abs(ehp(o) - ehp(O.o0)) < 0.01 * max(1, ehp(O.o0)) end
local function repor(quem)
  if igual() then return true end
  local o = calcular(nil) io.stderr:write("não voltou depois de " .. tostring(quem) .. ": " .. floor(dps(o)) .. "/" .. floor(ehp(o)) .. "\n")
  vazias = {}
  pcall(function() build.spec:RestoreUndoState(O.arvore) for s, it in pairs(O.original) do trocarDeVerdade(s, it) end build.spec:RestoreUndoState(O.arvore) build.spec:BuildAllDependsAndPaths() X.reconstruir() seguirPrincipal(O.principal, O.parte) end)
  return igual()
end
-- A peça e a árvore juntas: passa pontos de atributo do que sobra para o que falta e mede a peça de novo, com a árvore assim. Depois devolve os pontos.
local NOMES_ATR = { Str = "Strength", Dex = "Dexterity", Int = "Intelligence" }
local function comArvore(it, s, m, d0)
  local ganho = m.numeros and m.numeros.dps or 0
  if ganho < 1.03 * d0 then return nil end
  local falta = {}
  for set, x in pairs(m.conjuntos or {}) do for k, v in pairs(x.falta or {}) do local antes = (((O.falta0 or {})[set] or {}).falta or {})[k] or 0 if v > antes + 0.01 then falta[k] = max(falta[k] or 0, v) end end end
  for _, k in ipairs(ATR) do local d = ((m.pede or {})[k] or 0) - ((m.vestindo or {})[k] or 1e9) if d > 0.01 then falta[k] = max(falta[k] or 0, d) end end
  local para, quanto for k, v in pairs(falta) do if para then return nil end para, quanto = k, v end -- dois atributos faltando: uma troca só não resolve
  if not para then return nil end
  local dos = { Str = {}, Dex = {}, Int = {} }
  for id, nd in pairs(build.spec.allocNodes) do if nd.isAttribute then local t = table.concat(nd.sd or {}, " ") for k, n in pairs(NOMES_ATR) do if t:find(n) and not t:find("any Attribute") then dos[k][#dos[k] + 1] = id end end end end
  local o, quantos = calcular({ repSlotName = s, repItem = it }), math.ceil(quanto / 5)
  local de, folga for _, k in ipairs(ATR) do local f = (o[k] or 0) - (o["Req" .. k] or 0) if k ~= para and #dos[k] >= quantos and f >= 5 * quantos and (not folga or f > folga) then de, folga = k, f end end
  if not de then return nil end
  local I, antes, ids = { Str = 1, Dex = 2, Int = 3 }, O.arvore, dos[de]
  table.sort(ids)
  for i = 1, quantos do build.spec:SwitchAttributeNode(ids[i], I[para]) end
  build.spec:BuildAllDependsAndPaths() X.reconstruir() O.arvore = build.spec:CreateUndoState()
  local ok, fato = pcall(medirEm, it, s, true)
  O.arvore = antes
  build.spec:RestoreUndoState(antes)
  for i = 1, quantos do build.spec:SwitchAttributeNode(ids[i], I[de]) end
  build.spec:BuildAllDependsAndPaths() X.reconstruir()
  if not ok then error(fato) end
  return { de = de, para = para, quantos = quantos, fato = fato }
end
-- pedido = { itens = { { topo, linhas, corrompido, slot ou nil } }, pares = { { i, j } } ou nil }
function O.simular(pedido)
  fotografar()
  O.arvore = build.spec:CreateUndoState()
  local d0, e0, out, its = dps(O.o0), ehp(O.o0), {}, {}
  for i, a in ipairs(pedido.itens) do
    local it = montarItem(a)
    if not it then out[i] = { erro = "item" } else
      its[i] = it
      local r = { item = ficha(it), espacos = {} }
      for _, s in ipairs(posicoes(a.slot and { a.slot } or nil)) do if cabe(it, s) and not (pedido.soPares) then
        local ok, m = pcall(function()
          local o = calcular({ repSlotName = s, repItem = it })
          -- só a que ajuda em alguma coisa passa pela troca de verdade; as outras já têm resposta
          return medirEm(it, s, dps(o) > 1.001 * d0 or ehp(o) > 1.01 * e0)
        end)
        if ok then r.espacos[#r.espacos + 1] = m local certo, p = pcall(comArvore, it, s, m, d0) if certo then m.comArvore = p else io.stderr:write("item e árvore " .. i .. ": " .. tostring(p) .. "\n") end else r.falhou = true io.stderr:write("oferta " .. i .. " " .. s .. ": " .. tostring(m) .. "\n") end
      end end
      if #r.espacos == 0 and not pedido.soPares then r.erro = r.falhou and "conta" or "espaco" end
      if not repor(a.topo:match("\n([^\n]+)") .. " " .. tostring(a.slot)) then r.erro = "conta" end
      out[i] = r
    end
  end
  local pares = {}
  for k, p in ipairs(pedido.pares or {}) do
    local a, b = its[p.a], its[p.b]
    local ok, r = pcall(function()
      local t = { a = p.a, b = p.b, slotA = p.slotA, slotB = p.slotB }
      -- ordem em que cada peça é vestida com os atributos que existem naquela hora
      local function passo(primeiro, s1, segundo, s2)
        local v1 = atributosVestindo(s1) local e1 = exigencia(primeiro, v1.mult, calcular({ repSlotName = s1, repItem = primeiro }), s1)
        for _, q in ipairs(ATR) do if e1[q] > v1.atr[q] + 0.01 then return false end end
        trocarDeVerdade(s1, primeiro)
        local guarda, orig = vazias, O.original[s1] vazias = {} O.original[s1] = primeiro
        local v2 = atributosVestindo(s2) local e2 = exigencia(segundo, v2.mult, calcular({ repSlotName = s2, repItem = segundo }), s2)
        local presas = religam(s2, segundo, v2.fora)
        vazias = guarda O.original[s1] = orig
        local meio = numeros(calcular(nil))
        trocarDeVerdade(s1, orig)
        for _, q in ipairs(ATR) do if e2[q] > v2.atr[q] + 0.01 then return false end end
        return true, meio, presas
      end
      local ok1, m1, r1 = passo(b, p.slotB, a, p.slotA) local ok2, m2, r2 = passo(a, p.slotA, b, p.slotB)
      if r1 and ok2 and not r2 then ok1 = false elseif r2 and ok1 and not r1 then ok2 = false end
      -- primeiro a ordem que não deixa nada desligado no meio
      if ok1 and (not ok2 or m1.falta <= m2.falta) then t.ordem, t.meio = { p.slotB, p.slotA }, m1 t.presas = r1 elseif ok2 then t.ordem, t.meio = { p.slotA, p.slotB }, m2 t.presas = r2 end
      trocarDeVerdade(p.slotA, a) trocarDeVerdade(p.slotB, b)
      t.numeros = numeros(calcular(nil)) t.conjuntos = faltas(nil, O.sets)
      t.arvoreCai = {} for id in pairs(O.nos) do if not build.spec.allocNodes[id] then t.arvoreCai[#t.arvoreCai + 1] = tostring(id) end end
      if #t.arvoreCai > 0 then build.spec:RestoreUndoState(O.arvore) end
      trocarDeVerdade(p.slotA, O.original[p.slotA]) trocarDeVerdade(p.slotB, O.original[p.slotB])
      return t
    end)
    if not repor("par " .. k) then ok = false r = "não voltou" end
    pares[k] = ok and r or { erro = true, a = p.a, b = p.b }
    if not ok then io.stderr:write("par " .. k .. ": " .. tostring(r) .. "\n") end
  end
  local volta = calcular(nil)
  return { pecas = pecas(), hoje = O.hoje, falta0 = O.falta0, nivel = build.characterLevel, itens = out, pares = pares, voltou = math.abs(dps(volta) - d0) < 0.01 * max(1, d0) and math.abs(ehp(volta) - e0) < 0.01 * max(1, e0) }
end

-- O que limita cada posição e quais únicos disputam. precos = { ["Nome|Base"] = Divine }: só diz quais existem à venda; nenhum é cortado por preço.
function O.candidatos(pedido)
  fotografar()
  local F, L, res = X.F, build.characterLevel, { posicoes = {}, unicos = {} }
  F.lerFamilia()
  local d0, e0 = max(1, dps(O.o0)), max(1, ehp(O.o0))
  local PESO = ({ defesa = { 0.15, 1 }, equilibrio = { 1, 0.8 }, mapas = { 1, 0.3 } })[pedido.objetivo or ""] or { 1, 0.3 }
  local v0f = PESO[1] * math.log(d0) + PESO[2] * math.log(e0)
  local res0, falta0 = H.faltaRes(O.o0), X.faltaAtributos(O.o0)
  local function valor(o)
    return PESO[1] * math.log(max(1, dps(o))) + PESO[2] * math.log(max(1, ehp(o))) + (pedido.objetivo == "mapas" and 0.5 * math.log(max(0.1, o.EffectiveMovementSpeedMod or 1)) or 0)
      - 0.004 * max(0, H.faltaRes(o) - res0) - 0.01 * max(0, X.faltaAtributos(o) - falta0)
  end
  local base = valor(O.o0)
  local vistos = {}
  for _, s in ipairs(posicoes(pedido.posicoes)) do
    local it, joia = O.original[s], s:find("^Jewel") and true or false
    local p = { slot = s, hoje = ficha(it), pesos = {}, arma = it and it.base.weapon and true or nil }
    -- o código de busca de cada linha da peça de hoje: se uma delas mantém a build de pé, a busca pede outra igual
    if it then p.codigos = {} for _, l in ipairs(it.explicitModLines or {}) do if l.line then local id = X.unicos.codigo(l.line, (it.base.weapon or it.base.armour) and true or false) if id then p.codigos[#p.codigos + 1] = { linha = l.line, id = id } end end end end
    local wd = p.arma and it.weaponData and it.weaponData[1]
    if wd and (wd.TotalDPS or 0) > 0 then p.dpsArma = { total = floor(wd.TotalDPS), fisico = floor(wd.PhysicalDPS or 0) } end
    if p.arma then local v = atributosVestindo(s) p.reqMax = { str = floor(v.atr.Str / v.mult), dex = floor(v.atr.Dex / v.mult), int = floor(v.atr.Int / v.mult) } end
    local chave = joia and "Joia" or s
    local ok, erro = pcall(function()
      local lista, montar
      if joia then
        if vistos.Joia then p.pesos, p.teto, p.categoria = vistos.Joia.pesos, nil, "jewel" else
          lista = {}
          for _, m in pairs(data.itemMods.Jewel) do if type(m[1]) == "string" and not m[2] and (m.type == "Prefix" or m.type == "Suffix") and next(m.tradeHashes or {}) then
            local l = m[1]:gsub("%((%-?[%d%.]+)%-(%-?[%d%.]+)%)", "%2")
            lista[#lista + 1] = { k = m.type .. "|" .. tostring(m.group) .. l, tipo = m.type, l = { { linha = l, id = "explicit.stat_" .. string.format("%.0f", next(m.tradeHashes)) } } } end end
          table.sort(lista, function(a, b) return a.k < b.k end)
          montar = function(l) local i = new("Item"):Item("Rarity: RARE\nGrilo Joia\nRuby\nItem Level: 82\nImplicits: 0\n" .. (#l > 0 and table.concat(l, "\n") or "+1 to Strength")) if i.base then i:BuildModList() return i end end
        end
      elseif it and it.base then
        lista = F.atributos(it, L) montar = F.emBranco(it, {})
      end
      if lista then
        local branco = montar({}) if not branco then return end
        local ob = calcular({ repSlotName = s, repItem = branco }) local vb = valor(ob)
        for _, g in ipairs(lista) do
          local x = g.l[#g.l] local v = F.valorDe(x.linha)
          if v and v > 0 then
            local i = montar({ x.linha }) local certo, o = pcall(calcular, { repSlotName = s, repItem = i })
            local w = certo and o and valor(o) - vb or 0
            if w > 0.003 then p.pesos[#p.pesos + 1] = { id = x.id, linha = x.linha, tipo = g.tipo, k = g.k, topo = v, rende = w } end
          end
        end
        table.sort(p.pesos, function(a, b) if a.rende ~= b.rende then return a.rende > b.rende end return a.id < b.id end)
        -- o teto da posição: a rara com os melhores atributos juntos, três de cada lado (joia: dois)
        local l, n, usados, maximo = {}, { Prefix = 0, Suffix = 0 }, {}, joia and 2 or 3
        for _, x in ipairs(p.pesos) do if n[x.tipo] < maximo and not usados[x.k] then l[#l + 1] = x.linha n[x.tipo] = n[x.tipo] + 1 usados[x.k] = true end end
        local o = calcular({ repSlotName = s, repItem = montar(l) })
        p.teto = valor(o) - base p.modelo = l
      end
      if joia and not vistos.Joia then vistos.Joia = p end
    end)
    if not ok then p.erro = true X.log("candidatos", s, erro) end
    while #p.pesos > 14 do table.remove(p.pesos) end
    res.posicoes[#res.posicoes + 1] = p
  end
  -- Únicos: cada um na melhor versão para esta build, em toda posição onde cabe. O que a conta não mede vai marcado, e não some da lista.
  local todos, tipos, medidos = {}, {}, {}
  for _, p in ipairs(res.posicoes) do tipos[p.slot] = true end
  for _, u in pairs(main.uniqueDB.list) do todos[#todos + 1] = u end
  table.sort(todos, function(a, b) return (a.title or "") .. (a.baseName or "") < (b.title or "") .. (b.baseName or "") end)
  local jaJoia
  for _, u in ipairs(todos) do
    local preco = pedido.precos and (pedido.precos[(u.title or "") .. "|" .. (u.baseName or "")] or pedido.precos[u.title or ""])
    if u.base and preco then
      jaJoia = false
      for _, p in ipairs(res.posicoes) do local s = p.slot
        local atual = O.original[s]
        if not (jaJoia and s:find("^Jewel")) and cabe(u, s) and not (s:find("^Weapon") and atual and (atual.type ~= u.type or (atual.base.subType or "") ~= (u.base.subType or ""))) then
          if s:find("^Jewel") then jaJoia = true end
          local ok, erro = pcall(function()
            local function nota(i) return valor(calcular({ repSlotName = s, repItem = i })) end
            local i = X.unicos.versao(u, nota) local o = calcular({ repSlotName = s, repItem = i })
            local dela, deHoje = semEfeito(i), atual and atual.title == u.title
            res.unicos[#res.unicos + 1] = { slot = s:find("^Jewel") and "Joia" or s, nome = u.title, base = u.baseName, preco = preco, nivel = u.requirements and u.requirements.level or 0, valor = valor(o) - base,
              dano = 100 * (dps(o) / d0 - 1), vida = 100 * (ehp(o) / e0 - 1), falta = X.faltaAtributos(o) - falta0, faltaRes = H.faltaRes(o) - res0, semEfeito = #dela > 0 and dela or nil, meu = deHoje or nil, linhas = linhasTodas(i), concede = concede(i) }
            medidos[res.unicos[#res.unicos]] = { i = i, nota = nota }
          end)
          if not ok then X.log("único", u.title, s, erro) end
        end
      end
    end
  end
  table.sort(res.unicos, function(a, b) if a.valor ~= b.valor then return a.valor > b.valor end return a.nome .. a.slot < b.nome .. b.slot end)
  -- O que o exemplar precisa ter para servir nesta build. Sem isso, a busca do mais barato só traz cópias que não ajudam em nada.
  local n = 0
  for _, u in ipairs(res.unicos) do if u.valor > 0.008 and not u.meu and n < 24 then n = n + 1
    local ok, l = pcall(X.unicos.pede, medidos[u].i, medidos[u].nota, 0.2) if ok and #l > 0 then u.pede = l end
  end end
  res.hoje, res.falta0, res.nivel, res.conjuntos, res.pecas = O.hoje, O.falta0, L, #O.sets, pecas()
  return res
end
-- "Quero exatamente isto": as exigências da pessoa (grilo-pedidos.lua) usam as mesmas trocas e as mesmas medidas daqui.
O.interno = { linhasTodas = linhasTodas, numeros = numeros, trocar = trocarDeVerdade, fotografar = fotografar, faltas = faltas, limiteDe = limiteDe, ficha = ficha, cabe = cabe, concede = concede, semEfeito = semEfeito, vestindo = atributosVestindo, exigencia = exigencia, montar = montarItem,
  esquecer = function() vazias = {} end, seguir = function() seguirPrincipal(O.principal, O.parte) end }
function O.melhoria(pedido) return assert(loadfile("grilo-pedidos.lua"))(X, H, O).responder(pedido) end
function O.equipar(pedido) return assert(loadfile("grilo-pedidos.lua"))(X, H, O).equipar(pedido) end
return O
