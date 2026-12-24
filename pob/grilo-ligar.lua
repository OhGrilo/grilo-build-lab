-- Grilo Build Lab: liga os pontos da árvore entre si e com a habilidade, a arma e os suportes.
-- Um ponto pode CRIAR um estado (Shock, Rage, cargas...) ou um recurso (mana, evasão...) e outro pode USAR. Sozinhos valem pouco; juntos, muito.
-- O Path of Building só conta "contra inimigo com X" se X estiver ligado na configuração. Aqui X liga sozinho quando a própria build o cria, e só então.
-- Estado firme: dura quase toda a luta. Rajada: só em parte da luta contra chefe (congelado, preso...), então pesa um quarto na nota e não entra no DPS mostrado.
local G = ... -- { log, grupo(), dps(o) }
local M, log = {}, G.log
local max, min, floor = math.max, math.min, math.floor

-- cfg: opções do Path of Building que o estado liga. no: texto de ponto que cria. sup: suportes que criam. hab: texto da habilidade que cria.
-- saida: lê no resultado do cálculo se o golpe mantém o estado. usa: texto de quem aproveita. outra: precisa de uma segunda habilidade (dita no guia).
local function chance(campo, dur)
  return function(o)
    local x = o.MainHand and o.MainHand[campo .. "OnHit"] and o.MainHand or o
    local crit = min(100, x.CritChance or o.CritChance or 0) / 100
    local c = max(0, x[campo .. "OnHit"] or 0) * (1 - crit) + max(0, x[campo .. "OnCrit"] or 0) * crit
    return 1 - (1 - min(1, c / 100)) ^ max(1, (x.HitSpeed or x.Speed or o.Speed or 1) * dur) >= 0.7
  end
end
local function parte(tipo, minimo)
  return function(o)
    local x = o.MainHand and o.MainHand.PhysicalHitAverage and o.MainHand or o
    local t = 0 for _, k in ipairs({ "Physical", "Fire", "Cold", "Lightning", "Chaos" }) do t = t + (x[k .. "HitAverage"] or 0) end
    return t > 0 and (x[tipo .. "HitAverage"] or 0) / t >= minimo
  end
end
local ESTADOS = {
  { id = "choque", nome = "Shock", cfg = { conditionEnemyShocked = true, conditionShockedEnemyRecently = true }, saida = chance("ShockChance", 4),
    usa = { "Shocked Enem", "Magnitude of Shock", "Shocked an Enemy", "you've Shocked", "Elemental Ailment on Enemy", "affected by Elemental Ailments", "affected by Ailments", "Shocks at the same time" }, porque = "o alvo com Shock recebe mais dano de tudo" },
  { id = "queima", nome = "Ignite", cfg = { conditionEnemyIgnited = true, conditionIgnitedEnemyRecently = true, conditionEnemyBurning = true }, saida = chance("IgniteChance", 4),
    usa = { "Ignited Enem", "Burning Enem", "you've Ignited", "Ignited by you", "Elemental Ailment on Enemy", "affected by Elemental Ailments", "affected by Ailments" }, porque = "a build mantém o alvo queimando" },
  { id = "frio", nome = "Chill", cfg = { conditionEnemyChilled = true, conditionChilledEnemyRecently = true }, saida = parte("Cold", 0.2),
    usa = { "Chilled Enem", "you've Chilled", "Elemental Ailment on Enemy", "affected by Elemental Ailments", "affected by Ailments" }, porque = "o dano de frio deixa o alvo lento" },
  { id = "sangra", nome = "Bleeding", cfg = { conditionEnemyBleeding = true }, saida = chance("BleedChance", 5), usa = { "Bleeding Enem", "affected by Ailments" }, porque = "o alvo fica sangrando" },
  { id = "veneno", nome = "Poison", cfg = { conditionEnemyPoisoned = true }, saida = chance("PoisonChance", 2), usa = { "Poisoned [Ee]nem", "affected by Ailments" }, porque = "o alvo fica envenenado" },
  { id = "quebra", nome = "Armour Break", cfg = { conditionEnemyArmourBroken = true }, sup = { "Armour Break II", "Armour Break III", "Uul-Netol's Embrace" }, hab = { "Breaks? Armour", "[Bb]reaking .-[Aa]rmour" },
    usa = { "Broken Armour" }, porque = "a armadura do alvo fica quebrada" },
  { id = "cega", nome = "Blind", cfg = { conditionEnemyBlinded = true }, hab = { "[Bb]lind" }, usa = { "Blinded Enem", "Blind Effect", "Blinded enemy" }, porque = "o alvo fica cego e erra mais" },
  { id = "atordoado", nome = "Daze", cfg = { conditionEnemyDazed = true }, sup = { "Daze", "Concussive Spells" }, hab = { "Daz" }, usa = { "Dazed Enem", "Magnitude of Daze" }, porque = "o alvo fica em Daze" },
  { id = "maim", nome = "Maim", cfg = { conditionEnemyMaimed = true }, sup = { "Maim" }, hab = { "Maim" }, usa = { "Maimed Enem" }, porque = "o alvo fica lento por Maim" },
  { id = "hinder", nome = "Hinder", cfg = { conditionEnemyHindered = true }, hab = { "Hinder" }, usa = { "Hindered Enem" }, porque = "o alvo fica lento por Hinder" },
  { id = "wither", nome = "Wither", cfg = { multiplierWitheredStackCount = 5 }, sup = { "Withering Touch" }, hab = { "Wither" }, usa = { "Wither" }, porque = "cada Wither aumenta o dano de caos" },
  { id = "wither1", nome = "Wither (1 acúmulo)", cfg = { multiplierWitheredStackCount = 1 }, no = { "are Withered for" }, usa = { "Wither" }, porque = "quem chega perto já fica com Wither" },
  { id = "expFogo", nome = "Exposure de fogo", cfg = { conditionEnemyFireExposure = true }, sup = { "Fire Exposure" }, no = { "in your Presence have Exposure" }, usa = { "Exposure" }, porque = "a resistência do alvo cai" },
  { id = "expFrio", nome = "Exposure de frio", cfg = { conditionEnemyColdExposure = true }, sup = { "Cold Exposure" }, no = { "in your Presence have Exposure" }, usa = { "Exposure" }, porque = "a resistência do alvo cai" },
  { id = "expRaio", nome = "Exposure de raio", cfg = { conditionEnemyLightningExposure = true }, sup = { "Lightning Exposure" }, no = { "in your Presence have Exposure" }, usa = { "Exposure" }, porque = "a resistência do alvo cai" },
  { id = "rage", nome = "Rage", cfg = { multiplierRage = 20 }, corpo = true, sup = { "Rage I", "Rage II", "Rage III" }, hab = { "[Gg]enerates? Rage", "[Gg]rants? Rage", "[Gg]ain Rage" },
    usa = { "Rage also grants", "aximum Rage", "Rage loss", "loss of Rage" }, porque = "cada golpe junta Rage, e Rage aumenta o dano de ataque" },
  { id = "poder", nome = "Power Charges", carga = "Power", cfg = { usePowerCharges = true, conditionGainedPowerChargeRecently = true }, hab = { "[Gg]ener.-Power Charge", "[Gg]rant.-Power Charge", "[Gg]ain.-Power Charge" },
    usa = { "Power Charge" }, porque = "ganha e gasta cargas de poder" },
  { id = "frenesi", nome = "Frenzy Charges", carga = "Frenzy", cfg = { useFrenzyCharges = true, conditionGainedFrenzyChargeRecently = true }, hab = { "[Gg]ener.-Frenzy Charge", "[Gg]rant.-Frenzy Charge", "[Gg]ain.-Frenzy Charge" },
    usa = { "Frenzy Charge" }, porque = "ganha e gasta cargas de frenesi" },
  { id = "resist", nome = "Endurance Charges", carga = "Endurance", cfg = { useEnduranceCharges = true }, sup = { "Enduring Impact I", "Enduring Impact II" }, hab = { "[Gg]ener.-Endurance Charge", "[Gg]rant.-Endurance Charge", "[Gg]ain.-Endurance Charge" },
    usa = { "Endurance Charge" }, porque = "ganha e gasta cargas de resistência" },
  { id = "critico", nome = "Crítico constante", cfg = { conditionCritRecently = true }, ligaEu = { "CritInPast8Sec" }, saida = function(o)
      local x = o.MainHand and o.MainHand.CritChance and o.MainHand or o
      return 1 - (1 - min(100, x.CritChance or 0) / 100) ^ max(1, (x.Speed or 1) * 4) >= 0.8
    end, usa = { "dealt a Critical Hit" }, porque = "a build dá crítico o tempo todo" },
  { id = "rouba", nome = "Leech", cfg = { conditionLeechingLife = true, conditionLeeching = true }, saida = function(o) return (o.LifeLeechGainRate or o.LifeLeechRate or 0) > 0 end, usa = { "while Leeching" }, porque = "a build rouba vida batendo" },
  { id = "marca", nome = "Mark", ligaInimigo = { "Marked" }, gemaTag = "Mark", outra = "uma marca (Mark)", serve = function(c) return c.ataque end, usa = { "Enem%a+ you Mark", "Marked" }, porque = "o chefe fica marcado" },
  { id = "maldicao", nome = "Curse", cfg = { conditionEnemyCursed = true }, gemaTag = "Curse", outra = "uma maldição (Curse)", serve = function(c) return c.magia end, usa = { "Cursed [Ee]nem" }, porque = "o alvo fica amaldiçoado" },
  { id = "alterna", nome = "Corpo a corpo + arremesso", cfg = {}, ligaEu = { "HitProjectileRecently", "HitMeleeRecently" }, outra = "um golpe de lança do outro tipo (corpo a corpo ou arremesso) antes do principal", serve = function(c) return c.lanca end,
    usa = { "Projectile Attack Hit in the past", "Melee Hit in the past" }, porque = "a lança alterna golpe e arremesso" },
  { id = "infusao", nome = "Elemental Infusion", cfg = { conditionInfusionConsumedRecently = true }, outra = "uma magia de outro elemento, para criar a Infusion", serve = function(c) return c.desc:find("Infus") ~= nil and c.magia end, usa = { "consumed an Elemental Infusion" }, porque = "a magia gasta Infusions" },
  { id = "arcano", nome = "Arcane Surge", cfg = { buffArcaneSurge = true }, usa = { "have Arcane Surge", "Arcane Surge on you" }, porque = "Arcane Surge acelera as magias e a mana" },
  { id = "onslaught", nome = "Onslaught", cfg = { buffOnslaught = true }, usa = { "have Onslaught" }, porque = "Onslaught acelera ataque, magia e movimento" },
  { id = "totem", nome = "Totem ativo", cfg = { conditionHaveTotem = true, conditionSummonedTotemRecently = true }, tag = "Totem", gemaTag = "Totem", usa = { "have a Totem", "summoned a Totem", "per Summoned Totem" }, porque = "sempre há um totem de pé" },
  -- rajadas
  { id = "congela", nome = "Freeze", rajada = true, cfg = { conditionEnemyFrozen = true }, saida = parte("Cold", 0.4), sup = { "Freeze" }, hab = { "Freez" }, usa = { "Frozen", "Immobilised" }, porque = "congela o alvo por instantes" },
  { id = "eletrocuta", nome = "Electrocute", rajada = true, cfg = { conditionEnemyElectrocuted = true }, sup = { "Electrocute", "Eonyr's Thunder", "Neural Overload" }, hab = { "Electrocut" }, usa = { "Electrocute", "Immobilised" }, porque = "eletrocuta o alvo por instantes" },
  { id = "prende", nome = "Pin", rajada = true, cfg = { conditionEnemyPinned = true, conditionPinnedEnemyRecently = true }, no = { "Projectile Damage builds Pin", "Spell Critical Hits build Pin" }, noSe = function(c, n) local s = table.concat(n.sd or {}, " ") if s:find("Spell Critical") then return c.magia end return c.tags:find("Projectile") ~= nil end, sup = { "Pin I", "Pin II", "Pin III", "Pin" }, hab = { "%f[%a]Pin" }, usa = { "Pinned", "Immobilised" }, porque = "prende o alvo no lugar" },
  { id = "derruba", nome = "Heavy Stun", rajada = true, cfg = { conditionEnemyHeavyStunned = true, conditionEnemyStunned = true, conditionStunnedEnemyRecently = true }, serve = function(c) return c.pesado end, usa = { "Heavy Stunned", "Stunned Enem", "Stunned an Enemy", "Immobilised" }, porque = "derruba o alvo de tempos em tempos" },
  { id = "grito", nome = "Warcry", rajada = true, cfg = { conditionEmpowered = true, conditionUsedWarcryRecently = true, multiplierWarcryUsedRecently = 1 }, gemaTag = "Warcry", outra = "um grito de guerra (Warcry)", serve = function(c) return c.ataque and c.corpo and not c.forma end, usa = { "Empowered Attacks", "Warcried", "Warcry you've used" }, porque = "o grito fortalece os próximos golpes" },
}
-- Recursos: alguém junta (feed) e alguém transforma em dano ou defesa (conv).
local RECURSOS = {
  { id = "mana", nome = "Mana", conv = { "per %d+ maximum Mana", "taken from Mana before Life", "of maximum Mana as", "equal to .-maximum Mana" }, feed = { "maximum Mana" }, porque = "a mana vira dano ou defesa" },
  { id = "escudo", nome = "Energy Shield", conv = { "per %d+ maximum Energy Shield", "of maximum Energy Shield", "Energy Shield as", "protects Mana" }, feed = { "maximum Energy Shield", "increased Energy Shield" }, porque = "o escudo também serve para outra coisa" },
  { id = "evasao", nome = "Evasion", conv = { "Evasion Rating .-Deflection", "Deflection Rating equal", "Evasion .-Armour instead", "per %d+ .-Evasion" }, feed = { "Evasion Rating", "Evasion and" }, porque = "a evasão vira desvio, armadura ou Spirit" },
  { id = "armadura", nome = "Armour", conv = { "of Armour also appl", "per %d+ .-Armour", "Armour .-instead" }, feed = { "increased Armour" }, porque = "a armadura protege também de outros tipos de dano" },
  { id = "precisao", nome = "Accuracy", conv = { "excess chance to Hit", "Accuracy Rating is Doubled" }, feed = { "Accuracy Rating" }, porque = "a precisão que sobra vira crítico" },
  { id = "atributo", nome = "Atributos", conv = { "per %d+ Strength", "per %d+ Dexterity", "per %d+ Intelligence", "equal to your Strength", "equal to your Dexterity", "equal to your Intelligence", "lowest Attribute" }, feed = { "to Strength", "to Dexterity", "to Intelligence", "to all Attributes", "increased Strength", "increased Dexterity", "increased Intelligence", "increased Attributes" }, porque = "os atributos viram dano ou defesa" },
  { id = "vida", nome = "Vida", conv = { "per %d+ [Mm]aximum Life", "of maximum Life as" }, feed = { "maximum Life" }, porque = "a vida também vira dano ou escudo" },
  { id = "lacaios", nome = "Aliados por perto", conv = { "for each Minion in your Presence" }, feed = { "additional .-Minion" }, porque = "cada aliado aumenta o seu dano" },
}
M.ESTADOS, M.RECURSOS = ESTADOS, RECURSOS
local POR_ID = {} for _, e in ipairs(ESTADOS) do POR_ID[e.id] = e end

local function acha(texto, lista) for _, p in ipairs(lista or {}) do if texto:find(p) then return true end end return false end
local criaPeloTexto = assert(loadfile("grilo-fontes.lua"))()
local cachePapel = {}
-- Quem cria cada efeito, com que chance e sob qual condição: vem do catálogo do jogo (scripts/gerar-ligacoes.mjs), não de lista feita à mão.
local LIG do local f = assert(io.open("../dados/ligacoes.json", "rb")) LIG = require("dkjson").decode(f:read("*a")) f:close() end
local cacheLinha = {}
local function fontesDaLinha(l)
  local r = cacheLinha[l]
  if r == nil then
    local t = l:gsub("^{[^}]*}", ""):gsub("%d+%.%d+", "#"):gsub("%d+", "#"):gsub("%s+", " "):gsub("^ ", ""):gsub(" $", "")
    r = false
    for _, x in ipairs(LIG.linhas[t] or {}) do if POR_ID[x.id] then r = r or {} r[#r + 1] = { x = x, n = tonumber(l:match("%d+%.?%d*")), linha = l } end end
    local u = LIG.usa[t]
    if u then r = r or {} r.usa = u end
    cacheLinha[l] = r
  end
  return r or nil
end
-- papel(node): o que o ponto cria, usa, transforma (conv) e junta (feed)
function M.papel(node)
  local chave = table.concat(node.sd or {}, "\n")
  local p = cachePapel[chave]
  if p then return p end
  p = { cria = {}, usa = {}, conv = {}, feed = {}, fontes = {} }
  for _, l in ipairs(node.sd or {}) do
    for _, e in ipairs(ESTADOS) do
      if acha(l, e.no) then p.cria[e.id] = true p.direto = p.direto or {} p.direto[e.id] = true end
      if acha(l, e.usa) then p.usa[e.id] = true p.rajada = p.rajada or e.rajada end
    end
    for _, e in ipairs(RECURSOS) do if acha(l, e.conv) then p.conv[e.id] = true elseif acha(l, e.feed) then p.feed[e.id] = true end end
    local fs = fontesDaLinha(l)
    for _, x in ipairs(fs or {}) do p.cria[x.x.id] = true p.fontes[#p.fontes + 1] = x end
    for _, id in ipairs(fs and fs.usa or {}) do if POR_ID[id] then p.usa[id] = true p.rajada = p.rajada or POR_ID[id].rajada end end
  end
  cachePapel[chave] = p
  return p
end

---------------------------------------------------------------- contexto da habilidade principal e das outras
local function contexto()
  local lista = build.skillsTab and build.skillsTab.socketGroupList or {}
  local gr
  for _, x in ipairs(lista) do if x == G.grupo() then gr = x end end
  gr = gr or lista[build.mainSocketGroup or 1]
  local c = { desc = "", tags = "", sup = {}, outras = {}, arma = "" }
  for _, g in ipairs(gr and gr.gemList or {}) do
    local ge = g.gemData and g.gemData.grantedEffect
    if ge and g.enabled ~= false then
      if ge.support then c.sup[g.gemData.name] = true
      elseif not c.gema then c.desc = ge.description or "" c.tags = g.gemData.tagString or "" c.gema = g.gemData.name c.tipo = g.gemData.gemType end
    end
  end
  for _, x in ipairs(lista) do if x ~= gr and x.enabled ~= false then for _, g in ipairs(x.gemList or {}) do
    local ge = g.gemData and g.gemData.grantedEffect
    if ge and g.enabled ~= false and not ge.support then c.outras[#c.outras + 1] = { nome = g.gemData.name, desc = ge.description or "", tags = g.gemData.tagString or "" } end
  end end end
  c.ataque, c.magia, c.corpo = c.tags:find("Attack") ~= nil, c.tags:find("Spell") ~= nil, c.tags:find("Melee") ~= nil
  c.lacaio = (c.tags:find("Minion") or c.tipo == "Minion") and true or false
  if c.lacaio then c.ataque, c.magia = false, false end
  local sl = build.itemsTab and build.itemsTab.slots["Weapon 1"] local it = sl and build.itemsTab.items[sl.selItemId]
  c.arma = it and it.base and it.base.type or ""
  c.lanca = c.arma == "Spear" and c.ataque
  c.forma = c.arma == "Talisman" or c.tags:find("Shapeshift") ~= nil
  c.pesado = c.corpo and (c.arma:find("Mace") or c.arma:find("Staff") or c.forma or c.arma == "Two Hand Sword" or c.tags:find("Slam")) and true or false
  return c
end
M.contexto = contexto

local function assinatura()
  local t = {}
  for _, x in ipairs(build.skillsTab and build.skillsTab.socketGroupList or {}) do if x.enabled ~= false then
    for _, g in ipairs(x.gemList or {}) do if g.enabled ~= false then t[#t + 1] = g.nameSpec or "" end end
    t[#t + 1] = x == G.grupo() and "*" or "|"
  end end
  local sl = build.itemsTab and build.itemsTab.slots["Weapon 1"]
  return table.concat(t, ",") .. "#" .. tostring(sl and sl.selItemId)
end
-- suporte que aproveita um estado mas impede a própria habilidade de criá-lo: só serve se outra habilidade criar
local ANULA = { ["Exploit Weakness"] = "quebra", ["Armour Implosion"] = "quebra", ["Haemocrystals"] = "sangra", ["Blood Reave"] = "sangra", ["Bloodlust"] = "sangra", ["Bleed IV"] = "sangra", ["Immolate"] = "queima", ["Flame Pillar"] = "queima", ["Innocence's Ambition"] = "queima", ["Blindside"] = "cega" }
-- Efeito que os dados do jogo proíbem à própria habilidade ou a um suporte dela ("never_freeze", "unable to inflict Elemental Ailments").
-- Muito dano de frio não basta: Glacial Cascade nunca congela, e com Elemental Focus nada congela nem deixa lento.
local BANDEIRA = { CannotFreeze = "congela", CannotChill = "frio", CannotShock = "choque", CannotIgnite = "queima", CannotElectrocute = "eletrocuta" }
function M.proibidos()
  local r, gr = {}, G.grupo()
  for _, g in ipairs(gr and gr.gemList or {}) do
    local ge = g.gemData and g.gemData.grantedEffect
    if ge and g.enabled ~= false then
      local n, vezes = 0, {}
      for _, set in ipairs(ge.statSets or {}) do
        n = n + 1
        local ja = {}
        local function ve(st)
          for _, m in ipairs(type(st) == "string" and data.skillStatMap[st] or {}) do local id = type(m) == "table" and BANDEIRA[m.name or ""] if id and not ja[id] then ja[id] = true vezes[id] = (vezes[id] or 0) + 1 end end
        end
        for _, st in ipairs(set.stats or {}) do ve(st) end
        for _, st in ipairs(set.constantStats or {}) do ve(st[1]) end
      end
      for id, v in pairs(vezes) do if v == n then r[id] = true end end -- só quando nenhuma parte da habilidade pode
    end
  end
  return r
end
local cacheFontes = {}
-- quem cria cada estado fora da árvore: suporte, habilidade, outra habilidade do personagem, ou a própria rotação
local function fontesFixas()
  local a = assinatura()
  if cacheFontes.a == a and cacheFontes.b == build.itemsTab then return cacheFontes.f, cacheFontes.c end
  local c, f = contexto(), {}
  c.anula = {} for s in pairs(c.sup) do if ANULA[s] then c.anula[ANULA[s]] = true end end
  for id in pairs(M.proibidos()) do c.anula[id] = true end
  for _, e in ipairs(ESTADOS) do
    local q
    if not c.lacaio and not c.anula[e.id] then
      for _, s in ipairs(e.sup or {}) do if c.sup[s] then q = { tipo = "suporte", nome = s } break end end
      if not q and (e.carga and acha(c.desc, e.hab) or not e.carga and criaPeloTexto(c.desc, e.hab)) then q = { tipo = "habilidade", nome = c.gema } end
      if e.tag and c.tags:find(e.tag) then q = { tipo = "habilidade", nome = c.gema } end
      if e.corpo and q and not (c.ataque and c.corpo) then q = nil end
    end
    -- Cargas: Combat Frenzy, Lingering Illusion e Magma Barrier dão uma de vez em quando (congelar, a ilusão ser destruída, bloquear). Não mantêm as cargas cheias.
    if not q and not e.carga then for _, o in ipairs(c.outras) do
      if (e.gemaTag and o.tags:find(e.gemaTag)) or (not e.corpo and criaPeloTexto(o.desc, e.hab)) then q = { tipo = "habilidade", nome = o.nome } break end
    end end
    if not q and e.serve and e.serve(c) then q = e.outra and { tipo = "outra", nome = e.outra } or { tipo = "habilidade", nome = c.gema } end
    if e.carga and c.desc:find("[Cc]onsum[^%.]-" .. e.carga .. " Charge") then q = nil end -- quem gasta a carga não luta com ela cheia
    f[e.id] = q
  end
  cacheFontes = { a = a, b = build.itemsTab, f = f, c = c }
  return f, c
end

---------------------------------------------------------------- liga os estados no cálculo
local opcoes
local function modsDoEstado(e)
  if e.mods then return e.mods end
  if not opcoes then opcoes = {} for _, v in ipairs(LoadModule("Modules/ConfigOptions")) do if v.var then opcoes[v.var] = v end end end
  local eu, ini = new("ModList"):ModList(), new("ModList"):ModList()
  for var, val in pairs(e.cfg or {}) do if opcoes[var] and opcoes[var].apply then opcoes[var].apply(val, eu, ini, build) end end
  for _, n in ipairs(e.ligaEu or {}) do eu:NewMod("Condition:" .. n, "FLAG", true, "Config") end
  for _, n in ipairs(e.ligaInimigo or {}) do ini:NewMod("Condition:" .. n, "FLAG", true, "Config", { type = "Condition", var = "Effective" }) end
  e.mods = { eu = eu, ini = ini }
  return e.mods
end
local base, prontas, minhas = nil, {}, {}
local function listaCom(set) -- set = {id = true}
  local ct = build.configTab
  if not minhas[ct.modList] then base = { eu = ct.modList, ini = ct.enemyModList } prontas, minhas = {}, {} end
  local ids = {} for id in pairs(set) do ids[#ids + 1] = id end table.sort(ids)
  local k = table.concat(ids, ",")
  local p = prontas[k]
  if not p then
    p = { eu = new("ModList"):ModList(), ini = new("ModList"):ModList() }
    p.eu:AddList(base.eu) p.ini:AddList(base.ini)
    for _, id in ipairs(ids) do local m = modsDoEstado(POR_ID[id]) p.eu:AddList(m.eu) p.ini:AddList(m.ini) end
    prontas[k] = p minhas[p.eu] = true
  end
  ct.modList, ct.enemyModList = p.eu, p.ini
end
M.desligado = os.getenv("GRILO_SEM_LIGACAO") and true or false

-- estados que valem agora: fontes fixas, pontos alocados, pontos em teste e o que o resultado mostra
local alocados = { t = {} }
local function lerAlocados()
  local t, usaRajada, fontes, quais = {}, false, {}, {}
  for _, n in pairs(build.spec and build.spec.allocNodes or {}) do
    local p = M.papel(n) quais[n] = true
    for id in pairs(p.direto or {}) do t[id] = n end
    for _, x in ipairs(p.fontes) do fontes[#fontes + 1] = { n = n, f = x } end
    if p.rajada then usaRajada = true end
  end
  alocados = { t = t, usaRajada = usaRajada, fontes = fontes, quais = quais }
end
M.lerAlocados = lerAlocados
-- linhas de item que criam efeito (o item testado entra no lugar do que está no espaço dele)
local function fontesDosItens(slot, novo)
  local r = {}
  local function ler(it, s)
    for _, k in ipairs({ "implicitModLines", "enchantModLines", "runeModLines", "explicitModLines" }) do for _, m in ipairs(it[k] or {}) do
      if m.line then for _, x in ipairs(fontesDaLinha(m.line) or {}) do r[#r + 1] = { slot = s, item = it, f = x } end end
    end end
  end
  for s, sl in pairs(build.itemsTab and build.itemsTab.slots or {}) do
    local it = s ~= slot and sl.selItemId and build.itemsTab.items[sl.selItemId]
    if it and not s:find("Swap") and not (sl.nodeId and not (build.spec.allocNodes or {})[sl.nodeId]) then ler(it, s) end
  end
  if slot and novo then ler(novo, slot) end
  return r
end
local GASTA = { poder = "Power", frenesi = "Frenzy", resist = "Endurance" }
local function gastaCarga(c, nome) return c.desc:find("[Cc]onsum[^%.]-" .. nome .. " Charge") ~= nil end
-- a linha serve para esta habilidade e acontece com frequência que dá para contar?
local function valeFonte(q, c, o)
  local x = q.x
  if c.lacaio or c.anula[x.id] then return false end
  for _, k in ipairs(x.com or {}) do
    if k == "ataque" and not c.ataque or k == "magia" and not c.magia or k == "corpo" and not c.corpo or k == "projetil" and not c.tags:find("Projectile") or k == "emboscada" and not c.desc:find("Ambush") then return false end
  end
  if x.arma and not c.arma:find(x.arma) then return false end
  if x.minimo and (q.n or 0) < x.minimo then return false end
  if x.parte and not (o and parte(x.parte, 0.4)(o)) then return false end
  if x.gasta and not gastaCarga(c, x.gasta) then return false end
  if x.carga and gastaCarga(c, x.carga) then return false end -- quem gasta a carga não luta com ela cheia: isso é o ciclo (grilo-ciclo.lua) que conta
  return true
end
-- golpes por segundo e chance de cada um criar o efeito
local function ritmo(q, o)
  if not o then return 0, 0 end
  local h = o.MainHand and (o.MainHand.HitSpeed or o.MainHand.Speed) and o.MainHand or o
  local v = (h.HitSpeed or h.Speed or o.Speed or 1)
  local rec = DISPARO and DISPARO.recarga and DISPARO.recarga() if rec and rec > 0 then v = min(v, 1 / rec) end -- armadilha: uma por recarga, por mais rápido que se arremesse
  local p = q.x.chance and min(1, (q.n or 0) / 100) or 1
  if q.x.critico then p = p * min(100, h.CritChance or o.CritChance or 0) / 100 end
  return v, p
end
-- Rage (https://poe2db.tw/us/Rage): só um golpe a cada 0,5 s junta; depois de 4 s sem ganhar, some 5 por segundo. Só conta como cheia
-- quando alguma fonte acontece ao menos a cada 4 s e todas juntas dão 1 por segundo (20 de Rage em até 20 s) além do que os suportes gastam.
function M.juntarRage(z, f, o)
  local l, n = f.linha or "", f.n or 1
  if l:find("Regenerate") then z.r = z.r + (l:find("maximum Rage") and 30 * n / 100 or n) z.v = 1 return end
  local v, p = ritmo(f, o)
  if l:find("Ignites") and o then local h = o.MainHand and o.MainHand.IgniteChanceOnHit and o.MainHand or o p = p * min(100, h.IgniteChanceOnHit or 100) / 100 end
  local vezes = min(2, v * p)
  z.r, z.v = z.r + vezes * n, max(z.v, vezes)
end
-- Rageforged gasta 10 de Rage por uso (o II não gasta em 30% dos usos): quem não repõe isso não tem nem o bônus nem a Rage cheia.
local function gastoDeRage(c, o)
  local k = c.sup["Rageforged II"] and 7 or c.sup["Rageforged I"] and 10 or 0
  if k == 0 or not o then return k end
  local h = o.MainHand and o.MainHand.Speed and o.MainHand or o
  local u = h.Speed or o.Speed or 1
  local rec = DISPARO and DISPARO.recarga and DISPARO.recarga() if rec and rec > 0 then u = min(u, 1 / rec) end
  return k * u
end
function M.rageCheia(z, c, o) return z.v >= 0.25 and z.r >= 1 + gastoDeRage(c, o) end
local RAGE_SUP = { ["Rage I"] = 3, ["Rage II"] = 5, ["Rage III"] = 5 }
local function rageDaFonte(q, c, o) -- fonte fixa: suporte ou a própria habilidade, um tanto por golpe
  if not o then return true end
  if q.tipo == "habilidade" and q.nome ~= c.gema then return gastoDeRage(c, o) == 0 end
  local v = min(2, (ritmo({ x = {} }, o)))
  return M.rageCheia({ v = v, r = v * (RAGE_SUP[q.nome] or 3) }, c, o)
end
-- acrescenta a firme/rajada o que as fontes criam, seguindo a corrente até o fim (envenena -> aleija -> ...). falha[id]: chance de NÃO ter o efeito nos últimos 4 s
local function seguirCorrente(fontes, c, o, firme, rajada)
  local de, trocas = {}, {}
  repeat
    local mudou, falha = false, {}
    for _, q in ipairs(fontes) do
      local x = q.f.x
      if x.troca then trocas[x.id] = q
      elseif not firme[x.id] and valeFonte(q.f, c, o) then
        local ok, ins = true, false
        for _, s in ipairs(x.se or {}) do if not firme[s] then if rajada[s] then ins = true else ok = false end end end
        if x.seUm then local um, r = false, false for _, s in ipairs(x.seUm) do if firme[s] then um = true elseif rajada[s] then r = true end end if not um then if r then ins = true else ok = false end end end
        if ok then
          local certo = not x.chance and not x.critico
          if x.id == "rage" then -- Rage some sozinha: ter uma fonte não basta, ela precisa juntar mais rápido do que se perde
            local z = falha.rage or { f = 1, r = 0, v = 0 } falha.rage = z
            if not ins then M.juntarRage(z, q.f, o) z.q = z.q or q end
          elseif ins then if certo and not rajada[x.id] then rajada[x.id] = true de[x.id] = q mudou = true end
          elseif certo then firme[x.id] = true de[x.id] = q mudou = true
          else
            local v, p = ritmo(q.f, o)
            local z = falha[x.id] or { f = 1, r = 0 } falha[x.id] = z
            z.f, z.r = z.f * (1 - p) ^ max(1, v * 4), z.r + v * p
            z.q = z.q or q
          end
        end
      end
    end
    -- carga dura 15 s: com uma a cada 5 s a build fica no máximo; os outros efeitos duram uns 4 s
    for id, z in pairs(falha) do if not firme[id] and (id == "rage" and M.rageCheia(z, c, o) or GASTA[id] and z.r >= 0.2 or id ~= "rage" and not GASTA[id] and 1 - z.f >= 0.7) then firme[id] = true de[id] = z.q mudou = true end end
  until not mudou
  if next(trocas) then -- Resonance: uma carga vira outra, não soma
    local antes, vira = {}, {}
    for id in pairs(GASTA) do antes[id] = firme[id] end
    for id, q in pairs(trocas) do vira[q.f.x.se[1]] = { id = id, q = q } end
    for id in pairs(GASTA) do if vira[id] and antes[id] then firme[id] = nil end end
    for id in pairs(GASTA) do if antes[id] then local y = vira[id] if y then firme[y.id] = true de[y.id] = y.q else firme[id] = true end end end
  end
  return de
end
local SUP_RAJADA = { ["Biting Frost I"] = true, ["Biting Frost II"] = true, ["Pin II"] = true, ["Sitting Duck"] = true }
local function estadosDe(o, override)
  local add, rem = override and override.addNodes, override and override.removeNodes
  local f, c = fontesFixas()
  local firme, rajada, usaRajada = {}, {}, alocados.usaRajada
  for s in pairs(c.sup) do if SUP_RAJADA[s] then usaRajada = true end end
  local cria, fontes = {}, fontesDosItens(override and override.repSlotName, override and override.repItem)
  for _, q in ipairs(alocados.fontes or {}) do if not (rem and rem[q.n]) then fontes[#fontes + 1] = q end end
  for s in pairs(c.sup) do for _, x in ipairs(LIG.suportes[s] or {}) do fontes[#fontes + 1] = { sup = s, f = { x = x } } end end
  for id, n in pairs(alocados.t) do if not (rem and rem[n]) and (not POR_ID[id].noSe or POR_ID[id].noSe(c, n)) then cria[id] = true end end
  for n in pairs(add or {}) do if type(n) == "table" then local p = M.papel(n) for id in pairs(p.direto or {}) do if not POR_ID[id].noSe or POR_ID[id].noSe(c, n) then cria[id] = true end end
    if not alocados.quais or not alocados.quais[n] then for _, x in ipairs(p.fontes) do fontes[#fontes + 1] = { n = n, f = x } end end if p.rajada then usaRajada = true end end end
  for _, e in ipairs(ESTADOS) do
    local on = f[e.id] ~= nil or (cria[e.id] and not c.lacaio and not c.anula[e.id] and (not e.corpo or (c.ataque and c.corpo)))
    if not on and e.saida and o and not c.lacaio and not c.anula[e.id] and e.saida(o) then on = true end
    if on and e.id == "rage" and f.rage and not rageDaFonte(f.rage, c, o) then on = false end -- golpe lento demais, ou suporte que gasta mais do que se ganha
    if on then if e.rajada then rajada[e.id] = true else firme[e.id] = true end end
  end
  local de = seguirCorrente(fontes, c, o, firme, rajada)
  for id in pairs(firme) do rajada[id] = nil end
  return firme, rajada, usaRajada and next(rajada) ~= nil, de
end
M.estadosDe = estadosDe
local function igual(a, b) for k in pairs(a) do if not b[k] then return false end end for k in pairs(b) do if not a[k] then return false end end return true end
local atual = {}
-- mede com os estados que a build (com os pontos em teste) consegue manter
function M.calcular(f, override)
  if M.desligado then return f(override, false) end
  local firme, rajada, usa = estadosDe(build.calcsTab.mainOutput, override)
  listaCom(firme)
  local o = f(override, false)
  local f2, r2, u2 = estadosDe(o, override)
  if not igual(f2, firme) then firme, rajada, usa = f2, r2, u2 listaCom(firme) o = f(override, false) else rajada, usa = r2, u2 end
  if usa then
    local tudo = {} for k in pairs(firme) do tudo[k] = true end for k in pairs(rajada) do tudo[k] = true end
    listaCom(tudo)
    o.GriloRajada = G.dps(f(override, false, nil, true)) -- true: aqui só o dano interessa, pula a conta de defesa
  end
  listaCom(atual)
  return o
end
-- depois de mexer na build: refaz o resultado principal com os estados certos
function M.depois(rodar)
  if M.desligado then return end
  lerAlocados()
  for _ = 1, 2 do
    local firme = estadosDe(build.calcsTab.mainOutput)
    if igual(firme, atual) and minhas[build.configTab.modList] then break end
    atual = firme listaCom(atual) rodar()
  end
end
function M.zerar() atual = {} cacheFontes = {} alocados = { t = {} } base = nil prontas, minhas = {}, {} end
function M.ativos() return estadosDe(build.calcsTab.mainOutput) end
function M.nomes() local f, r = M.ativos() local t = {} for k in pairs(f) do t[#t + 1] = k end for k in pairs(r) do t[#t + 1] = k .. "?" end table.sort(t) return table.concat(t, " ") end

---------------------------------------------------------------- textos que o Path of Building não lê, mas que valem para esta habilidade
local function slam(c) return c.tags:find("Slam") and not c.lacaio and not c.tags:find("Totem") end
local function gastaFrenesi(c) return c.desc:find("[Cc]onsum.-Frenzy Charge") end
local TRADUZ = {
  { "^(%d+)%% increased Damage with Ambushing Skills", function(c) return c.desc:find("Ambush") end, "%d%% increased Damage" },
  { "^(%d+)%% increased Critical Damage Bonus with Ambushing Skills", function(c) return c.desc:find("Ambush") end, "%d%% increased Critical Damage Bonus" },
  { "^Skills which create Fissures deal (%d+)%% increased Damage", function(c) return c.desc:find("[Ff]issure") end, "%d%% increased Damage" },
  { "^Fragment Skills deal (%d+)%% increased Damage", function(c) return c.desc:find("[Ff]ragment") and c.arma == "Crossbow" end, "%d%% increased Damage" },
  { "^(%d+)%% increased Damage with Shield Skills", function(c) return c.tags:find("Shield") or (c.gema or ""):find("Shield") end, "%d%% increased Damage" },
  -- tremor secundário de Slam: estimativa, cada 1% de chance vale 0,5% de dano
  { "^(%d+)%% Surpassing chance for Slam Skills you use yourself to cause an Aftershock", slam, "%d%% more Damage", 0.5 },
  { "^(%d+)%% Surpassing chance for Mace Slam Skills you use yourself to cause an Aftershock", function(c) return slam(c) and c.arma:find("Mace") end, "%d%% more Damage", 0.5 },
  { "^(%d+)%% Surpassing chance for Shapeshift Slam Skills you use yourself to cause an Aftershock", function(c) return slam(c) and c.forma end, "%d%% more Damage", 0.5 },
  { "^Skills that have consumed a Frenzy Charge Gain (%d+)%% of Damage as Extra Fire Damage", gastaFrenesi, "Gain %d%% of Damage as Extra Fire Damage" },
  { "^Skills that have consumed a Frenzy Charge Gain (%d+)%% of Damage as Extra Cold Damage", gastaFrenesi, "Gain %d%% of Damage as Extra Cold Damage" },
  { "^Skills that have consumed a Frenzy Charge Gain (%d+)%% of Damage as Extra Lightning Damage", gastaFrenesi, "Gain %d%% of Damage as Extra Lightning Damage" },
}
local trad = { feitos = {} }
function M.traduzida(l) local c = contexto() for _, t in ipairs(TRADUZ) do if l:match(t[1]) and t[2](c) then return true end end return false end -- linha que o app já estima por conta própria
function M.traduzir()
  if M.desligado or not (build and build.spec and build.spec.nodes) then return end
  local c = contexto()
  local k = tostring(c.gema) .. c.arma
  if trad.k == k and trad.spec == build.spec then -- remontar a árvore devolve a lista original do ponto: põe a tradução de volta
    for _, x in ipairs(trad.feitos) do if x.n.modList ~= x.novo then x.antes = x.n.modList x.n.modList = x.novo end end
    return
  end
  for _, x in ipairs(trad.feitos) do x.n.modList = x.antes end
  trad = { feitos = {}, k = k, spec = build.spec }
  for _, n in pairs(build.spec.nodes) do if n.modList and n.type ~= "Mastery" then
    local extra
    for _, l in ipairs(n.sd or {}) do for _, t in ipairs(TRADUZ) do
      local v = l:match(t[1])
      if v and t[2](c) then
        local ml = modLib.parseMod(t[3]:format(floor(tonumber(v) * (t[4] or 1) + 0.5)))
        for _, m in ipairs(ml or {}) do extra = extra or {} extra[#extra + 1] = modLib.setSource(m, "Tree:" .. n.id) end
      end
    end end
    if extra then
      local novo = new("ModList"):ModList() novo:AddList(n.modList) for _, m in ipairs(extra) do novo:AddMod(m) end
      trad.feitos[#trad.feitos + 1] = { n = n, antes = n.modList, novo = novo } n.modList = novo
    end
  end end
end

---------------------------------------------------------------- pacotes: quem cria + quem usa, comprados juntos
local function distancia(n) return n.path and #n.path > 0 and #n.path or 999 end
local function perto(x, y) local a, b = distancia(x), distancia(y) if a ~= b then return a < b end return x.id < y.id end
local function copia(t) local c = {} for k, v in pairs(t) do c[k] = v end return c end
local function junta(add, n) local k = 0 for _, p in ipairs(n.path) do if not add[p] then add[p] = true k = k + 1 end end return k end
-- devolve a melhor jogada { alvos, pontos, valor por ponto, id }
function M.melhorPacote(nota, calcular, base0, resta, valido)
  local ativos = M.ativos()
  local grupos = {}
  for _, n in pairs(build.spec.nodes) do
    if distancia(n) <= min(14, resta) and (n.type == "Notable" or n.type == "Keystone" or n.type == "Normal") and valido(n) then
      local p = M.papel(n)
      local function por(id, lado) local g = grupos[id] or { a = {}, b = {} } grupos[id] = g g[lado][#g[lado] + 1] = n end
      for id in pairs(p.cria) do if not ativos[id] then por(id, "a") end end
      for id in pairs(p.conv) do por(id, "a") end
      if n.type ~= "Normal" then for id in pairs(p.usa) do por(id, "b") end for id in pairs(p.feed) do por(id, "b") end end
    end
  end
  local melhor
  local ids = {} for id in pairs(grupos) do ids[#ids + 1] = id end table.sort(ids)
  for _, id in ipairs(ids) do
    local g = grupos[id]
    table.sort(g.a, perto) table.sort(g.b, perto)
    for i = 1, #g.b > 0 and min(2, #g.a) or 0 do
      local add = {}
      local pts = junta(add, g.a[i])
      local alvos, usado, vAtual = { g.a[i] }, {}, nil
      for _ = 1, 3 do
        local mb, mv, mAdd, mPts
        for j = 1, min(6, #g.b) do
          local b = g.b[j]
          if not usado[b] and not add[b] then
            local t = copia(add)
            local q = pts + junta(t, b)
            if q <= resta then
              local v = (nota(calcular({ addNodes = t })) - base0) / q
              if not mv or v > mv then mv, mb, mAdd, mPts = v, b, t, q end
            end
          end
        end
        if not mb or (vAtual and mv <= vAtual) then break end
        vAtual, add, pts = mv, mAdd, mPts usado[mb] = true alvos[#alvos + 1] = mb
      end
      if vAtual and (not melhor or vAtual > melhor.valor) then melhor = { valor = vAtual, alvos = alvos, pontos = pts, id = id } end
    end
  end
  return melhor
end
-- ponto de ascensão que cria um estado ou transforma um recurso: vale também pelo que destrava na árvore
function M.bonusAscensao(node, nota, calcular, base0, sozinho)
  if M.desligado then return 0 end
  local p, ativos, total = M.papel(node), M.ativos(), 0
  local lista = {}
  for id in pairs(p.cria) do if not ativos[id] then lista[#lista + 1] = { id, "usa" } end end
  for id in pairs(p.conv) do lista[#lista + 1] = { id, "feed" } end
  table.sort(lista, function(a, b) return a[1] < b[1] end)
  for _, x in ipairs(lista) do
    local cs = {}
    for _, n in pairs(build.spec.nodes) do if n.type == "Notable" and not n.alloc and not n.ascendancyName and distancia(n) <= 25 and M.papel(n)[x[2]][x[1]] then cs[#cs + 1] = n end end
    table.sort(cs, perto)
    if #cs > 0 then
      local so, com = {}, {}
      for i = 1, min(3, #cs) do so[cs[i]] = true com[cs[i]] = true end
      for _, q in ipairs(node.path) do com[q] = true end
      total = max(total, nota(calcular({ addNodes = com })) - nota(calcular({ addNodes = so })) - sozinho)
    end
  end
  return 0.7 * max(0, total)
end

---------------------------------------------------------------- relatório: quem liga com quem na build pronta
function M.relatorio(f, dps, nota, calcular)
  local firme, rajada = M.ativos()
  local fixas, c = fontesFixas()
  local sai, todos = {}, {}
  for _, n in pairs(build.spec.allocNodes) do if n.type ~= "ClassStart" and n.type ~= "AscendClassStart" then todos[#todos + 1] = n end end
  table.sort(todos, function(a, b) return a.id < b.id end)
  local function item(n) return { tipo = n.ascendancyName and "ascensao" or "ponto", nome = n.dn, id = n.id } end
  local function conjunto(...) local t = {} for _, l in ipairs({ ... }) do for _, n in ipairs(l) do t[n] = true end end return t end
  local function semGanho(id, liga) -- dps com a lista de estados mexida
    local s = copia(firme) s[id] = liga or nil
    listaCom(s) local v = dps(f(nil, false)) listaCom(atual) return v
  end
  local o0 = calcular(nil)
  local cheio, b = dps(o0), nota(o0)
  -- fontes que valem de verdade agora: a condição de cada uma está cumprida. "precisa" diz qual é, para o guia mostrar a corrente
  local function cumprida(x)
    local nomes = {}
    for _, s in ipairs(x.se or {}) do if not firme[s] and not rajada[s] then return nil end nomes[#nomes + 1] = POR_ID[s].nome end
    if x.seUm then for _, s in ipairs(x.seUm) do if firme[s] or rajada[s] then nomes[#nomes + 1] = POR_ID[s].nome end end if #nomes == 0 then return nil end end
    return nomes
  end
  local function comPrecisa(t, nomes) if #nomes > 0 then t.precisa = nomes end return t end
  for _, e in ipairs(ESTADOS) do if firme[e.id] or rajada[e.id] then
    local cria, usa = {}, {}
    if fixas[e.id] then cria[1] = fixas[e.id] end
    for _, n in ipairs(todos) do 
      local p, fez = M.papel(n), nil
      if p.direto and p.direto[e.id] then fez = item(n) end
      for _, q in ipairs(p.fontes) do if not fez and q.x.id == e.id and valeFonte(q, c, o0) then local s = cumprida(q.x) if s then fez = comPrecisa(item(n), s) end end end
      if fez then cria[#cria + 1] = fez elseif p.usa[e.id] then usa[#usa + 1] = item(n) end
    end
    for _, q in ipairs(fontesDosItens()) do if q.f.x.id == e.id and valeFonte(q.f, c, o0) then
      local s = cumprida(q.f.x) if s then cria[#cria + 1] = comPrecisa({ tipo = "item", nome = q.item.title or q.item.name or q.slot, slot = q.slot, linha = q.f.linha }, s) end
    end end
    for s in pairs(c.sup) do for _, x in ipairs(LIG.suportes[s] or {}) do if x.id == e.id and valeFonte({ x = x }, c, o0) then
      local w = cumprida(x) local ja for _, y in ipairs(cria) do ja = ja or y.nome == s end
      if w and not ja then cria[#cria + 1] = comPrecisa({ tipo = "suporte", nome = s }, w) end
    end end end
    if #cria == 0 then cria[1] = { tipo = "habilidade", nome = c.gema } end
    local ganho = e.rajada and semGanho(e.id, true) / max(1, cheio) - 1 or cheio / max(1, semGanho(e.id)) - 1
    if ganho >= 0.02 or #usa > 0 and ganho > -0.005 then -- estado que piora o dano não é ligação
      sai[#sai + 1] = { id = e.id, nome = e.nome, porque = e.porque, rajada = e.rajada, cria = cria, usa = usa, ganho = floor(ganho * 100 + 0.5), outra = fixas[e.id] and fixas[e.id].tipo == "outra" and e.outra or nil }
    end
  end end
  for _, e in ipairs(RECURSOS) do
    local conv, feed = {}, {}
    for _, n in ipairs(todos) do local p = M.papel(n) if p.conv[e.id] then conv[#conv + 1] = n elseif p.feed[e.id] and n.type ~= "Normal" then feed[#feed + 1] = n end end
    if #conv > 0 and #feed > 0 then
      local s = nota(calcular({ removeNodes = conjunto(conv) })) + nota(calcular({ removeNodes = conjunto(feed) })) - nota(calcular({ removeNodes = conjunto(conv, feed) })) - b
      if -s > 0.005 then
        local x, y = {}, {} for _, n in ipairs(feed) do x[#x + 1] = item(n) end for _, n in ipairs(conv) do y[#y + 1] = item(n) end
        sai[#sai + 1] = { id = e.id, nome = e.nome, porque = e.porque, recurso = true, cria = x, usa = y, forca = floor(-s * 100 + 0.5) }
      end
    end
  end
  -- pares medidos: quanto os dois valem juntos além da soma de cada um sozinho
  local bons, pares = {}, {}
  for _, n in ipairs(todos) do if (n.type == "Notable" or n.type == "Keystone") and #(n.sd or {}) > 0 then
    local l = b - nota(calcular({ removeNodes = { [n] = true } })) if l > 0.004 then bons[#bons + 1] = { n = n, perde = l } end
  end end
  table.sort(bons, function(x, y) return x.perde > y.perde end)
  for i = 1, min(18, #bons) do for j = i + 1, min(18, #bons) do
    local x, y = bons[i], bons[j]
    -- juntos valem mais: tirar os dois custa menos que a soma de tirar cada um
    local s = x.perde + y.perde - (b - nota(calcular({ removeNodes = { [x.n] = true, [y.n] = true } })))
    if s > 0.006 then pares[#pares + 1] = { a = item(x.n), b = item(y.n), forca = floor(s * 1000 + 0.5) / 10 } end
  end end
  table.sort(pares, function(x, y) return x.forca > y.forca end)
  local p8 = {} for i = 1, min(8, #pares) do p8[i] = pares[i] end
  table.sort(sai, function(x, y) return (x.ganho or x.forca or 0) > (y.ganho or y.forca or 0) end)
  return { estados = sai, pares = p8 }
end
return M
