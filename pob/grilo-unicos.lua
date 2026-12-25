-- Grilo Build Lab: versões e valores dos itens únicos.
-- O mesmo único pode vir com atributos diferentes (Mageblood tem 14 "Legacy", Morior Invictus tem 11 linhas possíveis), e quase todos têm valores que variam.
-- Aqui cada versão é medida na build: fica a que mais ajuda, e a busca do mercado pede as linhas que fazem diferença para ela.
-- medir(item) devolve a nota da build com aquele item no espaço.
local M = {}
local applyRange = itemLib.applyRange
local NUM = "%-?%d+%.?%d*"
local function molde(l) return (l:gsub("%d+%.?%d*", "#"):gsub("[+-]#", "#"):lower():gsub("%s+", " "):gsub("^ ", ""):gsub(" $", "")) end
local TEXTOS
local function codigo(l, aLocal)
  if not TEXTOS then TEXTOS = {} for _, g in ipairs(require("Data.TradeSiteStats")) do for _, e in ipairs(g.entries or {}) do if e.id:find("^explicit%.") then local k = molde(e.text) TEXTOS[k] = TEXTOS[k] or e.id end end end end
  local k = molde(l)
  return aLocal and TEXTOS[k .. " (local)"] or TEXTOS[k] or TEXTOS[k .. " (local)"]
end
-- "Pre 0.5.0" e "0.3.0" são itens de antes de uma mudança do jogo, não escolhas: não caem mais.
local function atual(nome) return nome and not nome:find("^Pre ") and not nome:find("%(Pre ") and not nome:find("^%d+%.%d") and nome ~= "Current" end
local ALTS = { "variantAlt", "variantAlt2", "variantAlt3", "variantAlt4", "variantAlt5" }
local TEM = { "hasAltVariant", "hasAltVariant2", "hasAltVariant3", "hasAltVariant4", "hasAltVariant5" }

-- As escolhas do item: cada uma tem como ler, como trocar e as opções de hoje.
local function escolhas(it)
  local t = {}
  if not it.variantList then return t end
  if it:HasVariantGroups() then
    for g in pairsSortByKey(it.variantGroups) do
      t[#t + 1] = { ler = function(x) return x.variantGroupSelections[g] end, por = function(x, v) x.variantGroupSelections[g] = v end,
        opcoes = function(x) local o = {} for _, v in ipairs(x:GetVariantGroupOptions(g, true)) do if atual(x.variantList[v]) then o[#o + 1] = v end end return o end }
    end
  else
    local campos = { "variant" }
    for i, k in ipairs(TEM) do if it[k] then campos[#campos + 1] = ALTS[i] end end
    for _, c in ipairs(campos) do
      t[#t + 1] = { ler = function(x) return x[c] end, por = function(x, v) x[c] = v end,
        opcoes = function(x)
          local usado, o = {}, {}
          if not x.allowDuplicateVariants then for _, c2 in ipairs(campos) do if c2 ~= c and x[c2] then usado[x[c2]] = true end end end
          for v, nome in ipairs(x.variantList) do if atual(nome) and not usado[v] then o[#o + 1] = v end end
          return o
        end }
    end
  end
  local serve = {}
  -- Campo que hoje marca "Current" diz de que época é o item (Morior Invictus): não se mexe nele.
  for _, e in ipairs(t) do if atual(it.variantList[e.ler(it)]) and #e.opcoes(it) > 1 then serve[#serve + 1] = e end end
  return serve
end
local function copia(it) return new("Item"):Item(it:BuildRaw()) end
local function com(it, muda) local x = copia(it) muda(x) x:BuildAndParseRaw() x:BuildModList() return x end
local function nota(medir, it) local ok, v = pcall(medir, it) return ok and v or nil end
local function linhasVale(it)
  local t = {}
  for i, m in ipairs(it.explicitModLines or {}) do if m.line and (not it.CheckModLineVariant or it:CheckModLineVariant(m)) then t[#t + 1] = { i = i, m = m } end end
  return t
end

-- "por encaixe preenchido": com os encaixes vazios essas linhas valem zero, e no jogo ninguém os deixa vazios. Entra a runa mais fraca.
local function cheio(it)
  local pede for _, m in ipairs(it.explicitModLines or {}) do if m.line and m.line:lower():find("per socket filled") then pede = true break end end
  if not pede or (it.itemSocketCount or 0) == 0 then return it end
  for _, r in ipairs(it.runes or {}) do if r ~= "None" then return it end end
  return com(it, function(y) for i = 1, y.itemSocketCount do y.runes[i] = "Lesser Stone Rune" end y:UpdateRunes() end)
end

-- A melhor versão para esta build. Uma escolha por vez, duas voltas: uma linha muda o valor da outra.
function M.versao(it, medir)
  it = cheio(it)
  local es = escolhas(it) if #es == 0 then return it end
  local melhor, mv = it, nota(medir, it)
  if not mv then return it end
  local boas -- joia com dezenas de linhas possíveis: a primeira escolha testa todas, as seguintes só as que foram melhor
  for _ = 1, 2 do
    local mudou = false
    for _, e in ipairs(es) do
      local hoje, ops = e.ler(melhor), e.opcoes(melhor)
      local muitas, vista = #ops > 30, {}
      for _, v in ipairs(ops) do if v ~= hoje and not (muitas and boas and not boas[v]) then
        local x = com(melhor, function(y) e.por(y, v) end)
        local n = nota(medir, x)
        if n then vista[#vista + 1] = { v = v, n = n } end
        if n and n > mv + 1e-6 then melhor, mv, mudou = x, n, true end
      end end
      if muitas and not boas then
        table.sort(vista, function(a, b) if a.n ~= b.n then return a.n > b.n end return a.v < b.v end)
        boas = {} for i = 1, math.min(8, #vista) do boas[vista[i].v] = true end
      end
    end
    if not mudou then break end
  end
  return melhor
end

-- Cada valor na ponta que mais ajuda. Nem sempre é a maior: em "você recebe mais dano", a menor é a boa.
function M.pontas(it, medir)
  local x = com(it, function(y) for _, l in ipairs(linhasVale(y)) do if l.m.range then l.m.range = 1 end end end)
  local v = nota(medir, x) if not v then return x end
  for _, l in ipairs(linhasVale(x)) do if l.m.range then
    local y = com(x, function(z) z.explicitModLines[l.i].range = 0 end)
    local n = nota(medir, y) if n and n > v + 1e-6 then x, v = y, n end
  end end
  return x
end

local function valor(l) local a, b = l:match("(" .. NUM .. ") to (" .. NUM .. ")") if a then return (tonumber(a) + tonumber(b)) / 2 end return tonumber(l:match(NUM)) end
-- O que a busca deve pedir: as linhas que esta build aproveita. Cada linha é medida tirando ela do item: a que não muda nada não é pedida.
-- Linha de versão (nem todo exemplar tem) é sempre pedida; das que todo exemplar tem e só o valor muda, as três que mais pesam.
-- corte: quanto do caminho entre o pior e o melhor valor o anúncio precisa ter andado; sobe se com esse valor a linha ainda não render metade do que pode.
function M.pede(it, medir, corte)
  local v0 = nota(medir, it) if not v0 then return {} end
  local aLocal = it.base and (it.base.armour or it.base.weapon) and true or false
  local escolhida, fixas, soltas = {}, {}, {}
  for _, e in ipairs(escolhas(it)) do escolhida[e.ler(it)] = true end
  for _, l in ipairs(linhasVale(it)) do
    local m, versao = l.m, false
    for v in pairs(m.variantList or {}) do if escolhida[v] then versao = true end end
    local varia = m.range and m.line:find("%(%-?[%d%.]+%-%-?[%d%.]+%)")
    if versao or varia then
      local sem = nota(medir, com(it, function(y) table.remove(y.explicitModLines, l.i) end)) or v0
      local function em(r) return applyRange(m.line, r, m.valueScalar) end
      local function notaEm(r) return nota(medir, com(it, function(y) y.explicitModLines[l.i].range = r end)) or v0 end
      local p = { linha = m.range and em(m.range) or m.line, versao = versao or nil, vezes = versao and it.GetModLineVariantCount and it:GetModLineVariantCount(m) or nil, sinal = 1 }
      p.peso = v0 - sem
      if varia then
        local a, b = notaEm(0), notaEm(1)
        if math.abs(a - b) > 0.001 then
          local melhor, r = math.max(a, b), corte
          p.peso = math.max(p.peso, melhor - math.max(sem, math.min(a, b)))
          while r < 0.95 and notaEm(b > a and r or 1 - r) < sem + 0.5 * (melhor - sem) do r = r + 0.1 end
          p.linha = em(b > a and math.min(r, 1) or math.max(1 - r, 0))
          local n0, n1 = valor(em(0)), valor(em(1))
          p.v, p.sobe = valor(p.linha), n0 and n1 and (n1 > n0) == (b > a)
          if n0 == n1 then p.v = nil end
        end
      end
      p.id = codigo(p.linha, aLocal)
      if not p.id and p.linha:find("reduced") then p.id, p.sinal = codigo((p.linha:gsub("reduced", "increased")), aLocal), -1 end
      if p.v then p[(p.sobe == (p.sinal > 0)) and "min" or "max"] = p.sinal * p.v end
      if p.peso > 0.002 then if versao then fixas[#fixas + 1] = p elseif p.v then soltas[#soltas + 1] = p end end
    end
  end
  table.sort(soltas, function(x, y) if x.peso ~= y.peso then return x.peso > y.peso end return x.linha < y.linha end)
  for i = 1, math.min(3, #soltas) do fixas[#fixas + 1] = soltas[i] end
  for _, p in ipairs(fixas) do p.v, p.sobe, p.sinal, p.peso = nil, nil, nil, nil end
  return fixas
end
M.codigo = codigo
return M
