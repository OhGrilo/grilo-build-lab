-- O texto da habilidade diz que ela CRIA o efeito no inimigo, ou só que o aproveita, gasta ou espera por ele?
-- "Breaking their Armour" cria. "Fully Breaking an enemy's Armour grants you..." e "Consume Freeze" não criam.
local EFEITO = { "Freez", "Froz", "Electrocut", "%f[%a]Pin", "Daz", "Blind", "Maim", "Hinder", "Wither", "Break", "Broken" }
local function citaEfeito(t) for _, p in ipairs(EFEITO) do if t:find(p) then return true end end return false end
local cache = {}
local function limpo(desc)
  local r = cache[desc]
  if r then return r end
  r = ""
  for frase in (desc:gsub("\n", " ") .. "."):gmatch("([^%.]*)%.") do
    -- quem gasta o efeito precisa que outra peça o crie
    if not (frase:find("[Cc]onsum") and citaEfeito(frase)) then
      frase = frase:gsub("[Ww]hen you (.*)$", function(s) return citaEfeito(s) and "" or nil end)
        :gsub("[Ff]ully Breaking an enemy's Armour", ""):gsub("(%a+) you (%a+)", function(a, b) if citaEfeito(b) then return "" end end)
        :gsub("by inflicting .*$", ""):gsub("by Freezing.*$", ""):gsub("Primed for .*$", ""):gsub("to Dazed", "")
        :gsub("as if they were %a+", ""):gsub("removing .*$", ""):gsub("no longer %a+", ""):gsub("susceptible to being %a+", ""):gsub("more Electrocute buildup", "")
      r = r .. frase .. ". "
    end
  end
  cache[desc] = r
  return r
end
return function(desc, padroes)
  if not padroes or not desc then return false end
  local t = limpo(desc)
  for _, p in ipairs(padroes) do if t:find(p) then return true end end
  return false
end
