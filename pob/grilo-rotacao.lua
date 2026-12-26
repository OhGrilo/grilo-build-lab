-- PQP: o que o Parried (inimigo aparado) renderia nesta build. O Path of Building lê as linhas dele, mas não o aplica no inimigo, então isto é uma
-- ESTIMATIVA à parte: nunca entra no dano principal nem na escolha da melhor build. Fonte do efeito: PoE2DB (Parried: 50% mais dano de ataque, não evade, 2 s).
-- O jogo não diz se um golpe comum tira o Parried quando a Greentusk não está na mão principal, então saem os dois casos: ele dura, ou o primeiro golpe o gasta.
local X, H = ...
local max = math.max
local M = {}
local BASE_S, MAIS, APLICA = 2, 0.5, 0.75 -- segundos, 50% mais, tempo de ataque do Parry
function M.conta(d) -- d = { s = golpes por segundo, soma = segundos a mais, inc = % duração, mag = % magnitude, fica = o golpe não tira, gasta = a habilidade consome, aplica = s }
  local T, k, t = (BASE_S + (d.soma or 0)) * (1 + (d.inc or 0) / 100), 1 + MAIS * (1 + (d.mag or 0) / 100), d.aplica or APLICA
  local dura = T / (T + t) * k - 1
  local umGolpe = k / (1 + t * max(0.01, d.s or 1)) - 1
  local r = { dura = T, aplica = t, multiplica = k, seDura = 100 * dura, seGasta = 100 * umGolpe }
  if d.fica then r.min, r.max = r.seDura, r.seDura elseif d.gasta then r.min, r.max = r.seGasta, r.seGasta else r.min, r.max = math.min(r.seGasta, r.seDura), math.max(r.seGasta, r.seDura) end
  return r
end
function M.medir()
  local o = X.calcular(nil)
  local gr = build.skillsTab.socketGroupList[build.mainSocketGroup]
  local ge for _, g in ipairs(gr and gr.gemList or {}) do local e = g.gemData and g.gemData.grantedEffect if e and not e.support and not (g.gemData.tags and g.gemData.tags.meta) then ge = e break end end
  if not ge or not (ge.skillTypes and ge.skillTypes[SkillType.Attack]) then return nil end
  -- quem aplica: linha de peça, em qualquer conjunto de armas, ou habilidade do personagem
  local fontes, soma, visto, naMao = {}, 0, {}, false
  for n, par in ipairs({ { "Weapon 1", "Weapon 2" }, { "Weapon 1 Swap", "Weapon 2 Swap" }, { "Weapon 1 Set 3", "Weapon 2 Set 3" } }) do
    local s2 = 0
    for lado, s in ipairs(par) do local it = H.itemNoSlot(s) if it then for _, l in ipairs(X.linhasDoItem(it)) do
      if l:find("Parried on Hit") and (lado == 2 or not l:find("Off%-hand")) and not visto[n .. l] then visto[n .. l] = true fontes[#fontes + 1] = { conjunto = n, peca = it.title or it.name, linha = l } end
      local a = l:match("Parried lasts for an additional %+?([%d%.]+) second") if a then s2 = s2 + tonumber(a) end
      if n == 1 and lado == 1 and l:find("Hits do not remove the Parried Debuff") then naMao = true end
    end end end
    soma = max(soma, s2)
  end
  for _, g in ipairs(build.skillsTab.socketGroupList) do if g.enabled ~= false then for _, x in ipairs(g.gemList or {}) do local e = x.gemData and x.gemData.grantedEffect or x.grantedEffect
    if e and not e.support and e.name == "Parry" and not visto.Parry then visto.Parry = true fontes[#fontes + 1] = { peca = "Parry", linha = "aparar um golpe do inimigo" } end end end end
  if #fontes == 0 then return nil end
  local db = build.calcsTab.mainEnv.player.modDB
  local s = o.Speed or o.MainHand and o.MainHand.Speed or 1
  local r = M.conta({ s = s, soma = soma, inc = db:Sum("INC", nil, "ParryDebuffDuration"), mag = db:Sum("INC", nil, "ParryDebuffMagnitude"), fica = naMao, gasta = ge.skillTypes[SkillType.SkillConsumesParried] and not naMao })
  r.fontes, r.habilidade, r.gasta, r.naMao, r.golpes, r.dps, r.soma = fontes, ge.name, ge.skillTypes[SkillType.SkillConsumesParried] and true or nil, naMao or nil, s, X.dps(o), soma
  return r
end
-- Magia que se repete (Spell Echo, Zarokh's Refrain): o Path of Building conta a perda de velocidade e a recarga, mas não os lançamentos a mais.
-- ESTIMATIVA à parte, se toda repetição acertar o alvo com o dano inteiro: lançamentos por segundo de verdade x (1 + repetições).
function M.repeticao(vel, recarga, n) local livre = vel if recarga and recarga > 0 then livre = math.min(vel, 1 / recarga) end return livre * n / max(1e-6, vel) end
function M.eco()
  local o, ms = X.calcular(nil), build.calcsTab.mainEnv.player.mainSkill
  if not ms or not ms.skillTypes or not ms.skillTypes[SkillType.Cascadable] or (o.Repeats or 1) <= 1 then return nil end
  local quem for _, e in ipairs(ms.effectList or {}) do local ge = e.grantedEffect if ge and ge.support then for _, ss in ipairs(ge.statSets or {}) do for _, c in ipairs(ss.constantStats or {}) do if c[1] == "support_spell_echo_number_of_echo_cascades" then quem = ge.name end end end end end
  if not quem then return nil end
  local v = M.repeticao(o.Speed or 1, o.Cooldown, o.Repeats)
  return { suporte = quem, vezes = o.Repeats - 1, recarga = o.Cooldown, lancamentos = o.Speed, conta = X.dps(o), estimado = X.dps(o) * v, mais = 100 * (v - 1) }
end
return M
