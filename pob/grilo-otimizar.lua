-- Grilo Build Lab: otimizador genérico em cima do Path of Building (sem janela).
-- Uso (rodar dentro de pob/):
--   luajit grilo-otimizar.lua etapaA <saida.json>                 -> todas as habilidades x armas, com suportes (vale para qualquer classe)
--   luajit grilo-otimizar.lua ascensao <Classe> <Ascensão> <etapaA.json> <saida.json>
--   luajit grilo-otimizar.lua gemas <saida.json>                  -> dados de todas as gemas para o app
package.path = "./lua/?.lua;./lua/?/init.lua;" .. package.path
local modo, a1, a2, a3, a4, a5, a6, a7, a8 = ...
local arqLog = io.open("../otimizador/log-" .. (modo or "x") .. "-" .. (tostring((modo == "mudar" or modo == "personagem") and a2:match("[%w_.-]+$") or a2 or a1 or "") .. ((modo == "endgame" or modo == "conjunto2" or modo == "unicos") and "" or (a5 or "")) .. ((modo == "endgame" or modo == "fichas") and "" or (a6 or ""))):gsub("[^%w]", "") .. ".txt", "w")
local function log(...)
  local t = {} for i = 1, select("#", ...) do t[#t + 1] = tostring(select(i, ...)) end
  arqLog:write(os.date("%H:%M:%S "), table.concat(t, " "), "\n") arqLog:flush()
end
-- O Path of Building pede folga de memória ao abrir e nunca devolve. Num personagem real rodam várias partes ao mesmo tempo, então abre apertado.
local PESSOAL = modo == "mudar" or modo == "personagem" or modo == "peca" or modo == "anuncios" or modo == "pesos"
do local cg = collectgarbage
  if PESSOAL then collectgarbage = function(a, b) return cg(a, a == "setpause" and 110 or b) end cg("setpause", 110) end
  dofile("HeadlessWrapper.lua") collectgarbage = cg
end
local json = require("dkjson")
local function ler(c) local f = assert(io.open(c, "rb")) local t = f:read("*a") f:close() return t end
local function gravar(c, obj) local f = assert(io.open(c, "wb")) f:write(json.encode(obj, { indent = true })) f:close() end
collectgarbage("setpause", PESSOAL and 200 or 115) -- menos memória por processo, para rodar vários ao mesmo tempo
local floor, max, min, logn = math.floor, math.max, math.min, math.log

---------------------------------------------------------------- pontos por nível (igual a motor/missoes.js)
local ATO_POR_NIVEL = { { 16, 1 }, { 28, 2 }, { 40, 3 }, { 50, 4 }, { 58, 5 }, { 65, 6 } }
local function atoNoNivel(L) local a = 0 for _, p in ipairs(ATO_POR_NIVEL) do if L >= p[1] then a = p[2] end end return a end
local function pontosNoNivel(L) return (L - 1) + 4 * atoNoNivel(L) end
local function ascNoNivel(L) if L >= 75 then return 8 elseif L >= 60 then return 6 elseif L >= 45 then return 4 elseif L >= 25 then return 2 end return 0 end
local function soquetesNoNivel(L) if L >= 50 then return 5 elseif L >= 30 then return 4 elseif L >= 12 then return 3 end return 2 end
-- Tier de suporte -> nível do personagem (estimado pela queda de gemas sem lapidar).
local TIER_SUPORTE = { 1, 16, 33, 45, 55 } -- nível da área em que cada tier cai (PoE2DB)
local NIVEL_FIM = 90
local NIVEL_REF = 90 -- nível em que os itens modelo chegam ao valor cheio

---------------------------------------------------------------- armas e itens modelo
local ARMAS = {
  crossbow = { tipo = "Crossbow", nome = "Besta", dist = true },
  bow = { tipo = "Bow", off = "Quiver", nome = "Arco e aljava", dist = true },
  spear = { tipo = "Spear", off = "Shield/Evasion", nome = "Lança e broquel" },
  quarterstaff = { tipo = "Staff/Warstaff", nome = "Bastão de combate (quarterstaff)" },
  talisman = { tipo = "Talisman", nome = "Talismã" },
  mace2 = { tipo = "Two Hand Mace", nome = "Maça de duas mãos" },
  mace1 = { tipo = "One Hand Mace", off = "Shield/Armour", nome = "Maça de uma mão e escudo" },
  sword2 = { tipo = "Two Hand Sword", nome = "Espada de duas mãos" },
  sword1 = { tipo = "One Hand Sword", off = "Shield/Armour", nome = "Espada de uma mão e escudo" },
  dagger = { tipo = "Dagger", off = "Dagger", nome = "Duas adagas" },
  mace1d = { tipo = "One Hand Mace", off = "One Hand Mace", nome = "Duas maças de uma mão" },
  sword1d = { tipo = "One Hand Sword", off = "One Hand Sword", nome = "Duas espadas de uma mão" },
  staff = { tipo = "Staff", nome = "Cajado", caster = true },
  wand = { tipo = "Wand", off = "Focus", nome = "Varinha e foco", caster = true },
  sceptre = { tipo = "Sceptre", off = "Focus", nome = "Cetro e foco", caster = true, lacaio = true },
}
local MARCIAIS = { "crossbow", "bow", "spear", "quarterstaff", "talisman", "mace2", "mace1", "mace1d", "sword2", "sword1", "sword1d", "dagger" }
local CORPO_A_CORPO = { "spear", "quarterstaff", "talisman", "mace2", "mace1", "mace1d", "sword2", "sword1", "sword1d", "dagger" }
local REQ = {
  ["Crossbow"] = { "crossbow" }, ["Bow"] = { "bow" }, ["Spear"] = { "spear" }, ["Quarterstaff"] = { "quarterstaff" },
  ["Talisman"] = { "talisman" }, ["Dagger"] = { "dagger" }, ["One Hand Mace, Two Hand Mace"] = { "mace2", "mace1", "mace1d" },
  ["Two Hand Mace"] = { "mace2" }, ["One Hand Mace"] = { "mace1", "mace1d" }, ["One Hand Sword, Two Hand Sword"] = { "sword2", "sword1", "sword1d" },
  ["Two Hand Sword"] = { "sword2" }, ["One Hand Sword"] = { "sword1", "sword1d" }, ["Dual Swords"] = { "sword1d" }, ["Dual Swords, Two Hand Sword"] = { "sword2", "sword1d" },
  ["Any Martial Weapon"] = MARCIAIS, ["Any Martial Weapon, Unarmed"] = MARCIAIS, ["Any non-Talisman Martial Weapon"] = MARCIAIS,
  ["Any Melee Martial Weapon"] = CORPO_A_CORPO, ["Any non-Talisman Melee Martial Weapon"] = CORPO_A_CORPO,
  ["Any Melee Martial Weapon or Unarmed"] = CORPO_A_CORPO, ["Armoured Shield"] = { "mace1", "sword1" }, ["Any Shield"] = { "mace1", "sword1", "spear" },
  ["Spear, Bow, Crossbow"] = { "spear", "bow", "crossbow" }, ["Spear, Bow"] = { "spear", "bow" },
  ["Dagger & Parrying Shield, Dual Daggers"] = { "dagger" },
}
-- Defesa do equipamento pelos atributos da classe.
local DEFESA = { Warrior = "Armour", Ranger = "Evasion", Huntress = "Evasion", Witch = "Energy Shield", Sorceress = "Energy Shield",
  Mercenary = "Armour/Evasion", Monk = "Evasion/Energy Shield", Shadow = "Evasion/Energy Shield", Duelist = "Armour/Evasion", Druid = "Armour/Energy Shield" }

local function chaveBase(b) return b.type .. (b.subType and ("/" .. b.subType) or "") end
local cacheBase = {}
-- Base que proíbe o que a build faz fica de fora: a Trarthan Cannon "Cannot load or fire Ammunition", só serve para granada.
local function escolherBase(tipo, L, gema)
  local granada = gema and DISPARO.tags(gema):find("Grenade") and true or false
  local k = tipo .. "@" .. L .. (granada and "g" or "")
  if cacheBase[k] ~= nil then return cacheBase[k] end
  local melhor, mv, mid -- empate entre bases: sempre a de código menor, senão a escolha muda a cada vez que roda
  for id, b in pairs(data.itemBases) do
    local proibe = tostring(b.implicit or ""):find("Modifiers? allowed") or tostring(b.implicit or ""):find("Cannot ", 1, true) and not (granada and tostring(b.implicit):find("Ammunition", 1, true))
    if chaveBase(b) == tipo and not proibe and not (b.tags and b.tags.not_for_sale) and not id:find("Demigod") and not id:find("Unique") and not id:find("Verisium") then
      local req = (b.req and b.req.level) or 1
      if req <= L then
        local v = req
        if b.weapon and b.weapon.PhysicalMin then v = (b.weapon.PhysicalMin + b.weapon.PhysicalMax) * (b.weapon.AttackRateBase or 1) + req * 0.01 end
        if b.armour then v = (b.armour.ArmourBaseMax or b.armour.Armour or 0) + (b.armour.EvasionBaseMax or b.armour.Evasion or 0) + 3 * (b.armour.EnergyShieldBaseMax or b.armour.EnergyShield or 0) + req * 0.01 end
        if not mv or v > mv or (v == mv and id < mid) then mv, melhor, mid = v, b.name, id end
      end
    end
  end
  cacheBase[k] = melhor or false
  return melhor
end

local function r(x) return floor(x + 0.5) end
local function nivelDaBase(nome) for _, b in pairs(data.itemBases) do if b.name == nome then return b.req and b.req.level or 1 end end return 1 end
local function rawItem(nome, base, linhas)
  local t = { "Rarity: RARE", nome, base, "Item Level: 82", "Quality: 20", "Implicits: 0" }
  for _, l in ipairs(linhas) do t[#t + 1] = l end
  return table.concat(t, "\n")
end
local function nivelMod(L) if L >= 60 then return 3 elseif L >= 30 then return 2 end return 1 end

-- Itens modelo: arma (e mão secundária) para um tipo de arma no nível L.
local function elementoTags(tags)
  tags = tags or ""
  for _, el in ipairs({ "Lightning", "Cold", "Fire", "Chaos" }) do if tags:find(el) then return el end end
  return "Physical"
end
local NIVEL_DONA = {} -- habilidade que vem da arma -> menor nível das bases que a concedem
local TODAS = {} -- habilidade -> todas as bases que a concedem
local DONA = {} -- habilidade -> base de arma que a concede (ex.: Reap, da Reaping Staff); preenchido em origemHabilidades
-- Pacotes de regra: keystones que mudam o que dá para equipar. Medidos sozinhos, nunca mostram ganho (o Giant's Blood só
-- triplica os atributos), porque o ganho vem da peça que eles liberam. A busca monta a build com o pacote inteiro (keystone,
-- a peça liberada e os atributos que ela pede) e compara com a build sem ele. O Path of Building deixa equipar a peça mesmo
-- sem o keystone, então quem cobra a regra é o pacote: a peça só entra junto com o ponto.
-- Cada pacote diz: em que armas entra (armas), o que muda no equipamento (mao2 põe uma peça na mão secundária; trocaMao2 tira a
-- que estava lá; semArmas esvazia as duas mãos), que habilidades passam a valer (candidatos), quantos companheiros cabem
-- (companheiros), se o keystone vem logo no começo da ordem (cedo: sem ele a build nem funciona) ou só no fim, e se só a
-- melhor finalista o testa (soPrimeira) quando a build de base já usa o que ele amplia (precisa).
local itensArmaSo
local TODAS_ARMAS = {} for k in pairs(ARMAS) do TODAS_ARMAS[k] = true end
local MARCIAIS_SEM_BESTA = {} for _, k in ipairs(MARCIAIS) do if k ~= "crossbow" then MARCIAIS_SEM_BESTA[k] = true end end
local function pecaDe(chave, L, slot, nome) local w = itensArmaSo(chave, L) if not (w and w[1]) then return nil end return { slot = slot, raw = (w[1].raw:gsub("Grilo Arma", nome, 1)), base = w[1].base, nivel = w[1].nivel } end
local function usaTag(f, tag) for _, b in ipairs(f.buffs or {}) do local g = data.gems[b.id or ""] or nil if (b.tags or (g and g.tagString) or ""):find(tag) then return true end end return false end
local PACOTES = {
  gigante = { chave = "gigante", no = 32349, nome = "Giant's Blood", armas = { sword2 = true, mace2 = true },
    explica = "Giant's Blood deixa usar arma de duas mãos em uma mão: uma em cada mão, e os bônus das duas valem juntos.",
    mao2 = function(itens) local a = itens[1] return { slot = "Weapon 2", raw = (a.raw:gsub("Grilo Arma", "Grilo Arma 2", 1)), base = a.base, nivel = a.nivel } end },
  arqueiro = { chave = "arqueiro", no = 55208, nome = "Arcane Archery", armas = { bow = true }, trocaMao2 = true,
    explica = "Arcane Archery deixa usar uma varinha no lugar da aljava; os bônus dela valem pela metade.",
    mao2 = function(itens, L) return pecaDe("wand", L, "Weapon 2", "Grilo Varinha") end },
  selvagem = { chave = "selvagem", no = 61942, nome = "Lord of the Wilds", armas = { talisman = true },
    explica = "Lord of the Wilds deixa usar um cetro raro junto com o talismã (Espírito e bônus de lacaio), com metade do Espírito e as reservas que não são de lacaio rendendo metade.",
    mao2 = function(itens, L) return pecaDe("sceptre", L, "Weapon 2", "Grilo Cetro") end },
  granadeiro = { chave = "granadeiro", no = 33420, nome = "Trarthan Ingenuity", armas = MARCIAIS_SEM_BESTA, cedo = true,
    explica = "Trarthan Ingenuity deixa usar as granadas (habilidades de besta) com qualquer arma marcial na mão principal; cada granada gasta 10 cargas do frasco de mana.",
    candidatos = function(todas, arma) local l = {} for _, e in ipairs(todas) do if e.arma == "crossbow" and (e.tags or ""):find("Grenade") then local c = {} for k, x in pairs(e) do c[k] = x end c.arma = arma l[#l + 1] = c end end return l end },
  instrumentos = { chave = "instrumentos", no = 20701, nome = "Instruments of Power", armas = { staff = true }, asc = "Disciple of Varashta",
    explica = "Instruments of Power deixa usar um foco junto com o cajado; os bônus do foco valem pela metade.",
    mao2 = function(itens, L) local w = itensArmaSo("wand", L) for _, it in ipairs(w or {}) do if it.slot == "Weapon 2" then return { slot = "Weapon 2", raw = (it.raw:gsub("Grilo Secundária", "Grilo Foco", 1)), base = it.base, nivel = it.nivel } end end end },
  palma = { chave = "palma", no = 64601, nome = "Hollow Palm Technique", armas = { quarterstaff = true }, semArmas = true, cedo = true,
    explica = "Hollow Palm Technique: de mãos vazias, ataca como se tivesse um bastão; o dano base vem do nível da habilidade, a velocidade de ataque da evasão das armaduras e o crítico do escudo de energia delas." },
  parceria = { chave = "parceria", no = 41861, nome = "Trusted Kinship", armas = TODAS_ARMAS, companheiros = 2, soPrimeira = true,
    explica = "Trusted Kinship deixa ter dois companheiros de tipos diferentes, com as reservas deles 30% mais eficientes e as outras 20% menos.",
    precisa = function(f) return usaTag(f, "Companion") end },
  maldicao = { chave = "maldicao", no = 47759, nome = "Whispers of Doom", armas = TODAS_ARMAS, soPrimeira = true,
    explica = "Whispers of Doom deixa aplicar uma maldição a mais no inimigo; as maldições demoram o dobro para ativar.",
    precisa = function(f) return usaTag(f, "Curse") end },
}
local PACOTE = nil -- o pacote da build que está sendo montada agora
local ORDEM_PACOTES = { "gigante", "arqueiro", "selvagem", "instrumentos", "granadeiro", "palma", "parceria", "maldicao" }
local function pacotesDa(arma, asc) local l = {} for _, k in ipairs(ORDEM_PACOTES) do if PACOTES[k].armas[arma] and (not PACOTES[k].asc or PACOTES[k].asc == asc) then l[#l + 1] = PACOTES[k] end end return l end
local function itensArma(chave, L, el, gema)
  local itens = itensArmaSo(chave, L, el, gema)
  if PACOTE and PACOTE.armas[chave] and itens and (L >= NIVEL_FIM or PACOTE.cedo) then
    if PACOTE.semArmas then return {} end
    if PACOTE.mao2 and itens[1] then
      if PACOTE.trocaMao2 then for i = #itens, 1, -1 do if itens[i].slot == "Weapon 2" then table.remove(itens, i) end end end
      local m = PACOTE.mao2(itens, L) if m then itens[#itens + 1] = m end
    end
  end
  return itens
end
function itensArmaSo(chave, L, el, gema)
  local w, f = ARMAS[chave], min(1, L / NIVEL_REF)
  el = el or "Physical"
  local itens = {}
  local base = gema and DONA[gema] and DISPARO.dona(gema, L) or escolherBase(w.tipo, L, gema)
  if not base then return nil end
  local linhas
  if w.caster then
    if w.lacaio then
      linhas = { ("+%d to Level of all Minion Skills"):format(nivelMod(L)), ("Allies in your Presence deal %d%% increased Damage"):format(r(30 + 70 * f)), ("%d%% increased Spirit"):format(r(20 + 30 * f)),
        ("Allies in your Presence have %d%% increased Attack Speed"):format(r(5 + 8 * f)) }
    elseif chave == "staff" then
      linhas = { ("+%d to Level of all Spell Skills"):format(nivelMod(L)), ("%d%% more Spell Damage"):format(r(32 + 50 * f)), ("%d%% increased Cast Speed"):format(r(5 + 15 * f)),
        ("%d%% increased Critical Hit Chance for Spells"):format(r(30 + 40 * f)) }
    else
      linhas = { ("+%d to Level of all Spell Skills"):format(max(1, nivelMod(L) - 1)), ("%d%% more Spell Damage"):format(r(20 + 28 * f)), ("%d%% increased Cast Speed"):format(r(4 + 10 * f)),
        ("%d%% increased Critical Hit Chance for Spells"):format(r(20 + 27 * f)) }
    end
  else
    if el == "Chaos" then el = "Physical" end -- arma comum não sai com dano de caos somado
    local k = el == "Physical" and 1 or 1.3
    linhas = { ("%d%% increased Physical Damage"):format(r(60 + 100 * f)), ("Adds %d to %d %s Damage"):format(r((3 + 27 * f) * k), r((6 + 50 * f) * k), el),
      ("%d%% increased Attack Speed"):format(r(5 + 8 * f)), ("+%d to Level of all %s Skills"):format(nivelMod(L), DISPARO.tipoNivel(chave, gema)) }
  end
  itens[#itens + 1] = { slot = "Weapon 1", raw = rawItem("Grilo Arma", base, DISPARO.reais(base, linhas, L)), base = base, nivel = nivelDaBase(base) }
  if w.off then
    local bo = escolherBase(w.off, L)
    if bo then
      local lo
      if w.off == "Focus" then lo = { ("%d%% more Spell Damage"):format(r(10 + 8 * f)), ("+%d to maximum Energy Shield"):format(r(10 + 50 * f)) }
      elseif w.off == "Quiver" then lo = { ("Adds %d to %d Physical Damage to Attacks"):format(r(2 + 10 * f), r(4 + 18 * f)), ("%d%% increased Projectile Speed"):format(r(10 + 20 * f)) }
      elseif w.off == "Dagger" or w.off == w.tipo then lo = { ("%d%% increased Physical Damage"):format(r(60 + 100 * f)), ("Adds %d to %d Physical Damage"):format(r(3 + 20 * f), r(6 + 38 * f)) }
      else lo = { ("+%d to maximum Life"):format(r(20 + 60 * f)) } end
      itens[#itens + 1] = { slot = "Weapon 2", raw = rawItem("Grilo Secundária", bo, DISPARO.reais(bo, lo, L)), base = bo, nivel = nivelDaBase(bo) }
    end
  end
  return itens
end

-- Equipamento modelo: vida e resistências que um jogador consegue no nível L.
-- VIDA1: build em cima do Chaos Inoculation (vida 1, imune a caos e sangramento). Toda a defesa vira escudo de energia,
-- então o equipamento troca vida por escudo. O keystone sozinho nunca compensa: só o pacote inteiro.
local VIDA1, CI = false, 56349
local COM_ESCUDO = { Ranger = "Evasion/Energy Shield", Huntress = "Evasion/Energy Shield", Shadow = "Evasion/Energy Shield", Monk = "Evasion/Energy Shield", Mercenary = "Evasion/Energy Shield", Duelist = "Evasion/Energy Shield",
  Warrior = "Armour/Energy Shield", Druid = "Armour/Energy Shield" }
local function itensArmadura(classe, L, defesa1) -- defesa1: o que a árvore da pessoa fortalece; sem ela, vale a da classe
  local f, d = min(1, L / NIVEL_REF), defesa1 or VIDA1 and (COM_ESCUDO[classe] or "Energy Shield") or DEFESA[classe] or "Evasion"
  local function v(x) return r(x * f) end
  local res = function(t, x) return ("+%d%% to %s Resistance"):format(v(x), t) end
  -- Defesa do item: valor fixo e aumento percentual do tipo da classe (como um raro bom de endgame).
  local FIXO = { Armour = "+%d to Armour", Evasion = "+%d to Evasion Rating", ["Energy Shield"] = "+%d to maximum Energy Shield" }
  local function defesa(fixo, pct)
    local partes, t = {}, {}
    for p in d:gmatch("[^/]+") do partes[#partes + 1] = p end
    for _, p in ipairs(partes) do
      local x = fixo / #partes
      if p == "Energy Shield" then x = x * 0.4 end
      t[#t + 1] = FIXO[p]:format(v(x))
    end
    local nomePct = #partes == 1 and (partes[1] == "Evasion" and "Evasion Rating" or partes[1]) or (partes[1] .. " and " .. partes[2])
    t[#t + 1] = ("%d%% increased %s"):format(v(pct), nomePct)
    return t
  end
  local function junta(a, b) for _, x in ipairs(b) do a[#a + 1] = x end return a end
  local lista = {
    { "Body Armour", "Body Armour/" .. d, junta({ ("+%d to maximum Life"):format(v(120)) }, defesa(140, 100)) },
    { "Helmet", "Helmet/" .. d, junta({ ("+%d to maximum Life"):format(v(90)), res("Fire", 40), res("Cold", 40) }, defesa(70, 80)) },
    { "Gloves", "Gloves/" .. d, junta({ ("+%d to maximum Life"):format(v(80)), res("Cold", 40), res("Lightning", 40) }, defesa(60, 80)) },
    { "Boots", "Boots/" .. d, junta({ ("+%d to maximum Life"):format(v(80)), res("Fire", 40), res("Lightning", 40), ("%d%% increased Movement Speed"):format(r(10 + 15 * f)) }, defesa(60, 80)) },
    { "Belt", "Belt", { ("+%d to maximum Life"):format(v(100)), res("Chaos", 25), ("+%d to Armour"):format(v(100)) } },
    { "Ring 1", "Ring", { ("+%d to maximum Life"):format(v(70)), res("Fire", 35), res("Chaos", 20) } },
    { "Ring 2", "Ring", { ("+%d to maximum Life"):format(v(70)), res("Cold", 35), res("Chaos", 15) } },
    { "Amulet", "Amulet", { ("+%d to maximum Life"):format(v(70)), res("Lightning", 35), ("+%d to all Attributes"):format(r(5 + 20 * f)) } },
  }
  if not d:find("Armour") then table.remove(lista[5][3]) end -- cinto com armadura só para quem usa armadura
  if VIDA1 then for _, it in ipairs(lista) do -- a linha de vida dá lugar ao escudo que um raro parecido teria
    local acessorio = it[1] == "Belt" or it[1]:find("Ring") or it[1] == "Amulet"
    it[3][1] = it[1] == "Amulet" and ("%d%% increased maximum Energy Shield"):format(v(35)) or ("+%d to maximum Energy Shield"):format(v(acessorio and 45 or 60))
    if it[1] == "Body Armour" then it[3][#it[3] + 1] = ("%d%% increased Energy Shield Recharge Rate"):format(v(30)) end
  end end
  local itens = {}
  for _, it in ipairs(lista) do
    local b = escolherBase(it[2], L) or escolherBase(it[2]:match("^[^/]+"), L)
    if b then itens[#itens + 1] = { slot = it[1], raw = rawItem("Grilo " .. it[1], b, DISPARO.reais(b, it[3], L)), base = b } end
  end
  return itens
end

local cacheItem = {}
local zerarLigacoes = function() end
local arvoreJogo = assert(loadfile("grilo-arvore.lua"))()
local function novoBuild() newBuild() arvoreJogo.aplicar(build.spec) cacheItem = {} zerarLigacoes() end
local EQUIPADO = {} -- o texto do item modelo em cada espaço, para acrescentar uma linha depois
local function equipar(lista)
  for _, it in ipairs(lista) do
    EQUIPADO[it.slot] = it.raw
    local item = cacheItem[it.raw]
    if not item then
      item = new("Item"):Item(it.raw)
      if item.base then build.itemsTab:AddItem(item, true) cacheItem[it.raw] = item else item = nil log("item inválido", it.base) end
    end
    if item and build.itemsTab.slots[it.slot] then build.itemsTab.slots[it.slot]:SetSelItemId(item.id) end
  end
end
local function limparArmas() for _, s in ipairs({ "Weapon 1", "Weapon 2" }) do build.itemsTab.slots[s]:SetSelItemId(0) end end

---------------------------------------------------------------- cálculo
local grupo -- grupo da habilidade principal
local dps
-- Escolhe a parte da habilidade (golpe, explosão, onda...). O Path of Building lê a escolha pelo código da habilidade, não por "index".
function GRILO_PARTE(gi, k)
  local a, b = { index = k }, { index = k }
  for _, ge in ipairs(gi.gemData.grantedEffectList or { gi.gemData.grantedEffect }) do if ge.statSets and ge.statSets[k] then a[ge.id] = k b[ge.id] = k end end
  gi.statSet, gi.statSetCalcs = a, b
end
local ligar = assert(loadfile("grilo-ligar.lua"))({ log = log, grupo = function() return grupo end, dps = function(o) return dps(o) end })
local function rodarCalculo() build.buildFlag = true runCallback("OnFrame") end
-- Habilidade que vem da ascensão (Wild Protector): ao refazer a ascensão, o Path of Building apaga o grupo e cria outro. Sem religar, a busca mexia na cópia velha e a build saía sem suporte.
local function religarGrupo()
  local l = build.skillsTab.socketGroupList
  for _, g in ipairs(l) do if g == grupo then return end end
  local nome = grupo and grupo.gemList and grupo.gemList[1] and grupo.gemList[1].nameSpec if not nome then return end
  for i, g in ipairs(l) do if g.gemList[1] and g.gemList[1].nameSpec == nome then
    grupo.source, grupo.slot, grupo.sourceNode, grupo.sourceItem = g.source, g.slot, g.sourceNode, g.sourceItem l[i] = grupo build.mainSocketGroup = i return true
  end end
end
local function reconstruir() ligar.traduzir() rodarCalculo() if religarGrupo() then rodarCalculo() end ligar.depois(rodarCalculo) end
-- Impale: o Path of Building não calcula nesta versão e conta uma só faca/flecha de cada habilidade.
-- Regras do PoE2DB: o Impale guarda 30% do dano físico do golpe (vezes a magnitude) e soma tudo no golpe que o extrai;
-- elétrico ou espectral ainda explode. Quem aplica Impale não extrai: quem extrai são os outros golpes da build.
local IMPALE = { ligado = false, golpes = 10, extracoes = 10 } -- hipótese: 10 acertos por uso; extrações: meio-termo entre 10 por segundo e tudo o que é cravado
function IMPALE.da(ge, qualidade)
  local ss = ge and ge.statSets and ge.statSets[1]
  local vezes, mais = 0, 1
  for _, s in ipairs(ss and ss.constantStats or {}) do
    if s[1] == "inflict_impale_X_times_on_hit" then vezes = s[2] elseif s[1] == "active_skill_impale_magnitude_+%_final" then mais = mais * (1 + s[2] / 100) end
  end
  if vezes < 1 then return nil end
  for _, s in ipairs(ge.qualityStats or {}) do if s[1] == "active_skill_impale_magnitude_+%_final" then mais = mais * (1 + s[2] * (qualidade or 0) / 100) end end
  return { vezes = vezes, mais = mais }
end
function IMPALE.atual()
  if not IMPALE.ligado then return nil end
  local gr = build.skillsTab.socketGroupList[build.mainSocketGroup]
  for _, g in ipairs(gr and gr.gemList or {}) do local ge = g.gemData and g.gemData.grantedEffect if ge and not ge.support and g.enabled ~= false then return IMPALE.da(ge, g.quality) end end
end
function IMPALE.explosao() -- arma que eletrifica: 40%; passiva que deixa espectral: 60%
  local sl = build.itemsTab.slots["Weapon 1"] local it = sl and build.itemsTab.items[sl.selItemId]
  local e = it and it.raw and it.raw:find("Impales inflicted with this Weapon are Electrified", 1, true) and 0.4 or 0
  for _, n in pairs(build.spec.allocNodes) do for _, l in ipairs(n.sd or {}) do if l:find("Impales inflicted are Spectral", 1, true) then e = max(e, 0.6) end end end
  return e
end
function IMPALE.guardado(o, i) -- dano guardado em cada Impale
  local mh = o.MainHand and o.MainHand.PhysicalStoredCombinedAvg and o.MainHand or o
  return (mh.PhysicalStoredCombinedAvg or 0) * 0.3 * i.mais * (1 + (mh.GriloImpaleInc or 0) / 100), mh
end
-- Armadilha: o Path of Building mostra o dano de uma armadilha e ignora a recarga. Aqui sai uma por recarga, com o fogo pelo tempo em que dura.
DISPARO = {}
-- Unfurled Finger (Ritualist) dá mais um espaço de anel. O anel vai no personagem desde o começo: o Path of Building só o conta
-- com o ponto pego, e assim o ponto mostra o que vale.
function DISPARO.corpo(classe, asc, L, defesa1)
  local itens = itensArmadura(classe, L, defesa1)
  if asc == "Ritualist" then for _, it in ipairs(itens) do if it.slot == "Ring 2" then
    itens[#itens + 1] = { slot = "Ring 3", raw = (it.raw:gsub("Grilo Ring 2", "Grilo Ring 3", 1):gsub("Cold Resistance", "Lightning Resistance")), base = it.base } break
  end end end
  return itens
end
DISPARO.afixos = assert(loadfile("grilo-afixos.lua"))()
function DISPARO.reais(nome, linhas, L) -- só linhas que o jogo dá nessa base, até o máximo do nível
  local b = DISPARO.afixos.base(nome, data.itemBases)
  return b and DISPARO.afixos.reais(b, linhas, L, data.itemMods.Item) or linhas
end
-- "+N em habilidades de ...": besta e arco só vêm com projétil; a lança vem com projétil ou corpo a corpo, então vale o da habilidade; o resto só corpo a corpo.
function DISPARO.tags(gema)
  if not DISPARO.tagsPorNome then DISPARO.tagsPorNome = {} for _, g in pairs(data.gems) do DISPARO.tagsPorNome[g.name] = g.tagString or "" end end
  return DISPARO.tagsPorNome[gema] or ""
end
function DISPARO.tipoNivel(chave, gema)
  if ARMAS[chave].dist then return "Projectile" end
  if chave ~= "spear" or not gema then return "Melee" end
  local t = DISPARO.tags(gema)
  return t:find("Projectile") and not t:find("Melee") and "Projectile" or "Melee"
end
function DISPARO.recarga()
  local gr = build.skillsTab.socketGroupList[build.mainSocketGroup]
  for _, g in ipairs(gr and gr.gemList or {}) do local ge = g.gemData and g.gemData.grantedEffect
    if ge and not ge.support and g.enabled ~= false then
      if not (ge.skillTypes or {})[SkillType.ThrowsTrap] then return nil end
      local lv = ge.levels[g.level or 1] or ge.levels[1] return lv and lv.cooldown or nil
    end
  end
end
-- Um por alvo, ou gasta o estado do alvo (congelado, queimando...): apertar mais rápido não rende mais. Conta no máximo um uso por segundo.
DISPARO.UM_POR_ALVO = { ["Living Bomb"] = true, ["Snap"] = true, ["Elemental Sundering"] = true, ["Solar Orb"] = true, ["Thunderstorm"] = true, ["Volcano"] = true, ["Frozen Locus"] = true, ["Spearfield"] = true, ["Conductive Runes"] = true, ["Entangle"] = true }
function DISPARO.teto(o)
  local gr = build.skillsTab.socketGroupList[build.mainSocketGroup]
  for _, g in ipairs(gr and gr.gemList or {}) do local ge = g.gemData and g.gemData.grantedEffect
    if ge and not ge.support and g.enabled ~= false then return DISPARO.UM_POR_ALVO[g.gemData.name] and 1 / max(1, o.Speed or 1) or 1 end
  end
  return 1
end
-- Soma das partes que acertam o mesmo chefe (grilo-partes.lua). O fator é medido uma vez por build e guardado até a habilidade ou os suportes mudarem de grupo.
DISPARO.PARTES = assert(loadfile("grilo-partes.lua"))()
DISPARO.CANAL = { ["Flameblast"] = { fim = 0.6, golpes = function() return 1 end }, ["Supercharged Slam"] = { fim = 1, tempo = 3, golpes = function(n) return 1 + n end } }
function GRILO_RITMO(nome, o) local c = DISPARO.CANAL[nome] if not (c and o.ChannelTime) then return nil end return c.golpes(DISPARO.ESTAGIOS[nome]) / max((c.tempo or o.ChannelTime) + c.fim, o.Cooldown or 0) end -- com Hourglass, uma vez a cada recarga
DISPARO.ESTAGIOS = { ["Flameblast"] = 10, ["Supercharged Slam"] = 3 }
-- golpe médio, golpes por segundo, dano que continua depois do golpe (fogo, sangramento, veneno, área) e o total do próprio PoB
function DISPARO.medida(o, nome)
  local v = o.HitSpeed or o.Speed or 0
  local total = (o.CombinedDPS or 0) > 0 and o.CombinedDPS or o.TotalDPS or 0
  -- abate instantâneo e vida reservada do chefe multiplicam tudo; o Path of Building os soma como dano à parte
  local abate = (o.CullingDPS or 0) + (o.ReservationDPS or 0)
  local vezes = 1 if abate > 0 and total > abate then vezes = total / (total - abate) total = total - abate end
  local golpes = min(total, o.TotalDPS or 0)
  -- fogo e sangramento não acumulam: no chefe vale só o mais forte de cada. Ficam separados do resto, com o tempo que duram.
  local function de(k) local mh = o.MainHand or {} return min(max(0, total - golpes), o[k .. "DPS"] or 0), o[k .. "Duration"] or mh[k .. "Duration"] or 4 end
  local fogo, tFogo = de("Ignite") local sangue, tSangue = de("Bleed")
  local solto = max(0, total - golpes - fogo - sangue) * vezes
  total, golpes, fogo, sangue = total * vezes, golpes * vezes, fogo * vezes, sangue * vezes
  local unicos = { { k = "fogo", d = fogo, t = tFogo }, { k = "sangue", d = sangue, t = tSangue } }
  local c = DISPARO.CANAL[nome]
  if c and o.ChannelTime then local porGolpe = (o.AverageDamage or 0) * vezes local vv = GRILO_RITMO(nome, o)
    return { golpe = porGolpe, vel = vv, usos = vv, resto = solto, unicos = unicos, comb = porGolpe * vv + solto + fogo * min(1, vv * tFogo) + sangue * min(1, vv * tSangue) } end
  -- quem segura e solta no tempo certo: um uso dura a canalização inteira, não um tempo de ataque
  local solta = nome == "Snipe" or nome == "Gathering Storm" or nome == "Perfect Strike"
  -- Plasma Blast: carrega o tempo de ataque inteiro, solta (mais 35% dele) e só então recarrega; o Path of Building esquece a soltura
  local tiro = nome == "Plasma Blast" and (o.FiringRate or (o.MainHand or {}).FiringRate)
  if tiro and tiro > 0 and v > 0 then return { golpe = golpes / v, vel = v, usos = 1 / (1 / v + 0.35 / tiro), resto = solto, unicos = unicos, comb = total, semUnicos = total - fogo - sangue } end
  return { golpe = v > 0 and golpes / v or 0, vel = v, usos = not solta and o.Speed or v, resto = solto, unicos = unicos, comb = total, semUnicos = total - fogo - sangue }
end
-- Quantos lacaios da habilidade principal cabem: os que ficam vivos custam Espírito, então é todo o Espírito que sobra dividido pelo custo de um.
-- Zumbi pede cadáver ou carga de poder: contra um chefe só, três ao mesmo tempo. Companheiro é sempre um.
function DISPARO.lacaios(o)
  local nome, gi = DISPARO.gema() if not gi then return 1 end
  if nome == "Raise Zombie" then return 3 end
  if (gi.gemData.tagString or ""):find("Companion") then return 1 end
  local c = o.GriloCustoEspirito
  if not c or c <= 0 then return 1 end
  return max(0, 1 + floor((o.SpiritUnreserved or 0) / c))
end
-- Lacaio que fica vivo e bate sozinho pode ser a habilidade principal, mesmo com a etiqueta "Persistent".
function DISPARO.lacaioPrincipal(g) return g.gemType == "Minion" and ((g.grantedEffect.skillTypes or {})[SkillType.CreatesMinion] or #(g.grantedEffect.minionList or {}) > 0) and not (g.grantedEffect.description or ""):find("[Mm]ount") and true or false end
function DISPARO.gema() local g = grupo and grupo.gemList and grupo.gemList[1] return g and g.gemData and g.gemData.name, g end
-- dano por segundo de todas as partes juntas, e a lista do que cada uma soma
function DISPARO.somar(nome, gi, calc)
  local T, sets = DISPARO.PARTES.T[nome], #(gi.gemData.grantedEffectList and gi.gemData.grantedEffectList[#gi.gemData.grantedEffectList].statSets or gi.gemData.grantedEffect.statSets or {})
  local antesS, antesC, antesP = gi.statSet, gi.statSetCalcs, grupo.mainActiveSkill
  local med = {}
  local function m(s, p)
    local ch = (p or 1) .. ":" .. (s or 1) if med[ch] then return med[ch] end
    grupo.mainActiveSkill = p or 1 GRILO_PARTE(gi, s or 1)
    med[ch] = DISPARO.medida(calc() or {}, nome) return med[ch]
  end
  local usos = m(T.seq and T.seq[1][1] or T[1].s, T[1] and T[1].p).usos
  local total, lista = 0, {}
  local function por(s, p, v, n) total = total + v if v > 0 then for _, x in ipairs(lista) do if x.s == s and x.p == p then x.dps = x.dps + v return end end lista[#lista + 1] = { s = s, p = p, dps = v } end end
  local aflige = {}
  local function anota(s, p, k, taxa) for _, u in ipairs(k.unicos) do if u.d > 0 then aflige[#aflige + 1] = { k = u.k, d = u.d, u = min(1, taxa * u.t), s = s, p = p } end end end
  if T.seq then
    local t, q = 0, 0 for _, x in ipairs(T.seq) do t = t + x[2] / max(0.01, m(x[1]).usos) q = q + x[2] end usos = q / t
    for _, x in ipairs(T.seq) do local k = m(x[1]) por(x[1], 1, k.golpe * x[2] * (x[3] or 1) / t + k.resto * min(1, 4 * x[2] / t)) anota(x[1], 1, k, x[2] / t) end
  end
  usos = min(usos, T.max or 1e9)
  for _, e in ipairs(T) do local k = m(e.s, e.p)
    if e.comb then por(e.s, e.p, (k.semUnicos or k.comb) * e.comb) if k.semUnicos then anota(e.s, e.p, k, max(0.25, k.vel) * e.comb) end
    else
      local taxa = usos * (e.n or 1) if e.taxa then taxa = min(taxa, e.taxa) end
      local g = k.golpe if e.troca then g = max(0, g - m(e.troca).golpe) end
      por(e.s, e.p, g * taxa + (e.troca and 0 or k.resto * min(1, 4 * taxa)))
      if not e.troca then anota(e.s, e.p, k, taxa) end
    end
  end
  table.sort(aflige, function(x, y) return x.d > y.d end) -- o mais forte vale enquanto dura; o segundo só preenche o tempo que sobra
  local falta = { fogo = 1, sangue = 1 }
  for _, x in ipairs(aflige) do por(x.s, x.p, x.d * x.u * falta[x.k]) falta[x.k] = falta[x.k] * (1 - x.u) end
  gi.statSet, gi.statSetCalcs, grupo.mainActiveSkill = antesS, antesC, antesP
  return total * (T.fator or 1), lista, med
end
DISPARO.guardado = {}
function DISPARO.fator(o)
  local nome, gi = DISPARO.gema()
  if DISPARO.medindo or not nome then return nil end
  if not DISPARO.PARTES.T[nome] then return nil end
  local ch = nome .. ":" .. (gi.statSet and gi.statSet.index or 1) .. ":" .. (grupo.mainActiveSkill or 1)
  if DISPARO.guardado[ch] == nil or DISPARO.guardado.grupo ~= grupo then
    if DISPARO.guardado.grupo ~= grupo then DISPARO.guardado = { grupo = grupo } end
    DISPARO.medindo = true
    local ok, total = pcall(DISPARO.somar, nome, gi, function() return DISPARO.calcular(nil) end)
    local ok2, base = pcall(function() return DISPARO.medida(DISPARO.calcular(nil) or {}, nome).comb end)
    DISPARO.medindo = false
    DISPARO.guardado[ch] = ok and ok2 and base > 0 and total / base or 0
    if not (ok and ok2) then log("erro partes", nome, ok and base or total) end
  end
  return DISPARO.guardado[ch]
end
function DISPARO.dano(o, recarga)
  local mh = o.MainHand or o
  local fogo = (o.IgniteDPS or 0) * min(1, (o.IgniteDuration or mh.IgniteDuration or 4) / recarga)
  return (o.AverageDamage or 0) / recarga + fogo
end
zerarLigacoes = ligar.zerar
dps = function(o)
  if not o then return 0 end
  -- Com 1 de vida não há como pagar custo em vida (Sanguimancy da Blood Mage, Blood Magic...): a habilidade não sai.
  if o.ChaosInoculation and ((o.LifeCost or 0) >= 1 or (o.LifePerSecondCost or 0) >= 1 or (o.LifePercentCost or 0) > 0) then return 0 end
  local imp = IMPALE.atual()
  if imp and (o.TotalDPS or 0) > 0 then
    local g, mh = IMPALE.guardado(o, imp)
    return o.TotalDPS * IMPALE.golpes + g * math.sqrt(IMPALE.extracoes * IMPALE.golpes * max(0.1, mh.Speed or o.Speed or 1)) * (1 + (mh.GriloImpaleExtra or 0) / 200) * (1 + IMPALE.explosao())
  end
  local recarga = DISPARO.recarga() if recarga and recarga > 0 then return DISPARO.dano(o, recarga) end
  -- CombinedDPS é o número do próprio PoB (já trata canalização, cargas e DoT); TotalDPS só se ele faltar
  local function de(x) if (x.CombinedDPS or 0) > 0 then return x.CombinedDPS end return x.TotalDPS or 0 end
  local fator = DISPARO.fator(o)
  local v = fator and DISPARO.medida(o, (DISPARO.gema())).comb * fator or de(o) * DISPARO.teto(o)
  if o.Minion then v = max(v, de(o.Minion) * DISPARO.lacaios(o)) end
  if v ~= v or v == math.huge then v = 0 end
  return v
end
-- Teto pelo maior golpe que a build aguenta: com "perda de vida adiada" (Grasping Wounds), o TotalEHP do Path of Building dispara sem a build aguentar mais.
local function ehp(o)
  local e = o and o.TotalEHP or 1 if e ~= e or e == math.huge then e = 1 end
  local g, n = 0, 0
  for _, k in ipairs({ "Physical", "Fire", "Cold", "Lightning", "Chaos" }) do local v = o and o[k .. "MaximumHitTaken"] if v and v == v and v ~= math.huge and v > 0 then g = g + v n = n + 1 end end
  if n >= 3 then -- imune a um tipo (Chaos Inoculation): vale a média dos outros
    local passa = (1 - min(95, o.EvadeChance or 0) / 100) * (1 - min(90, o.EffectiveBlockChance or 0) / 100) * (1 - 0.4 * min(100, o.DeflectChance or 0) / 100)
    e = min(e, ((o.preventedLifeLossTotal or 0) > 0 and 1.3 or 4) * g / n / max(0.02, passa))
  end
  return e
end
-- Nota = dano e defesa juntos. Abaixo da meta de vida efetiva, cada perda de defesa pesa o dobro.
-- Meta de endgame baseada em builds reais (a de exemplo do poe.ninja tem 49 mil); escala com o nível.
local META_EHP = 25000
local PESO_EHP, PESO_FALTA = 0.8, 1.2
local function metaEhp() local L = (build and build.characterLevel) or NIVEL_FIM return META_EHP * (min(L, NIVEL_REF) / NIVEL_REF) ^ 2 + 1000 end
local PESO_ATR = 0 -- só para personagem real: ponto de atributo que falta tira nota
local ATRS = { "Str", "Dex", "Int" }
local function faltaAtributos(o) local f = 0 for _, k in ipairs(ATRS) do f = f + max(0, (o["Req" .. k] or 0) - (o[k] or 0)) end return f end
local buffsGulosos -- definido depois dos itens; usado por otimizarCandidato
local function nota(o)
  local e, m = ehp(o), metaEhp()
  -- rajada: dano enquanto o alvo está congelado, preso etc.; vale um quarto da luta
  local d = logn(dps(o) + 1) if o and o.GriloRajada then d = d + 0.25 * max(0, logn(o.GriloRajada + 1) - d) end
  -- acima de quatro vezes a meta a defesa já sobra: continua contando, mas pouco. Sem isso o endgame ia a 450 mil de vida efetiva em troca de dano.
  local teto = 4 * m
  return d + PESO_EHP * logn(min(e, teto) + 1) + 0.2 * logn(max(1, e / teto)) + PESO_FALTA * logn(min(e, m) / m) - (PESO_ATR > 0 and PESO_ATR * faltaAtributos(o) or 0)
end
local function calcular(override) return ligar.calcular(build.calcsTab:GetMiscCalculator(), override) end
DISPARO.calcular = function(x) return calcular(x) end

---------------------------------------------------------------- gemas
local function nivelGema(g, L)
  local n = 1
  for i, lv in ipairs(g.grantedEffect.levels) do if i <= 20 and (lv.levelRequirement or 0) <= L then n = i end end
  return n
end
local function nivelDoTier(g)
  local t = g.Tier or 1
  if g.grantedEffect.support then return TIER_SUPORTE[min(#TIER_SUPORTE, max(1, t))] end
  local lv = g.grantedEffect.levels[max(1, t)]
  return max(1, lv and lv.levelRequirement or 1, g.grantedEffect.fromItem and NIVEL_DONA[g.name] or 1)
end
local function instancia(g, nivel, qualidade)
  return { level = nivel, quality = qualidade or 0, count = 1, enabled = true, enableGlobal1 = true, enableGlobal2 = true,
    gemId = g.id, nameSpec = g.name, skillId = g.grantedEffectId, gemData = g }
end
-- Origem das habilidades sem gema própria (Tier 0): base de arma, ascensão ou item único.
local _origem
local function origemHabilidades()
  if _origem then return _origem end
  local base, asc = {}, {}
  for chave, b in pairs(data.itemBases) do
    if not tostring(chave):find("Unique") and not tostring(b.name or ""):find("Verisium") and not (b.flags and b.flags.unique) then
    for linha in ((b.implicit or "") .. "\n"):gmatch("([^\n]*)\n") do
      local nome = linha:match("Grants Skill: (.+)")
      if nome then
        nome = nome:gsub("^Level %b() ", ""):gsub("^Level %d+ ", ""):gsub(" Minion$", ""):gsub("%s+$", "")
        base[nome] = base[nome] or {}
        local bl = base[nome] local nb = b.name or chave TODAS[nome] = TODAS[nome] or {} TODAS[nome][nb] = true NIVEL_DONA[nome] = min(NIVEL_DONA[nome] or 99, b.req and b.req.level or 1) if #bl < 3 and not table.concat(bl, "|"):find(nb, 1, true) then bl[#bl + 1] = nb end
      end
    end
    end
  end
  if not (build and build.spec) then newBuild() end
  for _, node in pairs(build.spec.tree.nodes) do
    if node.ascendancyName then
      for _, l in ipairs(node.sd or node.stats or {}) do
        local nome = l:match("Grants Skill: (.+)")
        if nome then asc[nome:gsub("%s+$", "")] = node.ascendancyName end
      end
    end
  end
  _origem = { base = base, asc = asc, todas = TODAS }
  for _, g in pairs(data.gems) do if g.grantedEffect and g.grantedEffect.fromItem and base[g.name] then DONA[g.name] = base[g.name][1] end end
  -- várias bases podem dar a mesma habilidade (toda lança dá Spear Throw): vale a melhor que o nível permite, sempre a mesma
  function DISPARO.dona(gema, L)
    local m, mv
    for id, b in pairs(data.itemBases) do local n = b.name or id
      if TODAS[gema][n] and not id:find("Unique") and not id:find("Verisium") then
        local req = b.req and b.req.level or 1
        local v = b.weapon and b.weapon.PhysicalMin and (b.weapon.PhysicalMin + b.weapon.PhysicalMax) * (b.weapon.AttackRateBase or 1) + req * 0.01 or req
        if req > L then v = -req end
        if not mv or v > mv or v == mv and n < m then m, mv = n, v end
      end
    end
    return m or DONA[gema]
  end
  return _origem
end
local function permitidaSemGema(g)
  local o = origemHabilidades()
  if (g.Tier or 0) > 0 then return true end
  local id = g.id or ""
  if id:find("PlayerDefault") then return true end
  if o.base[g.name] or o.asc[g.name] then return true end
  return false
end

-- "Trigger" na etiqueta vale também para golpe que você mesmo dá e que dispara outra coisa junto (Viper Strike, Blade of Night).
-- Fica de fora o que nunca é usado por você e o que não causa dano no próprio uso (grito, bônus). "would Hit you": só age se o inimigo acertar você.
function DISPARO.serve(g)
  if g.gemType == "Warcry" and (g.tagString or ""):find("Trigger") then return false end
  if not (g.tagString or ""):find("Trigger") then return true end
  local st = g.grantedEffect.skillTypes or {}
  if st[SkillType.Triggered] or st[SkillType.InbuiltTrigger] or (g.grantedEffect.description or ""):find("would Hit you", 1, true) then return false end
  return (st[SkillType.Hit] or st[SkillType.ThrowsTrap]) and true or false
end
-- Habilidades cuja medida mudou em 2026-12-22: golpe com disparo junto e as que o Path of Building mostrava por golpe.
function DISPARO.refazer(g)
  if (g.tagString or ""):find("Trigger") then return true end
  for _, ge in ipairs(g.grantedEffectList or { g.grantedEffect }) do for _, set in ipairs(ge.statSets or {}) do for _, s in ipairs(set.stats or {}) do
    if s == "base_skill_show_average_damage_instead_of_dps" then return true end end end end
  return false
end
-- Lightning Warp: só explode o alvo que já está quase morto. Contra chefe não sustenta dano; fica para quem escolher pelo nome.
function DISPARO.soQuaseMorto(id) local g = data.gems[id] local d = g and g.grantedEffect.description or "" return (d:find("under the Cull threshold", 1, true) or d:find("only target Enemies in Culling range", 1, true)) and true or false end
local function ehDanoPrincipal(g)
  if g.grantedEffect.support or g.grantedEffect.hidden then return false, "interna" end
  local tipos = { Attack = true, Spell = true, Minion = true, Warcry = true, Totem = true, Trap = true, Channelling = true, Shapeshift = true, Blocking = true }
  if not tipos[g.gemType] or g.gemType == "Blocking" and g.name ~= "Resonating Shield" and g.name ~= "Shield Charge" then return false, "apoio" end
  if g.weaponRequirements and not REQ[g.weaponRequirements] then return false, "arma" end
  if g.name:find("DNT") or g.name:find("%[") then return false, "interna" end
  local t = g.tagString or ""
  if (t:find("Persistent") and not DISPARO.lacaioPrincipal(g)) or not DISPARO.serve(g) or t:find("Meta") then return false, t:find("Meta") and "encaixe" or t:find("Persistent") and "ligada" or "disparo" end
  -- "Conditional" (depois de juntar Glory, Combo ou cargas) entra no cálculo, mas o app só a usa se o jogador escolher: o PoB conta como se saísse sem parar
  -- habilidade de item único (sem gema, sem base de arma, sem ascensão): não entra
  if not permitidaSemGema(g) then return false, "item" end
  -- habilidade concedida por item único: não é uma gema que se pode escolher
  if g.grantedEffect.fromItem and not origemHabilidades().base[g.name] then return false, "item" end
  -- dano que depende de cadáver: some contra chefes e o PoB supõe cadáver sempre disponível
  if g.gemType ~= "Minion" then
    local d = g.grantedEffect.description or ""
    if d:find("^Consume a Corpse") or d:find("^Cause a Corpse") or d:find("^Mark a Corpse") or d:find("transforming Corpses") or d:find("devour a Corpse") then return false, "cadaver" end
  end
  return true
end
local function armasDaGema(g)
  if g.weaponRequirements then return REQ[g.weaponRequirements] end
  if (g.tagString or ""):find("Trap") then return { "dagger", "mace2", "quarterstaff" } end -- sem arma obrigatória; o dano vem da arma
  if g.gemType == "Minion" then return { "sceptre", "staff" } end
  if g.gemType == "Spell" or g.gemType == "Channelling" or g.gemType == "Totem" or g.gemType == "Trap" then return { "staff", "wand", "sceptre" } end
  return { "mace2", "quarterstaff" }
end
-- só funcionam depois de andar, juntar Combo, gastar vida de lacaio ou esperar; o Path of Building conta como se valessem em todo golpe
local COM_CONDICAO = { ["Hit and Run"] = true, ["Combo Finisher I"] = true, ["Combo Finisher II"] = true, ["Cadence"] = true, ["Minion Pact I"] = true, ["Minion Pact II"] = true }
-- linhagem com condição de uso: pede Combo, Glory, carga, rolagem ou alvo quase morto, e o Path of Building conta como se valesse em todo golpe
for _, n in ipairs({ "Garukhan's Resolve", "Zerphi's Infamy", "Meginord's Pride", "Vruun's Inevitability", "Varashta's Blessing", "Einhar's Beastrite", "Ngamahu's Fire", "Ratha's Assault", "Arakaali's Lust", "Tasalio's Rhythm", "Kurgal's Leash", "Arbiter's Ignition" }) do COM_CONDICAO[n] = true end
local SUPORTES, LINHAGEM = {}, {}
for _, g in pairs(data.gems) do
  if g.grantedEffect and g.grantedEffect.support and not g.grantedEffect.hidden and not g.name:find("DNT") then
    if (g.tagString or ""):find("Lineage") then if not COM_CONDICAO[g.name] then LINHAGEM[#LINHAGEM + 1] = g end elseif (g.Tier or 0) > 0 and not COM_CONDICAO[g.name] then --[[ sem tier: não sai de gema sem lapidar, origem desconhecida ]] SUPORTES[#SUPORTES + 1] = g end
  end
end
table.sort(SUPORTES, function(a, b) return a.name < b.name end)
local function gemaPorNome(nome)
  for _, g in pairs(data.gems) do if g.name == nome then return g end end
end

---------------------------------------------------------------- grupo principal
local function indiceGrupo() for i, gr in ipairs(build.skillsTab.socketGroupList) do if gr == grupo then return i end end return 1 end
-- Magias encaixadas dentro de uma gema Meta (Cast on...): fazem parte da habilidade e ficam no grupo ao remontar.
local JUNTO = {}
local function montarGrupo(g, nivel, suportes, extras, qualidade, corrompida)
  grupo = { label = "Principal", enabled = true, set1 = true, set2 = true, set3 = true, gemList = { instancia(g, nivel, qualidade or 20) }, mainActiveSkill = 1 }
  if DISPARO.ESTAGIOS[g.name] then grupo.gemList[1].skillStageCount = DISPARO.ESTAGIOS[g.name] grupo.gemList[1].skillStageCountCalcs = DISPARO.ESTAGIOS[g.name] end
  grupo.gemList[1].corruptLevel = tonumber(corrompida) -- nível a mais de gema corrompida
  for _, x in ipairs(JUNTO) do grupo.gemList[#grupo.gemList + 1] = x end
  for _, s in ipairs(suportes or {}) do grupo.gemList[#grupo.gemList + 1] = instancia(s, s.naturalMaxLevel or 1, 0) end
  local lista = { grupo }
  for _, e in ipairs(extras or {}) do lista[#lista + 1] = e end
  build.skillsTab.socketGroupList = lista
  for _, gr in ipairs(lista) do build.skillsTab:ProcessSocketGroup(gr) end
  build.mainSocketGroup = 1
  reconstruir()
  build.mainSocketGroup = indiceGrupo()
end
-- Parte que o golpe dispara de vez em quando (a explosão da Viper Strike): o Path of Building mostra o dano de uma explosão, não por segundo. Vale o golpe.
function DISPARO.secundaria(i)
  local g, x = grupo.gemList[1] and grupo.gemList[1].gemData, grupo.displaySkillList and grupo.displaySkillList[i]
  local ge = x and x.activeEffect and x.activeEffect.grantedEffect
  if not (g and ge) or ge == g.grantedEffect or not (g.tagString or ""):find("Trigger") then return false end
  return (g.grantedEffect.skillTypes or {})[SkillType.Hit] and (ge.skillTypes or {})[SkillType.Triggered] and true or false
end
-- Escolhe a melhor parte da habilidade (ex.: impacto x explosão).
local function melhorParte()
  local melhor, mv = 1, -1
  local n = grupo.displaySkillList and #grupo.displaySkillList or 1
  for i = 1, n do
    grupo.mainActiveSkill = i
    if not (i > 1 and DISPARO.secundaria(i)) then
      local v = dps(calcular(nil))
      if v > mv then mv, melhor = v, i end
    end
  end
  grupo.mainActiveSkill = melhor
  local gi = grupo.gemList[1]
  local sets = gi.gemData.grantedEffect.statSets
  local nomeG = DISPARO.gema()
  DISPARO.guardado = {}
  if DISPARO.PARTES.T[nomeG] then
    DISPARO.medindo = true
    local ok, _, lista = pcall(DISPARO.somar, nomeG, gi, function() return calcular(nil) end)
    DISPARO.medindo = false
    if ok then local mb = nil for _, x in ipairs(lista) do if (x.p or 1) == 1 and (not mb or x.dps > mb.dps) then mb = x end end
      grupo.mainActiveSkill = 1 GRILO_PARTE(gi, mb and mb.s or 1) end
  elseif sets and #sets > 1 then
    local mb, mvs = 1, -1
    for k = 1, #sets do
      GRILO_PARTE(gi, k)
      local v = dps(calcular(nil))
      if v > mvs then mvs, mb = v, k end
    end
    GRILO_PARTE(gi, mb)
  end
  reconstruir()
end
-- Um suporte pode ser de duas famílias ("Alignment, Additional Projectiles"): o jogo não aceita outro de nenhuma delas no mesmo grupo.
function DISPARO.repete(t, s) for f in (s.gemFamily or s.name):gmatch("[^,]+") do if t[f:match("^%s*(.-)%s*$")] then return true end end return false end
function DISPARO.marca(t, s) for f in (s.gemFamily or s.name):gmatch("[^,]+") do t[f:match("^%s*(.-)%s*$")] = true end end
local function suportesCompativeis(maxNivel)
  local ativa = grupo.displaySkillList and grupo.displaySkillList[1]
  local lista = {}
  if not ativa then return lista end
  for _, s in ipairs(SUPORTES) do
    if (not maxNivel or nivelDoTier(s) <= maxNivel) and calcLib.canGrantedEffectSupportActiveSkill(s.grantedEffect, ativa) then lista[#lista + 1] = s end
  end
  return lista
end
-- Suportes gulosos: a cada encaixe, testa todos os compatíveis e fica com o que mais sobe a nota.
local function suportesGulosos(n, maxNivel, proibidos, fixo) -- fixo: suporte que tem de ficar
  while #grupo.gemList > 1 + #JUNTO do table.remove(grupo.gemList) end
  reconstruir()
  local comp = suportesCompativeis(maxNivel)
  local escolhidos, familias = {}, {}
  if fixo then grupo.gemList[#grupo.gemList + 1] = instancia(fixo, fixo.naturalMaxLevel or 1, 0) DISPARO.marca(familias, fixo) escolhidos[1] = fixo end
  for _ = 1 + #escolhidos, n do
    local base = nota(calcular(nil))
    local melhor, mv
    for _, s in ipairs(comp) do
      if not DISPARO.repete(familias, s) and not (proibidos and proibidos[s.name]) then
        grupo.gemList[#grupo.gemList + 1] = instancia(s, s.naturalMaxLevel or 1, 0)
        local v = nota(calcular(nil))
        grupo.gemList[#grupo.gemList] = nil
        if v > base + 1e-4 and (not mv or v > mv) then mv, melhor = v, s end
      end
    end
    if not melhor then break end
    grupo.gemList[#grupo.gemList + 1] = instancia(melhor, melhor.naturalMaxLevel or 1, 0)
    DISPARO.marca(familias, melhor)
    escolhidos[#escolhidos + 1] = melhor
  end
  reconstruir()
  return escolhidos
end

---------------------------------------------------------------- atributos
-- Nós "Atributo" dão +5 em Força, Destreza ou Inteligência: primeiro cobrem o que gemas e itens exigem, o resto vai para o que mais ajuda.
local atributosLivres = 0
-- pref: 1, 2 ou 3 manda toda a sobra para um atributo; tabela { Str, Dex, Int } aplica a distribuição já fechada de uma build pronta.
-- DISPARO.PISO: o que outro conjunto de armas exige. A árvore é uma só, então a distribuição tem de servir aos dois.
local function acertarAtributos(pref)
  local ids = {}
  for id, node in pairs(build.spec.allocNodes) do if node.isAttribute then ids[#ids + 1] = id end end
  table.sort(ids)
  atributosLivres = 0
  local piso = DISPARO.PISO or {}
  local function falta() local o, f = calcular(nil), 0 for _, k in ipairs(ATRS) do f = f + max(0, max(o["Req" .. k] or 0, piso[k] or 0) - (o[k] or 0)) end return f end
  if #ids == 0 then return { 0, 0, 0 }, falta(), 1 end
  local function aplicar(n, resto)
    local k = 0
    for i = 1, 3 do for _ = 1, n[i] do k = k + 1 if ids[k] then build.spec:SwitchAttributeNode(ids[k], i) end end end
    while k < #ids do k = k + 1 build.spec:SwitchAttributeNode(ids[k], resto) end
    build.spec:BuildAllDependsAndPaths() reconstruir()
  end
  aplicar({ 0, 0, 0 }, 1)
  local o = calcular(nil)
  local tem = { (o.Str or 0) - 5 * #ids, o.Dex or 0, o.Int or 0 }
  local n, sobra = { 0, 0, 0 }, #ids
  for i, k in ipairs(ATRS) do n[i] = min(sobra, math.ceil(max(0, max(o["Req" .. k] or 0, piso[k] or 0) - tem[i]) / 5)) sobra = sobra - n[i] end
  atributosLivres = sobra
  if type(pref) == "table" then
    local fixos = { pref.Str or 0, pref.Dex or 0, pref.Int or 0 }
    if fixos[1] + fixos[2] + fixos[3] == #ids then aplicar(fixos, 1) return fixos, falta(), 1 end
    pref = nil
  end
  local melhor, mv = pref or 1, nil
  if sobra > 0 and not pref then for i = 1, 3 do aplicar(n, i) local v = nota(calcular(nil)) if not mv or v > mv + 1e-6 then mv, melhor = v, i end end end
  aplicar(n, melhor)
  n[melhor] = n[melhor] + sobra
  return n, falta(), melhor
end

-- Atributo que os pontos da árvore não cobrem vai para os itens, como um jogador faz: cada raro de armadura ou acessório
-- ainda tem uma vaga para uma linha de atributo (até +33 no nível 90). Sem isso a arma fica desligada no jogo, e o
-- Path of Building calcula o dano mesmo assim. Devolve as linhas postas, para remontar a build e para o guia dizer onde procurar.
local NOME_ATR = { Str = "Strength", Dex = "Dexterity", Int = "Intelligence" }
local ESPACOS_ATR = { "Ring 1", "Ring 2", "Amulet", "Belt", "Boots", "Gloves", "Helmet", "Body Armour" }
local function somarLinha(slot, linha)
  if not EQUIPADO[slot] then return false end
  equipar({ { slot = slot, raw = EQUIPADO[slot] .. "\n" .. linha } }) reconstruir()
  return true
end
local function atributosNosItens(L)
  local postas = {}
  for _, slot in ipairs(ESPACOS_ATR) do
    local o, k, f = calcular(nil), nil, 0
    for _, a in ipairs(ATRS) do local x = (o["Req" .. a] or 0) - (o[a] or 0) if x > f then k, f = a, x end end
    if not k then break end
    local linha = ("+%d to %s"):format(min(r(33 * min(1, (L or NIVEL_FIM) / NIVEL_REF)), math.ceil(f)), NOME_ATR[k])
    if somarLinha(slot, linha) then postas[#postas + 1] = { slot = slot, linha = linha } end
  end
  return postas
end

-- Ainda falta? Runa de atributo nos encaixes das armaduras (Greater, +12, liberada no nível 30). O equipamento modelo não usa runa nenhuma, então os encaixes estão livres.
DISPARO.RUNA = { Str = "Greater Robust Rune", Dex = "Greater Adept Rune", Int = "Greater Resolve Rune" }
function DISPARO.runasDeAtributo(postas)
  for _, slot in ipairs({ "Body Armour", "Body Armour", "Helmet", "Gloves", "Boots" }) do
    local o, k, f = calcular(nil), nil, 0
    for _, a in ipairs(ATRS) do local x = (o["Req" .. a] or 0) - (o[a] or 0) if x > f then k, f = a, x end end
    if not k then break end
    local linha = "+12 to " .. NOME_ATR[k]
    if somarLinha(slot, linha) then postas[#postas + 1] = { slot = slot, linha = linha, runa = DISPARO.RUNA[k] } end
  end
  return postas
end
-- Nível mais alto (até 20) em que a gema funciona com estes atributos e neste nível de personagem. nil: nem no nível 1.
function DISPARO.nivelLegal(g, o)
  local ls, mult = g.grantedEffect.levels, build.calcsTab.mainOutput.GlobalGemAttributeRequirements or 1 -- pontos como "Equipment and Skill Gems have 4% reduced Attribute Requirements"
  local db = build.calcsTab.mainEnv and build.calcsTab.mainEnv.modDB
  if db and db:Flag(nil, "GemAttributeRequirementsSatisfiedByHighestAttribute") then local m = max(o.Str or 0, o.Dex or 0, o.Int or 0) o = { Str = m, Dex = m, Int = m } end
  for i = 20, 1, -1 do local lv = ls[i]
    if lv and (lv.levelRequirement or 0) <= build.characterLevel then
      local ok = true
      for _, k in ipairs(ATRS) do if floor(calcLib.getGemStatRequirement(lv.levelRequirement or 0, g["req" .. k] or 0, false) * mult) > (o[k] or 0) then ok = false end end
      if ok then return i end
    end
  end
end
function DISPARO.pede(g, nivel)
  local lv, t = g.grantedEffect.levels[nivel] or {}, {}
  for _, k in ipairs(ATRS) do t[k] = calcLib.getGemStatRequirement(lv.levelRequirement or 0, g["req" .. k] or 0, false) end
  return t
end
function DISPARO.grupoDe(g, nivel) return { label = g.name, enabled = true, set1 = true, set2 = true, set3 = true, gemList = { instancia(g, nivel, 0) }, mainActiveSkill = 1 } end

---------------------------------------------------------------- árvore
-- Os conjuntos de armas dividem os mesmos pontos: conta o comum mais o maior conjunto.
local function pontosUsados() local p, a, _, _, w1, w2, w3 = build.spec:CountAllocNodes() return p - w1 - w2 - w3 + max(w1, w2, w3), a end
-- Pontos em que só um vale por vez: as maestrias da Master at Arms (uma por conjunto de armas, e só conta a do conjunto na mão)
-- e as opções de uma mesma tradição. O PoB deixa ligar todas juntas; o jogo não.
local function irmaos(node)
  local t = {}
  if node.isFreeAllocate and (node.dn or ""):find("^Weapon Mastery") then
    for _, n in pairs(build.spec.nodes) do if n.isFreeAllocate and n ~= node and n.ascendancyName == node.ascendancyName and (n.dn or ""):find("^Weapon Mastery") then t[#t + 1] = n end end
  elseif node.isMultipleChoiceOption then
    for _, p in ipairs(node.linked or {}) do if p.isMultipleChoice then for _, n in ipairs(p.linked) do if n.isMultipleChoiceOption and n ~= node then t[#t + 1] = n end end end end
  end
  table.sort(t, function(x, y) return x.id < y.id end)
  return t
end
local function candidatoValido(node, asc)
  if node.alloc or not node.path or #node.path == 0 or (node.pathDist or 1000) >= 1000 then return false end
  if node.type == "ClassStart" or node.type == "AscendClassStart" or node.type == "Mastery" then return false end
  -- com 1 de vida, adiar perda de vida não protege nada (e faz o número de defesa disparar)
  if VIDA1 then for _, l in ipairs(node.sd or {}) do if l:find("Life Loss from Hits is prevented", 1, true) then return false end end end
  -- encaixe de joia só interessa se o personagem já tem uma joia nele
  if node.type == "Socket" then local s = build.itemsTab.sockets[node.id] if not (s and (s.selItemId or 0) > 0) then return false end end
  -- ponto comum não pode sair de um ponto de conjunto de armas
  if node.pathRoot and (node.pathRoot.allocMode or 0) ~= 0 then return false end
  if asc then
    if node.ascendancyName ~= asc then return false end
    for _, n in ipairs(irmaos(node)) do if n.alloc then return false end end
    return true
  end
  return not node.ascendancyName
end
-- Opções que o Path of Building não mede: sem isto ficaria a primeira da lista, sirva ou não. A escolha sai da leitura do texto de cada uma.
local LEITURA = {
  [30726] = function(tags, o) -- Formative Years: lâminas pedem pancada no chão; a arena pede golpe físico; a areia pede derrubar o inimigo
    if tags:find("Slam") then return 19496 end
    local m, total = o.MainHand and o.MainHand.PhysicalHitAverage and o.MainHand or o, 0 -- ataque com arma guarda o golpe por mão
    for _, t in ipairs({ "Physical", "Fire", "Cold", "Lightning", "Chaos" }) do total = total + (m[t .. "HitAverage"] or 0) end
    if (m.PhysicalHitAverage or 0) > 0.3 * total then return 49529 end
    return 52303 end,
  [11312] = function(_, o) return (o.DeflectChance or 0) >= 50 and 176 or 7897 end, -- Into the Shadows: desviar sem ser visto só serve para quem já desvia muito
}
local function lerOpcoes()
  local tags, o, mudou = grupo.gemList[1].gemData.tagString or "", build.calcsTab.mainOutput, false
  for id, f in pairs(LEITURA) do
    local n = build.spec.nodes[id]
    if n and n.alloc and n.isMultipleChoiceVariant then
      local op, ov = f(tags, o), (build.spec.hashOverrides or {})[id]
      if not ov or ov.variantEffectId ~= op then
        local antes, volta = nota(calcular(nil)), ov and ov.variantEffectId
        build.spec:SwitchVariantNode(id, op) reconstruir()
        if volta and nota(calcular(nil)) < antes - 1e-3 then build.spec:SwitchVariantNode(id, volta) reconstruir() else mudou = true log("opção lida", n.dn, op) end
      end
    end
  end
  return mudou
end
-- Só ataque que repete ganha com a Bombardment; os contínuos recomeçam em vez de somar.
local function repete()
  local s = build.calcsTab.mainEnv and build.calcsTab.mainEnv.player.mainSkill local t = s and s.skillTypes or {}
  return t[SkillType.Barrageable] and not t[SkillType.Sustained] and true or false
end
-- Mede cada opção de cada grupo de irmãos ligado. Com "trocar", fica com a melhor.
local function medirEscolhas(ordemAsc, trocar)
  local feitos, saida, lista = {}, {}, {}
  for _, n in pairs(build.spec.nodes) do if n.ascendancyName and (n.isFreeAllocate or n.isMultipleChoiceOption) and (n.alloc or (n.path and #n.path == 1)) then lista[#lista + 1] = n end end
  table.sort(lista, function(x, y) if (x.alloc and 1 or 0) ~= (y.alloc and 1 or 0) then return x.alloc and true or false end return x.id < y.id end)
  for _, n in ipairs(lista) do if not feitos[n.id] then
    local g = irmaos(n)
    if #g > 0 then
      table.insert(g, 1, n) for _, x in ipairs(g) do feitos[x.id] = true end
      local atual = n.alloc and n or nil
      local tira = atual and { [atual] = true } or nil
      local vazio = calcular({ removeNodes = tira })
      local d0, e0, melhor, mv = max(1, dps(vazio)), max(1, ehp(vazio)), nil, nil
      local r = { tipo = n.isFreeAllocate and "maestria" or "tradicao", opcoes = {} }
      for _, x in ipairs(g) do
        local o = x == atual and calcular(nil) or calcular({ removeNodes = tira, addNodes = { [x] = true } })
        local v = nota(o)
        local extra = (x.dn == "Weapon Mastery: Bombardment" and repete()) and 1.2 or 1
        v = v + logn(extra)
        r.opcoes[#r.opcoes + 1] = { estimado = extra > 1 or nil, id = x.id, nome = x.dn, dano = math.floor(1000 * (extra * dps(o) / d0 - 1) + 0.5) / 10, defesa = math.floor(1000 * (ehp(o) / e0 - 1) + 0.5) / 10 }
        if not mv or v > mv + 1e-3 then melhor, mv = x, v end
      end
      if trocar and melhor ~= atual then
        if atual then build.spec:DeallocSingleNode(atual) end
        melhor.alloc = true melhor.allocMode = 0 build.spec.allocNodes[melhor.id] = melhor
        build.spec:BuildAllDependsAndPaths() reconstruir()
        local posto = false
        for _, p in ipairs(ordemAsc or {}) do
          for i, id in ipairs(p.caminho) do if atual and id == atual.id then p.caminho[i] = melhor.id posto = true end end
          if atual and p.alvo == atual.id then p.alvo, p.nome = melhor.id, melhor.dn end
        end
        for _, p in ipairs(ordemAsc or {}) do for _, id in ipairs(p.caminho) do if id == melhor.id then posto = true end end end
        if ordemAsc and not posto then ordemAsc[#ordemAsc + 1] = { alvo = melhor.id, nome = melhor.dn, tipo = melhor.type, caminho = { melhor.id }, ganho = 0 } end
        log("escolha trocada", atual and atual.dn or "nenhuma", "por", melhor.dn)
        atual = melhor
      end
      r.fica = atual and atual.id or nil
      saida[#saida + 1] = r
    end
  end end
  return saida
end
-- Pontos de ascensão com opções (Choice of Power, Veil of Night...): a opção muda o efeito, então é testada e guardada.
local function variantesDe()
  local t = {}
  for id, ov in pairs(build.spec.hashOverrides or {}) do if ov.variantEffectId and build.spec.allocNodes[id] then t[tostring(id)] = ov.variantEffectId end end
  return t
end
local function comVariantes(v)
  local t = {}
  for id, e in pairs(v or {}) do t[tonumber(id)] = { variantEffectId = e } end
  return t
end
local function melhorVariante(node, medir)
  local n = build.spec.nodes[node.id]
  local melhor, mv
  for _, op in ipairs(node.options) do
    if build.spec:SwitchVariantNode(node.id, op.effectId) then
      local ok, v = pcall(medir)
      if ok and (not mv or v > mv) then mv, melhor = v, op.effectId end
    end
  end
  if melhor then build.spec:SwitchVariantNode(node.id, melhor) end
  return mv
end
-- Guloso preguiçoso: recalcula todos de tempos em tempos e só os melhores nas outras rodadas.
local function arvoreGulosa(limite, asc, ordem)
  local valores, rodada, banidos, voltas = {}, 0, {}, 0
  while true do
    voltas = voltas + 1
    if voltas > 400 then log("limite de voltas atingido") break end
    local usados, usadosAsc = pontosUsados()
    local resta = asc and (limite - usadosAsc) or (limite - usados)
    if resta <= 0 then break end
    rodada = rodada + 1
    local base = nota(calcular(nil))
    local lista = {}
    for _, node in pairs(build.spec.nodes) do
      if not banidos[node.id] and candidatoValido(node, asc) and #node.path <= min(asc and 4 or 9, resta) then lista[#lista + 1] = node end
    end
    table.sort(lista, function(x, y) return x.id < y.id end)
    local completo = asc or rodada % (DISPARO.rapido and 12 or 5) == 1
    if not completo then
      table.sort(lista, function(x, y) local a, b = valores[x.id] or 1e9, valores[y.id] or 1e9 if a ~= b then return a > b end return x.id < y.id end)
      for i = #lista, 41, -1 do lista[i] = nil end
    end
    local melhor, mv
    for _, node in ipairs(lista) do
      local add, escolha = {}, nil
      for _, p in ipairs(node.path) do add[p] = true if p.isMultipleChoiceVariant and p.options then escolha = p end end
      local function medir() return nota(calcular({ addNodes = add })) end
      local v = ((escolha and melhorVariante(escolha, medir) or medir()) - base) / #node.path
      if asc then v = v + ligar.bonusAscensao(node, nota, calcular, base, v * #node.path) / #node.path end
      valores[node.id] = v
      if not mv or v > mv then mv, melhor = v, node end
    end
    if not melhor then break end
    -- de tempos em tempos, compra junto quem cria e quem usa, mesmo que um só não valha nada sem o outro
    if not asc and rodada % 10 == 1 and not ligar.desligado and not DISPARO.rapido then
      local pac = ligar.melhorPacote(nota, calcular, base, resta, function(n) return not banidos[n.id] and candidatoValido(n, nil) end)
      if pac then log("melhor pacote", pac.id, pac.pontos, ("%.4f contra %.4f"):format(pac.valor, mv)) end
      if pac and pac.valor > mv * 1.02 then
        local antesP = pontosUsados()
        log("pacote", pac.id, pac.pontos, "pontos", ("%.4f contra %.4f"):format(pac.valor, mv)) for _, n in ipairs(pac.alvos) do log("   ", n.dn) end
        for _, n in ipairs(pac.alvos) do if not n.alloc and n.path and #n.path > 0 and #n.path <= limite - pontosUsados() then
          local c = {} for i = #n.path, 1, -1 do c[#c + 1] = n.path[i].id end
          build.spec:AllocNode(n) build.spec:BuildAllDependsAndPaths()
          if n.alloc then ordem[#ordem + 1] = { alvo = n.id, nome = n.dn, tipo = n.type, caminho = c, ganho = pac.valor, liga = pac.id } end
        end end
        reconstruir()
        if pontosUsados() > antesP then goto proximo end
      end
    end
    if mv <= 0 and not completo then
      valores = {} rodada = 0
    else
      local caminho = {}
      for i = #melhor.path, 1, -1 do caminho[#caminho + 1] = melhor.path[i].id end
      do
        local o, pior, pv = build.calcsTab.mainOutput, 1, 0
        for i, k in ipairs(ATRS) do local d = (o["Req" .. k] or 0) - (o[k] or 0) if d > pv then pv, pior = d, i end end
        build.spec.attributeIndex = pior
      end
      local antes = select(asc and 2 or 1, pontosUsados())
      build.spec:AllocNode(melhor)
      build.spec:BuildAllDependsAndPaths()
      reconstruir()
      if select(asc and 2 or 1, pontosUsados()) <= antes then banidos[melhor.id] = true log("nó não alocou; ignorando", melhor.dn) goto proximo end
      ordem[#ordem + 1] = { alvo = melhor.id, nome = melhor.dn, tipo = melhor.type, caminho = caminho, ganho = mv }
      if mv <= 0 then log("sem ganho positivo; preenchendo", melhor.dn) end
    end
    ::proximo::
  end
end

local function nosAlocados(asc)
  local t = {}
  for id, node in pairs(build.spec.allocNodes) do
    if node.type ~= "ClassStart" and node.type ~= "AscendClassStart" and ((asc and node.ascendancyName) or (not asc and not node.ascendancyName)) then t[#t + 1] = id end
  end
  return t
end

---------------------------------------------------------------- etapa A: todas as habilidades com todas as armas, sem árvore
local function etapaA(saida, filtro, parte)
  novoBuild()
  build.characterLevel = NIVEL_FIM build.characterLevelAutoMode = false
  equipar(itensArmadura("Ranger", NIVEL_FIM))
  local res, n = {}, 0
  local gemas = {}
  for _, g in pairs(data.gems) do if ehDanoPrincipal(g) and (not filtro or (filtro == "Refazer" and DISPARO.refazer(g)) or (filtro == "Conditional" and (g.tagString or ""):find("Conditional")) or g.name:find(filtro)) then gemas[#gemas + 1] = g end end
  table.sort(gemas, function(a, b) if a.name ~= b.name then return a.name < b.name end return a.id < b.id end)
  do local unicas, visto = {}, {} for _, g in ipairs(gemas) do if not visto[g.name] then visto[g.name] = true unicas[#unicas + 1] = g end end gemas = unicas end
  if parte then local x = {} for i, g in ipairs(gemas) do if i % parte[2] == parte[1] then x[#x + 1] = g end end gemas = x end
  log("habilidades candidatas", #gemas)
  for _, g in ipairs(gemas) do
    for _, arma in ipairs(armasDaGema(g)) do
      local itens = itensArma(arma, NIVEL_FIM, elementoTags(g.tagString), g.name)
      if itens then
        limparArmas() equipar(itens)
        local ok, erro = pcall(function()
          montarGrupo(g, 20, {})
          melhorParte()
          local sup = suportesGulosos(3)
          local o = calcular(nil)
          local nomes = {} for _, s in ipairs(sup) do nomes[#nomes + 1] = s.name end
          res[#res + 1] = { gema = g.name, id = g.id, arma = arma, dps = dps(o), ehp = ehp(o), nota = nota(o), suportes = nomes, tipo = g.gemType, tags = g.tagString }
        end)
        n = n + 1
        if not ok then log("erro", g.name, arma, erro) end
        if n % 25 == 0 then log("etapaA", n, g.name, arma) gravar(saida, { resultados = res, parcial = true }) end
      end
    end
  end
  table.sort(res, function(a, b) return a.nota > b.nota end)
  gravar(saida, { resultados = res, nivel = NIVEL_FIM })
  log("fim etapaA", #res)
end

---------------------------------------------------------------- etapa por ascensão
local function preparar(classe, asc, L)
  novoBuild()
  build.characterLevel = L build.characterLevelAutoMode = false
  local tree = build.spec.tree
  local ai = tree.ascendNameMap[asc]
  build.spec:ImportFromNodeList(nil, tree.classNameMap[classe], ai and ai.ascendClassId or 0, 0, {}, {}, {}, {}, "1_0")
  equipar(DISPARO.corpo(classe, asc, L))
end

local function nosDaAscensao(asc)
  local t = {}
  for _, node in pairs(build.spec.nodes) do
    if node.ascendancyName == asc and node.type ~= "AscendClassStart" and not node.isAscendancyStart then t[node] = true end
  end
  return t
end

local function listaCurta(A, n)
  local escolha, vistos = {}, {}
  local function por(f, k)
    local c = 0
    for _, e in ipairs(A) do
      if c >= k then break end
      local chave = e.gema .. "|" .. e.arma
      if f(e) and not vistos[chave] then vistos[chave] = true escolha[#escolha + 1] = e c = c + 1 end
    end
  end
  por(function() return true end, n)
  for arma in pairs(ARMAS) do por(function(e) return e.arma == arma end, 2) end
  por(function(e) return e.tipo == "Minion" end, 4)
  por(function(e) return e.tipo == "Spell" end, 4)
  return escolha
end

-- Pega o keystone primeiro: o resto da árvore já é escolhido sabendo que a defesa é escudo.
local function pegarKeystone(id, ordem)
  local n = build.spec.nodes[id]
  if not n then return false end
  if n.alloc then return true end
  if not n.path or #n.path == 0 then return false end
  local caminho = {} for i = #n.path, 1, -1 do caminho[#caminho + 1] = n.path[i].id end
  build.spec:AllocNode(n) build.spec:BuildAllDependsAndPaths() reconstruir()
  if ordem then ordem[#ordem + 1] = { alvo = n.id, nome = n.dn, tipo = n.type, caminho = caminho, ganho = 0 } end
  return n.alloc and true or false
end
-- Custo de mana na gema (na Blood Mage vira custo de vida). Lido da gema, porque o resultado de algumas, como Plasma Blast, vem sem custo.
local function custaMana(g)
  for _, ge in ipairs(g.grantedEffectList or { g.grantedEffect }) do
    local lv = ge.levels and (ge.levels[20] or ge.levels[#ge.levels])
    if lv and lv.cost and (lv.cost.Mana or 0) > 0 then return true end
  end
  return false
end
-- Depois da árvore e dos suportes prontos: refaz a ascensão sabendo da árvore e troca os pontos que renderam pouco.
local function soAlocados(ordem)
  local nova, nos = {}, build.spec.nodes
  for _, p in ipairs(ordem) do
    local c = {} for _, id in ipairs(p.caminho) do if nos[id] and nos[id].alloc then c[#c + 1] = id end end
    if #c > 0 then
      p.caminho = c
      if not (nos[p.alvo] and nos[p.alvo].alloc) then local u = nos[c[#c]] p.alvo, p.nome, p.tipo = u.id, u.dn, u.type end
      nova[#nova + 1] = p
    end
  end
  return nova
end
-- A troca de pontos pode deixar um passo dependendo de outro que só vem depois. Puxa para ele os pontos que faltam:
-- cada começo da ordem (as fases e o segundo conjunto cortam a lista) volta a ser uma árvore ligada. O total não muda.
-- Ponto trancado (Path of the Renegade) também espera: quem o destrava vem antes, puxado de onde estiver.
local function ligarOrdem(ordem)
  local nos, total, dono, tem, nova = build.spec.nodes, {}, {}, { [build.spec.curClass.startNodeId] = true }, {}
  for _, p in ipairs(ordem) do dono[p.alvo] = p for _, id in ipairs(p.caminho) do total[id] = true end end
  local function chaves(id) local u = nos[id].unlockConstraint return u and u.nodes or {} end
  local function aberto(id) for _, k in ipairs(chaves(id)) do if not tem[k] and not (nos[k].ascendancyName and nos[k].alloc) then return false end end return true end
  local function encosta(id) if not aberto(id) then return false end for _, o in ipairs(nos[id].linked) do if tem[o.id] then return true end end return false end
  for _, p in ipairs(ordem) do
    local c, falta = {}, {}
    for _, id in ipairs(p.caminho) do if not tem[id] then
      for _, k in ipairs(chaves(id)) do if total[k] and not tem[k] then falta[#falta + 1] = k end end
      falta[#falta + 1] = id
    end end
    local function pega(id)
      if tem[id] then return end
      tem[id] = true c[#c + 1] = id
      local d = dono[id]
      if d and d ~= p then nova[#nova + 1] = { alvo = id, nome = d.nome, tipo = d.tipo, ganho = d.ganho, liga = d.liga, caminho = c } c = {} end
    end
    while true do
      local resta, mudou = {}, false
      for _, id in ipairs(falta) do if not tem[id] then if encosta(id) then pega(id) mudou = true else resta[#resta + 1] = id end end end
      falta = resta
      if #falta == 0 then break end
      if not mudou then -- caminho mais curto, só pelos pontos da build, até um dos que faltam
        local alvo, de, fila = {}, {}, {}
        for _, id in ipairs(falta) do alvo[id] = true end
        for id in pairs(tem) do fila[#fila + 1] = id de[id] = 0 end
        table.sort(fila)
        local achou, i = nil, 1
        while fila[i] and not achou do
          for _, o in ipairs(nos[fila[i]].linked) do
            if total[o.id] and not de[o.id] and (o.id ~= CI or alvo[CI]) and aberto(o.id) then de[o.id] = fila[i] if alvo[o.id] then achou = o.id break end fila[#fila + 1] = o.id end
          end
          i = i + 1
        end
        if not achou then for _, id in ipairs(falta) do pega(id) end break end -- começo de outra classe (Path Seeker)
        local rota = {} while achou ~= 0 and not tem[achou] do table.insert(rota, 1, achou) achou = de[achou] end
        for _, id in ipairs(rota) do pega(id) end
      end
    end
    if #c > 0 then
      local temAlvo for i, id in ipairs(c) do if id == p.alvo then temAlvo = i end end
      if temAlvo then table.insert(c, table.remove(c, temAlvo)) else local u = nos[c[#c]] p.alvo, p.nome, p.tipo = u.id, u.dn, u.type end
      p.caminho = c nova[#nova + 1] = p
    end
  end
  return nova
end
local function copiarOrdem(t) local c = {} for i, p in ipairs(t) do c[i] = {} for k, v in pairs(p) do c[i][k] = v end end return c end
local ciclo -- grilo-ciclo.lua: habilidades que gastam um recurso
local OBRIGA = {} -- pontos que a build não pode perder: são a fonte do recurso que a habilidade gasta
local function pegarFonte(id, ordem) -- pega o ponto já com a opção que dá o recurso
  if not pegarKeystone(id, ordem) then return false end
  if type(OBRIGA[id]) == "number" then build.spec:SwitchVariantNode(id, OBRIGA[id]) reconstruir() end
  return true
end
-- Volta a árvore para uma fotografia. O PoB passa a usar (e a mexer em) as opções escolhidas da própria fotografia:
-- sem a cópia, a segunda volta para o mesmo ponto perde a opção de pontos como Defensive Styles.
local function restaurar(e)
  local c = {} for k, v in pairs(e) do c[k] = v end
  c.hashOverrides = copyTable(e.hashOverrides, true)
  build.spec:RestoreUndoState(c) build.spec:BuildAllDependsAndPaths() reconstruir()
end
-- Tira da árvore os pontos que menos rendem (até "maximo"), para gastar de novo. Devolve quantos soltou.
local function soltarFracos(n0, maximo)
  local perdas = {}
  for _, n in pairs(build.spec.allocNodes) do if not n.ascendancyName and (n.type == "Normal" or n.type == "Notable") and n.depends and #n.depends > 0 and #n.depends <= 6 then
    local t, ok = {}, true
    for _, d in ipairs(n.depends) do t[d] = true if d.type == "Keystone" or d.type == "Socket" or d.ascendancyName or OBRIGA[d.id] then ok = false end end
    if ok then perdas[#perdas + 1] = { n = n, t = t, k = #n.depends, v = (n0 - nota(calcular({ removeNodes = t }))) / #n.depends } end
  end end
  table.sort(perdas, function(a, b) if a.v ~= b.v then return a.v < b.v end return a.n.id < b.n.id end)
  local meio = perdas[math.ceil(#perdas / 2)]
  local livres, fora = 0, {}
  for _, p in ipairs(perdas) do
    if livres >= maximo or p.v > meio.v * 0.8 then break end
    local livre = true for d in pairs(p.t) do if fora[d] then livre = false end end
    if livre then for d in pairs(p.t) do fora[d] = true end livres = livres + p.k end
  end
  if livres > 0 then
    -- Um ponto que muda regra pode estar ligado por dois caminhos: soltar cada um parece seguro, soltar os dois o derruba.
    -- Então solta tudo, confere, e se algum caiu refaz um a um, pulando o que derruba.
    local fixos = {} for id, n in pairs(build.spec.allocNodes) do if n.type == "Keystone" or n.type == "Socket" or OBRIGA[id] then fixos[#fixos + 1] = id end end
    local function caiu() for _, id in ipairs(fixos) do if not build.spec.allocNodes[id] then return true end end return false end
    local function solta(t) for d in pairs(t) do d.alloc = false build.spec.allocNodes[d.id] = nil end build.spec:BuildAllDependsAndPaths() end
    local e0 = build.spec:CreateUndoState()
    solta(fora)
    if caiu() then
      restaurar(e0) livres = 0 local feito = {}
      for _, p in ipairs(perdas) do
        local inteiro = next(p.t) ~= nil for d in pairs(p.t) do if not fora[d] or feito[d] or not build.spec.allocNodes[d.id] then inteiro = false end end
        if inteiro then
          local e = build.spec:CreateUndoState()
          solta(p.t)
          if caiu() then restaurar(e) else livres = livres + p.k for d in pairs(p.t) do feito[d] = true end end
        end
      end
      log("soltar um a um: um ponto que muda regra ia cair", livres)
    end
    reconstruir()
  end
  return livres
end
-- Pares que só rendem juntos: um suporte cria um efeito (sangra, quebra armadura, cega...) e pontos da árvore aproveitam.
-- Sozinho, cada lado parece fraco e a busca de uma peça por vez não pega nenhum. Aqui o par entra inteiro, a árvore é refeita em volta dele,
-- e só fica se a build toda melhorar. Qual efeito cada suporte cria sai do próprio cálculo (grilo-ligar.lua), não de lista.
local PARES = 3
local function combinar(pontos, ordem, s, proibe)
  local antes = {} do local f, r = ligar.ativos() for id in pairs(f) do antes[id] = true end for id in pairs(r) do antes[id] = true end end
  local n0, relato = nota(calcular(nil)), {}
  local cheios = #s >= 5
  local tem = {} for _, x in ipairs(s) do DISPARO.marca(tem, x) end
  -- lugar que o suporte novo ocupa: o do suporte que menos faz falta
  local vaga, pior
  if cheios then for i = 2 + #JUNTO, #grupo.gemList do
    local x = table.remove(grupo.gemList, i) local v = nota(calcular(nil)) table.insert(grupo.gemList, i, x)
    if not pior or v > pior then pior, vaga = v, i end
  end end
  local usam = {} -- efeito -> notáveis perto da build que aproveitam
  for _, n in pairs(build.spec.nodes) do if n.type == "Notable" and not n.alloc and not n.ascendancyName and n.path and #n.path > 0 and #n.path <= 12 then
    for id in pairs(ligar.papel(n).usa) do if not antes[id] then usam[id] = usam[id] or {} table.insert(usam[id], n) end end
  end end
  for _, l in pairs(usam) do table.sort(l, function(a, b) if #a.path ~= #b.path then return #a.path < #b.path end return a.id < b.id end) end
  local tenta = {}
  for _, x in ipairs(suportesCompativeis(nil)) do if not DISPARO.repete(tem, x) and not (proibe and proibe[x.name]) then
    local sai = vaga and table.remove(grupo.gemList, vaga)
    grupo.gemList[#grupo.gemList + 1] = instancia(x, x.naturalMaxLevel or 1, 0)
    local o = calcular(nil)
    local firme, rajada = ligar.estadosDe(o)
    local novos, add, k = {}, {}, 0
    for _, t in ipairs({ firme, rajada }) do for id in pairs(t) do if not antes[id] and usam[id] then novos[#novos + 1] = id end end end
    table.sort(novos)
    for _, id in ipairs(novos) do for i = 1, math.min(4, #usam[id]) do if not add[usam[id][i]] then add[usam[id][i]] = true k = k + 1 end end end
    local v = k > 0 and nota(calcular({ addNodes = add }))
    table.remove(grupo.gemList)
    if sai then table.insert(grupo.gemList, vaga, sai) end
    if v then
      local sem = nota(calcular({ addNodes = add })) -- os mesmos pontos sem o efeito: a diferença é o que o par vale
      tenta[#tenta + 1] = { s = x, novos = novos, vale = v - sem, efeito = table.concat(novos, "+") }
    end
  end end
  table.sort(tenta, function(a, b) if a.vale ~= b.vale then return a.vale > b.vale end return a.s.name < b.s.name end)
  local function guarda() local g = {} for i, x in ipairs(grupo.gemList) do g[i] = x end return { spec = build.spec:CreateUndoState(), gemas = g } end
  local function volta(e)
    for i = #grupo.gemList, 1, -1 do grupo.gemList[i] = nil end for i, x in ipairs(e.gemas) do grupo.gemList[i] = x end
    restaurar(e.spec)
  end
  local e0, visto, feitos = guarda(), {}, 0
  local mn, me, mo, ms = n0, e0, ordem, s
  for _, t in ipairs(tenta) do
    if feitos >= PARES or t.vale <= -0.5 then break end
    if not visto[t.efeito] then -- um suporte por efeito: o melhor deles
      visto[t.efeito] = true feitos = feitos + 1
      volta(e0)
      suportesGulosos(5, nil, proibe, t.s)
      soltarFracos(nota(calcular(nil)), 24)
      local nova = soAlocados(copiarOrdem(ordem))
      arvoreGulosa(pontos, nil, nova)
      local com = suportesGulosos(5, nil, proibe) -- agora livre: se o suporte do par não se paga, sai aqui
      melhorParte()
      local n1, fica = nota(calcular(nil)), false for _, x in ipairs(com) do fica = fica or x.name == t.s.name end
      log("par", t.s.name, t.efeito, "vale", t.vale, "build", n0, n1, fica and "ficou" or "o suporte saiu")
      relato[#relato + 1] = { suporte = t.s.name, efeitos = t.novos, antes = n0, depois = n1, ficou = fica }
      if n1 > mn + 1e-3 and (not VIDA1 or build.spec.allocNodes[CI] and nova[1].alvo == CI) then mn, me, mo, ms = n1, guarda(), nova, com end
    end
  end
  if feitos > 0 then volta(me) melhorParte() end
  return mo, ms, relato
end
local function revisar(asc, pontos, ordemAsc, ordem)
  local function guarda() return build.spec:CreateUndoState() end
  local volta = restaurar
  local n0, e0 = nota(calcular(nil)), guarda()
  do
    for id, n in pairs(build.spec.allocNodes) do if n.ascendancyName and n.type ~= "AscendClassStart" and (not n.isFreeAllocate or #irmaos(n) > 0) then n.alloc = false build.spec.allocNodes[id] = nil end end
    build.spec:BuildAllDependsAndPaths() reconstruir()
    local nova = {} for id in pairs(OBRIGA) do if build.spec.nodes[id] and build.spec.nodes[id].ascendancyName then pegarFonte(id, nova) end end arvoreGulosa(8, asc, nova)
    local n1 = nota(calcular(nil))
    log("ascensão refeita", n0, n1)
    if n1 > n0 + 1e-3 then n0, e0, ordemAsc = n1, guarda(), nova else volta(e0) end
  end
  if not VIDA1 then
    local livres = soltarFracos(n0, 16)
    if livres > 0 then
      local nova = soAlocados(copiarOrdem(ordem))
      arvoreGulosa(pontos, nil, nova)
      local n1 = nota(calcular(nil))
      log("troca de pontos fracos", livres, n0, n1)
      if n1 > n0 + 1e-3 then ordem = nova else volta(e0) end
    end
  end
  return ordemAsc, ordem
end
local otimizarCandidato
-- Alguns suportes desligam ligações inteiras (Elemental Focus impede Shock, Ignite e Chill). A busca os escolhe cedo e nunca vê o outro lado:
-- então monta a build dos dois jeitos e fica com a melhor.
local DESLIGA = { "Elemental Focus" }
local function doisJeitos(classe, asc, cand, pontos)
  local a = otimizarCandidato(classe, asc, cand, pontos)
  if ligar.desligado then return a end
  local proibe, tem = {}, false for n in pairs(cand.proibe or {}) do proibe[n] = true end
  for _, n in ipairs(DESLIGA) do proibe[n] = true for _, s in ipairs(a.suportes) do if s == n then tem = true end end end
  if not tem then return a end
  local c = {} for k, v in pairs(cand) do c[k] = v end c.proibe = proibe
  local ok, b = pcall(otimizarCandidato, classe, asc, c, pontos)
  if not ok then log("erro no outro jeito", b) return a end
  log("com Elemental Focus", a.nota, a.dps, "com ailments", b.nota, b.dps)
  if b.nota > a.nota then b.outroJeito = { dps = a.dps, ehp = a.ehp } return b end
  a.outroJeito = { dps = b.dps, ehp = b.ehp, ailments = true }
  return a
end
otimizarCandidato = function(classe, asc, cand, pontos)
  preparar(classe, asc, NIVEL_FIM)
  local g = data.gems[cand.id]
  origemHabilidades()
  local itensA = itensArma(cand.arma, NIVEL_FIM, elementoTags(g.tagString), g.name)
  equipar(itensA)
  local sup = {} for _, nome in ipairs(cand.suportes) do sup[#sup + 1] = gemaPorNome(nome) end
  montarGrupo(g, 20, sup)
  melhorParte()
  if cand.proibe then suportesGulosos(3, nil, cand.proibe) melhorParte() end
  local ordemAsc, ordem = {}, {}
  if VIDA1 then
    if not pegarKeystone(CI, ordem) then error("sem caminho até Chaos Inoculation") end
    local o = calcular(nil) if dps(o) <= 0 or (asc == "Blood Mage" and custaMana(g)) then error("com 1 de vida esta habilidade não sai: custa " .. tostring(o.LifeCost) .. " de vida") end
    log("vida 1: caminho", #ordem[1].caminho, "escudo", o.EnergyShield)
    -- Blood Mage: o roubo de vida do dano mágico é o que enche o escudo (Essentia Sanguis converte), então ele vem antes
    if asc == "Blood Mage" then pegarKeystone(23416, ordemAsc) end
  end
  if PACOTE then
    if not PACOTE.armas[cand.arma] then error(PACOTE.nome .. " não serve para esta arma") end
    if not pegarKeystone(PACOTE.no, PACOTE.asc and ordemAsc or ordem) then error("sem caminho até " .. PACOTE.nome) end
    log("pacote", PACOTE.nome, "caminho", #(PACOTE.asc and ordemAsc or ordem)[1].caminho, "armas", #itensA)
  end
  OBRIGA = {}
  if PACOTE then OBRIGA[PACOTE.no] = true end -- sem este ponto o jogo não deixa usar a peça, e o Path of Building não avisa
  for _, id in ipairs(cand.obriga or {}) do
    local n = build.spec.nodes[id]
    OBRIGA[id] = (cand.obrigaOpcao or {})[id] or true
    if not n or not pegarFonte(id, n.ascendancyName and ordemAsc or ordem) then error("fonte fora de alcance: " .. tostring(n and n.dn or id)) end
  end
  arvoreGulosa(8, asc, ordemAsc)
  if DISPARO.rapido then -- prévia: ascensão inteira e metade da árvore, para escolher a habilidade já com a árvore montada
    arvoreGulosa(floor(pontos / 2), nil, ordem)
    local s5 = suportesGulosos(5, nil, cand.proibe) melhorParte()
    local o = calcular(nil) local nomes = {} for _, x in ipairs(s5) do nomes[#nomes + 1] = x.name end
    return { gema = g.name, arma = cand.arma, dps = dps(o), ehp = ehp(o), nota = nota(o), suportes = nomes }
  end
  arvoreGulosa(pontos, nil, ordem)
  local s = suportesGulosos(5, nil, cand.proibe)
  melhorParte()
  local pares
  if not ligar.desligado then
    ordemAsc, ordem = revisar(asc, pontos, ordemAsc, ordem) s = suportesGulosos(5, nil, cand.proibe) melhorParte()
    ordem, s, pares = combinar(pontos, ordem, s, cand.proibe)
  end
  if VIDA1 then -- na campanha ainda se joga com vida: o caminho vem cedo, o keystone é o último ponto
    local c = ordem[1].caminho table.remove(c)
    if #c > 0 then ordem[1].alvo = c[#c] ordem[1].nome = build.spec.nodes[c[#c]].dn ordem[1].tipo = "Normal" else table.remove(ordem, 1) end
    ordem[#ordem + 1] = { alvo = CI, nome = "Chaos Inoculation", tipo = "Keystone", caminho = { CI }, ganho = 0 }
  end
  if PACOTE and (PACOTE.cedo or PACOTE.asc) then -- sem o keystone a build nem funciona: ele fica onde a busca o pôs (no começo), marcado
    for _, x in ipairs(PACOTE.asc and ordemAsc or ordem) do if x.alvo == PACOTE.no then x.pacote = PACOTE.chave x.nome = PACOTE.nome end end
  elseif PACOTE and not PACOTE.asc then -- o keystone do pacote é o último ponto: antes dele, a build joga com uma arma e ainda junta os atributos
    for i, x in ipairs(ordem) do if x.alvo == PACOTE.no then
      local c = x.caminho table.remove(ordem, i)
      if #c > 1 then table.remove(c) table.insert(ordem, i, { alvo = c[#c], nome = build.spec.nodes[c[#c]].dn, tipo = "Normal", caminho = c, ganho = 0 }) end
      ordem[#ordem + 1] = { alvo = PACOTE.no, nome = PACOTE.nome, tipo = "Keystone", caminho = { PACOTE.no }, ganho = 0, pacote = PACOTE.chave }
      break
    end end
  end
  if PACOTE and not build.spec.allocNodes[PACOTE.no] then error("a build perdeu " .. PACOTE.nome) end
  medirEscolhas(ordemAsc, true) lerOpcoes()
  ordem = ligarOrdem(ordem)
  local atributos, faltaAtr = acertarAtributos()
  local atrItens = faltaAtr > 0 and atributosNosItens(NIVEL_FIM) or nil
  if atrItens then
    faltaAtr = faltaAtributos(calcular(nil)) if faltaAtr > 0 then DISPARO.runasDeAtributo(atrItens) faltaAtr = faltaAtributos(calcular(nil)) end
    log("atributo nos itens", #atrItens, "ainda falta", faltaAtr)
  end
  local o = calcular(nil)
  local semBuffs = { dps = dps(o), ehp = ehp(o), nota = nota(o) }
  local buffs buffs, atributos = DISPARO.efeitos(3)
  o = calcular(nil) faltaAtr = faltaAtributos(o) -- a falta é a da build fechada, com maldição e efeitos ligados
  local nomes = {} for _, x in ipairs(s) do nomes[#nomes + 1] = x.name end
  log("pronta", g.name, floor(dps(o)), "parte", grupo.mainActiveSkill, "set", grupo.gemList[1].statSet and grupo.gemList[1].statSet.index, "crit", o.CritChance, "vel", o.Speed, "estados", ligar.nomes())
  return { pares = pares, variantes = variantesDe(), atributos = atributos, atributosFim = true, faltaAtributos = faltaAtr, atributosItens = atrItens, gema = g.name, id = g.id, arma = cand.arma, suportes = nomes, tags = g.tagString, dps = dps(o), ehp = ehp(o), nota = nota(o),
    vida1 = VIDA1, pacote = PACOTE and PACOTE.chave, custoVida = o.LifeCost, vida = o.Life, es = o.EnergyShield, ordem = ordem, ordemAsc = ordemAsc, parte = grupo.mainActiveSkill,
    buffs = buffs, semBuffs = semBuffs,
    statSet = grupo.gemList[1].statSet and grupo.gemList[1].statSet.index,
    principal = nosAlocados(false), ascensao = nosAlocados(true), itens = itensA,
    req = { Str = o.ReqStr, Dex = o.ReqDex, Int = o.ReqInt }, atr = { Str = o.Str, Dex = o.Dex, Int = o.Int } }
end

-- Remonta uma build já calculada (nós, itens, suportes) sem refazer a busca.
function DISPARO.extrasDe(v) -- os buffs que a build escolheu, prontos para ligar
  local extras = {}
  for _, b in ipairs(v.buffs or {}) do local g = data.gems[b.id or ""] or gemaPorNome(b.gema) if g then extras[#extras + 1] = { label = g.name, enabled = true, set1 = true, set2 = true, set3 = true, gemList = { instancia(g, b.nivelGema or 20, 0) }, mainActiveSkill = 1 } end end
  return extras
end
local function montarVencedor(classe, asc, v, comBuffs)
  VIDA1 = v.vida1 and true or false
  PACOTE = v.pacote and PACOTES[v.pacote] or nil
  local hashes = {}
  for _, id in ipairs(v.principal) do hashes[#hashes + 1] = id end
  for _, id in ipairs(v.ascensao) do hashes[#hashes + 1] = id end
  novoBuild()
  build.characterLevel = NIVEL_FIM build.characterLevelAutoMode = false
  local tree = build.spec.tree local ai = tree.ascendNameMap[asc]
  build.spec:ImportFromNodeList(nil, tree.classNameMap[classe], ai and ai.ascendClassId or 0, 0, hashes, {}, comVariantes(v.variantes), {}, "1_0")
  equipar(DISPARO.corpo(classe, asc, NIVEL_FIM))
  equipar(itensArma(v.arma, NIVEL_FIM, elementoTags(v.tags), v.gema))
  local sup = {} for _, nome in ipairs(v.suportes) do sup[#sup + 1] = gemaPorNome(nome) end
  local extras = comBuffs and DISPARO.extrasDe(v) or {}
  montarGrupo(data.gems[v.id], 20, sup, extras)
  grupo.mainActiveSkill = v.parte or 1
  if v.statSet then GRILO_PARTE(grupo.gemList[1], v.statSet) end
  reconstruir()
  for _, x in ipairs(v.atributosItens or {}) do somarLinha(x.slot, x.linha) end
  acertarAtributos(v.atributosFim and v.atributos or nil)
  if v.itensTopo then equipar(v.itensTopo) reconstruir() acertarAtributos(v.atributosFim and v.atributos or nil) end
end

-- Itens de topo: o melhor raro possível em cada peça, para o endgame sem olhar o preço. Para cada base, pega o tier mais alto
-- de cada grupo de atributo que ela aceita (Data/ModItem.lua, a mesma regra de onde cada atributo aparece que o jogo usa) com o
-- valor máximo da faixa, e escolhe até 3 prefixos e 3 sufixos, um por vez, o que mais sobe a nota. Atributo que falta para a
-- arma conta como perda, então a Força ou a Destreza entram onde for preciso.
local ESPACOS_TOPO = { "Weapon 1", "Weapon 2", "Amulet", "Gloves", "Ring 1", "Ring 2", "Ring 3", "Belt", "Boots", "Helmet", "Body Armour" }
local NIVEL_ITEM_TOPO = 82
local function linhasNoMaximo(m)
  local t = {}
  for _, l in ipairs(m) do t[#t + 1] = (l:gsub("%((%-?[%d%.]+)%-(%-?[%d%.]+)%)", function(_, b) return b end)) end
  return t
end
local cacheMods = {}
local function modsDaBase(base)
  if cacheMods[base] then return cacheMods[base] end
  local item = new("Item"):Item(rawItem("Grilo Topo", base, {}))
  local grupos = {}
  if item.base then for id, m in pairs(data.itemMods.Item) do
    if (m.type == "Prefix" or m.type == "Suffix") and (m.level or 1) <= NIVEL_ITEM_TOPO and DISPARO.afixos.comum(item.base, m) then
      local g = m.type .. "|" .. (m.group or id)
      if not grupos[g] or (m.level or 0) > (grupos[g].level or 0) then grupos[g] = m end
    end
  end end
  local l = {} for g, m in pairs(grupos) do l[#l + 1] = { g = g, m = m, linhas = linhasNoMaximo(m) } end
  table.sort(l, function(a, b) return a.g < b.g end)
  cacheMods[base] = l
  return l
end
local function topoDoEspaco(slot, base)
  local lista, usados, linhas, n = modsDaBase(base), {}, {}, { Prefix = 0, Suffix = 0 }
  local lim = { Prefix = 3, Suffix = 3 } do local b = DISPARO.afixos.base(base, data.itemBases) if b then lim = DISPARO.afixos.limites(b) end end
  for _ = 1, 6 do
    local melhor, mv
    for _, c in ipairs(lista) do if not usados[c.m.group or c.g] and n[c.m.type] < lim[c.m.type] then
      local l = {} for _, x in ipairs(linhas) do l[#l + 1] = x end for _, x in ipairs(c.linhas) do l[#l + 1] = x end
      local it = new("Item"):Item(rawItem("Grilo Topo " .. slot, base, l))
      local ok, o = pcall(calcular, { repSlotName = slot, repItem = it })
      if ok then local v = nota(o) if not mv or v > mv + 1e-9 then mv, melhor = v, { c = c, l = l } end end
    end end
    if not melhor then break end
    usados[melhor.c.m.group or melhor.c.g] = true linhas = melhor.l n[melhor.c.m.type] = n[melhor.c.m.type] + 1
  end
  local it = new("Item"):Item(rawItem("Grilo Topo " .. slot, base, linhas))
  return { slot = slot, raw = it.raw, base = base, linhas = linhas, tipo = it.base and it.base.type, sub = it.base and it.base.subType }
end
local function linhasDoItem(item)
  local t = {}
  for _, lista in ipairs({ item.implicitModLines or {}, item.explicitModLines or {} }) do
    for _, m in ipairs(lista) do
      local vale = not item.CheckModLineVariant or item:CheckModLineVariant(m)
      if vale and m.line and #t < 12 then t[#t + 1] = (itemLib.applyRange and m.range and itemLib.applyRange(m.line, m.range, m.valueScalar) or m.line) end
    end
  end
  return t
end
-- Únicos: disputam cada espaço com o melhor raro, com os valores no máximo. Só entram os que o personagem consegue vestir
-- (tipo da peça, nível e, na arma, o mesmo tipo da que a habilidade usa).
local TIPO_DO_ESPACO = { Helmet = "Helmet", ["Body Armour"] = "Body Armour", Gloves = "Gloves", Boots = "Boots", Amulet = "Amulet", ["Ring 1"] = "Ring", ["Ring 2"] = "Ring", ["Ring 3"] = "Ring", Belt = "Belt" }
local unicos = assert(loadfile("grilo-unicos.lua"))()
local cacheUnicos = {}
local function naoLidasDe(it)
  local t = {}
  for _, m in ipairs(it.explicitModLines or {}) do if m.extra and m.line and (not it.CheckModLineVariant or it:CheckModLineVariant(m)) then t[#t + 1] = m.line end end
  return t
end
local function unicosDoEspaco(slot, atual)
  local tipo = TIPO_DO_ESPACO[slot] or (atual and atual.type)
  local sub = not TIPO_DO_ESPACO[slot] and atual and atual.base and atual.base.subType or nil
  local chave = tostring(tipo) .. "|" .. tostring(sub)
  if cacheUnicos[chave] then return cacheUnicos[chave] end
  local l = {}
  for nome, item in pairs(main.uniqueDB.list) do
    if item.base and item.type == tipo and (not sub or (item.base.subType == sub)) and (item.requirements and item.requirements.level or 0) <= NIVEL_FIM then
      local ok, it = pcall(function()
        local x = new("Item"):Item(item:BuildRaw())
        for _, ls in ipairs({ x.implicitModLines or {}, x.explicitModLines or {} }) do for _, m in ipairs(ls) do if m.range then m.range = 1 end end end
        x:BuildAndParseRaw()
        return x
      end)
      if ok and it and it.base then
        l[#l + 1] = { nome = item.title or nome, item = it, limite = it.limit, naoLidas = naoLidasDe(it) }
      else log("erro único topo", nome, it) end
    end
  end
  table.sort(l, function(a, b) return a.nome < b.nome end)
  cacheUnicos[chave] = l
  return l
end
local function melhorUnico(slot, atual, usados)
  local melhor, mv
  for _, u in ipairs(unicosDoEspaco(slot, atual)) do if not usados[u.nome] then
    local function medir(i) return nota(calcular({ repSlotName = slot, repItem = i })) end
    local item = unicos.versao(u.item, medir)
    local ok, v = pcall(medir, item)
    if ok and v and (not mv or v > mv) then mv, melhor = v, { nome = u.nome, item = item, naoLidas = item == u.item and u.naoLidas or naoLidasDe(item) } end
  end end
  if not melhor then return nil end
  do
    local function medir(i) return nota(calcular({ repSlotName = slot, repItem = i })) end
    melhor.item = unicos.pontas(melhor.item, medir)
    mv = medir(melhor.item)
  end
  return { slot = slot, raw = melhor.item.raw, base = melhor.item.baseName, linhas = linhasDoItem(melhor.item), unico = melhor.nome, naoLidas = melhor.naoLidas,
    tipo = melhor.item.base.type, sub = melhor.item.base.subType }, mv
end
-- Troca todas as peças da build montada pelas de topo, uma por vez (cada uma já vê as anteriores). Devolve as peças.
-- Depois do raro de cada espaço, os únicos disputam em duas voltas: um único muda o valor do outro.
local itensTopoRaros
local function itensTopo()
  local feitos = itensTopoRaros()
  local antes = PESO_ATR PESO_ATR = 0.05
  local usados = {}
  for _ = 1, 2 do
    local mudou = false
    for i, t in ipairs(feitos) do
      local sl = build.itemsTab.slots[t.slot]
      local atual = sl and build.itemsTab.items[sl.selItemId]
      if t.unico then usados[t.unico] = nil end
      local u, v = melhorUnico(t.slot, atual, usados)
      if u and v > nota(calcular(nil)) + 0.005 then
        equipar({ u }) reconstruir()
        if nota(calcular(nil)) >= v - 0.02 then feitos[i] = u mudou = true else equipar({ t }) reconstruir() end
      end
      if feitos[i].unico then usados[feitos[i].unico] = true end
    end
    if not mudou then break end
  end
  for _, t in ipairs(feitos) do if t.unico then
    local sl = build.itemsTab.slots[t.slot]
    local ok, b = pcall(unicos.pede, build.itemsTab.items[sl.selItemId], function(i) return nota(calcular({ repSlotName = t.slot, repItem = i })) end, 0.5)
    if ok then t.busca = b else log("erro busca do único", t.unico, b) end
  end end
  PESO_ATR = antes
  return feitos
end
function itensTopoRaros()
  local antes = PESO_ATR PESO_ATR = 0.05
  local feitos = {}
  for _, slot in ipairs(ESPACOS_TOPO) do
    local raw = EQUIPADO[slot]
    local sl = build.itemsTab.slots[slot]
    if raw and sl and (sl.selItemId or 0) > 0 then
      local base = raw:match("^[^\n]*\n[^\n]*\n([^\n]*)")
      local t = topoDoEspaco(slot, base)
      equipar({ t }) reconstruir()
      feitos[#feitos + 1] = t
    end
  end
  PESO_ATR = antes
  return feitos
end

-- Buffs de Espírito: adiciona os que mais sobem a nota e cabem no Espírito. Gema Meta (Dead Ringer) fica fora: sem outra gema encaixada ela não faz nada.
function DISPARO.refazer1() reconstruir() local i = indiceGrupo() if i ~= build.mainSocketGroup then build.mainSocketGroup = i reconstruir() end end -- só refaz a conta duas vezes se o grupo principal mudou de lugar
function buffsGulosos(maximo, prontos) -- prontos: os que a build já tinha escolhido; liga os mesmos, sem procurar de novo
  local principal = grupo.gemList[1] and grupo.gemList[1].gemData -- quem vive de cargas não liga efeito que as consome
  local gastaCarga = principal and (ciclo.exige(principal) or {}).en
  local escolhidos, extras, niveis = {}, {}, {}
  local isento = build.calcsTab.mainEnv and build.calcsTab.mainEnv.modDB:Flag(nil, "IgnoreAttributeRequirements") -- regra que dispensa atributo
  local cands = {}
  for _, g in pairs(data.gems) do
    if not g.grantedEffect.support and (g.gemType == "Buff" or g.gemType == "Minion") then
      local lv = g.grantedEffect.levels[20] or g.grantedEffect.levels[#g.grantedEffect.levels]
      if lv and lv.spiritReservationFlat and lv.spiritReservationFlat > 0 and g ~= principal and not (g.tagString or ""):find("Meta") and not (gastaCarga and (g.grantedEffect.description or ""):find("Consumes Charges")) then cands[#cands + 1] = g end
    elseif not g.grantedEffect.support and g.gemType == "Spell" and (g.tagString or ""):find("Curse") and not (g.name or ""):find("{") then
      cands[#cands + 1] = g -- maldição: debuff no inimigo; o Path of Building respeita o limite de maldições (1, ou mais com Whispers of Doom)
    end
  end
  local principal = grupo
  local limiteCompanheiros = PACOTE and PACOTE.companheiros or 1 -- regra do jogo: um companheiro, dois com Trusted Kinship
  local usar = prontos and #prontos > 0 and prontos
  -- escolhidos quando estas gemas ainda valiam como cargas sempre cheias: procura de novo
  for _, b in ipairs(usar or {}) do if ({ ["Combat Frenzy"] = true, ["Lingering Illusion"] = true, ["Magma Barrier"] = true, ["Charge Regulation"] = true })[b.gema] or (b.tags or ""):find("Meta") then usar = nil break end end
  if DISPARO.soEstes then local l = {} for _, g in ipairs(cands) do if DISPARO.soEstes[g.name] then l[#l + 1] = g end end cands = l end
  for vez = 1, usar and #usar or maximo do
    local ganhos = {}
    local base = nota(build.calcsTab.mainOutput)
    local ficha0, falta0 = build.calcsTab.mainOutput, faltaAtributos(build.calcsTab.mainOutput)
    local melhor, mv
    if usar then local g = data.gems[usar[vez].id or ""] or gemaPorNome(usar[vez].gema)
      local n = g and (usar[vez].nivelGema or DISPARO.nivelLegal(g, build.calcsTab.mainOutput))
      if n then melhor = { g = g, n = n, gr = DISPARO.grupoDe(g, n) } end
    end
    local companheiros = 0 for _, e in ipairs(escolhidos) do if (e.tagString or ""):find("Companion") then companheiros = companheiros + 1 end end
    for _, g in ipairs(usar and {} or cands) do
      local usado = false
      for _, e in ipairs(escolhidos) do if e == g then usado = true end end
      if (g.tagString or ""):find("Companion") and companheiros >= limiteCompanheiros then usado = true end
      local n = not usado and DISPARO.nivelLegal(g, ficha0)
      if n and n < 20 and isento then n = 20 end
      if n then
        local gr = DISPARO.grupoDe(g, n)
        local ok, erroB = pcall(function()
          table.insert(build.skillsTab.socketGroupList, gr)
          build.skillsTab:ProcessSocketGroup(gr)
          DISPARO.refazer1()
        end)
        local o = build.calcsTab.mainOutput
        if not ok then log("erro buff", g.name, erroB) end
        if os.getenv("GRILO_DEBUG") then log("buff", g.name, ok, o.SpiritUnreserved, nota(o) - base, dps(o), ehp(o)) end
        if ok and (o.SpiritUnreserved or -1) >= (DISPARO.reserva or 0) and faltaAtributos(o) <= falta0 + 0.01 then
          local v = nota(o) ganhos[#ganhos + 1] = { g = g, v = v }
          if v > base + 1e-3 and (not mv or v > mv) then mv, melhor = v, { g = g, gr = gr, n = n } end
        end
        for k = #build.skillsTab.socketGroupList, 1, -1 do if build.skillsTab.socketGroupList[k] == gr then table.remove(build.skillsTab.socketGroupList, k) end end
      end
    end
    if vez == 1 and not usar and not DISPARO.soEstes and #ganhos > 0 then -- depois da primeira volta completa, seguem só os que ajudam (até 14)
      table.sort(ganhos, function(x, y) if x.v ~= y.v then return x.v > y.v end return x.g.name < y.g.name end)
      local l = {} for i, x in ipairs(ganhos) do if i <= 14 and x.v > base - 1e-3 then l[#l + 1] = x.g end end cands = l
      DISPARO.vistos = DISPARO.vistos or {} for _, g in ipairs(l) do DISPARO.vistos[g.name] = true end
    end
    if not melhor then break end
    escolhidos[#escolhidos + 1] = melhor.g niveis[melhor.g] = melhor.n
    extras[#extras + 1] = melhor.gr
    table.insert(build.skillsTab.socketGroupList, melhor.gr)
    build.skillsTab:ProcessSocketGroup(melhor.gr)
    DISPARO.refazer1()
  end
  if usar then -- builds feitas quando a Enfeeble valia zero contra chefe: testa pôr, ou trocar a maldição por ela
    local lista, enf = build.skillsTab.socketGroupList, gemaPorNome("Enfeeble")
    local function posDe(gr) for k, x in ipairs(lista) do if x == gr then return k end end end
    local ja, mal for i, g in ipairs(escolhidos) do if g == enf then ja = true elseif (g.tagString or ""):find("Curse") then mal = i end end
    local nEnf = enf and DISPARO.nivelLegal(enf, build.calcsTab.mainOutput)
    if nEnf and not ja and (mal or #escolhidos < maximo) then
      niveis[enf] = nEnf
      local antes, gr = nota(build.calcsTab.mainOutput), DISPARO.grupoDe(enf, nEnf)
      if mal then lista[posDe(extras[mal])] = gr else lista[#lista + 1] = gr end
      build.skillsTab:ProcessSocketGroup(gr)
      DISPARO.refazer1()
      if nota(build.calcsTab.mainOutput) > antes + 1e-3 then
        if mal then escolhidos[mal], extras[mal] = enf, gr else escolhidos[#escolhidos + 1], extras[#extras + 1] = enf, gr end
      else if mal then lista[posDe(gr)] = extras[mal] else table.remove(lista, posDe(gr)) end end
    end
  end
  grupo = principal
  DISPARO.refazer1()
  local nomes = {}
  for _, g in ipairs(escolhidos) do
    local lv = g.grantedEffect.levels[niveis[g]] or g.grantedEffect.levels[#g.grantedEffect.levels]
    -- nivel: quando a gema é liberada; nivelGema: o nível que entrou na conta, o mais alto que os atributos da build permitem
    nomes[#nomes + 1] = { gema = g.name, id = g.id, tags = g.tagString, espirito = lv and lv.spiritReservationFlat or 0, nivel = nivelDoTier(g), nivelGema = niveis[g], pede = DISPARO.pede(g, niveis[g]) }
  end
  return nomes, extras
end

-- Efeitos e maldição com os atributos fechados. Os pontos de atributo que sobram podem ir para o que a gema do efeito pede (assim ela entra num
-- nível mais alto) ou para o que mais ajuda a build: mede cada caminho inteiro e fica com o melhor que não deixa requisito em aberto.
-- Todo efeito que alguma das mais de 3 mil finalistas já escolheu. As finalistas disputam com estes; a vencedora ainda passa por todos os do jogo.
DISPARO.USADOS = {}
for nome in ("Alchemist's Boon|Archmage|Berserk|Charge Regulation|Despair|Elemental Conflux|Elemental Weakness|Enfeeble|Herald of Blood|Herald of Plague|Herald of Thunder|Iron Ward|Magma Barrier|Overwhelming Presence|Plague Bearer|Projected Mirage|Ravenous Swarm|Rhoa Mount|Scavenged Plating|Shard Scavenger|Wind Dancer|Withering Presence|Wolf Pack"):gmatch("[^|]+") do DISPARO.USADOS[nome] = true end
function DISPARO.efeitos(maximo, completo)
  local soAntes = DISPARO.soEstes
  DISPARO.vistos = {} DISPARO.soEstes = not completo and DISPARO.USADOS or nil
  local lista = build.skillsTab.socketGroupList
  local n0, principal = #lista, grupo
  local function soltar()
    for k = #lista, n0 + 1, -1 do table.remove(lista, k) end
    grupo = principal DISPARO.refazer1()
  end
  local _, _, auto = acertarAtributos()
  local melhor
  -- só vale mandar a sobra para um atributo se algum efeito que o pede ainda não chegou ao nível 20
  local vale, livres0, ficha = { [0] = true }, atributosLivres, calcular(nil)
  if livres0 > 0 then for nome in pairs(DISPARO.USADOS) do local g = gemaPorNome(nome)
    if g and (DISPARO.nivelLegal(g, ficha) or 0) < 20 then for i, k in ipairs(ATRS) do if (g["req" .. k] or 0) > 0 and DISPARO.pede(g, 20)[k] > (ficha[k] or 0) then vale[i] = true end end end
  end end
  for i = 0, 3 do if vale[i] and i ~= auto then
    if i > 0 then acertarAtributos(i) if completo then local l = {} for n in pairs(DISPARO.USADOS) do l[n] = true end for n in pairs(DISPARO.vistos) do l[n] = true end DISPARO.soEstes = l end end
    local b, ex = buffsGulosos(maximo)
    local at, falta = acertarAtributos()
    local x = { b = b, ex = ex, at = at, falta = falta, nota = nota(calcular(nil)) }
    if not melhor or x.falta < melhor.falta - 0.01 or (x.falta <= melhor.falta + 0.01 and x.nota > melhor.nota + 1e-6) then melhor = x end
    soltar()
  end end
  DISPARO.soEstes = soAntes
  for _, gr in ipairs(melhor.ex) do lista[#lista + 1] = gr build.skillsTab:ProcessSocketGroup(gr) end
  DISPARO.refazer1()
  local at = { Str = melhor.at[1], Dex = melhor.at[2], Int = melhor.at[3] }
  acertarAtributos(at)
  return melhor.b, at, melhor.falta, melhor.ex
end
-- Com outro equipamento (itens de topo) os atributos mudam: sobe ou desce o nível de cada efeito até onde a build aguenta.
function DISPARO.nivelar(f)
  acertarAtributos()
  local lista = build.skillsTab.socketGroupList
  for _, b in ipairs(f.buffs or {}) do local g = data.gems[b.id or ""] or gemaPorNome(b.gema)
    local gr for _, x in ipairs(lista) do if x ~= grupo and x.gemList[1] and x.gemList[1].gemData == g then gr = x end end
    if gr then
      local function por(n) gr.gemList[1].level = n build.skillsTab:ProcessSocketGroup(gr) reconstruir() local _, falta = acertarAtributos() return falta end
      local atual = gr.gemList[1].level
      local n0, f0 = nota(calcular(nil)), faltaAtributos(calcular(nil))
      local teto = 20
      while teto > 1 and (g.grantedEffect.levels[teto] and g.grantedEffect.levels[teto].levelRequirement or 0) > build.characterLevel do teto = teto - 1 end
      local certo = atual
      for n = teto, 1, -1 do
        if n <= atual and f0 <= 0.01 then break end
        local falta = por(n)
        if falta <= 0.01 and (n < atual or nota(calcular(nil)) > n0 - 1e-6) then certo = n break end
      end
      por(certo) b.nivelGema = certo b.pede = DISPARO.pede(g, certo)
      local lv = g.grantedEffect.levels[certo] if lv then b.espirito = lv.spiritReservationFlat or 0 end
    end
  end
  local at = acertarAtributos() f.atributos, f.atributosFim = { Str = at[1], Dex = at[2], Int = at[3] }, true
end
-- Ficha da build fechada, lida de uma vez só: tudo daqui sai da mesma conta, com efeitos, maldição, itens e a distribuição final de atributos.
function DISPARO.ficha(classe, asc, v)
  local comuns = v.suportes
  if v.itensTopo and v.linhagem then local l = {} for _, x in ipairs(comuns) do l[#l + 1] = x end for _, q in ipairs(v.linhagem.trocas) do for i, x in ipairs(l) do if x == q.sai then l[i] = q.entra break end end end v.suportes = l end
  montarVencedor(classe, asc, v, true) v.suportes = comuns
  local o = calcular(nil)
  local f = { nivel = build.characterLevel, req = {}, atr = {}, falta = {}, dps = dps(o), ehp = ehp(o), nota = nota(o), espirito = o.Spirit, espiritoLivre = o.SpiritUnreserved, gemas = {}, auxiliares = {}, multGema = o.GlobalGemAttributeRequirements or 1 }
  local soma = 0
  for _, k in ipairs(ATRS) do f.req[k], f.atr[k] = o["Req" .. k] or 0, o[k] or 0 f.falta[k] = max(0, f.req[k] - f.atr[k]) soma = soma + f.falta[k] end
  -- "concedida": vem da arma, do item ou da ascensão; o jogo não cobra atributo por ela
  local doBuff = {} for _, b in ipairs(v.buffs or {}) do local g = data.gems[b.id or ""] or gemaPorNome(b.gema) if g then doBuff[g] = true end end
  for i, gr in ipairs(build.skillsTab.socketGroupList) do local gi = gr.gemList[1]
    if gi and gi.gemData then f.gemas[#f.gemas + 1] = { gema = gi.gemData.name, nivel = gi.level, papel = i == 1 and "principal" or doBuff[gi.gemData] and "efeito" or "concedida", pede = DISPARO.pede(gi.gemData, gi.level) } end
  end
  -- gemas que juntam a carga e a habilidade usada enquanto isso: o nível que entrou na volta tem de caber nos atributos
  local function aux(nome, papel, nivel) local g = nome and gemaPorNome(nome) if g then local n = DISPARO.nivelLegal(g, o) f.auxiliares[#f.auxiliares + 1] = { gema = g.name, papel = papel, nivel = nivel, nivelLegal = n or 0 } if (n or 0) < (nivel or 20) then f.pendente = true end end end
  if v.ciclo then for _, x in ipairs(v.ciclo.fontes or {}) do if x.tipo == "gema" and (x.porSegundo or 0) > 0 then aux(x.nome, "junta carga", x.nivelGema) end end if v.ciclo.enquanto then aux(v.ciclo.enquanto.gema, "enquanto junta", v.ciclo.enquanto.nivelGema) end end
  v.ficha, v.req, v.atr, v.faltaAtributos, v.espiritoLivre = f, f.req, f.atr, soma, o.SpiritUnreserved
  if soma > 0.01 then f.pendente = true end
  return f
end

-- Fases do nível 1 ao endgame: árvore = começo da ordem gulosa; habilidade = a melhor liberada naquele nível.
local FASES = { { 1, 12, "Começo da campanha (Ato 1)" }, { 13, 24, "Ato 2" }, { 25, 36, "Ato 3" }, { 37, 50, "Ato 4" },
  { 51, 64, "Atos 5 e 6" }, { 65, 79, "Começo dos mapas" }, { 80, 90, "Endgame" } }

-- escolhida: true = a pessoa escolheu a habilidade, entra assim que abre. "livre" = o motor descobre com qual subir e quando a troca para a do fim compensa.
-- Trocar de habilidade custa gema e costume; trocar de arma custa também a arma. O percurso é escolhido inteiro, não fase por fase:
-- olhando só a fase, a Lich ia e voltava entre cajado e lança cinco vezes, quando ficar de lança até o nível 50 rende mais na soma.
DISPARO.TROCA_GEMA, DISPARO.TROCA_ARMA, DISPARO.FIM_JA = 0.1, 0.2, 0.1
function DISPARO.percurso(porFase, vencedor, k)
  local n, melhor = #porFase, {}
  local function troca(a, b) return (a.gema ~= b.gema and DISPARO.TROCA_GEMA or 0) + (a.arma ~= b.arma and DISPARO.TROCA_ARMA or 0) end
  for i = 1, n do melhor[i] = {}
    local inteira = false for _, x in ipairs(porFase[i]) do if not x.falta then inteira = true end end
    for j, x in ipairs(porFase[i]) do
      local v = x.nota + (x.gema == vencedor.gema and k + DISPARO.FIM_JA or 0) - (x.falta and inteira and 100 or 0) -- com atributo faltando a arma ou a gema não funciona
      if i == n then v = v - troca(x, vencedor) end
      local de, base = nil, i == 1 and 0 or nil
      if i > 1 then for h, y in ipairs(porFase[i - 1]) do local b = melhor[i - 1][h].v - troca(y, x) if not base or b > base then base, de = b, h end end end
      melhor[i][j] = { v = v + (base or 0), de = de }
    end
  end
  local escolha, j = {}, nil
  for i = n, 1, -1 do
    if not j then for h, m in ipairs(melhor[i]) do if not j or m.v > melhor[i][j].v then j = h end end end
    escolha[i] = j j = j and melhor[i][j].de
  end
  return escolha
end
local function fases(classe, asc, vencedor, A, escolhida)
  local saida, lideres, pendentes = {}, {}, {}
  local todos, todosAsc = {}, {}
  for _, p in ipairs(vencedor.ordem) do for _, id in ipairs(p.caminho) do todos[#todos + 1] = id end end
  for _, p in ipairs(vencedor.ordemAsc) do for _, id in ipairs(p.caminho) do todosAsc[#todosAsc + 1] = id end end
  for fi, fz in ipairs(FASES) do
    local L = fz[2]
    VIDA1 = vencedor.vida1 and fi == #FASES
    local np, na = min(#todos, pontosNoNivel(L)), min(#todosAsc, ascNoNivel(L))
    local hashes = {}
    for i = 1, np do hashes[#hashes + 1] = todos[i] end
    for i = 1, na do hashes[#hashes + 1] = todosAsc[i] end
    novoBuild()
    build.characterLevel = L build.characterLevelAutoMode = false
    local tree = build.spec.tree
    local ai = tree.ascendNameMap[asc]
    build.spec:ImportFromNodeList(nil, tree.classNameMap[classe], ai and ai.ascendClassId or 0, 0, hashes, {}, comVariantes(vencedor.variantes), {}, "1_0")
    equipar(DISPARO.corpo(classe, asc, L))
    -- candidatas: mesma arma do endgame primeiro (sem troca de arma na campanha), liberadas neste nível
    local cands, vistos = {}, {}
    local fixa, livre = false, escolhida == "livre" and fi < #FASES
    if escolhida and nivelDoTier(data.gems[vencedor.id]) <= L then
      -- a habilidade que o jogador escolheu entra assim que é liberada; só ganha companhia se não acerta em área
      fixa = not livre
      cands[1] = { gema = vencedor.gema, id = vencedor.id, arma = vencedor.arma } vistos[vencedor.gema] = true
      if fixa and not (vencedor.tags or ""):find("AoE") then
        for _, e in ipairs(A) do
          local g = data.gems[e.id]
          if g and e.arma == vencedor.arma and not vistos[e.gema] and nivelDoTier(g) <= L and (e.tags or ""):find("AoE") then cands[2] = e break end
        end
      end
    end
    if not fixa then for _, e in ipairs(A) do
      local g = data.gems[e.id]
      if g and nivelDoTier(g) <= L and not vistos[e.gema] and e.arma == vencedor.arma then vistos[e.gema] = true cands[#cands + 1] = e end
      if #cands >= (escolhida and 4 or 6) then break end
    end end
    if livre then -- as que lideraram uma fase continuam na disputa, e as duas melhores de outras armas também
      local outras = 0
      for _, e in ipairs(A) do local g = data.gems[e.id]
        if g and nivelDoTier(g) <= L and not vistos[e.gema] and (lideres[e.gema] or e.arma ~= vencedor.arma and outras < 2) then vistos[e.gema] = true cands[#cands + 1] = e if not lideres[e.gema] then outras = outras + 1 end end
      end
    end
    if #cands == 0 then
      for _, e in ipairs(A) do
        local g = data.gems[e.id]
        if g and nivelDoTier(g) <= L and not vistos[e.gema] then vistos[e.gema] = true cands[#cands + 1] = e end
        if #cands >= 4 then break end
      end
    end
    local resultados = {}
    for _, e in ipairs(cands) do
      local ok, erro = pcall(function()
        local g = data.gems[e.id]
        equipar(DISPARO.corpo(classe, asc, L)) -- sem as linhas de atributo da candidata anterior
        limparArmas() equipar(itensArma(e.arma, L, elementoTags(g.tagString), g.name) or {})
        montarGrupo(g, nivelGema(g, L), {})
        melhorParte()
        local s = suportesGulosos(soquetesNoNivel(L), L)
        local _, faltaF = acertarAtributos()
        local atrF = faltaF > 0 and atributosNosItens(L) or nil -- a arma e as gemas da fase também têm de funcionar
        if atrF and L >= 30 and faltaAtributos(calcular(nil)) > 0 then DISPARO.runasDeAtributo(atrF) end
        local o = calcular(nil)
        local nomes = {} for _, x in ipairs(s) do nomes[#nomes + 1] = x.name end
        local falta = {} for _, k in ipairs(ATRS) do local x = (o["Req" .. k] or 0) - (o[k] or 0) if x > 0 then falta[k] = x end end
        resultados[#resultados + 1] = { gema = g.name, arma = e.arma, nivelGema = nivelGema(g, L), suportes = nomes, dps = dps(o), ehp = ehp(o), nota = nota(o), vida = o.Life, tags = g.tagString, falta = next(falta) and falta or nil, atributosItens = atrF }
      end)
      if not ok then log("erro fase", fi, e.gema, erro) end
    end
    table.sort(resultados, function(x, y)
      if fixa and (x.gema == vencedor.gema) ~= (y.gema == vencedor.gema) then return x.gema == vencedor.gema end
      return x.nota > y.nota
    end)
    if livre and resultados[1] then lideres[resultados[1].gema] = true end
    pendentes[fi] = { livre = livre, resultados = resultados, np = np, na = na }
    log("fase", fi, resultados[1] and resultados[1].gema or "-", resultados[1] and floor(resultados[1].dps) or 0)
  end
  local lista = {} for fi = 1, #FASES do if pendentes[fi].livre and #pendentes[fi].resultados > 0 then lista[#lista + 1] = { fi = fi } end end
  if #lista > 0 then
    local k = vencedor.ciclo and logn(max(0.01, vencedor.ciclo.dps / max(1, vencedor.ciclo.semParar))) or 0 -- a que gasta recurso vale pela volta inteira
    local l = {} for i, x in ipairs(lista) do l[i] = pendentes[x.fi].resultados end
    local e, antes = DISPARO.percurso(l, vencedor, k), nil
    for i, x in ipairs(lista) do local r = l[i] local g = table.remove(r, e[i]) table.insert(r, 1, g)
      pendentes[x.fi].por = g.gema == vencedor.gema and "fim" or g.gema == antes and "segue" or "melhor" antes = g.gema
      log("percurso", x.fi, g.gema, g.arma, floor(g.dps), pendentes[x.fi].por)
    end
  end
  for fi, fz in ipairs(FASES) do
    local L, p = fz[2], pendentes[fi] local r = p.resultados[1]
    VIDA1 = vencedor.vida1 and fi == #FASES
    saida[#saida + 1] = { niveis = { fz[1], fz[2] }, nome = fz[3], pontos = p.np, pontosAsc = p.na, nosPrincipal = p.np, por = p.por, habilidades = p.resultados,
      itens = itensArma(r and r.arma or vencedor.arma, L, elementoTags(r and r.tags or vencedor.tags), r and r.gema or vencedor.gema) or {}, armadura = DISPARO.corpo(classe, asc, L) }
  end
  return saida
end

-- escolhida: o jogador escolheu a habilidade pelo nome; aí as que dependem de condição também valem.
local function habilidadesPermitidas(arqA, asc, escolhida)
  local A = {}
  for _, e in ipairs(json.decode(ler(arqA)).resultados) do
    local t = e.tags or ""
    local dono = origemHabilidades().asc[e.gema]
    if not ((t:find("Persistent") and e.tipo ~= "Minion") or (t:find("Trigger") and not (data.gems[e.id] and DISPARO.serve(data.gems[e.id]))) or t:find("Meta") or (t:find("Conditional") and not escolhida) or (DISPARO.soQuaseMorto(e.id) and e.gema ~= escolhida)) and e.dps > 0 and (not dono or dono == asc) then A[#A + 1] = e end
  end
  return A
end

-- Que atributo de item mais ajuda esta build: põe uma linha boa de cada tipo e mede o ganho de dano e de vida efetiva.
local LINHAS_GLOBAIS = {
  { "Adds 15 to 28 Physical Damage to Attacks", "Dano físico adicionado aos ataques", "anéis, luvas" },
  { "Adds 20 to 34 Fire Damage to Attacks", "Dano de fogo adicionado aos ataques", "anéis, luvas" },
  { "Adds 17 to 28 Cold Damage to Attacks", "Dano de frio adicionado aos ataques", "anéis, luvas" },
  { "Adds 3 to 50 Lightning Damage to Attacks", "Dano de raio adicionado aos ataques", "anéis, luvas" },
  { "12% increased Attack Speed", "Velocidade de ataque", "luvas, arma" },
  { "15% increased Cast Speed", "Velocidade de conjuração", "anéis, amuleto, arma" },
  { "30% increased Critical Hit Chance", "Chance de crítico", "capacete, amuleto" },
  { "30% increased Critical Damage Bonus", "Bônus de dano crítico", "luvas, amuleto" },
  { "+2 to Level of all Projectile Skills", "+2 níveis de habilidades de projétil", "amuleto, luvas, aljava" },
  { "+2 to Level of all Melee Skills", "+2 níveis de habilidades corpo a corpo", "amuleto, luvas" },
  { "+2 to Level of all Spell Skills", "+2 níveis de magias", "amuleto, arma" },
  { "+2 to Level of all Minion Skills", "+2 níveis de lacaios", "amuleto, capacete, cetro" },
  { "60% increased Spell Damage", "Dano de magia", "arma, amuleto" },
  { "+300 to Accuracy Rating", "Precisão", "anéis, luvas, capacete" },
  { "+100 to maximum Life", "Vida máxima", "todas as peças" },
  { "+60 to maximum Energy Shield", "Escudo de energia máximo", "armaduras, amuleto" },
  { "+200 to Armour", "Armadura", "armaduras, cinto" },
  { "+200 to Evasion Rating", "Evasão", "armaduras, anéis" },
  { "+20% to Chaos Resistance", "Resistência a caos", "anéis, cinto, botas" },
}
local function prioridadesDeItem()
  local base = calcular(nil)
  local d0, e0 = dps(base), ehp(base)
  local equipado = build.itemsTab.items[build.itemsTab.slots["Ring 1"].selItemId]
  local saida = {}
  if not equipado then return saida end
  for _, l in ipairs(LINHAS_GLOBAIS) do
    local ok, o = pcall(function()
      local item = new("Item"):Item(equipado.raw .. "\n" .. l[1])
      item:NormaliseQuality() item:BuildModList()
      return calcular({ repSlotName = "Ring 1", repItem = item })
    end)
    if ok and o then
      local gd, ge = 100 * (dps(o) / max(d0, 1) - 1), 100 * (ehp(o) / max(e0, 1) - 1)
      if gd >= 0.5 or ge >= 0.5 then saida[#saida + 1] = { linha = l[1], nome = l[2], onde = l[3], dano = r(gd * 10) / 10, defesa = r(ge * 10) / 10, valor = nota(o) - nota(base) } end
    else log("erro prioridade", l[1], o) end
  end
  table.sort(saida, function(x, y) return x.valor > y.valor end)
  return saida
end

-- Itens únicos, joias únicas e notável do amuleto: cada um é posto na build pronta e medido.
local ESPACO_DO_TIPO = { Helmet = "Helmet", ["Body Armour"] = "Body Armour", Gloves = "Gloves", Boots = "Boots", Amulet = "Amulet", Ring = "Ring 1", Belt = "Belt" }
local function unicosDaBuild()
  local base = calcular(nil)
  local n0, d0, e0 = nota(base), dps(base), ehp(base)
  local tipoArma, tipoOff = {}, {}
  for _, e in ipairs({ { "Weapon 1", tipoArma }, { "Weapon 2", tipoOff } }) do
    local it = build.itemsTab.items[build.itemsTab.slots[e[1]].selItemId]
    if it then e[2].tipo = it.type end
  end
  local cands = {}
  for nome, item in pairs(main.uniqueDB.list) do
    local req = item.requirements and item.requirements.level or 0
    local slot = ESPACO_DO_TIPO[item.type] or (item.type == tipoArma.tipo and "Weapon 1") or (item.type == tipoOff.tipo and "Weapon 2")
    if slot and req <= NIVEL_FIM and item.base then
      cands[#cands + 1] = { nome = nome, item = unicos.versao(item, function(i) return nota(calcular({ repSlotName = slot, repItem = i })) end), slot = slot }
    end
  end
  table.sort(cands, function(x, y) return x.nome < y.nome end)
  local function medir(lista, ref)
    local saida = {}
    for _, c in ipairs(lista) do
      local ok, o = pcall(calcular, { repSlotName = c.slot, repItem = c.item })
      if ok and o and faltaAtributos(o) <= 5 * atributosLivres + 25 then
        saida[#saida + 1] = { c = c, valor = nota(o) - ref, dps = dps(o), ehp = ehp(o) }
      elseif not ok then log("erro único", c.nome, o) end
    end
    table.sort(saida, function(x, y) if x.valor ~= y.valor then return x.valor > y.valor end return x.c.nome < y.c.nome end)
    return saida
  end
  local function ficha(m, dRef, eRef)
    return { nome = m.c.item.title or m.c.nome, base = m.c.item.baseName, slot = m.c.slot, nivel = m.c.item.requirements and m.c.item.requirements.level or 1,
      dano = r(1000 * (m.dps / max(dRef, 1) - 1)) / 10, defesa = r(1000 * (m.ehp / max(eRef, 1) - 1)) / 10, linhas = linhasDoItem(m.c.item),
      busca = unicos.pede(m.c.item, function(i) return nota(calcular({ repSlotName = m.c.slot, repItem = i })) end, 0.4) }
  end
  local primeira = medir(cands, n0)
  local porSlot, quantos = {}, {}
  for _, m in ipairs(primeira) do
    if m.valor > 0.02 and (quantos[m.c.slot] or 0) < 2 then quantos[m.c.slot] = (quantos[m.c.slot] or 0) + 1 porSlot[#porSlot + 1] = ficha(m, d0, e0) end
  end
  -- combinação: equipa o melhor e mede os outros de novo com ele, porque um único muda o valor do outro
  local combo, dA, eA, nA, atual, ocupado = {}, d0, e0, n0, primeira, {}
  for passo = 1, 4 do
    local m for _, x in ipairs(atual) do if not ocupado[x.c.slot] then m = x break end end
    if not m or m.valor < 0.03 then break end
    combo[#combo + 1] = ficha(m, dA, eA)
    ocupado[m.c.slot] = true
    local copia = new("Item"):Item(m.c.item:BuildRaw())
    build.itemsTab:AddItem(copia, true) build.itemsTab.slots[m.c.slot]:SetSelItemId(copia.id)
    build.itemsTab:PopulateSlots() reconstruir()
    local o = calcular(nil)
    dA, eA, nA = dps(o), ehp(o), nota(o)
    combo[#combo].dpsTotal, combo[#combo].ehpTotal = dA, eA
    if passo < 4 then
      local resto = {} for _, c in ipairs(cands) do if not ocupado[c.slot] then resto[#resto + 1] = c end end
      atual = medir(resto, nA)
    end
  end
  return { testados = #cands, porSlot = porSlot, combo = combo }
end
local function passivasExtras()
  local base = calcular(nil)
  local n0, d0, e0 = nota(base), dps(base), ehp(base)
  -- amuleto ungido: libera um notável de qualquer lugar da árvore, sem gastar ponto
  local ungidos = {}
  for _, node in pairs(build.spec.nodes) do
    if node.type == "Notable" and not node.alloc and not node.ascendancyName and node.sd and #node.sd > 0 then
      local o = calcular({ addNodes = { [node] = true } })
      ungidos[#ungidos + 1] = { id = node.id, nome = node.dn, linhas = node.sd, valor = nota(o) - n0, dano = r(1000 * (dps(o) / max(d0, 1) - 1)) / 10, defesa = r(1000 * (ehp(o) / max(e0, 1) - 1)) / 10 }
    end
  end
  table.sort(ungidos, function(x, y) if x.valor ~= y.valor then return x.valor > y.valor end return x.id < y.id end)
  for i = #ungidos, 6, -1 do ungidos[i] = nil end
  -- joias únicas no encaixe mais perto da árvore (conta o caminho até ele)
  local perto
  for _, node in pairs(build.spec.nodes) do
    if node.type == "Socket" and not node.ascendancyName and build.itemsTab.sockets[node.id] and not node.alloc and node.path and #node.path > 0 and (not perto or #node.path < #perto.path or (#node.path == #perto.path and node.id < perto.id)) then perto = node end
  end
  local joias = {}
  if perto then
    local add = {} for _, p in ipairs(perto.path) do add[p] = true end
    local o0 = calcular({ addNodes = add })
    local nj, dj, ej = nota(o0), dps(o0), ehp(o0)
    local nomes = {} for nome, item in pairs(main.uniqueDB.list) do if item.type == "Jewel" then nomes[#nomes + 1] = nome end end
    table.sort(nomes)
    for _, nome in ipairs(nomes) do
      local function medir(i) return nota(calcular({ addNodes = add, repSlotName = "Jewel " .. perto.id, repItem = i })) end
      local item = unicos.versao(main.uniqueDB.list[nome], medir)
      local ok, o = pcall(calcular, { addNodes = add, repSlotName = "Jewel " .. perto.id, repItem = item })
      if ok and o and nota(o) - nj > 0.02 then joias[#joias + 1] = { nome = item.title or nome, base = item.baseName, linhas = linhasDoItem(item), item = item, medir = medir, valor = nota(o) - nj, dano = r(1000 * (dps(o) / max(dj, 1) - 1)) / 10, defesa = r(1000 * (ehp(o) / max(ej, 1) - 1)) / 10 }
      elseif not ok then log("erro joia", nome, o) end
    end
    table.sort(joias, function(x, y) if x.valor ~= y.valor then return x.valor > y.valor end return x.nome < y.nome end)
    for i = #joias, 5, -1 do joias[i] = nil end
    for _, j in ipairs(joias) do j.busca, j.item, j.medir = unicos.pede(j.item, j.medir, 0.4) end
  end
  return ungidos, joias, perto and { id = perto.id, pontos = #perto.path } or nil
end
local function interacoesDeItem()
  local t = {}
  local ok, e = pcall(function() t.ungidos, t.joias, t.encaixe = passivasExtras() end) if not ok then log("erro passivas extras", e) end
  log("passivas e joias medidas")
  ok, e = pcall(function() t.unicos = unicosDaBuild() end) if not ok then log("erro únicos", e) end
  return t
end

-- Monta a árvore com a lista de nós dada, com a arma e as armaduras modelo do nível final.
local function montarComNos(classe, asc, nos, arma, tags, gema, variantes)
  novoBuild()
  build.characterLevel = NIVEL_FIM build.characterLevelAutoMode = false
  local tree = build.spec.tree local ai = tree.ascendNameMap[asc]
  build.spec:ImportFromNodeList(nil, tree.classNameMap[classe], ai and ai.ascendClassId or 0, 0, nos, {}, comVariantes(variantes), {}, "1_0")
  equipar(DISPARO.corpo(classe, asc, NIVEL_FIM))
  equipar(itensArma(arma, NIVEL_FIM, elementoTags(tags), gema))
end
-- Segundo conjunto de armas: testa a melhor habilidade de área de cada outra arma na árvore pronta.
-- Se alguma render 10% a mais que a área da arma principal, refaz só os 24 pontos de missão (os que o jogo deixa usar por conjunto).
local PONTOS_CONJUNTO = 24
-- Os pontos de atributo, os itens e os efeitos são da pessoa, não do conjunto: a segunda arma tem de funcionar com a primeira guardada.
-- comum: o que a build principal exige (vira piso) e os efeitos dela, já no nível certo.
function DISPARO.noConjunto(v, gema, sup)
  for _, x in ipairs(v.atributosItens or {}) do somarLinha(x.slot, x.linha) end
  montarGrupo(gema, 20, sup, DISPARO.extrasDe(v)) melhorParte()
end
function DISPARO.fecharConjunto(v)
  DISPARO.PISO = v.req
  local ok, n, falta = pcall(acertarAtributos)
  DISPARO.PISO = nil
  if not ok then error(n) end
  local o = calcular(nil)
  local f = { req = {}, atr = {}, falta = {}, soma = falta, atributos = { Str = n[1], Dex = n[2], Int = n[3] } }
  for _, k in ipairs(ATRS) do f.req[k], f.atr[k] = max(o["Req" .. k] or 0, v.req and v.req[k] or 0), o[k] or 0 f.falta[k] = max(0, f.req[k] - f.atr[k]) end
  return falta, f
end
local function segundoConjunto(classe, asc, v, A)
  local usados = {} for _, n in ipairs(v.suportes) do usados[n] = true end
  local nos = {}
  for _, id in ipairs(v.principal) do nos[#nos + 1] = id end
  for _, id in ipairs(v.ascensao) do nos[#nos + 1] = id end
  local porArma, lista = {}, {}
  for _, e in ipairs(A) do if (e.tags or ""):find("AoE") and e.gema ~= v.gema and e.tipo ~= "Minion" and (not porArma[e.arma] or e.dps > porArma[e.arma].dps) then porArma[e.arma] = e end end
  local testes = {} for _, e in pairs(porArma) do testes[#testes + 1] = e end
  table.sort(testes, function(x, y) return x.dps > y.dps end)
  -- triagem rápida na árvore pronta; só as 4 melhores de outras armas (e a da mesma arma) ganham suportes próprios
  for _, e in ipairs(testes) do
    e.rapido = 0
    local ok, erro = pcall(function()
      montarComNos(classe, asc, nos, e.arma, e.tags, e.gema, v.variantes)
      local sup = {} for _, n in ipairs(e.suportes) do if not usados[n] then sup[#sup + 1] = gemaPorNome(n) end end
      DISPARO.noConjunto(v, data.gems[e.id], sup)
      e.rapido = dps(calcular(nil))
    end)
    if not ok then log("erro triagem do segundo conjunto", e.gema, erro) end
  end
  table.sort(testes, function(x, y) return x.rapido > y.rapido end)
  local curtos, outras = {}, 0
  for _, e in ipairs(testes) do
    if e.arma == v.arma then curtos[#curtos + 1] = e elseif outras < 4 then outras = outras + 1 curtos[#curtos + 1] = e end
    e.rapido = nil
  end
  for _, e in ipairs(curtos) do
    local ok, erro = pcall(function()
      montarComNos(classe, asc, nos, e.arma, e.tags, e.gema, v.variantes)
      DISPARO.noConjunto(v, data.gems[e.id], {})
      local s = suportesGulosos(5, nil, usados)
      local falta, fc = DISPARO.fecharConjunto(v)
      local o = calcular(nil)
      local nomes = {} for _, x in ipairs(s) do nomes[#nomes + 1] = x.name end
      lista[#lista + 1] = { gema = e.gema, id = e.id, arma = e.arma, tags = e.tags, dps = dps(o), ehp = ehp(o), nota = nota(o), suportes = nomes, mesmaArma = e.arma == v.arma, atributosOk = falta <= 0.01, ficha = fc }
    end)
    if not ok then log("erro segundo conjunto", e.gema, erro) end
  end
  table.sort(lista, function(x, y) return x.dps > y.dps end)
  local ref = (v.tags or ""):find("AoE") and v.dps or 0
  local melhor
  for _, e in ipairs(lista) do
    if e.mesmaArma then ref = max(ref, e.dps) elseif not melhor and e.atributosOk then melhor = e end
  end
  if not melhor or melhor.dps < 1.1 * ref then return { vale = false, referencia = ref, melhor = melhor, testadas = lista }, lista end
  -- tira da árvore comum os últimos alvos, até 24 pontos, e gasta os mesmos pontos a favor da segunda arma
  local total, corte, tirados = 0, #v.ordem, 0
  for _, p in ipairs(v.ordem) do total = total + #p.caminho end
  local fim if v.vida1 and v.ordem[corte].alvo == CI then fim = corte corte = corte - 1 end
  while corte > 0 and tirados + #v.ordem[corte].caminho <= PONTOS_CONJUNTO do tirados = tirados + #v.ordem[corte].caminho corte = corte - 1 end
  local base = {}
  for i = 1, corte do for _, id in ipairs(v.ordem[i].caminho) do base[#base + 1] = id end end
  if fim then base[#base + 1] = CI end
  for _, id in ipairs(v.ascensao) do base[#base + 1] = id end
  local r2 = { vale = true, referencia = ref, melhor = melhor, testadas = lista, itens = itensArma(melhor.arma, NIVEL_FIM, elementoTags(melhor.tags), melhor.gema) }
  local ok, erro = pcall(function()
    montarComNos(classe, asc, base, melhor.arma, melhor.tags, melhor.gema, v.variantes)
    local sup = {} for _, n in ipairs(melhor.suportes) do sup[#sup + 1] = gemaPorNome(n) end
    DISPARO.noConjunto(v, data.gems[melhor.id], sup)
    local ordem2 = {}
    arvoreGulosa(total, nil, ordem2)
    local falta, fc = DISPARO.fecharConjunto(v)
    r2.escolhas = medirEscolhas({}, true) -- a segunda arma pode ter outra maestria
    local o = calcular(nil)
    if nota(o) > melhor.nota + 0.01 and falta <= 0.01 then
      r2.ficha = fc
      r2.pontos = tirados r2.ordem = ordem2 r2.dps = dps(o) r2.ehp = ehp(o)
      r2.trocados = {} for i = corte + 1, fim and fim - 1 or #v.ordem do r2.trocados[#r2.trocados + 1] = { alvo = v.ordem[i].alvo, nome = v.ordem[i].nome } end
    end
  end)
  if not ok then log("erro pontos do segundo conjunto", erro) end
  return r2, lista
end

-- Terceiro conjunto de armas (Manifold Master, da Master at Arms): o primeiro mata o chefe, o segundo limpa grupos. O terceiro só soma dano se
-- deixar algo batendo sozinho enquanto a pessoa volta para a arma principal: totem, efígie ou orbe. O dano dele entra inteiro; o tempo de colocar sai do dano principal.
DISPARO.MANIFOLD = 50042
DISPARO.FICA = { ["Solar Orb"] = true, ["Orb of Storms"] = true, ["Thunderstorm"] = true, ["Thrashing Vines"] = true, ["Dark Effigy"] = true, ["Burning Effigy"] = true, ["Siege Ballista"] = true, ["Artillery Ballista"] = true, ["Shockwave Totem"] = true, ["Spearfield"] = true }
function DISPARO.terceiroConjunto(classe, asc, v, A, armaII)
  local tem = false for _, id in ipairs(v.ascensao) do if id == DISPARO.MANIFOLD then tem = true end end
  if not tem then return nil end
  local usados = {} for _, n in ipairs(v.suportes) do usados[n] = true end
  local nos = {} for _, l in ipairs({ v.principal, v.ascensao }) do for _, id in ipairs(l) do nos[#nos + 1] = id end end
  local cands, lista = {}, {}
  for _, e in ipairs(A) do if DISPARO.FICA[e.gema] and e.arma ~= v.arma and e.arma ~= armaII and e.gema ~= v.gema then cands[#cands + 1] = e end end
  table.sort(cands, function(x, y) return x.dps > y.dps end)
  for i = 1, min(8, #cands) do local e = cands[i]
    local ok, erro = pcall(function()
      montarComNos(classe, asc, nos, e.arma, e.tags, e.gema, v.variantes)
      DISPARO.noConjunto(v, data.gems[e.id], {})
      local s = suportesGulosos(5, nil, usados)
      local falta, fc = DISPARO.fecharConjunto(v)
      local o = calcular(nil)
      local dura, coloca = max(2, o.Duration or 6), 1 / max(0.3, o.Speed or 1)
      local nomes = {} for _, x in ipairs(s) do nomes[#nomes + 1] = x.name end
      lista[#lista + 1] = { gema = e.gema, id = e.id, arma = e.arma, tags = e.tags, suportes = nomes, dps = dps(o), dura = dura, ganho = dps(o) - v.dps * min(1, coloca / dura), atributosOk = falta <= 0.01, ficha = fc, itens = itensArma(e.arma, NIVEL_FIM, elementoTags(e.tags), e.gema) }
    end)
    if not ok then log("erro terceiro conjunto", e.gema, erro) end
  end
  table.sort(lista, function(x, y) return x.ganho > y.ganho end)
  local melhor for _, e in ipairs(lista) do if e.atributosOk and not melhor then melhor = e end end
  log("terceiro conjunto", melhor and melhor.gema, melhor and melhor.arma, melhor and floor(melhor.ganho))
  return { vale = melhor ~= nil and melhor.ganho >= 0.1 * v.dps, melhor = melhor, testadas = lista, referencia = v.dps }
end

-- Endgame: os suportes de linhagem disputam cada encaixe com os comuns, sem olhar o preço. Cada um só cabe uma vez.
function DISPARO.linhagens()
  local antes = { dps = dps(calcular(nil)), ehp = ehp(calcular(nil)) }
  local trocas, fixo = {}, {}
  local function mede() DISPARO.guardado = {} return nota(calcular(nil)) end
  local ativa = grupo.displaySkillList and grupo.displaySkillList[1]
  if not ativa then return nil end
  for _ = 1, 5 do
    local base, m, mv = mede(), nil, nil
    for i = 2, #grupo.gemList do local antigo = grupo.gemList[i]
      if not fixo[i] and antigo.gemData.grantedEffect.support then
        for _, l in ipairs(LINHAGEM) do local tem = false for _, t in ipairs(trocas) do if t.entra == l.name then tem = true end end
          if not tem and calcLib.canGrantedEffectSupportActiveSkill(l.grantedEffect, ativa) then
            grupo.gemList[i] = instancia(l, 1, 0)
            local ok, x = pcall(mede)
            if ok and x > base + 0.01 and (not mv or x > mv) then mv, m = x, { i = i, l = l, sai = antigo.nameSpec } end
          end
        end
        grupo.gemList[i] = antigo
      end
    end
    if not m then break end
    grupo.gemList[m.i] = instancia(m.l, 1, 0) fixo[m.i] = true reconstruir()
    trocas[#trocas + 1] = { entra = m.l.name, sai = m.sai }
  end
  DISPARO.guardado = {} reconstruir()
  if #trocas == 0 then return nil end
  local o = calcular(nil)
  return { trocas = trocas, antes = antes, dps = dps(o), ehp = ehp(o) }
end
-- Suporte de linhagem, buffs, prioridade de itens e segundo conjunto de uma build pronta.
local function melhorLinhagem()
  local ativa = grupo.displaySkillList and grupo.displaySkillList[1]
  local base, melhoria = dps(calcular(nil)), nil
  if not ativa or base <= 0 then return nil end
  for i = 2, #grupo.gemList do
    local antigo = grupo.gemList[i]
    for _, l in ipairs(LINHAGEM) do
      if calcLib.canGrantedEffectSupportActiveSkill(l.grantedEffect, ativa) then
        grupo.gemList[i] = instancia(l, 1, 0)
        local d = dps(calcular(nil))
        if not melhoria or d > melhoria.dps then melhoria = { gema = l.name, substitui = antigo.nameSpec, dps = d, ganho = r(100 * (d / base - 1)) } end
      end
    end
    grupo.gemList[i] = antigo
  end
  if melhoria and melhoria.ganho < 5 then return nil end
  return melhoria
end

ciclo = assert(loadfile("grilo-ciclo.lua"))({ ler = function(c) return (json.decode(ler(c))) end, log = log, calcular = calcular, dps = dps, montarComNos = montarComNos, equipar = equipar, montarGrupo = montarGrupo, melhorParte = melhorParte,
  suportesGulosos = suportesGulosos, gemaPorNome = gemaPorNome, instancia = instancia, reconstruir = reconstruir, acertar = acertarAtributos, no = function(id) return build.spec.nodes[id] end, grupo = function() return grupo end, armasDaGema = armasDaGema,
  permitidaSemGema = permitidaSemGema, nivelDoTier = nivelDoTier, nivelLegal = DISPARO.nivelLegal, itensDe = function(v) return itensArma(v.arma, NIVEL_FIM, elementoTags(v.tags), v.gema) end,
  pesoDaArma = function(arma, k) return ({ sword1 = "sword", sword1d = "sword", sword2 = "sword", mace1 = "mace", mace1d = "mace", mace2 = "mace", quarterstaff = "warstaff" })[arma] == k or arma == k end })
-- Prova peça por peça: tira uma de cada vez da build pronta e mede quanto se perde.
local function provar(classe, asc, v)
  montarVencedor(classe, asc, v)
  if lerOpcoes() then v.variantes = variantesDe() end
  local base = calcular(nil)
  local d0, e0 = max(1, dps(base)), max(1, ehp(base))
  local function perda(o) return { dano = r(1000 * (dps(o) / d0 - 1)) / 10, defesa = r(1000 * (ehp(o) / e0 - 1)) / 10 } end
  local p = { pontos = {}, suportes = {}, itens = {}, escolhas = medirEscolhas(), repete = repete() or nil }
  for _, l in ipairs({ v.ascensao, v.principal }) do for _, id in ipairs(l) do
    local n = build.spec.nodes[id]
    if n and (n.type == "Notable" or n.type == "Keystone" or n.ascendancyName and n.type ~= "AscendClassStart") then
      -- O keystone do pacote sai junto com a peça que ele libera: o Path of Building não tira a segunda arma sozinho.
      local pk = v.pacote and PACOTES[v.pacote]
      local ok, o = pcall(calcular, pk and pk.no == id and pk.mao2 and { removeNodes = { [n] = true }, repSlotName = "Weapon 2" } or { removeNodes = { [n] = true } })
      if ok then
        local x = perda(o) x.id = id x.nome = n.dn if pk and pk.no == id then x.pacote = pk.chave end
        if (x.dano == 0 and x.defesa == 0 or n.type == "Normal") and #(n.depends or {}) > 1 then -- sozinho não muda nada: mede junto com o que ele abre
          local tira, abre = {}, {} for _, q in ipairs(n.depends) do tira[q] = true if q ~= n and (q.type == "Notable" or q.type == "Keystone" or q.ascendancyName) then abre[#abre + 1] = q.id end end
          tira[n] = true
          for _, q in ipairs(n.linked or {}) do if q.alloc and #irmaos(q) > 0 and not tira[q] then tira[q] = true abre[#abre + 1] = q.id end end
          local ok2, o2 = pcall(calcular, { removeNodes = tira })
          if ok2 and #abre > 0 then local y = perda(o2) x.abre = { pontos = abre, dano = y.dano, defesa = y.defesa } end
        end
        p.pontos[#p.pontos + 1] = x
      end
    end
  end end
  for i = #grupo.gemList, 2, -1 do
    local x, g = nil, table.remove(grupo.gemList, i)
    if g.gemData.grantedEffect.support then x = perda(calcular(nil)) x.nome = g.nameSpec table.insert(p.suportes, 1, x) end
    table.insert(grupo.gemList, i, g)
  end
  for nome, sl in pairs(build.itemsTab.slots) do
    local it = build.itemsTab.items[sl.selItemId]
    if it and (sl.selItemId or 0) > 0 and not nome:find("Swap") then
      local ok, o = pcall(calcular, { repSlotName = nome })
      if ok then local x = perda(o) x.slot = nome x.base = it.baseName x.linhas = linhasDoItem(it) p.itens[#p.itens + 1] = x end
    end
  end
  table.sort(p.itens, function(a, b) return a.slot < b.slot end)
  return p
end
-- A build chega aqui já com os buffs de Espírito e a maldição. A volta é medida sem eles, então o ganho deles volta no fim: as rivais também
-- disputam com os buffs. Só não volta quando não sobra Espírito para as gemas que dão a carga (ex.: Combat Frenzy).
-- topo: no endgame a volta inteira é medida com os itens de topo e os buffs, também a habilidade que junta a carga.
local function comCiclo(classe, asc, f, todas, topo)
  if not ciclo.exige(data.gems[f.id]) then return f end
  local livre, ganho = calcular(nil).SpiritUnreserved or 0, not topo and f.semBuffs and (f.semBuffs.dps or 0) > 0 and max(1, f.dps / f.semBuffs.dps) or 1
  montarVencedor(classe, asc, f, topo)
  f.ciclo = ciclo.medir(classe, asc, f, todas, topo and { itens = f.itensTopo, extras = function() return DISPARO.extrasDe(f) end })
  if not f.ciclo.semFonte and livre < ciclo.espirito(f.ciclo) then
    f.ciclo.faltaEspirito = true ganho = 1
    if topo then montarVencedor(classe, asc, f) f.ciclo = ciclo.medir(classe, asc, f, todas, { itens = f.itensTopo }) f.ciclo.faltaEspirito = true end
  end
  VIDA1 = false PACOTE = nil
  if f.ciclo.semFonte then f.nota = -1e9 return f end
  f.ciclo.ganho = ganho -- prova de que disputou com os buffs, como as rivais
  local d = f.ciclo.dps * ganho
  f.nota = f.nota + logn(d + 1) - logn(f.dps + 1) f.dps = d
  log("ciclo", f.gema, "sem parar", floor(f.ciclo.semParar), "de verdade", floor(f.dps), "volta", f.ciclo.segundos, "junta com", f.ciclo.enquanto.gema)
  return f
end

-- O jogador escolhe a arma e a habilidade ("*" = a melhor com aquela arma).
-- Builds já calculadas entram na disputa, medidas de novo com as regras de hoje: assim recalcular nunca troca uma build por outra pior.
local function chaveDe(f) return f.gema .. (f.vida1 and "|1" or "") .. (f.pacote and ("|" .. f.pacote) or "") end
local function jaCalculadas(classe, asc, arqs, arma, cands, todas)
  local pode, melhores, feitas = {}, {}, {}
  for _, e in ipairs(cands) do pode[e.gema] = true end
  for arq in (arqs or ""):gmatch("[^|]+") do
    local ok, r = pcall(function() return json.decode(ler(arq)) end)
    local l = {} for _, f in ipairs(ok and r and r.finais or {}) do l[#l + 1] = f end
    if ok and r and r.vencedor then -- a vencedora costuma já estar entre as finalistas: não mede duas vezes
      local ja = false for _, f in ipairs(l) do if chaveDe(f) == chaveDe(r.vencedor) and json.encode(f.principal) == json.encode(r.vencedor.principal) and json.encode(f.ascensao) == json.encode(r.vencedor.ascensao) and json.encode(f.suportes) == json.encode(r.vencedor.suportes) then ja = true end end
      if not ja then l[#l + 1] = r.vencedor end
    end
    for _, f in ipairs(l) do if f.arma == arma and pode[f.gema] and f.ordem and f.ordemAsc then -- sem a ordem dos pontos não dá para montar o passo a passo
      local k = chaveDe(f)
      if f.pares then feitas[k] = true end
      local certo, erro = pcall(function()
        local naOrdem, limpos = {}, {} for _, p in ipairs(f.ordemAsc) do for _, id in ipairs(p.caminho) do naOrdem[id] = true end end
        f.atributosFim = nil
        if f.pacote then -- build antiga que usa a peça sem o ponto de regra não pode competir
          local tem = false for _, id in ipairs(PACOTES[f.pacote].asc and f.ascensao or f.principal or {}) do if id == PACOTES[f.pacote].no then tem = true end end
          if not tem then error("sem o ponto " .. PACOTES[f.pacote].nome) end
        end
        montarVencedor(classe, asc, f)
        do -- build antiga com ponto trancado: ele já caiu da árvore. Gasta de novo os pontos que sobraram, em vez de jogar a build fora
          local faltam, preso = 0, false
          for _, id in ipairs(f.principal) do local n = build.spec.nodes[id] if n and not n.alloc then faltam = faltam + 1 if n.unlockConstraint then preso = true end end end
          if preso then
            local ordem = soAlocados(f.ordem)
            local fim = ordem[#ordem] and (ordem[#ordem].alvo == CI or ordem[#ordem].pacote) and table.remove(ordem) or nil -- o ponto que muda a regra continua sendo o último
            arvoreGulosa((pontosUsados()) + faltam, nil, ordem)
            ordem[#ordem + 1] = fim
            f.ordem, f.principal = ordem, nosAlocados(false)
            log("ponto trancado saiu, pontos gastos de novo", f.gema, faltam)
          end
          f.ordem = ligarOrdem(f.ordem)
        end
        for _, id in ipairs(f.principal) do local n = build.spec.nodes[id] if not (n and n.alloc) then error("ponto sem ligação na árvore de hoje: " .. tostring(n and n.dn or id)) end end
        for _, id in ipairs(f.ascensao) do local n = build.spec.nodes[id] if naOrdem[id] or not n or #irmaos(n) == 0 then limpos[#limpos + 1] = id end end
        if #limpos ~= #f.ascensao then f.ascensao = limpos montarVencedor(classe, asc, f) end
        f.itens = itensArma(f.arma, NIVEL_FIM, elementoTags(f.tags), f.gema) or f.itens -- a ficha mostra a mesma arma que entrou na conta, não a de quando a build foi feita
        medirEscolhas(f.ordemAsc, true) f.ascensao = nosAlocados(true)
        do -- arma ou suporte que ainda não fecha: atributo nos itens e, por último, runa
          local _, falta = acertarAtributos()
          if falta > 0 then
            local l = f.atributosItens
            if not l or #l == 0 then l = atributosNosItens(NIVEL_FIM) falta = faltaAtributos(calcular(nil)) end
            if falta > 0 then DISPARO.runasDeAtributo(l) end
            f.atributosItens = l
          end
        end
        local o = calcular(nil)
        f.semBuffs = { dps = dps(o), ehp = ehp(o), nota = nota(o) }
        f.buffs, f.atributos, f.faltaAtributos = DISPARO.efeitos(3) f.atributosFim = true -- a de agora é julgada com os efeitos de Espírito e a maldição; a que já existia também tem de ser, senão perde sem merecer
        o = calcular(nil)
        f.ciclo, f.pares, f.prova, f.dps, f.ehp, f.nota = nil, f.pares or {}, nil, dps(o), ehp(o), nota(o)
        if ciclo.exige(data.gems[f.id]) then comCiclo(classe, asc, f, todas) end
      end)
      if certo and f.nota > -1e8 then
        log("já calculada", f.gema, f.vida1 and "vida 1" or "", f.pacote or "", floor(f.dps), floor(f.ehp), f.nota)
        if not melhores[k] or f.nota > melhores[k].nota then melhores[k] = f end
      else log("já calculada não serve", f.gema, erro) end
    end end
  end
  VIDA1 = false PACOTE = nil
  return melhores, feitas
end
local function porEscolha(classe, asc, arqA, saida, arma, gema, antes, completar)
  local todas = habilidadesPermitidas(arqA, asc, gema == "*" and true or gema)
  local cands, comum = {}, 0
  for _, e in ipairs(todas) do if e.arma == arma and e.tipo ~= "Minion" and not ciclo.exige(data.gems[e.id]) then comum = max(comum, e.dps) end end
  for _, e in ipairs(todas) do if e.arma == arma and (gema == "*" or e.gema == gema) then cands[#cands + 1] = e end end
  if #cands == 0 then gravar(saida, { erro = "combinação sem cálculo possível" }) return end
  local pontos, triagem = pontosNoNivel(NIVEL_FIM), {}
  local soPrevias = completar == "previas" -- só a prévia de todas as candidatas, para conferir quem a busca deixaria de lado (testes/medir-previas.mjs)
  local fechar = completar == "fechar" -- só confere e fecha as builds que já existem: atributos, efeitos, ficha e guia, sem buscar árvore nova
  if fechar then local r0 = json.decode(ler((antes or ""):match("^[^|]+"))) for _, x in ipairs(r0.triagem or {}) do triagem[#triagem + 1] = { e = { gema = x.gema, arma = x.arma }, dps = x.dps } end DISPARO.resAntes = r0
  elseif #cands > 1 then
    preparar(classe, asc, NIVEL_FIM)
    local ascNos = nosDaAscensao(asc)
    for _, e in ipairs(cands) do
      local ok, erro = pcall(function()
        limparArmas() equipar(itensArma(e.arma, NIVEL_FIM, elementoTags(e.tags), e.gema))
        local sup = {} for _, n in ipairs(e.suportes) do sup[#sup + 1] = gemaPorNome(n) end
        montarGrupo(data.gems[e.id], 20, sup) melhorParte()
        local o = calcular({ addNodes = ascNos })
        local k = ciclo.fator(data.gems[e.id], dps(o), comum) -- quem gasta recurso entra na comparação pelo dano da volta, não pelo "sem parar"
        triagem[#triagem + 1] = { e = e, nota = nota(o) + logn(k), dps = dps(o) * k }
      end)
      if not ok then log("erro triagem", e.gema, erro) end
    end
    table.sort(triagem, function(x, y) return x.nota > y.nota end)
  else triagem[1] = { e = cands[1], dps = cands[1].dps, nota = 0 } end
  local finais, melhorPrevia, junta = {}, nil, comum
  -- Prévia com a árvore: todas ganham ascensão e metade da árvore (leva segundos por habilidade). A ordem das finalistas sai daqui, não da triagem sem árvore.
  local function previa(cand)
    DISPARO.rapido = true
    local ok, x = pcall(otimizarCandidato, classe, asc, cand, pontos)
    DISPARO.rapido = false
    if not ok then log("erro prévia", cand.gema, x) return nil end
    x.cheia = x.nota -- sem descontar a espera: diz se vale fazer a conta exata de quem gasta recurso
    local k = ciclo.fator(data.gems[cand.id], x.dps, junta) -- junta: a melhor comum já com árvore, com um desconto porque os suportes bons ficam na principal
    x.dps = x.dps * k x.nota = x.nota + logn(k)
    log("prévia", cand.gema, PACOTE and PACOTE.nome or VIDA1 and "vida 1" or "", floor(x.dps), floor(x.ehp), x.nota, table.concat(x.suportes, ", "))
    return x
  end
  -- Regra que muda o que se veste (Giant's Blood, varinha com arco, mãos vazias): cada habilidade é medida também com ela. Testar a regra só com a
  -- primeira da prévia comum escondia quem só é forte com a regra (Skewer com duas espadas de duas mãos).
  local comRegra, daRegra = {}, {}
  if not fechar then for _, pk in ipairs(pacotesDa(arma, asc)) do if not pk.precisa and not pk.candidatos then daRegra[#daRegra + 1] = pk comRegra[pk.chave] = {} end end end
  if #triagem > 1 and not fechar then
    for passo = 1, 2 do for i, t in ipairs(triagem) do -- primeiro as que saem sem juntar nada: elas dizem quanto rende o tempo de juntar o recurso
      if (ciclo.exige(data.gems[t.e.id]) ~= nil) == (passo == 2) then
        local t0 = os.clock()
        local x = previa(t.e)
        t.triagemNota, t.lugar, t.segundos = t.nota, i, os.clock() - t0
        for _, pk in ipairs(daRegra) do
          PACOTE = pk local y = previa(t.e) PACOTE = nil
          if y then t.regras = t.regras or {} t.regras[pk.chave] = y.nota table.insert(comRegra[pk.chave], { t = t, nota = y.nota }) end
        end
        if x then t.dps, t.notaP, t.cheia = x.dps, x.nota, x.cheia if passo == 1 then junta = max(junta, 0.7 * x.dps) end end
      end
    end end
    table.sort(triagem, function(x, y) if (x.notaP ~= nil) ~= (y.notaP ~= nil) then return x.notaP ~= nil end return (x.notaP or x.nota) > (y.notaP or y.nota) end)
    melhorPrevia = triagem[1].notaP
  end
  if soPrevias then local l = {} for _, t in ipairs(triagem) do l[#l + 1] = { gema = t.e.gema, triagem = t.triagemNota, lugar = t.lugar, previa = t.notaP, cheia = t.cheia, dps = t.dps, segundos = t.segundos, regras = t.regras, gasta = ciclo.exige(data.gems[t.e.id]) and true or nil } end gravar(saida, { previas = l }) return end
  -- Caminho de regra (vida 1, pacotes): só faz a busca completa se a prévia dele chegar perto da melhor prévia.
  local function promete(cand) if not melhorPrevia then return true end local x = previa(cand) return x and x.nota > melhorPrevia - 0.1 end
  local impossiveis = {} -- gema -> motivo, para a lista de decisões
  local prontas, feitas = jaCalculadas(classe, asc, antes, arma, cands, todas)
  -- As duas melhores que não gastam recurso sempre vão até o fim: na triagem, as que gastam entram por estimativa e tomavam a vaga delas.
  local PERTO, vao, comuns = 0.1, {}, 0
  for i, t in ipairs(fechar and {} or triagem) do
    local comumT = not ciclo.exige(data.gems[t.e.id])
    if comumT then comuns = comuns + 1 end
    -- mais de duas quando a prévia não separa: com diferença menor que PERTO, a conta inteira pode trocar a ordem
    if i <= 2 or (comumT and (comuns <= 2 or comuns <= 4 and t.notaP and melhorPrevia and t.notaP > melhorPrevia - PERTO)) then vao[#vao + 1] = { t = t, primeira = i == 1 or (comumT and comuns == 1) } end
  end
  -- Quem gasta recurso entra na prévia por estimativa. Se com o recurso na mão ela passa da melhor, a mais forte delas ganha a conta exata.
  if not fechar then
    local m for _, t in ipairs(triagem) do if ciclo.exige(data.gems[t.e.id]) and t.cheia and (not m or t.cheia > m.cheia) then m = t end end
    local ja = false for _, x in ipairs(vao) do if x.t == m then ja = true end end
    if m and not ja and m.cheia > (melhorPrevia or 0) then vao[#vao + 1] = { t = m } log("vai por estimativa de recurso", m.e.gema, m.cheia) end
  end
  local function rodar(pk)
   local lista = vao
   if pk and pk.candidatos and gema ~= "*" then return end -- a pessoa escolheu a habilidade: não troca por outra
   if pk and pk.candidatos then -- habilidades que só valem com o pacote (granadas com espada): a de maior dano na etapa A
     local l = pk.candidatos(todas, arma) table.sort(l, function(x, y) return x.dps > y.dps end)
     lista = {} for i = 1, min(1, #l) do lista[#lista + 1] = { t = { e = l[i], dps = l[i].dps, nota = 0 }, primeira = i == 1 } end -- uma só: a conta inteira leva horas
   elseif pk and comRegra[pk.chave] and #comRegra[pk.chave] > 0 then -- quem rende mais COM a regra, não a primeira sem ela
     local l = comRegra[pk.chave] table.sort(l, function(x, y) return x.nota > y.nota end)
     lista = { { t = l[1].t, primeira = true } }
     if l[2] and l[2].nota > l[1].nota - PERTO then lista[2] = { t = l[2].t } end
   elseif pk then lista = { vao[1] } end
   if pk and pk.precisa then -- só vale testar se a build de base já usa o que o keystone amplia
     local usa = false for _, f in ipairs(finais) do if not f.pacote and pk.precisa(f) then usa = true end end
     if not usa then log("pacote dispensado", pk.nome, "a build de base não usa") return end
   end
   for _, x in ipairs(lista) do if x and not (completar and not (pk and comRegra[pk.chave]) and feitas[x.t.e.gema .. (pk and ("|" .. pk.chave) or "")]) then -- com regra especial refaz sempre: a guardada foi escolhida pelo jeito antigo
    local cand, gasta = x.t.e, ciclo.exige(data.gems[x.t.e.id])
    if gasta then local c = {} for k, x in pairs(cand) do c[k] = x end c.proibe = { Hourglass = true } cand = c end
    PACOTE = pk
    if pk and not promete(cand) then log("pacote não compensa na prévia", pk.nome) goto fimRodar end
    PACOTE = pk
    do
    local ok, res = pcall(x.primeira and not pk and doisJeitos or otimizarCandidato, classe, asc, cand, pontos)
    if gasta then -- cada ponto que dá o recurso vira uma build à parte: sozinho ele não mostra ganho, então a busca comum o descartaria
      if ok then ok, res = pcall(comCiclo, classe, asc, res, todas) end
      local vistos = 0
      for _, p in ipairs(ciclo.pontos(data.gems[cand.id], asc)) do if vistos < 2 then
        local c = {} for k, y in pairs(cand) do c[k] = y end c.obriga, c.obrigaOpcao = { p.id }, { [p.id] = p.opcao }
        PACOTE = pk
        local ok2, r2 = pcall(function() return comCiclo(classe, asc, otimizarCandidato(classe, asc, c, pontos), todas) end)
        if ok2 then vistos = vistos + 1 r2.comFonte = p.nome log("com a fonte", p.nome, floor(r2.dps), r2.nota) finais[#finais + 1] = r2 else log("fonte não serve", p.nome, r2) end
      end end
      OBRIGA = {}
    end
    if ok then finais[#finais + 1] = res log("final", res.gema, res.arma, res.pacote or "", floor(res.dps), floor(res.ehp)) else log("erro final", x.t.e.gema, pk and pk.nome or "", res) if not pk then impossiveis[x.t.e.gema] = "erro na conta: " .. tostring(res) end end
    end
    ::fimRodar::
  end end PACOTE = nil end
  if not fechar then rodar(nil)
  for _, pk in ipairs(pacotesDa(arma, asc)) do rodar(pk) end end
  VIDA1 = true
  local tentar, custa = {}, nil
  for _, t in ipairs(fechar and {} or triagem) do
    if #tentar >= 1 then break end
    if not ciclo.exige(data.gems[t.e.id]) then
      if asc == "Blood Mage" and custaMana(data.gems[t.e.id]) then custa = true else tentar[#tentar + 1] = t.e end
    end
  end
  if fechar then custa = DISPARO.resAntes.vida1Custa elseif gema == "*" then for _, e in ipairs(cands) do if e.gema == "Reap" and asc == "Blood Mage" then tentar = { e } end end end -- a única magia sem custo: com 1 de vida, a Blood Mage só conjura ela
  for _, e in ipairs(tentar) do if not (completar and feitas[e.gema .. "|1"]) then
    local ok, res = pcall(function() if not promete(e) and e.gema ~= "Reap" then return "fraca" end VIDA1 = true return otimizarCandidato(classe, asc, e, pontos) end)
    if ok and res == "fraca" then log("vida 1 não compensa na prévia", e.gema)
    elseif ok then finais[#finais + 1] = res log("final vida 1", res.gema, res.arma, floor(res.dps), floor(res.ehp))
    else log("vida 1 não serve", e.gema, res) if tostring(res):find("não sai") then custa = true end end
  end end
  VIDA1 = false PACOTE = nil
  for k, f in pairs(prontas) do -- da mesma habilidade fica só a melhor, entre a de agora e a que já existia
    local melhor = true
    for _, y in ipairs(finais) do if chaveDe(y) == k and y.nota >= f.nota then melhor = false end end
    if melhor then for i = #finais, 1, -1 do if chaveDe(finais[i]) == k then table.remove(finais, i) end end finais[#finais + 1] = f log("fica a que já existia", k, f.nota) end
  end
  -- Build com requisito em aberto não funciona no jogo: só fica na frente se nenhuma outra fechar.
  local function aberta(f) return (f.faltaAtributos or 0) > 0.01 end
  table.sort(finais, function(x, y) if aberta(x) ~= aberta(y) then return aberta(y) end return x.nota > y.nota end)
  -- Quem gasta recurso e faz a parte menor do dano só sai se a outra, sozinha, provou que rende igual ou mais (grilo-ciclo.lua). Quando a pessoa escolheu pelo nome, fica sempre.
  local cortadas = {}
  if gema == "*" then
    for i = #finais, 1, -1 do local f = finais[i] local por = ciclo.coadjuvante(f, finais)
      if por then log("é coadjuvante", f.gema, floor(f.ciclo.dela or 0), "de", floor(f.ciclo.dps), "nota", f.nota, "contra", por.gema, por.nota) cortadas[#cortadas + 1] = { f = f, por = por } table.remove(finais, i) end
    end
  end
  for i = #finais, 1, -1 do local f = finais[i] if f.ciclo and f.ciclo.semFonte then impossiveis[f.gema] = "semFonte" end end
  local v = finais[1]
  if not v then gravar(saida, { erro = "nenhuma build calculada" }) return end
  if v.ciclo and v.ciclo.semFonte then gravar(saida, { erro = v.gema .. " gasta " .. v.ciclo.nome .. ", e não achei nada nesta classe com esta arma que dê isso contra um chefe. Escolha outra arma ou outra habilidade." }) return end
  -- Vida 1 só vira recomendação se ganhar em dano e em defesa, com folga: o cálculo não mede que o escudo só recarrega longe
  -- dos golpes, nem que peças de escudo custam mais (no poe.ninja, 7,5% dos personagens jogam assim).
  local perto
  if v.vida1 then
    local b for _, f in ipairs(finais) do if not f.vida1 then b = f break end end
    if b and not aberta(b) and (v.nota - b.nota < 0.3 or v.dps < b.dps or v.ehp < b.ehp) then
      perto = true
      for i, f in ipairs(finais) do if f == b then table.remove(finais, i) break end end
      table.insert(finais, 1, b) v = b
    end
  end
  local outro for _, f in ipairs(finais) do if not outro and (f.vida1 or false) ~= (v.vida1 or false) then outro = { vida1 = f.vida1, gema = f.gema, dps = f.dps, ehp = f.ehp, vida = f.vida, es = f.es, perto = perto } end end
  local notaDisputa = v.nota -- a nota com que ela ganhou: v.nota é medida de novo sem os efeitos logo abaixo
  montarVencedor(classe, asc, v)
  DISPARO.reserva = v.ciclo and ciclo.espirito(v.ciclo) or 0 -- o Espírito das gemas que dão a carga não pode ser gasto com outro buff
  v.buffs, v.atributos, v.faltaAtributos = DISPARO.efeitos(3, true) v.atributosFim = true DISPARO.reserva = 0
  montarVencedor(classe, asc, v) -- sem os efeitos, mas com os atributos já distribuídos para eles
  if VIDA1 and asc == "Blood Mage" then for _, it in pairs(main.uniqueDB.list) do if it.title == "Essentia Sanguis" then
    local o = calcular({ repSlotName = "Gloves", repItem = it }) v.roubo = { item = it.title, porSegundo = o.EnergyShieldLeechGainRate, dps = dps(o), ehp = ehp(o) } log("roubo para escudo", o.EnergyShieldLeechGainRate, dps(o), ehp(o))
  end end end
  do local o = calcular(nil) v.dps, v.ehp, v.nota = dps(o), ehp(o), nota(o) end
  if v.ciclo then v.nota = v.nota + logn(v.ciclo.dps + 1) - logn(v.dps + 1) v.dps = v.ciclo.dps end
  if not ligar.desligado then v.ligacoes = ligar.relatorio(build.calcsTab:GetMiscCalculator(), dps, nota, calcular) end
  v.melhoriaLinhagem = melhorLinhagem()
  local prioridades = prioridadesDeItem()
  do local f = DISPARO.ficha(classe, asc, v) v.dpsComBuffs, v.ehpComBuffs = f.dps, f.ehp end
  local interacoes = interacoesDeItem()
  log("únicos", interacoes.unicos and #interacoes.unicos.porSlot, "ungidos", interacoes.ungidos and #interacoes.ungidos)
  if v.ciclo then local k = v.ciclo.dps / max(1, v.ciclo.semParar) v.dpsComBuffs = v.dpsComBuffs * k end
  local semGasto = {} for _, e in ipairs(todas) do if not ciclo.exige(data.gems[e.id]) then semGasto[#semGasto + 1] = e end end
  local conjunto2, alternativas = segundoConjunto(classe, asc, v, semGasto)
  log("segundo conjunto", conjunto2.vale, conjunto2.melhor and conjunto2.melhor.gema)
  local conjunto3 = DISPARO.terceiroConjunto(classe, asc, v, semGasto, conjunto2.vale and conjunto2.melhor and conjunto2.melhor.arma)
  local fz = fases(classe, asc, v, semGasto, gema == "*" and "livre" or true)
  if v.ciclo then local k = v.ciclo.dps / max(1, v.ciclo.semParar) for _, f in ipairs(fz) do for _, h in ipairs(f.habilidades) do if h.gema == v.gema then h.dps = h.dps * k end end end end
  do local ok, p = pcall(provar, classe, asc, v) if ok then v.prova = p else log("erro prova", p) end VIDA1 = false PACOTE = nil end
  gravar(saida, { outroCaminho = outro, vida1Custa = custa, classe = classe, ascensao = asc, nivel = NIVEL_FIM, pontos = pontos, vencedor = v, finais = finais, decisoes = ciclo.decisoes(triagem, finais, cortadas, impossiveis, notaDisputa), escolha = { arma = arma, gema = gema },
    triagem = (function() local t = {} for i = 1, min(12, #triagem) do t[i] = { gema = triagem[i].e.gema, arma = triagem[i].e.arma, dps = triagem[i].dps } end return t end)(),
    alternativas = alternativas, conjunto2 = conjunto2, conjunto3 = conjunto3, interacoes = interacoes, prioridades = prioridades, fases = fz, calculadoEm = os.date("%Y-%m-%d") })
  log("fim escolha", classe, asc, v.gema, v.arma, floor(v.dps), floor(v.ehp))
end
local function porAscensao(classe, asc, arqA, saida)
  local A = habilidadesPermitidas(arqA, asc)
  local pontos = pontosNoNivel(NIVEL_FIM)
  -- 1) triagem: cada habilidade da lista curta com a arma dela e TODOS os nós da ascensão (mede a sinergia)
  local curta = listaCurta(A, 30)
  local triagem = {}
  preparar(classe, asc, NIVEL_FIM)
  local ascNos = nosDaAscensao(asc)
  for _, e in ipairs(curta) do
    local ok, erro = pcall(function()
      local g = data.gems[e.id]
      limparArmas() equipar(itensArma(e.arma, NIVEL_FIM, elementoTags(e.tags), e.gema))
      local sup = {} for _, nome in ipairs(e.suportes) do sup[#sup + 1] = gemaPorNome(nome) end
      montarGrupo(g, 20, sup)
      melhorParte()
      local o = calcular({ addNodes = ascNos })
      triagem[#triagem + 1] = { e = e, nota = nota(o), dps = dps(o) }
    end)
    if not ok then log("erro triagem", e.gema, erro) end
  end
  table.sort(triagem, function(x, y) return x.nota > y.nota end)
  log("triagem", #triagem, triagem[1] and triagem[1].e.gema)
  -- 2) otimização completa das 4 melhores (ascensão, árvore inteira, suportes)
  local finais = {}
  for i = 1, min(4, #triagem) do
    local ok, res = pcall(otimizarCandidato, classe, asc, triagem[i].e, pontos)
    if ok then finais[#finais + 1] = res log("final", res.gema, res.arma, floor(res.dps), floor(res.ehp)) else log("erro final", triagem[i].e.gema, res) end
  end
  table.sort(finais, function(x, y) return x.nota > y.nota end)
  local v = finais[1]
  if not v then gravar(saida, { erro = "nenhuma build calculada" }) return end
  -- Testa cada habilidade da triagem na árvore de uma build (mesma árvore, suportes refeitos).
  local function naArvore(b)
    local hashes = {}
    for _, id in ipairs(b.principal) do hashes[#hashes + 1] = id end
    for _, id in ipairs(b.ascensao) do hashes[#hashes + 1] = id end
    local lista = {}
    for k = 1, min(16, #triagem) do
      local e = triagem[k].e
      if e.gema ~= b.gema or e.arma ~= b.arma then
        local ok, erro = pcall(function()
          novoBuild()
          build.characterLevel = NIVEL_FIM build.characterLevelAutoMode = false
          local tree = build.spec.tree local ai = tree.ascendNameMap[asc]
          build.spec:ImportFromNodeList(nil, tree.classNameMap[classe], ai and ai.ascendClassId or 0, 0, hashes, {}, comVariantes(b.variantes), {}, "1_0")
          equipar(DISPARO.corpo(classe, asc, NIVEL_FIM))
          equipar(itensArma(e.arma, NIVEL_FIM, elementoTags(e.tags), e.gema))
          local g = data.gems[e.id]
          montarGrupo(g, 20, {}) melhorParte()
          local s = suportesGulosos(5)
          acertarAtributos()
          local o = calcular(nil)
          local nomes = {} for _, x in ipairs(s) do nomes[#nomes + 1] = x.name end
          lista[#lista + 1] = { gema = e.gema, id = e.id, arma = e.arma, dps = dps(o), ehp = ehp(o), nota = nota(o), suportes = nomes, mesmaArma = e.arma == b.arma, tags = e.tags }
        end)
        if not ok then log("erro naArvore", e.gema, erro) end
      end
    end
    table.sort(lista, function(x, y) return x.nota > y.nota end)
    return lista
  end
  local testadas = naArvore(v)
  for rodada = 1, 2 do
    local alt = testadas[1]
    if not alt or alt.nota <= v.nota + 0.01 then break end
    log("refino", rodada, alt.gema, alt.arma, floor(alt.dps), "contra", v.gema, floor(v.dps))
    local ok, novo = pcall(otimizarCandidato, classe, asc, alt, pontos)
    if not ok or novo.nota <= v.nota then break end
    finais[#finais + 1] = novo
    v = novo
    testadas = naArvore(v)
  end
  table.sort(finais, function(x, y) return x.nota > y.nota end)
  if finais[1].nota > v.nota then v = finais[1] testadas = naArvore(v) end
  -- 3) build vencedora de novo (determinística), melhoria de linhagem e buffs de Espírito
  montarVencedor(classe, asc, v)
  -- melhoria cara: trocar um suporte por um de linhagem (raro)
  local melhoria
  do
    local ativa = grupo.displaySkillList and grupo.displaySkillList[1]
    local base = dps(calcular(nil))
    if ativa and base > 0 then
      for i = 2, #grupo.gemList do
        local antigo = grupo.gemList[i]
        for _, l in ipairs(LINHAGEM) do
          if calcLib.canGrantedEffectSupportActiveSkill(l.grantedEffect, ativa) then
            grupo.gemList[i] = instancia(l, 1, 0)
            local d = dps(calcular(nil))
            if not melhoria or d > melhoria.dps then melhoria = { gema = l.name, substitui = antigo.nameSpec, dps = d, ganho = r(100 * (d / base - 1)) } end
          end
        end
        grupo.gemList[i] = antigo
      end
    end
    if melhoria and melhoria.ganho < 5 then melhoria = nil end
  end
  v.melhoriaLinhagem = melhoria
  local prioridades = prioridadesDeItem()
  local buffs = buffsGulosos(3)
  local oFinal = build.calcsTab.mainOutput
  v.buffs = buffs
  v.dpsComBuffs, v.ehpComBuffs, v.espiritoLivre = dps(oFinal), ehp(oFinal), oFinal.SpiritUnreserved
  local interacoes = interacoesDeItem()
  local conjunto2 = segundoConjunto(classe, asc, v, A)
  -- 4) outras habilidades na árvore final (área para mapas e alternativa de conjunto de armas)
  local alternativas = {}
  for _, a in ipairs(testadas) do if (a.tags or ""):find("AoE") then alternativas[#alternativas + 1] = a end end
  table.sort(alternativas, function(x, y) return x.dps > y.dps end)
  -- 5) fases do nível 1 ao endgame
  local fz = fases(classe, asc, v, A)
  gravar(saida, { classe = classe, ascensao = asc, nivel = NIVEL_FIM, pontos = pontos, vencedor = v, finais = finais,
    triagem = (function() local t = {} for i = 1, min(12, #triagem) do t[i] = { gema = triagem[i].e.gema, arma = triagem[i].e.arma, dps = triagem[i].dps } end return t end)(),
    alternativas = alternativas, conjunto2 = conjunto2, conjunto3 = conjunto3, interacoes = interacoes, prioridades = prioridades, fases = fz, calculadoEm = os.date("%Y-%m-%d") })
  log("fim", classe, asc, v.gema, floor(v.dps))
end

---------------------------------------------------------------- dados de gemas para o app
local function exportarGemas(saida)
  origemHabilidades()
  local t = {}
  for _, g in pairs(data.gems) do
    local ge = g.grantedEffect
    if ge and not ge.hidden and not g.name:find("DNT") then
      local l20 = ge.levels[20] or ge.levels[#ge.levels]
      local e = { nome = g.name, suporte = ge.support and true or false, tipo = g.gemType, tier = g.Tier,
        tags = {}, arma = g.weaponRequirements, nivelLiberado = nivelDoTier(g),
        espirito = l20 and l20.spiritReservationFlat or nil, recarga = l20 and l20.cooldown or nil,
        familia = g.gemFamily, origemBase = (g.Tier or 0) == 0 and type(origemHabilidades().base[g.name]) == "table" and origemHabilidades().base[g.name] or nil, origemAscensao = origemHabilidades().asc[g.name], url = "https://poe2db.tw/us/" .. g.name:gsub(" ", "_"), descricao = ge.description }
      for tag in (g.tagString or ""):gmatch("[^,]+") do e.tags[#e.tags + 1] = tag:gsub("^%s+", ""):gsub("%s+$", "") end
      if g.reqStr and g.reqStr > 0 then e.forca = { min = calcLib.getGemStatRequirement(1, g.reqStr, ge.support), max = calcLib.getGemStatRequirement(20, g.reqStr, ge.support) } end
      if g.reqDex and g.reqDex > 0 then e.destreza = { min = calcLib.getGemStatRequirement(1, g.reqDex, ge.support), max = calcLib.getGemStatRequirement(20, g.reqDex, ge.support) } end
      if g.reqInt and g.reqInt > 0 then e.inteligencia = { min = calcLib.getGemStatRequirement(1, g.reqInt, ge.support), max = calcLib.getGemStatRequirement(20, g.reqInt, ge.support) } end
      e.nivel = { min = e.nivelLiberado, max = 90 }
      -- "Unleash" é nome de um suporte e de uma habilidade de cajado: fica o suporte, que é o que os guias citam.
      if not (t[g.name] and t[g.name].suporte) then t[g.name] = e end
    end
  end
  gravar(saida, t)
end

-- Personagem real (poe.ninja): as funções ficam em grilo-mudar.lua.
local function moduloMudar()
  IMPALE.ligado = true
  local joias = assert(loadfile("grilo-joias.lua"))({ unicos = unicos, nota = nota, dps = dps, ehp = ehp, calcular = calcular, reconstruir = reconstruir, log = log, faltaAtributos = faltaAtributos })
  local XP = { unicos = unicos, nota = nota, dps = dps, ehp = ehp, calcular = calcular, reconstruir = reconstruir, log = log, faltaAtributos = faltaAtributos }
  local procurar = assert(loadfile("grilo-procurar.lua"))(XP)
  XP.acertar = acertarAtributos
  local planos = assert(loadfile("grilo-planos.lua"))(XP, XP.F, assert(loadfile("grilo-apice.lua"))(XP, XP.F))
  return assert(loadfile("grilo-mudar.lua"))({ unicos = unicos, joias = joias, alcance = assert(loadfile("grilo-alcance.lua"))({ nota = nota, dps = dps, ehp = ehp, calcular = calcular, faltaAtributos = faltaAtributos, aberto = arvoreJogo.aberto }), procurar = procurar, planos = planos, F = XP.F, traduzida = function(l) return not ligar.desligado and ligar.traduzida(l) end, danoPrimeiro = function() PESO_EHP, PESO_FALTA = 0.3, 0.5 end, ligacoes = function() return not ligar.desligado and ligar.relatorio(build.calcsTab:GetMiscCalculator(), dps, nota, calcular) or nil end, IMPALE = IMPALE, nota = nota, dps = dps, ehp = ehp, calcular = calcular, reconstruir = reconstruir, log = log, gravar = gravar,
    ler = function(c) return json.decode(ler(c)) end, travas = arvoreJogo.travas, faltaAtributos = faltaAtributos, linhasDoItem = linhasDoItem, arvoreGulosa = arvoreGulosa, acertar = acertarAtributos,
    itensArma = itensArma, itensArmadura = itensArmadura, vida1 = function(x) VIDA1 = x end, pegarKeystone = pegarKeystone, CI = CI, custaMana = custaMana, elementoTags = elementoTags, equipar = equipar, limparArmas = limparArmas, origem = origemHabilidades, nivelGema = nivelGema,
    montarGrupo = montarGrupo, melhorParte = melhorParte, suportesGulosos = suportesGulosos, gemaPorNome = gemaPorNome, instancia = instancia, LINHAGEM = LINHAGEM, SUPORTES = SUPORTES, ascNoNivel = ascNoNivel,
    junto = function(l) JUNTO = l or {} end, grupo = function() return grupo end, usarGrupo = function(g) grupo = g end, nivelFim = function(L) NIVEL_FIM = L PESO_ATR = 0.01 end,
    somarSuportes = function(m) local tem = {} for _, s in ipairs(SUPORTES) do tem[s.name] = true end for n, s in pairs(m) do if not tem[n] then SUPORTES[#SUPORTES + 1] = s end end table.sort(SUPORTES, function(a, b) return a.name < b.name end) end })
end
if modo == "personagem" then moduloMudar().personagem(a1, a2)
elseif modo == "pesos" then moduloMudar().pesos(a1, a2, a3)
elseif modo == "anuncios" then moduloMudar().anuncios(a1, a2, a3)
elseif modo == "peca" then moduloMudar().peca(a1, a2, a3)
elseif modo == "mudar" then moduloMudar().mudar(a1, a2, a3)
elseif modo == "etapaA" then local i, n = (a3 or ""):match("^(%d+)/(%d+)$") etapaA(a1, a2, i and { tonumber(i), tonumber(n) } or nil) -- a3 "0/12": só a parte 0 de 12
elseif modo == "ascensao" then porAscensao(a1, a2, a3, a4)
elseif modo == "escolha" then porEscolha(a1, a2, a3, a4, a5, a6, a7, (a8 == "fechar" or a8 == "previas") and a8 or a8 == "completar")
elseif modo == "provar" then -- classe, ascensão, resultado, saída: acrescenta a prova peça por peça a uma build já calculada
  local res = json.decode(ler(a3)) res.vencedor.prova = provar(a1, a2, res.vencedor) gravar(a4, res)
elseif modo == "conjunto2" then -- classe, ascensão, resultado, saída, etapa A: refaz só o segundo conjunto de armas de uma build pronta
  local res = json.decode(ler(a3)) local v = res.vencedor
  local A = {} for _, e in ipairs(habilidadesPermitidas(a5, a2, true)) do if not ciclo.exige(data.gems[e.id]) then A[#A + 1] = e end end
  montarVencedor(a1, a2, v)
  res.conjunto2, res.alternativas = segundoConjunto(a1, a2, v, A)
  log("segundo conjunto", res.conjunto2.vale, res.conjunto2.melhor and res.conjunto2.melhor.gema) gravar(a4, res)
elseif modo == "versoes" then -- classe, ascensão, resultado, saída: a versão de alguns únicos que variam (testes/testar-unicos.js)
  montarVencedor(a1, a2, json.decode(ler(a3)).vencedor)
  local sai = {}
  for _, x in ipairs({ { "Mageblood", "Belt" }, { "Morior Invictus", "Body Armour" }, { "Atziri's Splendour", "Body Armour" }, { "Perfidy", "Body Armour" } }) do
    for _, u in pairs(main.uniqueDB.list) do if u.title == x[1] then
      local function medir(i) return nota(calcular({ repSlotName = x[2], repItem = i })) end
      local v = unicos.versao(u, medir) local p = unicos.pontas(v, medir)
      sai[#sai + 1] = { nome = x[1], padrao = medir(u), versao = medir(v), pontas = medir(p), busca = unicos.pede(p, medir, 0.5), linhas = linhasDoItem(p) }
    end end
  end
  gravar(a4, sai)
elseif modo == "unicos" then -- classe, ascensão, resultado, saída: mede de novo só os únicos, as joias e o amuleto de uma build pronta
  local res = json.decode(ler(a3))
  montarVencedor(a1, a2, res.vencedor) log("montada") res.interacoes = interacoesDeItem() log("únicos medidos") gravar(a4, res)
elseif modo == "ciclo" then -- o mesmo, medindo também a volta completa (para testar rápido)
  local res = json.decode(ler(a3)) local v = res.vencedor
  local A = {} for _, e in ipairs(habilidadesPermitidas(a5, a2, true)) do if not ciclo.exige(data.gems[e.id]) then A[#A + 1] = e end end
  montarVencedor(a1, a2, v) v.dps = dps(calcular(nil)) comCiclo(a1, a2, v, A) v.prova = provar(a1, a2, v) gravar(a4, res)
elseif modo == "vida1" then -- classe, ascensão, etapa A, saída, arma, habilidade: a mesma busca com e sem Chaos Inoculation
  local sai = {}
  local lista = {} for _, e in ipairs(habilidadesPermitidas(a3, a2, true)) do if e.arma == a5 and e.gema == a6 then lista[1] = e end end
  if not lista[1] then local g = assert(gemaPorNome(a6), "habilidade desconhecida") lista[1] = { gema = a6, id = g.id, arma = a5, tags = g.tagString, suportes = {} } end
  for _, e in ipairs(lista) do if true then
    for _, x in ipairs({ false, true }) do VIDA1 = x
      local ok, res = pcall(otimizarCandidato, a1, a2, e, pontosNoNivel(NIVEL_FIM))
      if ok then
        local o = calcular(nil)
        res.det = {} for _, k in ipairs({ "TotalEHP", "Life", "EnergyShield", "Evasion", "EvadeChance", "DeflectChance", "PhysicalMaximumHitTaken", "FireMaximumHitTaken", "ColdMaximumHitTaken", "LightningMaximumHitTaken", "ChaosMaximumHitTaken", "LifeCost", "ManaCost", "Mana", "ManaRegenRecovery", "EnergyShieldRecharge", "EnergyShieldRechargeDelay", "FireResist", "ColdResist", "LightningResist", "CritChance", "Speed", "Spirit" }) do local v = o[k] res.det[k] = v == math.huge and "imune" or v end
        sai[#sai + 1] = { vida1 = x, res = res } log(x and "COM CI" or "VIDA", res.gema, floor(res.dps), floor(res.ehp), "vida", res.vida, "escudo", res.es)
      else log("erro", x, res) sai[#sai + 1] = { vida1 = x, erro = tostring(res) } end
    end
  end end
  gravar(a4, sai)
elseif modo == "endgame" then -- classe, ascensão, etapa A, saída, resultados (separados por |): a mais forte com itens de topo
  -- No endgame a árvore se redistribui pagando ouro, então a build do fim não precisa ser a da campanha: entra na disputa
  -- tudo o que já foi calculado para a ascensão (todas as armas, habilidades, vida 1 e pacotes de regra), vestido com o melhor
  -- item possível em cada peça. Quem gasta recurso é medido pela volta completa, como na busca.
  local todas = habilidadesPermitidas(a3, a2, true)
  local cands, vistos = {}, {}
  for arq in (a5 or ""):gmatch("[^|]+") do
    local ok, r = pcall(function() return json.decode(ler(arq)) end)
    if ok and r and r.vencedor then
      local l = { r.vencedor } for _, f in ipairs(r.finais or {}) do l[#l + 1] = f end
      for _, f in ipairs(l) do local k = f.arma .. "|" .. chaveDe(f) if f.ordem and f.ordemAsc and not vistos[k] then vistos[k] = true cands[#cands + 1] = f end end
    end
  end
  log("endgame", a1, a2, "candidatas", #cands)
  for _, f in ipairs(cands) do
    local ok, erro = pcall(function()
      f.itensTopo = nil montarVencedor(a1, a2, f, true)
      f.itensTopo = itensTopo() DISPARO.nivelar(f)
      local o = calcular(nil)
      if faltaAtributos(o) > 0 then -- os únicos desligariam uma peça por falta de atributo: volta ao conjunto de raros
        f.itensTopo = nil montarVencedor(a1, a2, f, true)
        f.itensTopo = itensTopoRaros() DISPARO.nivelar(f) o = calcular(nil)
        log("únicos sem atributo", f.gema, f.arma, faltaAtributos(o))
      end
      local ok3, lin = pcall(DISPARO.linhagens) if ok3 then f.linhagem = lin else log("erro linhagem", lin) end
      if lin and ok3 then o = calcular(nil) end
      f.topo = { dps = dps(o), ehp = ehp(o), nota = nota(o), falta = faltaAtributos(o) }
      if ciclo.exige(data.gems[f.id]) then
        local c = {} for k, x in pairs(f) do c[k] = x end c.dps, c.nota = f.topo.dps, f.topo.nota
        if f.linhagem then local t = {} for _, x in ipairs(f.suportes) do t[#t + 1] = x end for _, q in ipairs(f.linhagem.trocas) do for i, x in ipairs(t) do if x == q.sai then t[i] = q.entra break end end end c.suportes = t end
        comCiclo(a1, a2, c, todas, true) f.topo.dps, f.topo.nota, f.topo.semParar = c.dps, c.nota, f.topo.dps
        if c.ciclo and c.ciclo.semFonte then f.topo.nota = -1e9 end
      end
      log("topo", f.gema, f.arma, f.pacote or "", f.vida1 and "vida 1" or "", floor(f.topo.dps), floor(f.topo.ehp), f.topo.nota)
    end)
    if not ok then log("erro endgame", f.gema, f.arma, erro) f.topo = nil end
    VIDA1 = false PACOTE = nil
  end
  local ok2 = {} for _, f in ipairs(cands) do if f.topo and f.topo.nota > -1e8 and f.topo.falta <= 0 then ok2[#ok2 + 1] = f end end
  table.sort(ok2, function(x, y) return x.topo.nota > y.topo.nota end)
  local v = ok2[1]
  if not v then gravar(a4, { erro = "nenhuma build com itens de topo" }) else
    local fichaFim = DISPARO.ficha(a1, a2, v) VIDA1 = v.vida1 and true or false
    -- Escada: do equipamento comum ao de topo, uma peça por vez, sempre a que mais sobe a build agora.
    local topo = v.itensTopo
    local g = {} for k, x in pairs(v) do g[k] = x end g.itensTopo = nil g.atributosFim = nil
    montarVencedor(a1, a2, g, true)
    local o0 = calcular(nil)
    local inicio, passos, resto = { dps = dps(o0), ehp = ehp(o0) }, {}, {}
    for _, t in ipairs(topo) do resto[#resto + 1] = t end
    while #resto > 0 do
      local mi, mv
      for i, t in ipairs(resto) do
        local ok, o = pcall(calcular, { repSlotName = t.slot, repItem = new("Item"):Item(t.raw) })
        if ok then local x = nota(o) if not mv or x > mv then mi, mv = i, x end end
      end
      if not mi then break end
      local t = table.remove(resto, mi)
      equipar({ t }) reconstruir() acertarAtributos()
      local o = calcular(nil)
      passos[#passos + 1] = { slot = t.slot, base = t.base, linhas = t.linhas, tipo = t.tipo, sub = t.sub, unico = t.unico, busca = t.busca, naoLidas = t.naoLidas, dano = floor(1000 * (dps(o) / max(1, inicio.dps) - 1) + 0.5) / 10, defesa = floor(1000 * (ehp(o) / max(1, inicio.ehp) - 1) + 0.5) / 10, falta = faltaAtributos(o) }
    end
    VIDA1 = false PACOTE = nil
    local lista = {} for _, f in ipairs(cands) do if f.topo then lista[#lista + 1] = { gema = f.gema, arma = f.arma, pacote = f.pacote, vida1 = f.vida1, dps = f.topo.dps, ehp = f.topo.ehp, nota = f.topo.nota, falta = f.topo.falta, campanha = { dps = f.dps, ehp = f.ehp } } end end
    table.sort(lista, function(x, y) return x.nota > y.nota end)
    gravar(a4, { classe = a1, ascensao = a2, vencedor = v, candidatas = lista, escada = { inicio = inicio, passos = passos }, linhagem = v.linhagem, ficha = fichaFim, calculadoEm = os.date("%Y-%m-%d") })
    log("fim endgame", a1, a2, v.gema, v.arma, v.pacote or "", floor(v.topo.dps), floor(v.topo.ehp))
  end
elseif modo == "migrar" then -- classe, ascensão, resultado da campanha, resultado do endgame, saída: o caminho de uma build para a outra (grilo-migrar.lua)
  assert(loadfile("grilo-migrar.lua"))()({ nota = nota, dps = dps, ehp = ehp, calcular = calcular, faltaAtributos = faltaAtributos, montar = montarVencedor, equipar = equipar, reconstruir = reconstruir, acertar = acertarAtributos, gravar = gravar, aberto = arvoreJogo.aberto,
    tirar = function(s) build.itemsTab.slots[s]:SetSelItemId(0) end, vestidos = function() local t = {} for s, raw in pairs(EQUIPADO) do local e = build.itemsTab.slots[s] if e and e.selItemId ~= 0 then t[s] = raw end end return t end })
    .rodar(a1, a2, json.decode(ler(a3)).vencedor, json.decode(ler(a4)), a5)
elseif modo == "fases" then -- classe, ascensão, resultado, saída, etapa A: refaz só as fases da campanha de uma build pronta
  local res = json.decode(ler(a3)) local v, A = res.vencedor, {}
  for _, e in ipairs(habilidadesPermitidas(a5, a2, true)) do if not ciclo.exige(data.gems[e.id]) then A[#A + 1] = e end end
  res.fases = fases(a1, a2, v, A, res.escolha and res.escolha.gema ~= "*" and true or "livre")
  if v.ciclo then local k = v.ciclo.dps / max(1, v.ciclo.semParar) for _, f in ipairs(res.fases) do for _, h in ipairs(f.habilidades) do if h.gema == v.gema then h.dps = h.dps * k end end end end
  gravar(a4, res)
elseif modo == "alcance" then -- classe, ascensão, resultado, saída: joias que pegam pontos longe da árvore (grilo-alcance.lua)
  montarVencedor(a1, a2, json.decode(ler(a3)).vencedor)
  gravar(a4, assert(loadfile("grilo-alcance.lua"))({ nota = nota, dps = dps, ehp = ehp, calcular = calcular, faltaAtributos = faltaAtributos, aberto = arvoreJogo.aberto })())
elseif modo == "ficha" then -- classe, ascensão, resultado, saída: a ficha fechada da vencedora, medida do zero, para conferir o que está gravado
  local v = json.decode(ler(a3)).vencedor gravar(a4, DISPARO.ficha(a1, a2, v))
elseif modo == "modelo" then -- saída: cada linha dos itens-modelo ao lado do que o jogo dá na base (testes/testar-modelo.js)
  local sai, A = {}, DISPARO.afixos
  local function ver(onde, L, it)
    local base = A.base(it.base, data.itemBases)
    local i, t = 0, { onde = onde, nivel = L, base = it.base, linhas = {} }
    local todas = {} for l in it.raw:gmatch("[^\n]+") do todas[#todas + 1] = l end for _ = 1, 6 do table.remove(todas, 1) end
    t.conta, t.sobra = A.conta(base, todas, data.itemMods.Item) t.limite = A.limites(base)
    for l in it.raw:gmatch("[^\n]+") do i = i + 1 if i > 6 then
      local b = A.melhor(base, l, L, data.itemMods.Item)
      t.linhas[#t.linhas + 1] = { linha = l, existe = b and true or false, valor = A.maximos(l), maximo = b and b.max or nil, tipo = b and b.tipo or nil }
    end end
    sai[#sai + 1] = t
  end
  for _, L in ipairs({ 1, 12, 24, 36, 50, 64, 79, 90 }) do
    for chaveArma in pairs(ARMAS) do for _, el in ipairs({ "Physical", "Fire", "Cold", "Lightning", "Chaos" }) do
      for _, it in ipairs(itensArma(chaveArma, L, el, nil) or {}) do ver(chaveArma .. "|" .. el .. "|" .. it.slot, L, it) end
    end end
    for _, v1 in ipairs({ false, true }) do VIDA1 = v1 for c in pairs(DEFESA) do
      for _, it in ipairs(itensArmadura(c, L)) do ver((v1 and "vida1|" or "corpo|") .. c .. "|" .. it.slot, L, it) end
    end end VIDA1 = false
  end
  gravar(a1, sai)
elseif modo == "modelotopo" then -- peças, saída: as linhas de cada peça rara de topo contra a tabela da base (testes/testar-modelo.js)
  local sai, A = {}, DISPARO.afixos
  for _, p in ipairs(json.decode(ler(a1))) do
    local base = A.base(p.base, data.itemBases)
    local lim = A.limites(base)
    local conta, falta = A.conta(base, p.linhas, data.itemMods.Item)
    for _, k in ipairs(falta) do sai[#sai + 1] = p.de .. " " .. p.slot .. " (" .. p.base .. "): \"" .. k .. "\" não sai nessa base" end
    for t, n in pairs(conta) do if n > lim[t] then sai[#sai + 1] = p.de .. " " .. p.slot .. " (" .. p.base .. "): " .. n .. " " .. t .. ", a base aceita " .. lim[t] end end
  end
  gravar(a2, sai)
elseif modo == "topo" then -- classe, ascensão, resultado, saída: a build vencedora e as finalistas com itens de topo
  local res = json.decode(ler(a3)) local sai = {}
  local lista = { res.vencedor } for _, f in ipairs(res.finais or {}) do lista[#lista + 1] = f end
  for _, f in ipairs(lista) do
    local t0 = os.clock()
    local ok, erro = pcall(function()
      montarVencedor(a1, a2, f)
      local o0 = calcular(nil)
      local t = itensTopo() acertarAtributos()
      local o = calcular(nil)
      sai[#sai + 1] = { gema = f.gema, arma = f.arma, pacote = f.pacote, vida1 = f.vida1, modelo = { dps = dps(o0), ehp = ehp(o0) }, topo = { dps = dps(o), ehp = ehp(o), falta = faltaAtributos(o) }, itens = t, segundos = os.clock() - t0 }
      log("topo", f.gema, f.arma, f.pacote or "", floor(dps(o0)), "->", floor(dps(o)), floor(ehp(o0)), "->", floor(ehp(o)), "falta", faltaAtributos(o), "s", floor(os.clock() - t0))
    end)
    if not ok then log("erro topo", f.gema, erro) end
    VIDA1 = false PACOTE = nil
  end
  gravar(a4, sai)
elseif modo == "piloto" then -- classe, ascensão, etapa A, saída, arma, habilidade: só a busca, sem guia (para conferir as ligações)
  local e for _, x in ipairs(habilidadesPermitidas(a3, a2, true)) do if x.arma == a5 and x.gema == a6 then e = x end end
  local t0 = os.clock()
  local res = doisJeitos(a1, a2, assert(e, "combinação não existe"), pontosNoNivel(NIVEL_FIM))
  if not ligar.desligado then
    montarVencedor(a1, a2, res)
    local o = calcular(nil)
    log("remontada", floor(dps(o)), "parte", grupo.mainActiveSkill, "set", grupo.gemList[1].statSet and grupo.gemList[1].statSet.index, "crit", o.CritChance, "vel", o.Speed, "estados", ligar.nomes())
    res.remontado = { dps = dps(o), ehp = ehp(o) }
    res.ligacoes = ligar.relatorio(build.calcsTab:GetMiscCalculator(), dps, nota, calcular)
  end
  res.segundos = os.clock() - t0
  gravar(a4, res)
elseif modo == "partes" then -- saída, nomes separados por "|": o dano de cada parte de uma habilidade
  novoBuild() build.characterLevel = NIVEL_FIM build.characterLevelAutoMode = false equipar(itensArmadura("Ranger", NIVEL_FIM))
  for nome in a2:gmatch("[^|]+") do local g = gemaPorNome(nome)
    limparArmas() equipar(itensArma(armasDaGema(g)[1], NIVEL_FIM, elementoTags(g.tagString), g.name)) montarGrupo(g, 20, {})
    print("## " .. nome .. " cast " .. tostring(g.grantedEffect.castTime) .. " " .. armasDaGema(g)[1])
    for i, x in ipairs(grupo.displaySkillList) do grupo.mainActiveSkill = i
      for k, st in ipairs(i == 1 and x.activeEffect.grantedEffect.statSets or { {} }) do
        if i == 1 then GRILO_PARTE(grupo.gemList[1], k) end
        local o = calcular(nil) local mh = o.MainHand or o
        local at = grupo.displaySkillList[i] local sd = at and at.skillData or {}
        local function f(v) return type(v) == "number" and string.format("%.2f", v) or "-" end
        print("  p" .. i .. "s" .. k, x.activeEffect.grantedEffect.name, tostring(st.label), "media " .. f(o.AverageDamage), "vel " .. f(o.Speed), "vg " .. f(o.HitSpeed), "comb " .. f(o.CombinedDPS), "dot " .. f(o.TotalDot), "ig " .. f(o.IgniteDPS), "bl " .. f(o.BleedDPS), "po " .. f(o.PoisonDPS), "canal " .. f(o.ChannelTime), "dpsMult " .. f(sd.dpsMultiplier), "hitMult " .. f(sd.hitTimeMultiplier), "proj " .. f(o.ProjectileCount), "raio " .. f(o.AreaOfEffectRadius), "est " .. f(sd.stagesMax or sd.stackMultiplier))
      end end end
elseif modo == "conjuntos" then -- nomes separados por "|": números crus de cada parte, para conferir o texto
  for nome in a2:gmatch("[^|]+") do local ge = gemaPorNome(nome).grantedEffect
    print("## " .. nome)
    for k, st in ipairs(ge.statSets) do local lv = st.levels and (st.levels[20] or st.levels[#st.levels]) or {} local t = {}
      for _, c in ipairs(st.constantStats or {}) do if not tostring(c[1]):find("art_var") then t[#t + 1] = c[1] .. "=" .. tostring(c[2]) end end
      for i, n in ipairs(st.stats or {}) do if tostring(lv[i] or ""):find("%d") then t[#t + 1] = n .. "=" .. tostring(lv[i]) elseif n:find("average") or n:find("limit") then t[#t + 1] = n end end
      print("  " .. k .. " " .. tostring(st.label) .. " bm" .. tostring(lv.baseMultiplier) .. " | " .. table.concat(t, " "))
    end end
elseif modo == "soma" then -- nomes separados por "|": o que cada parte soma contra um chefe
  novoBuild() build.characterLevel = NIVEL_FIM build.characterLevelAutoMode = false equipar(itensArmadura("Ranger", NIVEL_FIM))
  for nome in a2:gmatch("[^|]+") do local g = gemaPorNome(nome)
    limparArmas() equipar(itensArma(armasDaGema(g)[1], NIVEL_FIM, elementoTags(g.tagString), g.name)) montarGrupo(g, 20, {}) melhorParte()
    local t, l = DISPARO.somar(nome, grupo.gemList[1], function() return calcular(nil) end)
    local x = {} for _, e in ipairs(l) do local st = (g.grantedEffectList or { g.grantedEffect }) st = st[#st].statSets or {} x[#x + 1] = (e.p == 2 and "ligada" or (st[e.s] or {}).label or e.s) .. " " .. floor(e.dps) end
    print("SOMA " .. nome, armasDaGema(g)[1], floor(t), "dps() " .. floor(dps(calcular(nil))), table.concat(x, " + "))
  end
elseif modo == "fora" then -- saída: por que cada habilidade que não está na disputa ficou de fora
  local t = {} for _, g in pairs(data.gems) do if not g.grantedEffect.support then local ok, m = ehDanoPrincipal(g) t[g.name] = t[g.name] == "" and "" or ok and "" or m end end
  gravar(a1, t)
elseif modo == "abrir" then -- classe, ascensão, arquivo de escolha: a conta da build vencedora, parte por parte
  local v = json.decode(ler(a3)).vencedor montarVencedor(a1, a2, v)
  local o = calcular(nil) print("ABRIR " .. v.gema, "dps " .. floor(dps(o)), "vel " .. tostring(o.HitSpeed or o.Speed), "canal " .. tostring(o.ChannelTime))
  if DISPARO.PARTES.T[v.gema] then local t, l = DISPARO.somar(v.gema, grupo.gemList[1], function() return calcular(nil) end) for _, e in ipairs(l) do print("ABRIR   parte " .. tostring(e.p or 1) .. ":" .. tostring(e.s), floor(e.dps)) end
    for _, e in ipairs(DISPARO.PARTES.T[v.gema]) do local i = e.s or 1 GRILO_PARTE(grupo.gemList[1], i) grupo.mainActiveSkill = e.p or 1 o = calcular(nil)
      print(("ABRIR   PoB %s: combinado %d golpes/s %d medio %d critico %.1f fogo %d sangue %d veneno %d outros %d estagios %s"):format(i, o.CombinedDPS or 0, o.TotalDPS or 0, o.AverageDamage or 0, o.CritChance or 0, o.IgniteDPS or 0, o.BleedDPS or 0, o.PoisonDPS or 0, o.TotalDot or 0, tostring(grupo.gemList[1].skillStageCount)))
      for _, x in ipairs({ o, o.MainHand or {} }) do local t = {} for k, y in pairs(x) do if type(y) == "number" and y ~= 0 and (k:find("^Ignite") or k:find("^Bleed")) then t[#t + 1] = k .. "=" .. ("%.4g"):format(y) end end table.sort(t) print("ABRIR     " .. table.concat(t, " ")) end end end
elseif modo == "fichas" then -- classe, ascensão, resultado, saída, arma, etapa A, resultado antigo: todas as finalistas medidas de novo com a mesma régua, para conferir se a vencedora é mesmo a melhor
  local todas, c = habilidadesPermitidas(a6, a2, true), {}
  for _, e in ipairs(todas) do if e.arma == a5 then c[#c + 1] = e end end
  local l = {}
  for i, arq in ipairs({ a3, a7 }) do for k, f in pairs((jaCalculadas(a1, a2, arq, a5, c, todas))) do
    f.chave, f.de = k, i l[#l + 1] = f
  end end
  gravar(a4, l)
elseif modo == "tirar" then -- classe, ascensão, endgame, espaço: o que muda na conta do Path of Building quando esta peça sai
  local v = json.decode(ler(a3)).vencedor montarVencedor(a1, a2, v, true)
  local function plano(o, t, pre) t = t or {} for k, x in pairs(o) do if type(x) == "number" then t[(pre or "") .. k] = x elseif k == "MainHand" then plano(x, t, "MH.") end end return t end
  local abs = math.abs
  local com, sem = plano(calcular(nil)), plano(calcular({ repSlotName = a4 }))
  print("PECA", a4, floor(dps(calcular(nil))), floor(dps(calcular({ repSlotName = a4 }))))
  for k, x in pairs(com) do local y = sem[k] or 0 if abs(x - y) > 0.02 * max(abs(x), abs(y)) then print(("PECA   %s %.5g -> %.5g"):format(k, y, x)) end end
elseif modo == "lacaios" then -- tudo que cria lacaio ou totem e ficou de fora: dano de um, quantos cabem, custo de Espírito
  novoBuild() build.characterLevel = NIVEL_FIM build.characterLevelAutoMode = false equipar(itensArmadura("Witch", NIVEL_FIM))
  local l = {} for _, g in pairs(data.gems) do local st = g.grantedEffect.skillTypes or {} if not g.grantedEffect.support and not g.grantedEffect.hidden and not g.name:find("DNT") and (st[SkillType.CreatesMinion] or st[SkillType.SummonsTotem] or st[SkillType.Minion] or g.gemType == "Minion" or g.gemType == "Totem") then l[#l + 1] = g end end
  table.sort(l, function(x, y) return x.name < y.name end)
  for _, g in ipairs(l) do local arma = (g.weaponRequirements and (REQ[g.weaponRequirements] or {})[1]) or "sceptre"
    local ok, e = pcall(function()
      limparArmas() equipar(itensArma(arma, NIVEL_FIM, elementoTags(g.tagString), g.name)) montarGrupo(g, 20, {})
      for i, x in ipairs(grupo.displaySkillList) do grupo.mainActiveSkill = i local o = calcular(nil) local m = o.Minion or {} local lv = g.grantedEffect.levels[20] or {}
        print("LAC " .. g.name, "p" .. i .. " " .. x.activeEffect.grantedEffect.name, g.gemType, arma, "tier " .. tostring(g.Tier), "proprio " .. floor(o.CombinedDPS or 0), "lacaio " .. floor(m.CombinedDPS or 0), "vida " .. floor(m.Life or 0), "limite " .. tostring(o.ActiveMinionLimit), "totens " .. tostring(o.ActiveTotemLimit), "espirito " .. tostring(lv.spiritReservationFlat), "livre " .. tostring(o.Spirit) .. "/" .. tostring(o.SpiritUnreserved), "tipos " .. tostring(x.minion and x.minion.type), "hab " .. tostring(x.minion and x.minion.mainSkill and x.minion.mainSkill.activeEffect.grantedEffect.name) .. "/" .. tostring(x.minion and x.minion.activeSkillList and #x.minion.activeSkillList), tostring(g.grantedEffect.fromItem) .. " " .. tostring(permitidaSemGema(g)) .. " dono " .. tostring(origemHabilidades().asc[g.name]))
      end end) if not ok then print("LAC " .. g.name, "ERRO", e) end
  end
elseif modo == "auditoria" then -- saída, "i/n": o texto do jogo ao lado da conta, habilidade por habilidade, para conferir quantas vezes por segundo ela acerta o mesmo alvo
  novoBuild() build.characterLevel = NIVEL_FIM build.characterLevelAutoMode = false equipar(itensArmadura("Ranger", NIVEL_FIM))
  local i, n = a2:match("^(%d+)/(%d+)$") i, n = tonumber(i), tonumber(n)
  local l, visto, sai = {}, {}, {}
  for _, g in pairs(data.gems) do if ehDanoPrincipal(g) then l[#l + 1] = g end end
  table.sort(l, function(a, b) if a.name ~= b.name then return a.name < b.name end return a.id < b.id end)
  do local u = {} for _, g in ipairs(l) do if not visto[g.name] then visto[g.name] = true u[#u + 1] = g end end l = u end
  for k, g in ipairs(l) do if k % n == i then
    local arma = armasDaGema(g)[1]
    local ok, erro = pcall(function()
      limparArmas() equipar(itensArma(arma, NIVEL_FIM, elementoTags(g.tagString), g.name))
      montarGrupo(g, 20, {}) melhorParte()
      local o = calcular(nil) local mh = o.MainHand or o
      local at = grupo.displaySkillList[grupo.mainActiveSkill] local ge = at and at.activeEffect.grantedEffect or g.grantedEffect
      local ix = grupo.gemList[1].statSet and grupo.gemList[1].statSet.index or 1 local set = (ge.statSets or {})[ix] or (ge.statSets or {})[1] or {}
      local est = {} for _, c in ipairs(set.constantStats or {}) do est[#est + 1] = c[1] .. "=" .. c[2] end
      local bool = {} for _, x in ipairs(set.stats or {}) do if type(x) == "string" and not x:find("minimum") and not x:find("maximum_") then bool[#bool + 1] = x end end
      local lv = ge.levels[20] or ge.levels[1] or {}
      local partes = {} for j, x in ipairs(grupo.displaySkillList) do partes[j] = x.activeEffect.grantedEffect.name end
      local sets = {} for j, x in ipairs(ge.statSets or {}) do sets[j] = x.label end
      sai[#sai + 1] = { gema = g.name, arma = arma, tipo = g.gemType, tags = g.tagString, desc = g.grantedEffect.description, dps = dps(o), total = o.TotalDPS, comb = o.CombinedDPS, media = o.AverageDamage, vel = o.Speed, velGolpe = o.HitSpeed, tempoGolpe = o.HitTime, mult = at and at.skillData.dpsMultiplier, recarga = lv.cooldown or o.Cooldown, usos = lv.storedUses, fogo = o.IgniteDPS, dot = o.TotalDot,
        cast = ge.castTime, parte = grupo.mainActiveSkill, partes = partes, set = ix, sets = sets, est = est, bool = bool, canal = o.ChannelTime, dur = o.Duration, lacaio = o.Minion and o.Minion.CombinedDPS or nil }
    end)
    if not ok then sai[#sai + 1] = { gema = g.name, erro = tostring(erro) } end
  end end
  gravar(a1, sai)
elseif modo == "filtro" then
  local r = {} for _, g in pairs(data.gems) do if ehDanoPrincipal(g) and DISPARO.refazer(g) then r[#r + 1] = g.name end end table.sort(r) print("REFAZER " .. #r .. ": " .. table.concat(r, ", "))
  for _, g in pairs(data.gems) do local t = g.tagString or "" if t:find("Trigger") and not g.grantedEffect.support then
    print((ehDanoPrincipal(g) and "ENTRA " or "fora ") .. g.name .. " | " .. g.gemType .. " | " .. tostring(g.weaponRequirements) .. " | " .. t .. " | tier " .. tostring(g.Tier) .. " | " .. (ehDanoPrincipal(g) and table.concat(armasDaGema(g) or {}, ",") or "")) end end
elseif modo == "gemas" then exportarGemas(a1)
elseif modo == "sonda" then
  novoBuild() build.characterLevel = NIVEL_FIM build.characterLevelAutoMode = false
  equipar(itensArmadura("Ranger", NIVEL_FIM))
  local g = gemaPorNome(a1)
  equipar(itensArma(a2, NIVEL_FIM, elementoTags(g.tagString), g.name))
  montarGrupo(g, 20, a3 and { gemaPorNome(a3) } or {}) melhorParte()
  local o = calcular(nil)
  for _, k in ipairs({"Cooldown","TotalDPS","CombinedDPS","AverageHit","AverageDamage","Speed","HitSpeed","HitChance","CritChance","ProjectileCount","FullDPS","TotalDot","BleedDPS","IgniteDPS","PoisonDPS","ImpaleDPS","WithIgniteDPS","ChannelTimeToTrigger","SkillUseTime"}) do print("SONDA", k, tostring(o[k])) end
  print("SONDA parte", grupo.mainActiveSkill)
  local cfg = build.configTab and build.configTab.input or {}
  for k, v in pairs(cfg) do print("CFG", k, tostring(v)) end
elseif modo == "gratis" then
  novoBuild()
  local t = {}
  for id, n in pairs(build.spec.tree.nodes) do
    if n.ascendancyName and (n.isFreeAllocate or n.isMultipleChoiceOption) then t[#t + 1] = { id = id, nome = n.dn, asc = n.ascendancyName, livre = n.isFreeAllocate and true or false, opcao = n.isMultipleChoiceOption and true or false } end
  end
  gravar(a1, t)
elseif modo == "origem" then
  local o = origemHabilidades()
  local b, c = {}, {} for k in pairs(o.base) do b[#b + 1] = k end for k, v in pairs(o.asc) do c[#c + 1] = k .. "=" .. v end
  table.sort(b) table.sort(c)
  print("BASE " .. table.concat(b, ", ")) print("ASC " .. table.concat(c, ", "))
  local fora = {} for _, g in pairs(data.gems) do if not g.grantedEffect.support and not permitidaSemGema(g) then fora[g.name] = true end end
  local f = {} for k in pairs(fora) do f[#f + 1] = k end table.sort(f) print("FORA " .. table.concat(f, ", "))
elseif modo == "defesa" then
  local r = json.decode(ler(a3))
  montarVencedor(a1, a2, r.vencedor)
  local o = build.calcsTab.mainOutput
  for _, k in ipairs({"CombinedDPS","TotalEHP","Life","EnergyShield","Armour","Evasion","EvadeChance","DeflectionRating","DeflectChance","FireResist","ColdResist","LightningResist","ChaosResist","PhysicalMaximumHitTaken","FireMaximumHitTaken","ChaosMaximumHitTaken","LifeRegenRecovery","LifeLeechGainRate","BlockChance"}) do print("DEF", k, tostring(o[k])) end
  print("DEF nota", nota(o))
elseif modo == "buffs" then
  local r = json.decode(ler(a3))
  montarVencedor(a1, a2, r.vencedor)
  log("dps remontado", dps(build.calcsTab.mainOutput), "livre", build.calcsTab.mainOutput.SpiritUnreserved)
  for i, gr in ipairs(build.skillsTab.socketGroupList) do log("grupo", i, gr.label, gr.source) end
  log("buffs", json.encode(buffsGulosos(3)))
else print("modo desconhecido") end
print("ok")
