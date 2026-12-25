-- Ligações da árvore que o Path of Building desta cópia ainda traz e o jogo já corrigiu. Não mexe nos arquivos dele: corta a
-- ligação na memória, logo depois de abrir a build. Cada linha diz de onde veio a prova. testes/testar-arvore.js compara todas as
-- ligações do Path of Building com as do PoE2DB e acusa se aparecer outra, ou se alguma daqui deixar de ser necessária.
local CORTA = {
  { 37084, 58815 }, -- roda do Greatsword: "Fixed a bug where Passives could skip being allocated on the Greatsword Notable Passive wheel" (histórico do Greatsword no PoE2DB, 1.0.0C)
}
local function tira(lista, serve) for i = #(lista or {}), 1, -1 do if serve(lista[i]) then table.remove(lista, i) end end end
local M = { CORTA = CORTA }
-- "on targets that are not Poisoned" (Low Tolerance, First Sting): o Path of Building lê "com até 1 veneno" e só desliga se alguém digitar
-- a quantidade. O texto do jogo pede alvo sem veneno, e um chefe que apanha de veneno está sempre envenenado. Troca a condição na memória.
local function arruma(lista)
  for _, m in ipairs(type(lista) == "table" and lista or {}) do for _, t in ipairs(type(m) == "table" and m or {}) do
    if type(t) == "table" and t.type == "MultiplierThreshold" and t.actor == "enemy" and t.var == "PoisonStacks" and t.upper and t.threshold == 1 then
      t.type, t.var, t.neg, t.threshold, t.upper = "ActorCondition", "Poisoned", true, nil, nil
    end
  end end
end
-- Pontos que só abrem depois de outros (Path of the Renegade pede três): o Path of Building confere ao pegar, mas não ao tirar. Tirar um ponto do
-- caminho até quem destrava deixava o trancado na árvore. Aqui, toda vez que ele refaz as dependências: o trancado sai, e quem o sustenta,
-- mesmo de longe, passa a contar com ele. Assim a conta de "quanto perco se tirar" também fica certa.
local function aberto(spec, n)
  for _, id in ipairs(n.unlockConstraint and n.unlockConstraint.nodes or {}) do local u = spec.nodes[id] if not (u and u.alloc) then return false end end
  return true
end
M.aberto = aberto
-- A árvore como o jogo deixa montar: cresce do começo da classe, e o trancado só entra depois de quem o abre. "sem" é o ponto que sairia.
local function cresce(spec, sem)
  local tem, fila, espera = {}, {}, {}
  for _, n in pairs(spec.allocNodes) do if n.type == "ClassStart" then tem[n] = true fila[#fila + 1] = n end end
  local i = 1
  while fila[i] do
    for _, o in ipairs(fila[i].linked) do if o.alloc and o ~= sem and not tem[o] and not o.ascendancyName then
      if o.unlockConstraint then espera[o] = true else tem[o] = true fila[#fila + 1] = o end
    end end
    i = i + 1
    if not fila[i] then for o in pairs(espera) do
      local pode = true
      for _, id in ipairs(o.unlockConstraint.nodes) do local u = spec.nodes[id] if not (tem[u] or u and u.ascendancyName and u.alloc) then pode = false end end
      if pode then espera[o] = nil tem[o] = true fila[#fila + 1] = o end
    end end
  end
  return tem
end
function M.travas(spec)
  if spec.griloTravas then return end
  spec.griloTravas = true
  local original = spec.BuildAllDependsAndPaths
  spec.BuildAllDependsAndPaths = function(self, ...)
    original(self, ...)
    while true do
      local caem = {}
      for _, n in pairs(self.allocNodes) do if not aberto(self, n) then caem[#caem + 1] = n end end
      if #caem == 0 then break end
      for _, n in ipairs(caem) do n.alloc = false self.allocNodes[n.id] = nil end
      original(self, ...)
    end
    local presos = {}
    for _, n in pairs(self.allocNodes) do if n.unlockConstraint then presos[#presos + 1] = n end end
    table.sort(presos, function(a, b) return a.id < b.id end)
    local comum = false for _, p in ipairs(presos) do for _, id in ipairs(p.unlockConstraint.nodes) do if self.nodes[id] and not self.nodes[id].ascendancyName then comum = true end end end
    local todos = comum and cresce(self) -- pontos fora daqui entraram por outra regra (começo de outra classe, joia): deles cuida só o Path of Building
    for _, n in pairs(self.allocNodes) do
      local lista, tem = {}, {}
      local function poe(d) if d.alloc and not tem[d] then tem[d] = true lista[#lista + 1] = d end end
      for _, d in ipairs(n.depends or {}) do poe(d) end
      local mudou = #lista > 0 and #presos > 0
      while mudou do
        mudou = false
        for _, p in ipairs(presos) do if not tem[p] then
          for _, id in ipairs(p.unlockConstraint.nodes) do if tem[self.nodes[id]] then poe(p) for _, d in ipairs(p.depends or {}) do poe(d) end mudou = true break end end
        end end
      end
      if comum and todos[n] and n.type ~= "ClassStart" then
        local ficam, caem = cresce(self, n), {}
        for d in pairs(todos) do if not ficam[d] and not tem[d] then caem[#caem + 1] = d end end
        table.sort(caem, function(a, b) return a.id < b.id end)
        for _, d in ipairs(caem) do poe(d) end
      end
      n.depends = lista
    end
  end
end
function M.aplicar(spec)
  if spec.BuildAllDependsAndPaths then M.travas(spec) end
  for _, x in pairs(modLib.parseModCache) do if type(x) == "table" then arruma(x[1]) end end
  for _, ns in ipairs({ spec.tree.nodes, spec.nodes }) do for _, n in pairs(ns) do arruma(n.modList) end end
  for _, p in ipairs(CORTA) do for k = 1, 2 do
    local a, b = p[k], p[3 - k]
    local t, n = spec.tree.nodes[a], spec.nodes[a]
    if t then tira(t.linkedId, function(x) return x == b end) end
    if n then tira(n.linked, function(x) return x.id == b end) end
  end end
end
return M
