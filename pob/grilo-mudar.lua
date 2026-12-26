-- Grilo Build Lab: parte de um personagem real (XML do Path of Building) e mede cada mudança em cima dele.
-- Carregado pelo grilo-otimizar.lua; X traz as funções do otimizador.
local X = ...
local max, min, floor = math.max, math.min, math.floor
local nota, dps, ehp, calcular, reconstruir, log = X.nota, X.dps, X.ehp, X.calcular, X.reconstruir, X.log
local function r1(x) return floor(x * 10 + 0.5) / 10 end
local TIPO_ARMA = { Crossbow = "crossbow", Bow = "bow", Spear = "spear", Talisman = "talisman", ["Two Hand Mace"] = "mace2", ["One Hand Mace"] = "mace1",
  ["Two Hand Sword"] = "sword2", ["One Hand Sword"] = "sword1", Dagger = "dagger", Wand = "wand", Sceptre = "sceptre" }
local function armaDoItem(it)
  if not it or not it.base then return nil end
  if it.type == "Staff" then return it.base.subType == "Warstaff" and "quarterstaff" or "staff" end
  return TIPO_ARMA[it.type]
end
local function itemNoSlot(s) local sl = build.itemsTab.slots[s] return sl and build.itemsTab.items[sl.selItemId] end
local SLOTS = { "Weapon 1", "Weapon 2", "Helmet", "Body Armour", "Gloves", "Boots", "Amulet", "Ring 1", "Ring 2", "Belt" }

local function abrir(arq)
  local f = assert(io.open(arq, "rb")) local xml = f:read("*a") f:close()
  loadBuildFromXML(xml, "personagem") X.travas(build.spec)
  reconstruir()
end
-- Gema de gatilho (Cast on X, Spellslinger, Blasphemy) só dispara: quem age é a gema que está dentro dela. Devolve a de dentro, e o gatilho em terceiro.
local function gemaAtiva(gr)
  local meta, im
  for i, g in ipairs(gr.gemList or {}) do
    local ge = g.gemData and g.gemData.grantedEffect or g.grantedEffect
    if ge and not ge.support and g.enabled ~= false then
      if meta then return g, i, meta end
      if g.gemData and g.gemData.tags and g.gemData.tags.meta then meta, im = g, i else return g, i end
    end
  end
  return meta, im
end
-- A mesma habilidade pode estar em dois grupos (ex.: Living Bomb em dois gatilhos). Vale o grupo que mais causa dano.
-- A régua (X.usarGrupo) precisa saber qual é a habilidade: sem isso o "hoje" sai sem as partes que o "depois" conta (ex.: a Comet com infusão), e o ganho parece maior do que é.
local function usarPrincipal(nome)
  X.usarGrupo(build.skillsTab.socketGroupList[build.mainSocketGroup])
  if not nome then return end
  local l = {} for i, gr in ipairs(build.skillsTab.socketGroupList) do local g = gemaAtiva(gr) if g and g.gemData and g.gemData.name == nome then l[#l + 1] = i end end
  if #l == 0 then return end
  local melhor, md = l[1], -1
  if #l > 1 then for _, i in ipairs(l) do build.mainSocketGroup = i X.usarGrupo(build.skillsTab.socketGroupList[i]) reconstruir() local ok, d = pcall(function() return dps(build.calcsTab.mainOutput) end) if ok and d > md then melhor, md = i, d end end end
  build.mainSocketGroup = melhor X.usarGrupo(build.skillsTab.socketGroupList[melhor]) reconstruir()
end
local function suportesDe(gr)
  local t = {}
  for _, g in ipairs(gr.gemList or {}) do if g.gemData and g.gemData.grantedEffect and g.gemData.grantedEffect.support and g.enabled ~= false then t[#t + 1] = g.gemData end end
  return t
end
local function nomes(l) local t = {} for _, s in ipairs(l) do t[#t + 1] = s.name end return t end
local CAMPOS = { golpe = "AverageDamage", velocidade = "Speed", critico = "CritChance", multCritico = "CritMultiplier", acerto = "HitChance", custoMana = "ManaCost",
  mana = "Mana", bloqueio = "EffectiveBlockChance", evitar = "EvadeChance", desvio = "DeflectChance", regenVida = "LifeRegenRecovery", movimento = "EffectiveMovementSpeedMod",
  golpeFisico = "PhysicalMaximumHitTaken", golpeFogo = "FireMaximumHitTaken", golpeFrio = "ColdMaximumHitTaken", golpeRaio = "LightningMaximumHitTaken", golpeCaos = "ChaosMaximumHitTaken" }
local function detalhes(o)
  local t = {}
  for k, c in pairs(CAMPOS) do
    local v = o[c]
    if v == nil and o.MainHand then v = o.MainHand[c] end
    if type(v) == "number" and v == v and v < 1e12 and v > -1e12 then t[k] = v end
  end
  local i = X.IMPALE.atual() if i then t.impale = X.IMPALE.guardado(o, i) end
  return t
end
local function resumo(o)
  o = o or calcular(nil)
  return { det = detalhes(o), dps = dps(o), ehp = ehp(o), vida = o.Life, es = o.EnergyShield, armadura = o.Armour, evasao = o.Evasion, espirito = o.Spirit, espiritoLivre = o.SpiritUnreserved,
    fogo = o.FireResist, frio = o.ColdResist, raio = o.LightningResist, caos = o.ChaosResist, forca = o.Str, destreza = o.Dex, inteligencia = o.Int, falta = X.faltaAtributos(o), nota = nota(o) }
end
-- O papel de cada habilidade na build: sai dos textos das gemas e dos itens, não só do dano.
local function papel(i, gr, g, principal, dano)
  local ge, tem = g.gemData.grantedEffect, {}
  for _, s in ipairs(suportesDe(gr)) do tem[s.name] = true end
  local tags = g.gemData.tagString or ""
  local function linhaDe(slots, txt) for _, s in ipairs(slots) do local it = itemNoSlot(s) if it then for _, l in ipairs(X.linhasDoItem(it)) do if l:find(txt, 1, true) then return it.title or it.name end end end end end
  if i == principal then return X.IMPALE.da(ge, g.quality) and "dano_impale" or "dano" end
  if tem["Excision"] then return "extrai" end
  local congela = linhaDe({ "Weapon 1 Swap", "Weapon 2 Swap", "Weapon 1", "Weapon 2" }, "Freezes targets with Opening Blows")
  if congela and tags:find("Strike") then return "congela", congela end
  if (ge.description or ""):find("Stealth", 1, true) and not tags:find("Strike") and not tags:find("Projectile") then return "esconde" end
  if tags:find("Travel") then return "move" end
  if tags:find("Persistent") then return "persistente" end
  if tags:find("Buff") or g.gemData.gemType == "Buff" then return "reforco" end
  return "apoio"
end
local function nos()
  local comum, asc = {}, {}
  for id, n in pairs(build.spec.allocNodes) do
    if n.type ~= "ClassStart" and n.type ~= "AscendClassStart" then
      if n.ascendancyName then asc[#asc + 1] = id else comum[#comum + 1] = { id = id, modo = n.allocMode or 0 } end
    end
  end
  table.sort(asc) table.sort(comum, function(a, b) return a.id < b.id end)
  return comum, asc
end
local function pontosComuns()
  local usado, asc, _, _, w1, w2, w3 = build.spec:CountAllocNodes()
  return usado - w1 - w2 - w3 + max(w1, w2, w3), asc, usado
end

local TRAVAS = { "cannot be used until", "cannot be used unless", "can only be used", "gain a long Cooldown", "gaining a Cooldown", "gain a Cooldown", "adding a Cooldown", "consume a percentage of your maximum" }
local function travaUso(d) for _, t in ipairs(TRAVAS) do if d:find(t, 1, true) then return true end end return false end
local FONTE = { "Ignited enemies but", "Bleeding target", "Broken Armour but prevent", "if you have struck with" }
local function semFonte(d) for _, t in ipairs(FONTE) do if d:find(t, 1, true) then return true end end return false end
-- Suporte que faz o golpe alcançar mais alvos: a conta é contra um alvo só, então não vê o serviço dele. Quem já usa, fica com ele.
local COBRE = { "to Chain", "to Fork", "Pierce", "chance to Chain" }
local function cobre(d) for _, t in ipairs(COBRE) do if d and d:find(t, 1, true) then return true end end return false end
-- Item que dá um keystone troca a regra da build: não entra como simples melhoria.
local function daKeystone(it) for _, l in ipairs(X.linhasDoItem(it)) do if build.spec.tree.keystoneMap[l] then return l end end end
local M = {}
-- Atributos: quanto a build exige, quanto tem e quanto cada peça dá (pela linha e pela runa). Sem o exigido, a arma ou a gema desliga.
local function atributosDasPecas(o)
  local ATR, r = { "Str", "Dex", "Int" }, { tem = {}, exige = {}, de = {}, itens = {}, multArma = o.GlobalWeaponAttributeRequirements or 1 }
  for _, k in ipairs(ATR) do
    r.tem[k], r.exige[k] = o[k] or 0, o["Req" .. k] or 0
    for _, s in ipairs(SLOTS) do if r.exige[k] > 0 and o[k .. "RequirementsOn" .. s] == r.exige[k] then r.de[k] = s end end
  end
  local function sem(raw, runas)
    local t = {}
    for l in (raw .. "\n"):gmatch("(.-)\r?\n") do
      local atr = l:find("to Strength") or l:find("to Dexterity") or l:find("to Intelligence") or l:find("to all Attributes")
      if not (atr and (runas or not l:find("{rune}"))) and not (runas and l:find("^Rune: ")) then t[#t + 1] = l end
    end
    return table.concat(t, "\n")
  end
  local base = calcular(nil)
  for _, s in ipairs(SLOTS) do
    local it = itemNoSlot(s)
    local raw = it and it:BuildRaw()
    if raw and (raw:find("to Strength") or raw:find("to Dexterity") or raw:find("to Intelligence") or raw:find("to all Attributes")) then
      local x = { slot = s, nome = it.title or it.name, linha = {}, total = {} }
      for nome, comRunas in pairs({ linha = false, total = true }) do
        local ok, n = pcall(function() local i = new("Item"):Item(sem(raw, comRunas)) i:BuildModList() return calcular({ repSlotName = s, repItem = i }) end)
        for _, k in ipairs(ATR) do x[nome][k] = ok and n and max(0, (base[k] or 0) - (n[k] or 0)) or 0 end
        if not ok then log("atributos da peça", s, tostring(n)) end
      end
      r.itens[#r.itens + 1] = x
    end
  end
  return r
end
-- Retrato do personagem: quem é, o que usa e quanto rende hoje.
-- Linhas que o Path of Building não entende (em itens, joias e árvore): o cálculo ignora, então a pessoa precisa saber.
local SEM_PESO = { "^Bonded:", "Destroys all Augment Sockets", "Experience gain", "additional Crafted Modifier", "^You discovered", "^You infiltrated", "Light Radius", "Rarity of Items" } -- não muda dano nem defesa
local function ignorada(l) if l:find("Impale") and X.IMPALE.ligado then return false end for _, t in ipairs(SEM_PESO) do if l:find(t) then return false end end return not X.traduzida(l) end
local function naoMede()
  local out = {}
  local function doItem(it, slot)
    if not it then return end
    local l = {}
    for _, t in ipairs({ "implicitModLines", "enchantModLines", "runeModLines", "explicitModLines" }) do for _, m in ipairs(it[t] or {}) do
      if m.extra and (not it.CheckModLineVariant or it:CheckModLineVariant(m)) and ignorada(m.line) then l[#l + 1] = m.line end
    end end
    local vazio = it.rarity == "UNIQUE" and #(it.explicitModLines or {}) == 0
    if #l > 0 or vazio then out[#out + 1] = { onde = "item", slot = slot, nome = it.title or it.name, linhas = l, vazio = vazio or nil } end
  end
  for _, s in ipairs({ "Weapon 1", "Weapon 2", "Helmet", "Body Armour", "Gloves", "Boots", "Amulet", "Ring 1", "Ring 2", "Belt", "Weapon 1 Swap", "Weapon 2 Swap" }) do doItem(itemNoSlot(s), s) end
  local ids = {} for id in pairs(build.spec.allocNodes) do ids[#ids + 1] = id end table.sort(ids)
  for _, id in ipairs(ids) do
    local n = build.spec.allocNodes[id]
    if n.type == "Socket" then doItem(itemNoSlot("Jewel " .. id), "Joia")
    elseif not n.isAttribute and (n.extra or n.unknown) then
      local l = {}
      for i, t in ipairs(n.sd or {}) do local m = n.mods and n.mods[i] if m and (m.extra or not m.list) and ignorada(t) then l[#l + 1] = t end end
      if #l > 0 then out[#out + 1] = { onde = n.ascendancyName and "ascensao" or "arvore", no = id, nome = n.dn, linhas = l } end
    end
  end
  return out
end

function M.personagem(arq, saida)
  abrir(arq)
  local principal = build.mainSocketGroup
  local habs = {}
  for i, gr in ipairs(build.skillsTab.socketGroupList) do
    local g, _, gat = gemaAtiva(gr)
    if g and g.gemData then
      build.mainSocketGroup = i X.usarGrupo(gr) reconstruir()
      local ok, d = pcall(function() return dps(build.calcsTab.mainOutput) end)
      habs[#habs + 1] = { gema = g.gemData.name, gatilho = gat and gat.gemData.name or nil, nivel = g.level, qualidade = g.quality, suportes = nomes(suportesDe(gr)), dps = ok and d or 0, grupo = i, tipo = g.gemData.gemType, tags = g.gemData.tagString }
    end
  end
  -- O site marca uma habilidade qualquer como principal. Vale a que mais causa dano, se ganhar com folga.
  local melhor, doSite
  for _, x in ipairs(habs) do if x.grupo == principal then doSite = x end
    -- ataque básico que vem com a arma (sem suportes) não é a build de ninguém
    if ((x.tipo == "Attack" or x.tipo == "Spell") and #x.suportes >= 2 or x.grupo == principal) and (not melhor or x.dps > melhor.dps) then melhor = x end end
  if melhor and (not doSite or melhor.dps > 1.3 * doSite.dps) then principal = melhor.grupo end
  local grP = build.skillsTab.socketGroupList[principal]
  build.mainSocketGroup = principal X.usarGrupo(nil) reconstruir() local soPob = dps(calcular(nil)) X.usarGrupo(grP) reconstruir()
  local comPartes = dps(calcular(nil)) local estimado = soPob > 0 and math.abs(comPartes / soPob - 1) > 0.02 and { pob = soPob, app = comPartes } or nil
  local desl = M.desligadas(build.skillsTab.socketGroupList[principal])
  -- com gema desligada, o que se lê de cada habilidade mudou: mede de novo
  if #desl > 0 then for _, x in ipairs(habs) do build.mainSocketGroup = x.grupo X.usarGrupo(build.skillsTab.socketGroupList[x.grupo]) reconstruir() local ok, d = pcall(function() return dps(build.calcsTab.mainOutput) end) x.dps = ok and d or 0 end build.mainSocketGroup = principal X.usarGrupo(grP) reconstruir() end
  local impale
  for _, x in ipairs(habs) do
    local gr = build.skillsTab.socketGroupList[x.grupo]
    local ativa = gemaAtiva(gr) x.principal = x.grupo == principal
    if ativa then x.papel, x.papelItem = papel(x.grupo, gr, ativa, principal, x.dps) else x.papel, x.desligada, x.dps = "apoio", true, 0 end -- o jogo não deixa usar: falta atributo
  end
  build.mainSocketGroup = principal reconstruir()
  do local g = gemaAtiva(build.skillsTab.socketGroupList[principal] or {}) local i = g and g.gemData and X.IMPALE.da(g.gemData.grantedEffect, g.quality)
    if i then
      local w, e = itemNoSlot("Weapon 1"), nil
      local guardado, mh = X.IMPALE.guardado(build.calcsTab.mainOutput, i)
      local espectral, caos = false, false
      for _, n in pairs(build.spec.allocNodes) do for _, l in ipairs(n.sd or {}) do if l:find("Impales inflicted are Spectral", 1, true) then espectral = true end if l:find("increases Chaos Hit Damage Taken", 1, true) then caos = true end end end
      impale = { guardado = guardado, golpe = mh.PhysicalStoredCombinedAvg, magnitude = mh.GriloImpaleInc or 0, mais = i.mais, eletrico = w and w.raw and w.raw:find("Impales inflicted with this Weapon are Electrified", 1, true) and (w.title or w.name) or nil, espectral = espectral, caos = caos }
    end
  end
  local itens = {}
  for _, s in ipairs(SLOTS) do
    local it = itemNoSlot(s)
    if it then itens[#itens + 1] = { slot = s, nome = it.title or it.name, base = it.baseName, raridade = it.rarity, tipo = it.type, sub = it.base and it.base.subType, linhas = X.linhasDoItem(it) } end
  end
  local itens2, joias = {}, {}
  for _, s in ipairs({ "Weapon 1 Swap", "Weapon 2 Swap" }) do local it = itemNoSlot(s) if it then itens2[#itens2 + 1] = { slot = s, nome = it.title or it.name, base = it.baseName, raridade = it.rarity, tipo = it.type, arma = armaDoItem(it), linhas = X.linhasDoItem(it) } end end
  for id, n in pairs(build.spec.allocNodes) do if n.type == "Socket" then local it = itemNoSlot("Jewel " .. id) if it then joias[#joias + 1] = { no = id, nome = it.title or it.name, base = it.baseName, raridade = it.rarity, linhas = X.linhasDoItem(it) } end end end
  table.sort(joias, function(a, b) return a.no < b.no end)
  local comum, asc = nos()
  local pts, ptsAsc = pontosComuns()
  local certoR, rot = pcall(function() return assert(loadfile("grilo-rotacao.lua"))(X, { itemNoSlot = itemNoSlot }).medir() end) if not certoR then log("parried", tostring(rot)) rot = nil end
  local certoE, eco = pcall(function() return assert(loadfile("grilo-rotacao.lua"))(X, { itemNoSlot = itemNoSlot }).eco() end) if not certoE then log("eco", tostring(eco)) eco = nil end
  X.gravar(saida, { v = 13, eco = eco, estimado = estimado, desligadas = desl, parried = rot, atributos = atributosDasPecas(build.calcsTab.mainOutput), naoMede = naoMede(), itens2 = itens2, joias = joias, classe = build.spec.curClassName, ascensao = build.spec.curAscendClassName, nivel = build.characterLevel, atual = resumo(build.calcsTab.mainOutput),
    arma = armaDoItem(itemNoSlot("Weapon 1")), habilidades = habs, impale = impale, itens = itens, nos = comum, ascensaoNos = asc, pontos = pts, pontosAsc = ptsAsc })
end

-- Resistência que falta para os 75% de fogo, frio e raio.
local function faltaRes(o) local f = 0 for _, k in ipairs({ "FireResist", "ColdResist", "LightningResist" }) do f = f + max(0, 75 - (o[k] or 0)) end return f end
local function contaConjuntos() local _, _, _, _, a, b, c = build.spec:CountAllocNodes() return a + b + c end
-- Espada, machado ou maça de duas mãos com outra arma na mão esquerda só existe com Giant's Blood.
local DUAS_MAOS = { ["Two Hand Sword"] = true, ["Two Hand Axe"] = true, ["Two Hand Mace"] = true }
local function precisaGigante() local a, b = itemNoSlot("Weapon 1"), itemNoSlot("Weapon 2") return (a and b and DUAS_MAOS[a.type]) or (b and DUAS_MAOS[b.type]) or false end

-- Tira os pontos que menos ajudam e gasta os mesmos pontos onde mais ajudam. Só fica se melhorar.
-- proteger: na mesma habilidade, ponto sem efeito medido (Glory, Rage, gritos, duração...) fica: ele pode ser o que faz a build funcionar.
-- Pontos que sustentam o mecanismo da build (Wither, projéteis extras, Impale, emboscada...): o número não mostra o que se perde sem eles.
local MECANISMO = { "Projectile", "Wither", "Impale", "Ambush", "Stealth", "Darkness" }
local function sustenta(n)
  if n.unknown or n.extra then return true end
  for _, l in ipairs(n.sd or {}) do for _, m in ipairs(MECANISMO) do if l:find(m, 1, true) and not l:find("Projectile Speed", 1, true) and not l:find("increased Projectile Damage", 1, true) and not l:find("increased Damage with Projectile", 1, true) then return true end end end
  return false
end
-- so: tenta uma quantidade só e diz se ela melhora (é o que as partes paralelas fazem). ajuda(resta): devolve quem já sabe a resposta de cada quantidade.
local function refinar(ordem, limite, proteger, so, ajuda, inicial)
  local gigante = precisaGigante()
  local vidaInicial, danoInicial = ehp(calcular(nil)), dps(calcular(nil))
  if inicial then vidaInicial, danoInicial = inicial[1], inicial[2] end
  local TANTOS, sabe = so and { so } or { 14, 10, 6, 3 }, nil
  for iTanto, tanto in ipairs(TANTOS) do
    if ajuda and not sabe then local resta = {} for k = iTanto + 1, #TANTOS do resta[#resta + 1] = TANTOS[k] end sabe = #resta > 0 and ajuda(resta, { vidaInicial, danoInicial }) or nil end
    if sabe and sabe(tanto) == false then log("refino", tanto, "não melhora (medido em paralelo)") goto seguinte end
    do
    local base = nota(calcular(nil))
    local guarda = build.spec:CreateUndoState()
    local mudo = {}
    if proteger then
      for _, n in pairs(build.spec.allocNodes) do
        if not n.ascendancyName and n.type ~= "ClassStart" and not n.isAttribute and (sustenta(n) or math.abs(nota(calcular({ removeNodes = { [n] = true } })) - base) < 1e-5) then mudo[n] = true end
      end
    end
    local fracos = {}
    for _, n in pairs(build.spec.allocNodes) do
      if not n.ascendancyName and n.type ~= "ClassStart" and (n.allocMode or 0) == 0 and n.depends and #n.depends <= 8 then
        local set, vale = {}, true
        for _, d in ipairs(n.depends) do
          set[d] = true
          if d.ascendancyName or (d.allocMode or 0) ~= 0 or d.type == "ClassStart" or mudo[d] or (gigante and d.dn == "Giant's Blood") or (proteger and (d.type == "Keystone" or d.type == "Socket")) then vale = false end
        end
        if vale then fracos[#fracos + 1] = { n = n, perda = (base - nota(calcular({ removeNodes = set }))) / #n.depends } end
      end
    end
    table.sort(fracos, function(a, b) if a.perda ~= b.perda then return a.perda < b.perda end return a.n.id < b.n.id end)
    local alvo, cj = limite - tanto, contaConjuntos()
    for _, f in ipairs(fracos) do
      if pontosComuns() <= alvo then break end
      local pode = f.n.alloc and #f.n.depends <= 8
      if pode and proteger then for _, d in ipairs(f.n.depends) do if mudo[d] or d.type == "Keystone" or d.type == "Socket" then pode = false end end end
      if pode then
        local antes = build.spec:CreateUndoState()
        build.spec:DeallocNode(f.n)
        if contaConjuntos() ~= cj then build.spec:RestoreUndoState(antes) build.spec:BuildAllDependsAndPaths() end
      end
    end
    reconstruir()
    local parte = {}
    X.arvoreGulosa(limite, nil, parte)
    X.acertar()
    local v = nota(calcular(nil))
    log("refino", tanto, base, v, pontosComuns())
    if v <= base + (proteger and 0.015 or 0.004) or pontosComuns() > limite or (proteger and (ehp(calcular(nil)) < 0.95 * vidaInicial or dps(calcular(nil)) < 0.99 * danoInicial)) then build.spec:RestoreUndoState(guarda) build.spec:BuildAllDependsAndPaths() reconstruir()
      if so then return false end
    else for _, p in ipairs(parte) do ordem[#ordem + 1] = p end sabe = nil if so then return true end end -- a árvore mudou: o que foi medido em paralelo não vale mais
    end
    ::seguinte::
  end
end

---------------------------------------------------------------- partes que rodam ao mesmo tempo, cada uma num processo
-- O servidor abre as partes e cada uma grava o que mediu em pedido.partes .. nome. Parte que falhou grava { falhou = true } e quem precisa dela faz a conta aqui mesmo.
local dormir = (function() local ffi = require("ffi") if ffi.os == "Windows" then ffi.cdef("void Sleep(unsigned long ms);") return function() ffi.C.Sleep(100) end end
  ffi.cdef("int usleep(unsigned int us);") return function() ffi.C.usleep(100000) end end)()
local function esperar(arq)
  for _ = 1, 3000 do -- no máximo 5 minutos
    local f = io.open(arq, "rb")
    if f then f:close() local ok, r = pcall(X.ler, arq) if ok and r and not r.falhou then return r end log("parte falhou, fazendo aqui", arq) return nil end
    dormir()
  end
  log("parte não respondeu", arq)
end
local function entregar(arq, obj) X.gravar(arq .. ".tmp", obj) os.rename(arq .. ".tmp", arq) end

-- Uma tentativa de trocar pontos da árvore, na build como o processo principal a deixou.
function M.refino(pedido, saida)
  local e = X.ler(pedido.refino)
  loadBuildFromXML(e.xml, "personagem") X.travas(build.spec)
  X.nivelFim(build.characterLevel) X.danoPrimeiro() if e.vida1 then X.vida1(true) end
  build.mainSocketGroup = e.grupo
  local cfg = build.configTab.input for k in pairs(cfg) do cfg[k] = nil end for k, v in pairs(e.cfg) do cfg[k] = v end
  build.configTab:BuildModList() X.usarGrupo(build.skillsTab.socketGroupList[e.grupo]) reconstruir()
  local v = nota(calcular(nil))
  if math.abs(v - e.nota) > 1e-6 then log("a build não chegou igual", v, e.nota, dps(calcular(nil)), ehp(calcular(nil))) X.gravar(saida, { falhou = true }) return end
  X.gravar(saida, { melhora = refinar({}, e.pontos, true, pedido.tanto, nil, e.inicial) })
end
-- Gema que pede mais atributo do que o personagem tem em TODOS os conjuntos de armas está desligada no jogo, mas o Path of Building continua contando
-- (ex.: uma marca que o personagem não consegue usar somava dano). Ela sai da conta sempre, mesmo que o número caia, e a pessoa é avisada de quanto caiu.
-- A habilidade principal não é desligada aqui: a falta de atributo dela aparece como requisito que falta.
function M.desligadas(principal)
  local l, ATR2 = {}, { { "Str", "reqStr" }, { "Dex", "reqDex" }, { "Int", "reqInt" } }
  local sets = { 1 } for n, s in ipairs({ "Weapon 1 Swap", "Weapon 1 Set 3" }) do local a, b = build.itemsTab.slots[s], build.itemsTab.slots[(s:gsub("Weapon 1", "Weapon 2"))] if a and (a.selItemId or 0) > 0 or b and (b.selItemId or 0) > 0 then sets[#sets + 1] = n + 1 end end
  local tem = {} for _, n in ipairs(sets) do local ok, o = pcall(calcular, { weaponSet = n }) if ok and o then for _, a in ipairs(ATR2) do tem[a[1]] = max(tem[a[1]] or 0, o[a[1]] or 0) end end end
  local o = calcular(nil) for _, a in ipairs(ATR2) do tem[a[1]] = max(tem[a[1]] or 0, o[a[1]] or 0) end
  for _, gr in ipairs(build.skillsTab.socketGroupList) do if gr ~= principal and gr.enabled ~= false and not gr.source then for _, g in ipairs(gr.gemList or {}) do
    if g.gemData and g.enabled ~= false and not g.gemData.grantedEffect.support then
      for _, a in ipairs(ATR2) do
        local pede = g[a[2]] or 0
        if g.enabled ~= false and pede > tem[a[1]] then
          local d0, e0 = dps(o), ehp(o)
          g.enabled = false build.skillsTab:ProcessSocketGroup(gr) reconstruir()
          local n = calcular(nil)
          l[#l + 1] = { gema = g.gemData.name, atributo = a[1], pede = pede, tem = tem[a[1]], dano = r1(100 * (dps(n) / max(1, d0) - 1)), vida = r1(100 * (ehp(n) / max(1, e0) - 1)) }
          log("desligada no jogo", g.gemData.name, pede, tem[a[1]], dps(n) - d0) o = n
        end
      end
    end
  end end end
  return l
end
function M.mudar(arq, pedido, saida)
  pedido = X.ler(pedido)
  if pedido.refino then return M.refino(pedido, saida) end
  local precos, porItem = pedido.precos or {}, tonumber(pedido.porItem) or 10 -- teto em Divines de cada item sugerido
  abrir(arq)
  usarPrincipal(pedido.principal)
  local L = build.characterLevel
  X.nivelFim(L)
  local res = { atual = resumo(build.calcsTab.mainOutput), etapas = {}, nivel = L, porItem = porItem }
  local comum0, asc0 = nos()
  local velhaAsc, classe = build.spec.curAscendClassName, build.spec.curClassName
  local pontos, pontosAsc, usados = pontosComuns()
  if pontosAsc == 0 then pontosAsc = X.ascNoNivel(L) end
  local grupos = build.skillsTab.socketGroupList
  local grVelho = grupos[build.mainSocketGroup]
  local gVelha = grVelho and gemaAtiva(grVelho)
  local nSup = 2 for _, gr in ipairs(grupos) do nSup = max(nSup, #suportesDe(gr)) end
  local gemaNova = X.gemaPorNome(pedido.gema)
  if pedido.idGema then gemaNova = data.gems[pedido.idGema] or gemaNova end
  assert(gemaNova, "habilidade desconhecida")
  local mesmaGema = gVelha and gVelha.gemData and gVelha.gemData.name == gemaNova.name
  local armaAtual = armaDoItem(itemNoSlot("Weapon 1"))
  -- Régua da comparação: lutando parado e levando golpes. Serve para o antes e para o depois.
  local cfg = build.configTab.input
  cfg.conditionMoving = nil cfg.conditionBeenHitRecently = true
  local function aplicarCfg() build.configTab:BuildModList() reconstruir() end
  aplicarCfg()
  res.antes = resumo(build.calcsTab.mainOutput)
  local mesmaAsc = pedido.asc == velhaAsc
  local soItens = pedido.foco == "itens" -- melhorar a build atual: itens e joias primeiro, a ascensão fica
  local ascFica = mesmaAsc and (mesmaGema or soItens)
  if soItens then res.desligadas = M.desligadas(grVelho) if #res.desligadas > 0 then reconstruir() end end
  if soItens then X.danoPrimeiro() res.antes = resumo(nil) end -- quem já joga a build quer dano primeiro; resistências e vida efetiva vêm depois
  res.mesmaGema, res.mesmaAsc = mesmaGema and true or false, mesmaAsc
  if soItens and mesmaGema and not pedido.soApice and not pedido.partes and not pedido.soPlano and not pedido.so then X.procurar({ res = res, L = L, SLOTS = pedido.espacos or SLOTS, itemNoSlot = itemNoSlot, faltaRes = faltaRes }) end -- "quero trocar esta peça": medido na build como ela está
  -- Chaos Inoculation (vida 1): quem já usa mantém, com equipamento de escudo. Para quem não usa, o servidor pede um segundo
  -- cálculo com o pacote inteiro (querCI), porque o keystone sozinho nunca compensa.
  local tinhaCI = build.calcsTab.mainOutput.ChaosInoculation and true or false
  local partes = soItens and mesmaGema and pedido.partes or nil
  local querCI = pedido.vida1 and not tinhaCI
  if tinhaCI or querCI then X.vida1(true) end
  local trocados = {}                     -- slot -> ficha do que entra
  local original = {} for _, s in ipairs(SLOTS) do original[s] = itemNoSlot(s) end
  local function medirEm(s) return function(i) return nota(calcular({ repSlotName = s, repItem = i })) end end
  local function fichaItem(it, s) return it and { busca = s and it.rarity == "UNIQUE" and X.unicos.pede(it, medirEm(s), 0.4) or nil, nome = it.title or it.name, base = it.baseName, raridade = it.rarity, tipo = it.type, sub = it.base and it.base.subType, linhas = X.linhasDoItem(it) } or nil end
  local function etapa(nome) local x = resumo(nil) x.nome = nome res.etapas[#res.etapas + 1] = x log("etapa", nome, floor(x.dps), floor(x.ehp)) end

  if not mesmaGema then -- estados que a habilidade antiga causava não valem para a nova
    for _, k in ipairs({ "conditionEnemyBleeding", "conditionEnemyChilled", "conditionEnemyIgnited", "conditionEnemyShocked", "conditionEnemyPoisoned", "conditionEnemyFrozen", "conditionCritRecently", "multiplierRage" }) do cfg[k] = nil end
    aplicarCfg()
  end

  -- A arma modelo (quase perfeita) não existe por até ~10 Divines: aqui entra uma que se acha à venda.
  local modeloArma
  local function ajustarArma(raw, e, k) -- e = parte do dano da arma modelo; k = níveis em habilidades
    local x = raw:gsub("(%d+)%% increased Physical Damage", function(n) return math.floor(n * e) .. "% increased Physical Damage" end, 1)
    x = x:gsub("Adds (%d+) to (%d+)", function(a, b) return ("Adds %d to %d"):format(max(1, math.floor(a * e)), max(2, math.floor(b * e))) end, 1)
    if k and k > 0 then return (x:gsub("%+%d+ to Level of all", "+" .. k .. " to Level of all", 1)) end
    return k and (x:gsub("[^\n]*to Level of all[^\n]*\n?", "", 1)) or x
  end
  -- Habilidade que vem da própria arma (ex.: Reap, da Reaping Staff): só serve uma base que a conceda.
  local donas = gemaNova.grantedEffect.fromItem and X.origem().todas[gemaNova.name] or nil
  local function concede(it) return not donas or (it and donas[it.baseName]) and true or false end
  local function armasRealistas()
    local l = X.itensArma(pedido.arma, L, X.elementoTags(gemaNova.tagString), gemaNova.name) or {}
    for _, it in ipairs(l) do if it.raw:find("%d+%% increased Physical Damage") then
      -- "+N em habilidades corpo a corpo" não ajuda habilidade de projétil
      if not (gemaNova.tagString or ""):find("Melee") then it.raw = it.raw:gsub("[^\n]*to Level of all Melee Skills[^\n]*\n?", "", 1) end
      local n = tonumber(it.raw:match("%+(%d+) to Level of all"))
      if it.slot == "Weapon 1" then modeloArma = { raw = it.raw, niveis = n or 0 } end
      -- Impale vive do golpe físico e do crítico, e a base que eletrifica o Impale é parte da build: a nova arma mantém a mesma base.
      local w = original["Weapon 1"]
      if it.slot == "Weapon 1" and X.IMPALE.da(gemaNova.grantedEffect) and w and armaDoItem(w) == pedido.arma and modeloArma then
        local base = new("Item"):Item(it.raw).baseName
        local i, f = it.raw:find(base, 1, true)
        if i then it.raw = it.raw:sub(1, i - 1) .. w.baseName .. it.raw:sub(f + 1) end
        it.raw = it.raw:gsub("%d+%% increased Attack Speed", "35%% increased Critical Hit Chance")
        modeloArma.raw, modeloArma.base = it.raw, w.baseName
      end
      it.raw = ajustarArma(it.raw, 0.75, n and max(1, n - 1))
    end end
    return l
  end
  -- 1) arma: usa a do personagem; se for outro tipo, procura nos outros conjuntos; senão, uma rara comum
  if armaAtual ~= pedido.arma or not concede(itemNoSlot("Weapon 1")) then
    local achou
    for _, sfx in ipairs({ " Swap", " Set 3" }) do
      if not achou and armaDoItem(itemNoSlot("Weapon 1" .. sfx)) == pedido.arma and concede(itemNoSlot("Weapon 1" .. sfx)) then achou = { itemNoSlot("Weapon 1" .. sfx), itemNoSlot("Weapon 2" .. sfx) } end
    end
    X.limparArmas()
    if achou then
      for i, it in pairs(achou) do build.itemsTab.slots["Weapon " .. i]:SetSelItemId(it.id) trocados["Weapon " .. i] = { item = it, tipo = "seu" } end
    else
      for _, it in ipairs(armasRealistas()) do
        X.equipar({ it }) trocados[it.slot] = { item = itemNoSlot(it.slot), tipo = "raro", nivel = it.nivel }
      end
    end
    build.itemsTab:PopulateSlots() reconstruir()
  end

  if querCI then -- toda a armadura vira de escudo; as peças da pessoa voltam no passo 5 se ainda renderem mais
    for _, it in ipairs(X.itensArmadura(classe, L)) do X.equipar({ it }) trocados[it.slot] = { item = itemNoSlot(it.slot), tipo = "raro", nivel = it.nivel } end
    build.itemsTab:PopulateSlots() reconstruir()
  end

  -- 2) habilidade e suportes
  if not mesmaAsc then -- habilidades que a ascensão antiga concedia saem com ela
    local donos = X.origem().asc
    for i = #grupos, 1, -1 do local g = gemaAtiva(grupos[i]) if grupos[i] ~= grVelho and g and g.gemData and donos[g.gemData.name] == velhaAsc then table.remove(grupos, i) end end
  end
  local grNovo, gemNova = nil, nil
  for _, gr in ipairs(grupos) do local g = gemaAtiva(gr) if g and g.gemData and g.gemData.name == gemaNova.name and (not mesmaGema or gr == grVelho) then grNovo, gemNova = gr, g end end
  local supVelhos = grVelho and suportesDe(grVelho) or {}
  local supJa = grNovo and suportesDe(grNovo) or {}
  local meus = {} for _, gr in ipairs(grupos) do for _, s in ipairs(suportesDe(gr)) do meus[s.name] = s end end
  local nivel = gemNova and gemNova.level or X.nivelGema(gemaNova, L)
  local qual = gemNova and gemNova.quality or 0
  local extras = {}
  for _, gr in ipairs(grupos) do if gr ~= grVelho and gr ~= grNovo then extras[#extras + 1] = gr end end
  -- Precisa de um lacaio com vida para drenar, e o Path of Building conta até enxames: só entra se a pessoa já usa.
  local proibidos = {} for _, n in ipairs({ "Minion Pact I", "Minion Pact II" }) do if not meus[n] then proibidos[n] = true end end
  -- Suporte que só deixa usar a habilidade depois de uma condição (Combo, andar, ficar parado) ou com recarga longa: o número mostra o golpe, não a espera.
  for _, s in pairs(data.gems) do local d = s.grantedEffect and s.grantedEffect.support and s.grantedEffect.description if d and travaUso(d) and not meus[s.name] then proibidos[s.name] = true end end
  -- Suporte que só vale com um estado no alvo e proíbe a habilidade de causar esse estado: sem outra fonte, não funciona.
  for _, s in pairs(data.gems) do local d = s.grantedEffect and s.grantedEffect.support and s.grantedEffect.description
    if d and not meus[s.name] and (semFonte(d) or mesmaGema and d:find("unable to inflict Elemental Ailments", 1, true)) then proibidos[s.name] = true end end
  for _, gr in ipairs(extras) do for _, s in ipairs(suportesDe(gr)) do proibidos[s.name] = true end end
  for _, s in ipairs(supJa) do proibidos[s.name] = nil end -- o que a pessoa já usa nesta habilidade pode ficar
  X.somarSuportes(meus)
  local parteAntes = mesmaGema and grVelho.mainActiveSkill
  -- build de gatilho: o grupo é remontado com a gema de gatilho na frente e a magia dentro, como a pessoa usa
  local gatilho = mesmaGema and gemNova and select(3, gemaAtiva(grVelho)) or nil
  local frente, gemFrente = gatilho and gatilho.gemData or gemaNova, gatilho or gemNova
  local parteJa, parteJaCalcs = gemFrente and copyTable(gemFrente.statSet or {}), gemFrente and copyTable(gemFrente.statSetCalcs or {})
  local temJunto = false
  do local l = {} for _, g in ipairs(gemNova and grNovo.gemList or {}) do local ge = g.gemData and g.gemData.grantedEffect if ge and not ge.support and g ~= gemFrente and g.enabled ~= false then l[#l + 1] = g end end X.junto(l) temJunto = #l > 0 end
  local function montar(sup) X.montarGrupo(frente, gatilho and gatilho.level or nivel, sup, extras, gatilho and gatilho.quality or qual, gemFrente and gemFrente.corruptLevel) X.melhorParte(parteAntes)
    -- parte da habilidade que a pessoa escolheu no Path of Building (ex.: terceiro golpe)
    if mesmaGema then local g = X.grupo().gemList[1] g.statSet, g.statSetCalcs = parteJa, parteJaCalcs if temJunto then X.grupo().mainActiveSkill = parteAntes end reconstruir() end
  end
  montar(supJa)
  log("base", floor(res.antes.dps), floor(dps(calcular(nil))))
  if mesmaGema then res.remontada = r1(100 * (dps(calcular(nil)) / max(1e-6, res.antes.dps) - 1)) end -- remontar o grupo sem trocar nada tem de dar o mesmo dano: o teste confere
  local antesSup, notaJa = supJa, nota(calcular(nil))
  local fixosNome = {}
  local function escolherSuportes()
    local atuais = suportesDe(X.grupo())
    local v0 = #atuais > 0 and nota(calcular(nil)) or -1e9
    -- na mesma habilidade, suporte sem efeito medido fica onde está
    local fixos = {}
    if mesmaGema then
      local gr = X.grupo()
      for i = #gr.gemList, 2, -1 do
        local g = table.remove(gr.gemList, i)
        if g.gemData.grantedEffect.support and (cobre(g.gemData.grantedEffect.description) or math.abs(nota(calcular(nil)) - v0) < 1e-5) then fixos[#fixos + 1] = g.gemData fixosNome[g.gemData.name] = true end
        table.insert(gr.gemList, i, g)
      end
    end
    local veta = {} for k in pairs(proibidos) do veta[k] = true end
    local familia = {} local function partes(g, f) for x in (g.gemFamily or g.name):gmatch("[^,]+") do if f(x:match("^%s*(.-)%s*$")) then return true end end return false end
    for _, f in ipairs(fixos) do partes(f, function(x) familia[x] = true end) end
    for _, s in ipairs(X.SUPORTES) do if partes(s, function(x) return familia[x] end) then veta[s.name] = true end end
    local s = X.suportesGulosos(nSup - #fixos, L, veta)
    for _, f in ipairs(fixos) do s[#s + 1] = f end
    montar(s)
    if nota(calcular(nil)) <= v0 + 0.003 then montar(atuais) return atuais end
    return s
  end
  local sup = supJa
  if not (soItens and mesmaGema) then sup = escolherSuportes() etapa(mesmaGema and "Suportes" or "Habilidade e suportes") end

  -- 3) ascensão
  local ordemAsc, ordemCI = {}, {}
  local function esvaziar() for _, n in ipairs(comum0) do local x = build.spec.nodes[n.id] if x and x.alloc then build.spec:DeallocNode(x) end end build.spec:BuildAllDependsAndPaths() reconstruir() end
  if querCI then esvaziar() assert(X.pegarKeystone(X.CI, ordemCI), "sem caminho até o Chaos Inoculation") end
  local guardaAsc = build.spec:CreateUndoState()
  local vAsc = nota(calcular(nil))
  if ascFica then -- mesma build: a ascensão fica como está
  elseif mesmaAsc then
    for _, id in ipairs(asc0) do local n = build.spec.nodes[id] if n and n.alloc and n.type ~= "AscendClassStart" then build.spec:DeallocNode(n) end end
  else
    local ai = build.spec.tree.ascendNameMap[pedido.asc]
    build.spec:SelectAscendClass(ai.ascendClassId)
  end
  build.spec:BuildAllDependsAndPaths() reconstruir()
  if not ascFica then X.arvoreGulosa(pontosAsc, pedido.asc, ordemAsc) end
  if mesmaAsc and not ascFica and nota(calcular(nil)) <= vAsc + 0.03 then build.spec:RestoreUndoState(guardaAsc) build.spec:BuildAllDependsAndPaths() reconstruir() ordemAsc = {} end
  if (tinhaCI or querCI) and (dps(calcular(nil)) <= 0 or (pedido.asc == "Blood Mage" and X.custaMana(gemaNova))) then -- com 1 de vida a habilidade não sai (custo em vida da Blood Mage)
    if querCI then X.gravar(saida, { semVida1 = "custo" }) return end
    local n = build.spec.nodes[X.CI] if n and n.alloc then build.spec:DeallocNode(n) build.spec:BuildAllDependsAndPaths() end
    X.vida1(false) reconstruir() tinhaCI = false res.saiuCI = true
  end
  if not ascFica then etapa("Ascensão") end

  -- 4) árvore: ajusta a atual; se refazer do zero for bem melhor, refaz
  local ordem = {} res.arvoreModo = "ajuste"
  local function fazArvore()
  if querCI then
    ordem = ordemCI
    X.arvoreGulosa(pontos, nil, ordem) X.acertar()
    res.arvoreModo = "refazer" etapa("Árvore")
    return
  end
  local inicio = build.spec:CreateUndoState()
  local ordemA = {}
  local rodada = 0
  refinar(ordemA, pontos, mesmaGema, nil, partes and function(resta, inicial)
    rodada = rodada + 1
    local nome = partes .. "-r" .. rodada
    local simples = {} for k, v in pairs(cfg) do simples[k] = v end
    local st = build.skillsTab local conjunto = st.skillSets[st.activeSkillSetId] local lista = conjunto.socketGroupList
    conjunto.socketGroupList = st.socketGroupList -- o otimizador monta a lista por fora; sem isto o arquivo sairia com as gemas antigas
    local certo, xml = pcall(function() return build:SaveDB("partes") end)
    conjunto.socketGroupList = lista
    if not certo or not xml then log("não consegui dividir a árvore", xml) return nil end
    entregar(nome .. ".estado", { xml = xml, grupo = build.mainSocketGroup, cfg = simples, nota = nota(calcular(nil)), pontos = pontos, inicial = inicial, vida1 = tinhaCI, tantos = resta })
    return function(tanto)
      for _, t in ipairs(resta) do if t == tanto then local r = esperar(nome .. "-" .. tanto .. ".json") if r then return r.melhora end return nil end end
    end
  end or nil)
  local notaA, estadoA = nota(calcular(nil)), build.spec:CreateUndoState()
  local ordemB, notaB = {}, -1e9
  if not mesmaGema and not precisaGigante() then -- na mesma habilidade a árvore só recebe ajustes
  esvaziar()
  if tinhaCI then X.pegarKeystone(X.CI, ordemB) end
  X.arvoreGulosa(pontos, nil, ordemB)
  X.acertar()
  notaB = nota(calcular(nil))
  end
  log("ajustada", notaA, "do zero", notaB)
  ordem = ordemB
  if notaB < notaA + 0.08 then build.spec:RestoreUndoState(estadoA) build.spec:BuildAllDependsAndPaths() reconstruir() ordem = ordemA res.arvoreModo = "ajuste"
  else res.arvoreModo = "refazer" end
  etapa("Árvore")
  end
  if soItens and pedido.so then -- um caminho sozinho, para comparar com os outros: só gemas ou só árvore
    if pedido.so == "gemas" then sup = escolherSuportes() else fazArvore() end
    local c = resumo(nil) c.suportesAntes, c.suportesDepois = nomes(antesSup), nomes(suportesDe(X.grupo()))
    if pedido.so ~= "gemas" then c.antes, c.depois, c.ordem = comum0, (nos()), ordem end
    c.remontada = res.remontada
    X.gravar(saida, { caminho = c }) return
  end
  if not soItens then fazArvore() end

  -- 5) itens: troca só o que melhora, com únicos dentro do investimento
  local gasto = 0
  local falta0 = X.faltaAtributos(calcular(nil))
  local esp0 = calcular(nil).SpiritUnreserved or 0
  local cands = {}
  do -- a defesa das raras é a que a árvore nova fortalece, não a da classe; testa cada tipo e as misturas
    local _, fam = X.F.lerFamilia()
    local t, defs = {}, {}
    if fam then for _, k in ipairs({ "Armour", "Evasion", "EnergyShield" }) do if fam[k] then t[#t + 1] = k == "EnergyShield" and "Energy Shield" or k end end end
    for i = 1, #t do defs[#defs + 1] = t[i] for j = i + 1, #t do defs[#defs + 1] = t[i] .. "/" .. t[j] end end
    if #defs == 0 then defs[1] = false end
    for n, d in ipairs(defs) do for _, it in ipairs(X.itensArmadura(classe, L, d or nil)) do
      if n == 1 or it.slot == "Helmet" or it.slot == "Body Armour" or it.slot == "Gloves" or it.slot == "Boots" then
        local i = new("Item"):Item(it.raw) if i.base then i:BuildModList() cands[#cands + 1] = { slot = it.slot, item = i, tipo = "raro" } end
      end
    end end
    log("defesas da árvore", table.concat(t, ", "))
  end
  for _, it in ipairs(armasRealistas()) do
    local i = new("Item"):Item(it.raw) if i.base then i:BuildModList() cands[#cands + 1] = { slot = it.slot, item = i, tipo = "raro", nivel = it.nivel } end end
  local tenho = {} for _, s in ipairs(SLOTS) do local i = original[s] if i then tenho[i.title or i.name or ""] = true end end
  if querCI then for _, s in ipairs(SLOTS) do if trocados[s] and original[s] and not s:find("Weapon") then cands[#cands + 1] = { slot = s, item = original[s], tipo = "seu", preco = 0 } end end end
  local w1, w2 = itemNoSlot("Weapon 1"), itemNoSlot("Weapon 2")
  local ESP = { Helmet = { "Helmet" }, ["Body Armour"] = { "Body Armour" }, Gloves = { "Gloves" }, Boots = { "Boots" }, Amulet = { "Amulet" }, Ring = { "Ring 1", "Ring 2" }, Belt = { "Belt" } }
  for _, item in pairs(main.uniqueDB.list) do
    local req = item.requirements and item.requirements.level or 0
    local preco = precos[(item.title or "") .. "|" .. (item.baseName or "")] or precos[item.title or ""]
    local slots = ESP[item.type] or {}
    if w1 and item.type == w1.type then slots = concede(item) and { "Weapon 1" } or {} elseif w2 and item.type == w2.type then slots = { "Weapon 2" } end
    if item.base and req <= L and preco and not tenho[item.title or ""] and not (mesmaGema and daKeystone(item)) then for _, s in ipairs(slots) do cands[#cands + 1] = { slot = s, item = X.unicos.versao(item, medirEm(s)), tipo = "unico", preco = preco, nivel = req } end end
  end
  table.sort(cands, function(a, b) if a.slot ~= b.slot then return a.slot < b.slot end return (a.item.title or a.item.name) < (b.item.title or b.item.name) end)
  res.itensTestados = #cands
  local ocupado, usadosNome, depois = {}, {}, {}
  if soItens and mesmaGema then -- dois planos: custo-benefício (fica na build) e alto investimento
    local unicos = {} for _, x in ipairs(cands) do if x.tipo == "unico" then unicos[#unicos + 1] = x end end
    local function primeiros() -- o que as outras partes mediram: a busca de cada peça e quanto cada troca de custo-benefício rende sozinha
      if not partes then return nil end
      local g, porSlot = {}, {} res.procurar = {}
      for k, espacos in ipairs(pedido.grupos) do
        local r = esperar(partes .. "-s" .. k .. ".json")
        if not r then local t = {} X.procurar({ res = t, L = L, SLOTS = espacos, itemNoSlot = itemNoSlot, faltaRes = faltaRes }) r = { procurar = t.procurar, defesas = t.defesas } end
        for _, p in ipairs(r.procurar or {}) do porSlot[p.slot] = p end
        res.defesas = res.defesas or r.defesas
        if r.ganhos then for _, s in ipairs(espacos) do g[s] = r.ganhos[s] or false end end
      end
      for _, s in ipairs(SLOTS) do res.procurar[#res.procurar + 1] = porSlot[s] end
      return g
    end
    local feito = X.planos({ soApice = pedido.soApice, apiceModo = pedido.apiceModo, soPlano = pedido.soPlano, emPartes = partes and true or nil, espacos = pedido.espacos, primeiros = primeiros, res = res, L = L, SLOTS = SLOTS, itemNoSlot = itemNoSlot, original = original, faltaRes = faltaRes, unicos = unicos, resumo = resumo, fichaItem = fichaItem, ligadas = pedido.ligadas, atributos = atributosDasPecas })
    if pedido.soApice then X.gravar(saida, { apice = feito or false }) return end
    if pedido.soPlano then X.gravar(saida, { plano = feito or false }) return end
    if pedido.espacos then X.gravar(saida, { procurar = res.procurar, defesas = res.defesas, ganhos = feito }) return end
    for s, m in pairs(feito or {}) do
      if m.tipo == "unico" then gasto = gasto + m.preco end
      trocados[s] = { item = m.copia, tipo = m.tipo, preco = m.preco, nivel = m.nivel, dano = m.dano, defesa = m.defesa, ordem = m.ordem }
    end
  end
  for passo = 1, res.planos and 0 or 10 do
    local o0 = calcular(nil) local n0, d0, e0 = nota(o0), dps(o0), ehp(o0)
    local melhor, mv depois = {}
    local res0 = faltaRes(o0)
    for _, c in ipairs(cands) do
      if not ocupado[c.slot] and not usadosNome[c.item.title or c.item.name] then
        local ok, o = pcall(calcular, { repSlotName = c.slot, repItem = c.item })
        if ok and o and X.faltaAtributos(o) <= falta0 + 0.01 and faltaRes(o) <= res0 and ((o.SpiritUnreserved or 0) >= 0 or (o.SpiritUnreserved or 0) >= esp0) then
          local v = nota(o) - n0
          local atual = itemNoSlot(c.slot)
          if not (mesmaGema and dps(o) < 0.99 * d0) and v > ((mesmaGema and atual and atual.rarity == "UNIQUE") and 0.1 or 0.03) then -- único do jogador pode ter efeito que o número não mostra
            local m = { c = c, v = v, dano = r1(100 * (dps(o) / max(d0, 1) - 1)), defesa = r1(100 * (ehp(o) / max(e0, 1) - 1)) }
            if c.tipo == "raro" or c.preco <= porItem then
              local s = v * (c.tipo == "raro" and 1 or 1 - 0.3 * c.preco / max(porItem, 0.01))
              if not mv or s > mv then mv, melhor = s, m end
            else depois[#depois + 1] = m end
          end
        end
      end
    end
    if not melhor then break end
    local c = melhor.c
    local copia = new("Item"):Item(c.item:BuildRaw()) copia:BuildModList()
    build.itemsTab:AddItem(copia, true) build.itemsTab.slots[c.slot]:SetSelItemId(copia.id) build.itemsTab:PopulateSlots() reconstruir()
    ocupado[c.slot] = true usadosNome[c.item.title or c.item.name] = true
    if c.tipo == "unico" then gasto = gasto + c.preco end
    if c.tipo == "seu" then trocados[c.slot] = nil else trocados[c.slot] = { item = copia, tipo = c.tipo, preco = c.preco, nivel = c.nivel, dano = melhor.dano, defesa = melhor.defesa, ordem = passo } end
    log("item", c.slot, c.item.title or c.item.name, c.preco, melhor.dano, melhor.defesa)
  end
  table.sort(depois, function(a, b) return a.v > b.v end)
  res.depois = {}
  local visto = {}
  for _, m in ipairs(depois) do
    local n = m.c.item.title or m.c.item.name
    if not visto[n] and #res.depois < 6 then visto[n] = true local f = fichaItem(m.c.item, m.c.slot) f.slot = m.c.slot f.preco = m.c.preco f.dano = m.dano f.defesa = m.defesa res.depois[#res.depois + 1] = f end
  end

  do -- os nós "Atributo" cobrem de novo o que os itens e as gemas pedem
    local o1 = calcular(nil) local guarda, v0, f1, d1, e1 = build.spec:CreateUndoState(), nota(o1), X.faltaAtributos(o1), dps(o1), ehp(o1)
    X.acertar()
    local o2 = calcular(nil)
    -- o que já faltava antes das trocas não é culpa delas: não se paga com dano e defesa para cobrir
    local aToa = soItens and f1 <= falta0 + 0.01 and dps(o2) <= d1 and ehp(o2) <= e1
    if aToa or nota(o2) < v0 then build.spec:RestoreUndoState(guarda) build.spec:BuildAllDependsAndPaths() reconstruir() end
  end
  etapa("Itens")
  X.joias({ res = res, original = original, trocados = trocados, precos = precos, porItem = porItem, L = L, mesmaGema = mesmaGema, faltaRes = faltaRes, fichaItem = fichaItem, daKeystone = daKeystone })
  if #res.joias > 0 then etapa("Joias") end
  res.soItens = resumo(nil)
  -- 6) suportes de novo, agora com árvore e itens novos, e linhagem que cabe no que sobrou
  local dAntesSup = dps(calcular(nil))
  sup = escolherSuportes()
  do
    local gr = X.grupo() local base = nota(calcular(nil)) local ativa = gr.displaySkillList and gr.displaySkillList[1] local best
    if ativa then for i = 2, #gr.gemList do
      local antigo = gr.gemList[i]
      if antigo.gemData.grantedEffect.support and not fixosNome[antigo.nameSpec] then for _, l in ipairs(X.LINHAGEM) do
        local p = precos[l.name]
        if p and p <= porItem and not proibidos[l.name] and not meus[l.name] and calcLib.canGrantedEffectSupportActiveSkill(l.grantedEffect, ativa) then
          gr.gemList[i] = X.instancia(l, 1, 0) local o = calcular(nil) local v = nota(o) - base
          if v > 0.03 and (not best or v > best.v) then best = { v = v, i = i, g = l, p = p, sai = antigo.nameSpec, dano = r1(100 * (dps(o) / max(dps(calcular(nil)), 1) - 1)), d = dps(o) } end
        end
      end end
      gr.gemList[i] = antigo
    end end
    if best then
      local d0 = dps(calcular(nil))
      gr.gemList[best.i] = X.instancia(best.g, 1, 0) reconstruir() gasto = gasto + best.p
      res.linhagem = { gema = best.g.name, sai = best.sai, preco = best.p, dano = r1(100 * (best.d / max(d0, 1) - 1)) }
    end
  end
  if soItens or dps(calcular(nil)) > 1.005 * dAntesSup then etapa("Suportes") end
  if soItens then fazArvore() end
  res.depoisDeTudo = resumo(nil)
  if X.alcance then local ok, a = pcall(X.alcance, precos) if ok then res.alcance = a else log("erro joias de alcance", a) end end
  do local ok, l = pcall(X.ligacoes) if ok then res.ligacoes = l else log("erro ligações", l) end end
  res.nota, res.usaVida1 = nota(calcular(nil)), (tinhaCI or querCI) and true or false
  -- Arma de ataque: mede, para cada "+N em habilidades", o menor dano por segundo da arma que já supera a de hoje em 5%.
  do
    local hoje, t = original["Weapon 1"], trocados["Weapon 1"]
    if modeloArma and hoje and not res.planos then
      local d0 = dps(calcular({ repSlotName = "Weapon 1", repItem = hoje }))
      local fisica = modeloArma.raw:find("Adds %d+ to %d+ Physical Damage") ~= nil
      local function danoArma(i) local wd = i.weaponData and i.weaponData[1] or {} return fisica and wd.PhysicalDPS or wd.TotalDPS or 0 end
      local molde = new("Item"):Item(modeloArma.raw)
      if molde.base then
        local l = {}
        for k = (d0 > 0 and molde.type == hoje.type) and modeloArma.niveis or -1, 0, -1 do
          for e = 0, modeloArma.base and 1.4 or 0.9, 0.02 do -- na base da própria build vale procurar até a rara muito boa; nas outras, acima de 90% da arma modelo quase nada aparece à venda
            local i = new("Item"):Item(ajustarArma(modeloArma.raw, e, k)) i:BuildModList()
            local ok, o = pcall(calcular, { repSlotName = "Weapon 1", repItem = i })
            if not ok then break end
            if dps(o) >= 1.05 * d0 then
              if l[#l] and l[#l].dps == math.ceil(danoArma(i)) then l[#l].niveis = k else l[#l + 1] = { niveis = k, dps = math.ceil(danoArma(i)) } end
              break
            end
          end
        end
        res.armaBusca = { base = modeloArma.base, critico = modeloArma.base and floor(0.97 * ((molde.weaponData and molde.weaponData[1] or {}).CritChance or 0)) or nil, fisica = fisica, hoje = math.floor(danoArma(hoje)), linha = modeloArma.raw:match("[^\n]*to Level of all[^\n]*"), lista = l,
          sugerida = t and t.tipo == "raro" and { niveis = tonumber(t.item:BuildRaw():match("%+(%d+) to Level of all")) or 0, dps = math.floor(0.93 * danoArma(t.item)) } or nil }
      end
    end
  end
  -- 7) opções de cada espaço por preço: com a build pronta, quanto cada item renderia no lugar do que a pessoa usa hoje
  res.opcoes = {}
  for _, s in ipairs(SLOTS) do if not trocados[s] and not res.planos then -- só onde nada foi trocado; nos outros a sugestão já é a melhor
    local oAgora = calcular(nil)
    local oBase = oAgora
    local nB, dB, eB = nota(oBase), dps(oBase), ehp(oBase)
    local resMax, faltaMax, espMin = max(faltaRes(oBase), faltaRes(oAgora)), max(X.faltaAtributos(oBase), X.faltaAtributos(oAgora)) + 0.01, min(0, oAgora.SpiritUnreserved or 0)
    local l = {}
    for _, c in ipairs(cands) do if c.slot == s then
      local ok, o = pcall(calcular, { repSlotName = s, repItem = c.item })
      if ok and o and X.faltaAtributos(o) <= faltaMax and faltaRes(o) <= resMax and (o.SpiritUnreserved or 0) >= espMin then
        local v = nota(o) - nB
        if v > 0.03 then l[#l + 1] = { c = c, v = v, preco = c.preco or 0, dano = r1(100 * (dps(o) / max(dB, 1) - 1)), defesa = r1(100 * (ehp(o) / max(eB, 1) - 1)) } end
      end
    end end
    table.sort(l, function(a, b) if a.preco ~= b.preco then return a.preco < b.preco end return a.v > b.v end)
    local t, topo = {}, 0 -- só fica o que rende mais que tudo o que é mais barato
    for _, m in ipairs(l) do
      if m.c.tipo == "raro" or m.v > topo + 0.01 then
        if m.c.tipo ~= "raro" then topo = m.v end
        t[#t + 1] = { item = fichaItem(m.c.item, s), tipo = m.c.tipo, preco = m.c.preco, nivel = m.c.nivel, dano = m.dano, defesa = m.defesa, valor = r1(100 * m.v) }
      end
    end
    if #t > 0 then res.opcoes[#res.opcoes + 1] = { slot = s, lista = t } end
  end end

  -- resultado: o que sai, o que entra, o que fica
  local comum1, asc1 = nos()
  res.arvore = { antes = comum0, depois = comum1, ordem = ordem, pontos = pontos }
  res.ascensao = { antes = asc0, depois = asc1, ordem = ordemAsc, de = velhaAsc, para = pedido.asc }
  res.habilidade = { de = gVelha and gVelha.gemData and gVelha.gemData.name, para = gemaNova.name, tags = gemaNova.tagString, nivel = nivel, jaTem = grNovo and true or false,
    suportesAntes = nomes(supVelhos), suportesDepois = nomes(suportesDe(X.grupo())), meus = (function() local t = {} for n in pairs(meus) do t[#t + 1] = n end return t end)() }
  local n = { Str = 0, Dex = 0, Int = 0 }
  for _, nd in pairs(build.spec.allocNodes) do if nd.isAttribute then local t = table.concat(nd.sd or {}, " ") for nome, k in pairs({ Strength = "Str", Dexterity = "Dex", Intelligence = "Int" }) do if t:find(nome) and not t:find("any Attribute") then n[k] = n[k] + 1 end end end end
  res.atributos = n
  res.itens = {}
  for _, s in ipairs(SLOTS) do
    local t = trocados[s]
    if t or original[s] then
      local f = { slot = s, antes = fichaItem(original[s]), acao = t and "trocar" or "manter" }
      if t then f.depois = fichaItem(t.item, t.tipo == "unico" and s) f.tipo = t.tipo f.preco = t.preco f.nivel = t.nivel f.dano = t.dano f.defesa = t.defesa f.ordem = t.ordem end
      res.itens[#res.itens + 1] = f
    end
  end
  res.gasto = gasto
  res.classe, res.arma, res.armaAtual = classe, pedido.arma, armaAtual
  -- 8) arma secundária: por último, porque desmonta a build para medir
  if pedido.sec then
    local ok, e = pcall(M.secundaria, pedido, res, { L = L, precos = precos, nSup = nSup, ajustar = ajustarArma, fichaItem = fichaItem, original = original, trocados = trocados })
    if not ok then log("erro arma secundária", e) end
  end
  X.gravar(saida, res)
end

-- Peça copiada do jogo ou do mercado: quanto ela muda na build como está hoje, em cada espaço onde cabe.
local function prepararPeca(arq, pedido)
  abrir(arq)
  usarPrincipal(pedido.principal)
  local cfg = build.configTab.input cfg.conditionMoving = nil cfg.conditionBeenHitRecently = true -- a mesma régua da análise
  build.configTab:BuildModList() reconstruir()
  M.desligadas(build.skillsTab.socketGroupList[build.mainSocketGroup]) -- a mesma regra em toda conta: o que o jogo desliga não soma
  return calcular(nil)
end
-- Mede uma peça nos espaços onde ela cabe. soSlot = só naquele espaço ("Joia" = qualquer encaixe da árvore).
local function medirPeca(texto, o0, soSlot)
  local ok, it = pcall(function() return new("Item"):Item(texto) end)
  if not ok or not it or not it.base then return { erro = "item" } end
  it:BuildModList()
  local L = build.characterLevel
  local ignora = {} for _, t in ipairs({ "implicitModLines", "enchantModLines", "runeModLines", "explicitModLines" }) do for _, m in ipairs(it[t] or {}) do if m.extra and ignorada(m.line) then ignora[#ignora + 1] = m.line end end end
  local function ficha(i) return i and { nome = i.title or i.name, base = i.baseName, raridade = i.rarity, tipo = i.type, linhas = X.linhasDoItem(i) } or nil end
  local res = { item = ficha(it), nivel = it.requirements and it.requirements.level or 0, meuNivel = L, ignora = ignora, hoje = resumo(o0), espacos = {} }
  local slots = {} for _, s in ipairs(SLOTS) do slots[#slots + 1] = s end
  for id, n in pairs(build.spec.allocNodes) do if n.type == "Socket" then slots[#slots + 1] = "Jewel " .. id end end
  for _, s in ipairs(slots) do
    local certo, cabe = pcall(function() return build.itemsTab.slots[s] and build.itemsTab:IsItemValidForSlot(it, s) end)
    local atual = itemNoSlot(s)
    if soSlot and s ~= soSlot and not (soSlot == "Joia" and s:find("^Jewel")) then cabe = false end
    if certo and cabe and not (s == "Weapon 2" and not atual) then
      local certo2, o = pcall(calcular, { repSlotName = s, repItem = it })
      -- peça nova costuma vir sem runa nem qualidade: mede também com as da peça de hoje, para a comparação ser justa
      local igualada
      if certo2 and o and atual and atual.type == it.type and (it.base.weapon or it.base.armour) and not it.corrupted then
        local runas, q = #(it.runeModLines or {}) == 0 and #(atual.runeModLines or {}) > 0, (atual.quality or 0) > (it.quality or 0)
        if runas or q then local certo3, falha = pcall(function()
          local c = new("Item"):Item(texto)
          if q then c.quality = atual.quality end
          if runas then c.runeModLines = {} for k, m in ipairs(atual.runeModLines) do c.runeModLines[k] = m end end -- só a lista: as linhas apontam umas para as outras e não se copiam por dentro
          c:BuildModList()
          local oi = calcular({ repSlotName = s, repItem = c })
          igualada = { dano = r1(100 * (dps(oi) / max(dps(o0), 1) - 1)), defesa = r1(100 * (ehp(oi) / max(ehp(o0), 1) - 1)), runas = runas or nil, qualidade = q and atual.quality or nil }
        end) if not certo3 then io.stderr:write("peca, comparacao com runas: " .. tostring(falha) .. "\n") end end
      end
      if certo2 and o then res.espacos[#res.espacos + 1] = { slot = s, igualada = igualada, antes = ficha(atual), outroTipo = s:find("Weapon") and atual and atual.type ~= it.type or nil, dano = r1(100 * (dps(o) / max(dps(o0), 1) - 1)), defesa = r1(100 * (ehp(o) / max(ehp(o0), 1) - 1)), depois = resumo(o), faltaRes = faltaRes(o) - faltaRes(o0) } end
    end
  end
  if #res.espacos == 0 then res.erro = "espaco" end
  return res
end
function M.peca(arq, pedido, saida)
  pedido = X.ler(pedido)
  X.gravar(saida, medirPeca(pedido.texto, prepararPeca(arq, pedido)))
end
-- Quanto cada atributo que pode sair nesta base vale nesta build, por ponto: vai como peso na busca do mercado, para ele trazer
-- primeiro as peças que mais rendem. Mede na peça em branco da base pedida, então o que a build não usa (mana com Blood Magic,
-- defesa que a árvore não aproveita) sai com peso zero. pedido = { slot, base }
function M.pesos(arq, pedido, saida)
  pedido = X.ler(pedido)
  prepararPeca(arq, pedido)
  local s, F = pedido.slot, X.F
  local hoje = itemNoSlot(s)
  local nome = type(pedido.base) == "string" and pedido.base ~= "" and pedido.base or hoje and hoje.baseName
  local ok, it = pcall(function() return new("Item"):Item("Rarity: RARE\nGrilo Peso\n" .. tostring(nome)) end)
  if not ok or not it or not it.base or not build.itemsTab.slots[s] or not build.itemsTab:IsItemValidForSlot(it, s) then X.gravar(saida, { pesos = {} }) return end
  it:BuildModList()
  F.lerFamilia()
  local lista = F.atributos(it, build.characterLevel)
  local montar = F.emBranco(it, {})
  local branco = montar({}) if not branco then X.gravar(saida, { pesos = {} }) return end
  local ob = calcular({ repSlotName = s, repItem = branco })
  local d0, e0 = math.max(dps(ob), 1), math.max(ehp(ob), 1)
  local function valor(o) return math.log(math.max(dps(o), 1) / d0) + 0.3 * math.log(math.max(ehp(o), 1) / e0) end
  local pesos = {}
  for _, g in ipairs(lista) do
    local x = g.l[#g.l]
    local v = F.valorDe(x.linha)
    if v and v > 0 then
      local i = montar({ x.linha })
      local certo, o = pcall(calcular, { repSlotName = s, repItem = i })
      if certo and o then pesos[#pesos + 1] = { id = x.id, linha = x.linha, w = valor(o) / v } end
    end
  end
  table.sort(pesos, function(a, b) if a.w ~= b.w then return a.w > b.w end return a.id < b.id end)
  X.gravar(saida, { base = it.baseName, pesos = pesos })
end
-- Vários anúncios de uma vez, copiados da página do mercado. O texto da página não diz o que é runa: as primeiras linhas,
-- quando iguais ao efeito de uma runa (ou de várias iguais somadas), contam como runa, para não somar as da peça de hoje por cima.
function M.anuncios(arq, pedido, saida)
  pedido = X.ler(pedido)
  if pedido.ofertas then -- ofertas reais (grilo-ofertas.lua): candidatos ou simular
    prepararPeca(arq, pedido)
    local O = assert(loadfile("grilo-ofertas.lua"))(X, { SLOTS = SLOTS, itemNoSlot = itemNoSlot, ignorada = ignorada, resumo = resumo, daKeystone = daKeystone, faltaRes = faltaRes })
    X.gravar(saida, O[pedido.ofertas == "simular" and "simular" or (pedido.ofertas == "melhoria" or pedido.ofertas == "equipar") and pedido.ofertas or "candidatos"](pedido)) return
  end
  local runa = {}
  for _, r in pairs(data.itemMods.Runes) do for _, e in pairs(r) do if type(e) == "table" then for _, l in ipairs(e) do if type(l) == "string" then
    for n = 1, 4 do runa[(l:gsub("%d+%.?%d*", function(v) return tostring(tonumber(v) * n) end))] = true end
  end end end end end
  local o0, out = prepararPeca(arq, pedido), {}
  for i, a in ipairs(pedido.itens) do
    local t, topo = {}, true
    for _, l in ipairs(a.linhas) do topo = topo and not a.marcado and runa[l] ~= nil t[#t + 1] = topo and l .. " (rune)" or l end
    local ok, r = pcall(medirPeca, a.topo .. "\n--------\n" .. table.concat(t, "\n") .. (a.corrompido and "\n--------\nCorrupted" or ""), o0, pedido.slot)
    if not ok then io.stderr:write("anuncio " .. i .. ": " .. tostring(r) .. "\n") end
    out[i] = ok and r or { erro = "item" }
  end
  X.gravar(saida, { itens = out })
end

-- Arma secundária (conjunto II): mede as habilidades da outra arma na árvore e com as armaduras desta build.
-- A arma e a habilidade do conjunto I não mudam. pedido.sec = { arma = id ou "auto", uso = "mapas"|"chefe", candidatas = { { arma, gema, id, dps, tags } } }
function M.secundaria(pedido, res, c)
  local sec, r = pedido.sec, { uso = pedido.sec.uso, arma = pedido.sec.arma, ocupada = {}, testadas = {} }
  for _, s in ipairs({ "Weapon 1 Swap", "Weapon 2 Swap" }) do local it = itemNoSlot(s) if it then local f = c.fichaItem(it) f.slot = s r.ocupada[#r.ocupada + 1] = f end end
  local principal = dps(calcular(nil))
  local extras = {} for _, gr in ipairs(build.skillsTab.socketGroupList) do if gr ~= X.grupo() then extras[#extras + 1] = gr end end
  local veta = { ["Minion Pact I"] = true, ["Minion Pact II"] = true }
  for _, s in pairs(data.gems) do local d = s.grantedEffect and s.grantedEffect.support and s.grantedEffect.description if d and (travaUso(d) or semFonte(d)) then veta[s.name] = true end end
  X.junto(nil)
  local function armar(e)
    X.limparArmas()
    local dele
    for _, s in ipairs({ "Weapon 1 Swap", "Weapon 1" }) do local it = s == "Weapon 1" and c.original[s] or itemNoSlot(s) if not dele and armaDoItem(it) == e.arma then dele = { it, s == "Weapon 1" and c.original["Weapon 2"] or itemNoSlot("Weapon 2 Swap"), s } end end
    if dele and dele[3] ~= "Weapon 1" then
      for i = 1, 2 do if dele[i] then build.itemsTab.slots["Weapon " .. i]:SetSelItemId(dele[i].id) end end
      e.sua = true
    else
      local l = X.itensArma(e.arma, c.L, X.elementoTags(e.tags), e.gema) or {}
      for _, it in ipairs(l) do if it.raw:find("%d+%% increased Physical Damage") then local n = tonumber(it.raw:match("%+(%d+) to Level of all")) it.raw = c.ajustar(it.raw, 0.75, n and max(1, n - 1)) end end
      X.equipar(l)
    end
    build.itemsTab:PopulateSlots()
  end
  local function por(e, sup) local g = data.gems[e.id] X.montarGrupo(g, X.nivelGema(g, c.L), sup or {}, extras, 0) X.melhorParte() end
  local l = {}
  for _, e in ipairs(sec.candidatas or {}) do if data.gems[e.id] and X.nivelGema(data.gems[e.id], c.L) >= 1 then l[#l + 1] = e end end
  for _, e in ipairs(l) do local ok = pcall(function() armar(e) por(e) e.rapido = dps(calcular(nil)) end) if not ok then e.rapido = 0 end end
  table.sort(l, function(a, b) if a.rapido ~= b.rapido then return a.rapido > b.rapido end return a.id < b.id end)
  for i = 1, min(3, #l) do
    local e = l[i]
    local ok, erro = pcall(function()
      armar(e) por(e)
      local s = X.suportesGulosos(min(5, c.nSup), c.L, veta)
      local o = calcular(nil)
      local itens = {} for _, sl in ipairs({ "Weapon 1", "Weapon 2" }) do local it = itemNoSlot(sl) if it then itens[#itens + 1] = c.fichaItem(it) end end
      r.testadas[#r.testadas + 1] = { gema = e.gema, arma = e.arma, tags = e.tags, sua = e.sua or false, suportes = nomes(s), dps = dps(o), ehp = ehp(o), falta = X.faltaAtributos(o), itens = itens }
    end)
    if not ok then log("erro secundária", e.gema, erro) end
  end
  table.sort(r.testadas, function(a, b) return a.dps > b.dps end)
  r.principal = principal
  res.secundaria = r
end
return M
