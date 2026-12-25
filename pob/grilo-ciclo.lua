-- Grilo Build Lab: habilidades que só saem depois de juntar um recurso (cargas, Glory, Combo).
-- O Path of Building conta essas habilidades como se saíssem sem parar. Aqui o dano vale por volta completa:
-- juntar o recurso com outra habilidade, gastar, e juntar de novo. Quem fornece o recurso sai do catálogo de etiquetas
-- (dados/etiquetas.json); quanto cada um fornece por segundo sai do texto e dos números internos da peça.
local X = ... -- funções do otimizador
local M = {}
local max, min = math.max, math.min

-- Hipóteses contra um chefe. São estimativas, e o app as mostra como estimativas.
local HIP = {
  golpeInimigo = 2,   -- o chefe acerta ou tenta acertar você a cada 2 segundos
  imobiliza = 10,     -- congelar, eletrocutar ou prender um chefe: uma vez a cada 10 segundos
  derruba = 8,        -- Heavy Stun num chefe: uma vez a cada 8 segundos
  sombra = 4,         -- uma sombra nova a cada 4 segundos
  apara = 4,          -- um golpe aparado (Parry) a cada 4 segundos
  recente = 4,        -- "Recently" são 4 segundos
  forca = 20,         -- Power de um chefe (monstro único)
  rage = 30,
}
M.HIP = HIP
local CARGA = { frenesi = { en = "Frenzy", pt = "Cargas de frenesi", tipo = "SkillConsumesFrenzyChargesOnUse" },
  poder = { en = "Power", pt = "Cargas de poder", tipo = "SkillConsumesPowerChargesOnUse" },
  resistencia = { en = "Endurance", pt = "Cargas de resistência", tipo = "SkillConsumesEnduranceChargesOnUse" } }

local cat
local function catalogo()
  if not cat then cat = X.ler("../dados/etiquetas.json") cat.porNome = {} for _, p in ipairs(cat.pecas) do if p.tipo == "gema" or p.tipo == "suporte" then cat.porNome[p.nome] = p end end end
  return cat
end
local function quemDa(etq) local t = {} for _, i in ipairs(catalogo().quemDa[etq] or {}) do t[#t + 1] = cat.pecas[i + 1] end return t end
local function daPeca(p, etq) for _, l in ipairs(p and p.linhas or {}) do for _, d in ipairs(l.da or {}) do if d == etq then return l end end end end

-- Nível em que cada gema entra na volta: o que os atributos da build permitem (M.medir preenche). Sem isso a carga vinha de gema 20 que a build não usa.
local FICHA
local function nivelDe(g) if not FICHA then return 20 end return X.nivelLegal(g, FICHA) end
local function stats(g, fixo) -- fixo: a principal entra sempre no nível 20
  local t, n = {}, fixo or nivelDe(g) or 1
  for _, s in ipairs(g.grantedEffect.statSets or {}) do
    for _, c in ipairs(s.constantStats or {}) do if t[c[1]] == nil then t[c[1]] = c[2] end end
    local lv = s.levels and (s.levels[n] or s.levels[#s.levels]) or {}
    for i, n in ipairs(s.stats or {}) do if t[n] == nil then t[n] = tonumber(lv[i]) or true end end
  end
  return t
end
local function nivel20(g) local l = g.grantedEffect.levels return l[nivelDe(g) or 1] or l[#l] or {} end
local function temTipo(g, n) local s = SkillType[n] return s and g.grantedEffect.skillTypes and g.grantedEffect.skillTypes[s] and true or false end

-- O que a habilidade exige para sair. nil: sai sem juntar nada.
local exige0
function M.exige(g)
  local e = exige0(g)
  if e then e.continua = g.gemType == "Buff" or g.name == "Sandblast" or g.name == "Nightmare" end
  return e
end
function exige0(g)
  if not g or g.grantedEffect.support or not (g.tagString or ""):find("Conditional") then return nil end
  local s = stats(g, 20)
  local function duracao(n)
    if s.base_skill_effect_duration then return s.base_skill_effect_duration / 1000 end
    for k, v in pairs(s) do if tostring(k):find("buff_duration_per_stack_ms") then return v * n / 1000 end end
    local p, d for k, v in pairs(s) do if tostring(k):find("number_of_pulses") then p = v elseif tostring(k):find("pulse_delay_ms") then d = v end end
    if p and d then return p * d / 1000 end
  end
  for id, c in pairs(CARGA) do
    if temTipo(g, c.tipo) then
      local usos for k, v in pairs(s) do if tostring(k):find("number_of_.-_per_" .. c.en:lower() .. "_charges?_consumed") then usos = v end end
      return { recurso = id, etq = "carga:" .. id, nome = c.pt, en = c.en, minimo = s["active_skill_requires_X_" .. c.en:lower() .. "_charges"] or 1, usos = usos, tudo = true, dura = duracao, s = s }
    end
  end
  if s.active_skill_requires_X_glory then return { recurso = "glory", etq = "eu:glory", nome = "Glory", minimo = s.active_skill_requires_X_glory, dura = duracao, s = s } end
  if s.active_skill_required_number_of_combo_stacks then return { recurso = "combo", etq = "eu:combo", nome = "Combo", minimo = s.active_skill_required_number_of_combo_stacks, dura = duracao, s = s } end
end

-- Alguns pontos têm opções, e só uma delas dá o recurso. O catálogo junta todas; aqui se confere a que vale.
local function plano(l) local t = {} for _, x in ipairs(l or {}) do t[#t + 1] = tostring(x) end return (table.concat(t, " "):gsub("%s+", " ")) end
local function opcaoQueDa(id, texto) -- só para pontos com opções: qual delas tem este texto
  local n = X.no(id) if not n or not n.isMultipleChoiceVariant then return nil end
  for _, op in ipairs(n.options or {}) do if plano(op.stats or op.sd):find(plano({ texto }), 1, true) then return op.effectId end end
end
local function valeAgora(id, texto) local n = X.no(id) return n and plano(n.sd or n.stats):find(plano({ texto }), 1, true) ~= nil end

---------------------------------------------------------------- quanto cada fonte dá por segundo
-- c: contexto { acertos por segundo, critico (0 a 1), choque, queima (0 a 1), gema de cada habilidade... }
-- Devolve por segundo, quando acontece, se é estimativa. 0 = não funciona contra um chefe sozinho. nil = não sei medir.
local function doTexto(l, c)
  local t = l:lower()
  local p = tonumber(t:match("(%d+)%% chance")) p = p and p / 100 or 1
  local n = tonumber(t:match("gain (%d+) ")) or 1
  if t:find("on kill") or t:find("killing") or t:find("when you kill") or t:find("corpse") or t:find("cull") or t:find("dismember") or t:find("slain") then return 0, "só ao matar inimigos" end
  local cada = tonumber(t:match("every (%d+%.?%d*) seconds?")) or (t:find("every second") and 1)
  if cada and not t:find("sprint") and not t:find("if ") and not t:find("while") then return n / cada, ("a cada %s s, sozinho"):format(cada) end
  if t:find("critical hit") and not t:find("take a critical") then return p * n * c.acertos * c.critico, "nos seus críticos" end
  if t:find("deflect") then return c.desvio > 0 and 1 / (HIP.recente + HIP.golpeInimigo / c.desvio) or 0, "ao desviar parte de um golpe", true end
  if t:find("block") then return c.bloqueio > 0 and p * n * c.bloqueio / HIP.golpeInimigo or 0, "ao bloquear", true end
  if t:find("heavy stun") then return p * n / HIP.derruba, "ao derrubar o chefe", true end
  if t:find("on hit$") or t:find("on hit ") or t:find("when you hit") then return p * n * c.acertos, "nos seus acertos" end
  return nil
end
local function daGema(g, c, linha)
  local s, lv, t = stats(g), nivel20(g), (linha or ""):lower()
  local cd = lv.cooldown or 0
  local uso = (lv.spiritReservationFlat or 0) > 0 and 0 or (g.grantedEffect.castTime or 1)
  for k, v in pairs(s) do
    local nome = tostring(k)
    if nome:find("consume_parry_debuff_on_hit_to_gain_X_") then
      if not c.apara then return 0, "precisa aparar golpes com um broquel" end
      return v / HIP.apara, "ao acertar um inimigo que você aparou", true, uso / HIP.apara
    end
    if nome:find("_charge_per_rage_consumed") then return c.tem("eu:rage") and HIP.rage * v / 100 / max(cd, 1) or 0, "gastando Rage", true, uso / max(cd, 1) end
    if nome:find("_x_ms_cooldown") and (t:find("freeze") or t:find("electrocute") or t:find("pin ")) then
      return c.imobiliza and 1 / max(v / 1000, HIP.imobiliza) or 0, "ao congelar, eletrocutar ou prender o chefe", true, 0
    end
  end
  if g.gemType == "Mark" and t:find("critical hit") then
    local v = c.acertos * c.critico
    return v > 0 and 1 / (max(cd, 1 / v)) or 0, "quando o chefe marcado leva um crítico", false, uso / max(cd, 1 / max(v, 0.05))
  end
  if t:find("cull") or t:find("corpse") or t:find("killing") then return 0, "só ao matar inimigos" end
  if t:find("consume their shock") then return c.choque > 0 and min(1 / (uso + 1), c.acertos * c.choque) or 0, "gastando o Shock do alvo", true, uso * min(1 / (uso + 1), c.acertos * c.choque) end
  return nil
end
-- Glory e Combo: a própria habilidade diz, nos números internos, o que enche a barra.
local function daPropria(e, c)
  local s, f, junta = e.s, {}, 0
  if e.recurso == "combo" then return { { nome = c.gema, tipo = "habilidade", porSegundo = c.acertos, quando = "cada golpe certeiro dela" } } end
  local unico = 1 + (tonumber(s["glory_generated_from_unique_monsters_+%_final"]) or 0) / 100
  local function poe(v, quando, est) if v > 0 then f[#f + 1] = { nome = c.gema, tipo = "habilidade", porSegundo = v, quando = quando, estimado = est } end end
  if s["active_skill_generates_mp_%_glory_per_attack_hit"] then poe(HIP.forca * s["active_skill_generates_mp_%_glory_per_attack_hit"] / 100 * unico * c.acertos, "cada golpe certeiro dela") end
  if s["active_skill_generates_mp_%_glory_per_heavy_stun"] then poe(HIP.forca * s["active_skill_generates_mp_%_glory_per_heavy_stun"] / 100 * unico / HIP.derruba, "ao derrubar o chefe", true) end
  if s["active_skill_generates_mp_%_glory_per_freeze"] and c.congela then poe(HIP.forca * s["active_skill_generates_mp_%_glory_per_freeze"] / 100 * unico / HIP.imobiliza, "ao congelar o chefe", true) end
  if s.active_skill_hundred_times_generates_glory_per_shock then poe(s.active_skill_hundred_times_generates_glory_per_shock / 100 * c.acertos * c.choque, "cada Shock que você aplica") end
  if s.active_skill_hundred_times_generates_glory_per_ignite then poe(s.active_skill_hundred_times_generates_glory_per_ignite / 100 * c.acertos * c.queima, "cada vez que põe fogo no alvo") end
  if s.gain_X_glory_when_a_shade_is_created then poe(s.gain_X_glory_when_a_shade_is_created / HIP.sombra, "cada sombra criada", true) end
  return f
end

---------------------------------------------------------------- a volta completa
local function conta(e, d, vel, f, r, ocupado)
  local n = e.recurso ~= "glory" and e.recurso ~= "combo" and e.cheio or e.minimo
  local golpes = e.usos and e.usos * n or 1
  -- Eviscerate: durante os golpes a velocidade é 480% maior e cada golpe causa 5% a mais que o anterior. O Path of Building ignora as duas linhas.
  local rapido = 1 + (tonumber(e.s["eviscerate_attack_speed_+%_final_while_flickering"]) or 0) / 100
  local cresce = 1 + (tonumber(e.s["skill_kill_zone_damage_+%_final_per_flicker"]) or 0) / 100 * (golpes - 1) / 2
  local usa = golpes / max(0.05, vel * rapido)
  local junta = n / r
  -- Só dura quem fica ligado (o disco do Sandblast, os buffs de arma, o Nightmare). Nas outras o dano já é o total de cada uso: um martelo não cai sem parar.
  local volta, dura = junta + usa, e.continua and e.dura(n) or nil
  local livre = f * max(0, 1 - ocupado)
  local v
  local dela = dura and d * min(1, dura / volta) or d * usa * rapido * cresce / volta -- a parte da habilidade principal; o resto é da que junta
  v = dela + livre * junta / volta
  return { dela = dela, precisa = n, junta = junta, usa = usa, segundos = volta, dura = dura, dps = v }
end
-- Estimativa rápida para a triagem: junta com uma habilidade comum da mesma arma.
function M.fator(g, d, outra)
  local e = M.exige(g) if not e or d <= 0 then return 1 end
  e.cheio = 3
  local r = e.recurso == "combo" and 1.5 or e.recurso == "glory" and e.minimo / 10 or 0.35
  return conta(e, d, e.usos and 3 or 1, outra or 0, r, 0).dps / d
end
-- Pontos que dão o recurso e podem ser pegos: viram uma build à parte, com o ponto garantido desde o começo.
function M.pontos(g, asc)
  local e, t = M.exige(g), {}
  if not e then return t end
  local c = { acertos = 1.5, critico = 0.2, desvio = 0.5, bloqueio = 0.2 }
  for _, p in ipairs(quemDa(e.etq)) do if (p.tipo == "ascensao" and p.ascensao == asc) or p.tipo == "no" then
    local texto = daPeca(p, e.etq).texto
    local v = doTexto(texto, c)
    if v and v > 0 then for _, id in ipairs(p.ids) do local op = opcaoQueDa(tonumber(id), texto) if op or valeAgora(tonumber(id), texto) then t[#t + 1] = { id = tonumber(id), nome = p.nome, tipo = p.tipo, v = v, opcao = op } end end end
  end end
  table.sort(t, function(a, b) if a.v ~= b.v then return a.v > b.v end return a.id < b.id end)
  return t
end

-- Quando quem gasta o recurso faz menos da metade do dano da volta, a principal de verdade pode ser a que junta. Só que ela precisa provar isso:
-- a build é descartada apenas se a que junta, jogada sozinha, chegou até o fim nesta mesma busca e rende igual ou mais. Devolve essa outra build.
-- Sem essa prova, a volta das duas juntas é a melhor que existe e fica: descartar por um corte fixo entregava uma build pior no lugar.
function M.coadjuvante(f, finais)
  local c = f.ciclo
  if not c or c.semFonte or not c.enquanto or (c.dela or 0) >= 0.5 * c.dps then return nil end
  for _, y in ipairs(finais) do
    if y ~= f and not y.ciclo and y.gema == c.enquanto.gema and (y.vida1 or false) == (f.vida1 or false) and (y.faltaAtributos or 0) <= 0.01 and y.nota >= f.nota then return y end
  end
end
-- O que aconteceu com cada candidata: "impossivel" (não sai com esta classe e arma), "pendente" (a busca parou antes da conta inteira) ou "avaliada".
function M.decisoes(triagem, finais, cortadas, impossiveis, notaCampea) -- notaCampea: a da disputa, na mesma régua das outras
  local l, visto = {}, {}
  notaCampea = notaCampea or finais[1].nota
  local function poe(x) visto[x.gema] = true l[#l + 1] = x end
  for i, f in ipairs(finais) do if not (f.ciclo and f.ciclo.semFonte) then
    local por = i == 1 and "campeã" or (f.faltaAtributos or 0) > 0.01 and "falta atributo para usar as peças" or f.nota > notaCampea and "nota maior, mas sem folga nos dois lados para recomendar 1 de vida" or "nota menor que a da campeã"
    poe({ gema = f.gema, pacote = f.pacote, vida1 = f.vida1 or nil, estado = "avaliada", nota = i == 1 and notaCampea or f.nota, motivo = por })
  end end
  for _, x in ipairs(cortadas) do poe({ gema = x.f.gema, pacote = x.f.pacote, vida1 = x.f.vida1 or nil, estado = "avaliada", cortada = true, nota = x.f.nota, motivo = x.por.gema .. ", que junta a carga, sozinha rende igual ou mais (nota " .. string.format("%.3f", x.por.nota) .. ")" }) end
  for i, t in ipairs(triagem) do if not visto[t.e.gema] then
    local ruim = impossiveis[t.e.gema]
    if ruim then poe({ gema = t.e.gema, estado = "impossivel", motivo = ruim == "semFonte" and "nada nesta classe com esta arma dá o recurso que ela gasta contra um chefe" or tostring(ruim) })
    elseif t.notaP then
      -- a melhor prévia dela, sem regra especial ou com alguma, contra a melhor da mesma lista. Perto não é prova: fica marcada para testar.
      local alvo = triagem[1].notaP or t.notaP
      local dif, com = alvo - t.notaP, nil
      for k, n in pairs(t.regras or {}) do local m for _, y in ipairs(triagem) do local z = y.regras and y.regras[k] if z and (not m or z > m) then m = z end end if m - n < dif then dif, com = m - n, k end end
      poe({ gema = t.e.gema, estado = "pendente", testar = dif < 0.35 or nil, notaPrevia = t.notaP, regras = t.regras, regra = com, motivo = string.format("só a prévia: ficou %.2f abaixo da melhor%s", dif, com and " com a mesma regra" or "") })
    else poe({ gema = t.e.gema, estado = "pendente", testar = true, motivo = "a prévia não terminou" }) end
  end end
  return l
end

-- Mede a habilidade de verdade na build pronta v. A lista A tem as habilidades da mesma arma, para achar a que junta o recurso.
function M.espirito(c) -- Espírito que as gemas que dão o recurso ocupam
  local t = 0 for _, f in ipairs(c.fontes or {}) do if f.naBuild and f.tipo == "gema" and (f.porSegundo or 0) > 0 then t = t + (f.espirito or 0) end end
  return t
end
function M.medir(classe, asc, v, A, topo) -- topo: { itens, extras } no endgame, para quem junta a carga vestir o mesmo que a principal
  local g = data.gems[v.id]
  local e = M.exige(g) if not e then return nil end
  local o = X.calcular(nil)
  FICHA = { Str = o.Str, Dex = o.Dex, Int = o.Int }
  local mh = o.MainHand and o.MainHand.Speed and o.MainHand or o
  local d, vel = X.dps(o), mh.Speed or o.Speed or 1
  local partes
  e.cheio = e.en and max(e.minimo, o[e.en .. "ChargesMax"] or 3) or e.minimo
  -- "para cada carga gasta, uma X acompanha": o Path of Building mede uma parte só; aqui soma a principal com uma X por carga
  local sets, gi = g.grantedEffect.statSets or {}, X.grupo().gemList[1]
  if e.en and #sets >= 2 and (g.grantedEffect.description or ""):find("[Ff]or each " .. e.en .. " Charge consumed, an? ") then
    local antes, m = gi.statSet, {}
    for i = 1, 2 do GRILO_PARTE(gi, i) m[i] = X.dps(X.calcular(nil)) end
    gi.statSet, gi.statSetCalcs = antes, antes
    if m[1] > 0 and m[2] > 0 then d = m[1] + e.cheio * m[2] partes = e.cheio end
  end
  local usados = { Hourglass = true, Deliberation = true } for _, s in ipairs(v.suportes) do usados[s] = true end
  local nos = {} for _, l in ipairs({ v.principal, v.ascensao }) do for _, id in ipairs(l) do nos[#nos + 1] = id end end
  local cands = {}
  for _, x in ipairs(A) do
    local t = x.tags or ""
    if #cands < 3 and x.arma == v.arma and x.gema ~= v.gema and x.tipo ~= "Minion" and not t:find("Conditional") and not t:find("Payoff") and (e.recurso ~= "combo" or t:find("Melee")) then cands[#cands + 1] = x end
  end
  local melhor
  for _, x in ipairs(cands) do
    local ok, erro = pcall(function()
      X.montarComNos(classe, asc, nos, v.arma, v.tags, v.gema, v.variantes)
      if topo and topo.itens then X.equipar(topo.itens) end
      X.montarGrupo(data.gems[x.id], assert(nivelDe(data.gems[x.id]), "sem atributo para " .. x.gema), {}, topo and topo.extras and topo.extras()) X.melhorParte()
      local sup = X.suportesGulosos(4, nil, usados)
      -- a habilidade que junta também pode abrir uma fonte: se nada na build prende, congela ou eletrocuta, põe um suporte que faça isso
      local function tem(etq)
        if daPeca(catalogo().porNome[x.gema], etq) then return true end
        for _, s in ipairs(sup) do if daPeca(cat.porNome[s.name], etq) then return true end end
        for _, n in ipairs(v.suportes) do if daPeca(cat.porNome[n], etq) then return true end end
        return false
      end
      local function imobiliza() return tem("inimigo:preso") or tem("inimigo:eletrocutado") or tem("inimigo:congelado") end
      local pediu = false
      for _, p in ipairs(quemDa(e.etq)) do if p.tipo == "gema" then for _, l in ipairs(p.linhas) do for _, q in ipairs(l.precisa or {}) do if q == "inimigo:preso" or q == "inimigo:congelado" or q == "inimigo:eletrocutado" then pediu = true end end end end end
      if pediu and not imobiliza() then
        local ativa, m, mv = X.grupo().displaySkillList and X.grupo().displaySkillList[1], nil, nil
        for _, etq in ipairs({ "inimigo:preso", "inimigo:eletrocutado", "inimigo:congelado" }) do for _, p in ipairs(quemDa(etq)) do if p.tipo == "suporte" and not usados[p.nome] then
          local s = X.gemaPorNome(p.nome)
          if s and (s.Tier or 0) > 0 and ativa and calcLib.canGrantedEffectSupportActiveSkill(s.grantedEffect, ativa) then
            local gl = X.grupo().gemList gl[#gl + 1] = X.instancia(s, s.naturalMaxLevel or 1, 0)
            local q = X.dps(X.calcular(nil)) gl[#gl] = nil
            if not mv or q > mv then m, mv = s, q end
          end
        end end end
        if m then local gl = X.grupo().gemList gl[#gl + 1] = X.instancia(m, m.naturalMaxLevel or 1, 0) sup[#sup + 1] = m X.reconstruir() end
      end
      X.acertar()
      local q = X.calcular(nil)
      local h = q.MainHand and q.MainHand.Speed and q.MainHand or q
      local crit = min(100, h.CritChance or q.CritChance or 0) / 100
      local function ch(n) return min(1, ((h[n .. "ChanceOnHit"] or 0) * (1 - crit) + (h[n .. "ChanceOnCrit"] or 0) * crit) / 100) end
      local off = "" for _, it in ipairs(X.itensDe(v) or {}) do if it.slot == "Weapon 2" then off = it.base end end
      local c = { gema = x.gema, acertos = (h.HitSpeed or h.Speed or 1) * (h.AccuracyHitChance or q.HitChance or 100) / 100, critico = crit, choque = ch("Shock"), queima = ch("Ignite"), desvio = min(100, q.DeflectChance or 0) / 100 * (q.EvadeChance and 1 or 1),
        bloqueio = min(75, q.EffectiveBlockChance or 0) / 100, apara = data.itemBases[off] and tostring(data.itemBases[off].subType or data.itemBases[off].type):find("Buckler") ~= nil or off:find("Buckler") ~= nil or (data.itemBases[off] and tostring(data.itemBases[off].implicit or ""):find("Parry") ~= nil), imobiliza = imobiliza(), congela = tem("inimigo:congelado"), tem = tem }
      local fontes, r, ocupado = {}, 0, 0
      if e.en then
        local tenho = {} for _, id in ipairs(nos) do tenho[id] = true end
        for _, p in ipairs(quemDa(e.etq)) do
          local l = daPeca(p, e.etq)
          if p.tipo == "ascensao" or p.tipo == "no" then
            for _, id in ipairs(p.ids) do if tenho[tonumber(id)] and valeAgora(tonumber(id), l.texto) then
              local desvio = c.desvio
              if l.texto:find("^Deflecting") and valeAgora(tonumber(id), "Deflect Hits you take if you haven't Deflected Recently") then c.desvio = 1 end -- a opção garante o desvio
              local a, b, est = doTexto(l.texto, c) c.desvio = desvio fontes[#fontes + 1] = { nome = p.nome, tipo = p.tipo, id = tonumber(id), porSegundo = a or 0, quando = b or "não sei medir o ritmo", estimado = est, naBuild = true, texto = l.texto }
            end end
          elseif p.tipo == "gema" then
            local s = X.gemaPorNome(p.nome)
            local req = s and s.weaponRequirements and X.armasDaGema(s)
            local serve = s and not req
            for _, w in ipairs(req or {}) do if w == v.arma then serve = true end end
            if serve and not nivelDe(s) then serve = false end
            if serve and p.nome ~= v.gema and p.nome ~= x.gema and X.permitidaSemGema(s) then
              local a, b, est, oc = daGema(s, c, l.texto)
              fontes[#fontes + 1] = { nome = p.nome, tipo = "gema", porSegundo = a or 0, quando = b or "não sei medir o ritmo", estimado = est, ocupa = oc or 0, espirito = nivel20(s).spiritReservationFlat, nivel = X.nivelDoTier(s), nivelGema = nivelDe(s), texto = l.texto, naBuild = (a or 0) > 0 }
            end
          elseif p.tipo == "suporte" then
            for _, n in ipairs(v.suportes) do if n == p.nome then local a, b = doTexto(l.texto, c) fontes[#fontes + 1] = { nome = n, tipo = "suporte", porSegundo = a or 0, quando = b or "não sei medir o ritmo", naBuild = true, texto = l.texto } end end
          end
        end
      else
        for _, f in ipairs(daPropria(e, c)) do f.naBuild = true fontes[#fontes + 1] = f end
      end
      for _, f in ipairs(fontes) do r = r + f.porSegundo ocupado = ocupado + (f.ocupa or 0) end
      if r <= 0 then return end
      local k = conta(e, d, vel, X.dps(q), r, ocupado)
      if not melhor or k.dps > melhor.dps then
        local nomes = {} for _, s in ipairs(sup) do nomes[#nomes + 1] = s.name end
        table.sort(fontes, function(a, b) if a.porSegundo ~= b.porSegundo then return a.porSegundo > b.porSegundo end return a.nome < b.nome end)
        k.sozinha = X.dps(q) k.partes = partes k.fontes, k.porSegundo, k.semParar, k.recurso, k.nome = fontes, r, d, e.recurso, e.nome
        k.enquanto = { gema = x.gema, id = x.id, nivelGema = nivelDe(data.gems[x.id]), tags = x.tags, suportes = nomes, dps = X.dps(q), porSegundo = c.acertos }
        -- quanto cada fonte vale: a mesma volta sem ela
        for _, f in ipairs(fontes) do if f.porSegundo > 0 then
          local r2 = r - f.porSegundo
          f.semEla = r2 > 0 and math.floor(100 * (conta(e, d, vel, X.dps(q), r2, ocupado - (f.ocupa or 0)).dps / k.dps - 1) + 0.5) or nil
          f.unica = r2 <= 0 or nil
        end end
        k.ajudam = {}
        if e.en then for _, m in pairs(data.itemMods.Item or {}) do for _, t in ipairs(m) do
          if t:find("chance when you gain an? " .. e.en .. " Charge to gain an additional") then
            local vale = false for i, kw in ipairs(m.weightKey or {}) do if (m.weightVal[i] or 0) > 0 and X.pesoDaArma(v.arma, kw) then vale = true end end
            local ate = tonumber(t:match("%-(%d+)%)")) or 0
            if vale and ate > 0 then k.ajudam[1] = { linha = t, onde = "Weapon 1", ganho = math.floor(100 * (conta(e, d, vel, X.dps(q), r * (1 + ate / 100), ocupado).dps / k.dps - 1) + 0.5) } end
          end
        end end end
        melhor = k
      end
    end)
    if not ok then X.log("erro ciclo", x.gema, erro) end
  end
  return melhor or { semFonte = true, recurso = e.recurso, nome = e.nome }
end
return M
