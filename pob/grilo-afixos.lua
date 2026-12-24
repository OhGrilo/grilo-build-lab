-- Que linhas um item raro comum pode ter, segundo a tabela de atributos do jogo que vem com o Path of Building.
-- Usado em dois lugares: nos itens-modelo da comparação (nenhuma linha inventada, nenhum valor acima do que sai no nível)
-- e nas peças de topo do endgame. Atributo que só nasce na Genesis Tree (fabricação especial da Breach) fica de fora dos
-- dois: não sai em anel ou cinto comum. O Path of Building dá essa etiqueta a toda base de anel e cinto, por isso o filtro.
local M = {}
function M.chave(l) return (l:gsub("%(%-?[%d%.]+%-%-?[%d%.]+%)", "#"):gsub("%d+%.?%d*", "#"):gsub("%+", ""):lower()) end
local PAR = "%((%-?[%d%.]+)%-(%-?[%d%.]+)%)"
function M.maximos(l) -- os números da linha, cada faixa no seu máximo
  local t = {}
  for n in l:gsub(PAR, "%2"):gmatch("%d+%.?%d*") do t[#t + 1] = tonumber(n) end
  return t
end
-- Peso do atributo na base, sem contar a etiqueta da Genesis Tree. Vale a primeira etiqueta que casa, como no jogo.
function M.comum(base, m)
  for i, k in ipairs(m.weightKey or {}) do
    if base.tags[k] and not k:find("genesis", 1, true) then return (m.weightVal[i] or 0) > 0 end
  end
  return false
end
-- Quantos prefixos e sufixos a base aceita (algumas trocam um pelo outro ou perdem).
function M.limites(base)
  local n = { Prefix = 3, Suffix = 3 }
  for s, x, t in tostring(base.implicit or ""):gmatch("([%+%-])(%d+) (%a+) Modifiers? allowed") do
    if n[t] then n[t] = math.max(0, n[t] + (s == "-" and -1 or 1) * tonumber(x)) end
  end
  return n
end
-- A base pelo nome. Há nomes repetidos nos dados: vale sempre a de código menor, para a conta não mudar de uma vez para outra.
local porNome
function M.base(nome, bases)
  if not porNome then
    porNome = {}
    local ids = {} for id in pairs(bases) do ids[#ids + 1] = id end table.sort(ids)
    for _, id in ipairs(ids) do local n = bases[id].name if n and not porNome[n] then porNome[n] = bases[id] end end
  end
  return porNome[nome]
end
local cache = {}
local function tabela(base, mods)
  if cache[base] then return cache[base] end
  local t = {}
  for _, m in pairs(mods) do if (m.type == "Prefix" or m.type == "Suffix") and M.comum(base, m) then
    for _, l in ipairs(m) do
      local k = M.chave(l) t[k] = t[k] or {}
      t[k][#t[k] + 1] = { nivel = m.level or 1, max = M.maximos(l), tipo = m.type }
    end
  end end
  cache[base] = t
  return t
end
-- O melhor que a linha pode valer no nível. nil: não existe nessa base. false: existe, mas só em nível maior.
function M.melhor(base, linha, L, mods)
  local l = tabela(base, mods)[M.chave(linha)]
  if not l then return nil end
  local b
  for _, x in ipairs(l) do if x.nivel <= math.max(L, 1) and (not b or (x.max[#x.max] or 0) > (b.max[#b.max] or 0)) then b = x end end
  return b or false
end
-- Quantos prefixos e sufixos são precisos para ter essas linhas. Um atributo que dá duas linhas (armadura e escudo, por
-- exemplo) conta uma vez, desde que os valores caibam nele. Devolve também as linhas que nenhum atributo da base dá.
local ordenados = {}
function M.conta(base, linhas, mods)
  if not ordenados[base] then
    local l = {}
    for id, m in pairs(mods) do if (m.type == "Prefix" or m.type == "Suffix") and #m > 0 and M.comum(base, m) then
      local k, mx = {}, {} for i, x in ipairs(m) do k[i] = M.chave(x) mx[i] = M.maximos(x) end
      l[#l + 1] = { id = id, tipo = m.type, grupo = m.group or id, k = k, max = mx }
    end end
    table.sort(l, function(a, b) if #a.k ~= #b.k then return #a.k > #b.k end return a.id < b.id end)
    ordenados[base] = l
  end
  local falta, n, usado = {}, { Prefix = 0, Suffix = 0 }, {}
  for _, l in ipairs(linhas) do falta[#falta + 1] = { l = l, k = M.chave(l), v = M.maximos(l) } end
  local function acha(k, mx) for i, x in ipairs(falta) do if x.k == k then
    local cabe = true for j, v in ipairs(x.v) do if v > (mx[j] or 0) then cabe = false end end
    if cabe then return i end
  end end end
  for _, m in ipairs(ordenados[base]) do if not usado[m.grupo] then
    local todas = true for i, k in ipairs(m.k) do todas = todas and acha(k, m.max[i]) ~= nil end
    if todas then
      for i, k in ipairs(m.k) do local j = acha(k, m.max[i]) if j then table.remove(falta, j) end end
      usado[m.grupo] = true n[m.tipo] = n[m.tipo] + 1
    end
  end end
  local sobra = {} for _, x in ipairs(falta) do sobra[#sobra + 1] = x.l end
  return n, sobra
end
-- As linhas do item-modelo como o jogo permite: junta a repetida, tira a que não existe na base, baixa a que passa do
-- máximo do nível e, se sobrar prefixo, solta primeiro a defesa fixa (a que menos rende).
function M.reais(base, linhas, L, mods)
  local t, onde = {}, {}
  for _, l in ipairs(linhas) do
    local k = M.chave(l)
    if onde[k] then
      local v, i = M.maximos(l), 0
      t[onde[k]] = t[onde[k]]:gsub("%d+%.?%d*", function(n) i = i + 1 return tostring(tonumber(n) + (v[i] or 0)) end)
    else t[#t + 1] = l onde[k] = #t end
  end
  local r = {}
  for _, l in ipairs(t) do
    local b = M.melhor(base, l, L, mods)
    if b then
      local i = 0
      r[#r + 1] = (l:gsub("%d+%.?%d*", function(n) i = i + 1 local m = b.max[i] if m and tonumber(n) > m then return tostring(m) end end))
    end
  end
  local lim = M.limites(base)
  while M.conta(base, r, mods).Prefix > lim.Prefix do
    local tirou = false
    for i = #r, 1, -1 do local k = M.chave(r[i]) if k == "# to armour" or k == "# to evasion rating" or k == "# to maximum energy shield" then table.remove(r, i) tirou = true end end
    if not tirou then table.remove(r) end
  end
  for i = #r, 1, -1 do local m = M.maximos(r[i]) if (m[#m] or 0) == 0 then table.remove(r, i) end end
  local _, sobra = M.conta(base, r, mods) -- metade de um atributo duplo, sozinha, não existe
  for _, x in ipairs(sobra) do for i = #r, 1, -1 do if r[i] == x then table.remove(r, i) break end end end
  return r
end
return M
