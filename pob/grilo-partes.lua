-- PQP: quanto cada parte de uma habilidade soma contra UM chefe.
-- O Path of Building mede uma parte por vez (o golpe, ou a explosão, ou a onda). No jogo várias saem no mesmo uso,
-- e outras só saem quando existe a condição (alvo atordoado, carga, infusão). Aqui fica escrito o que soma e com que frequência.
-- Campos de cada linha: s = parte; p = habilidade ligada (2 = a segunda do grupo); n = acertos no chefe por uso (padrão 1);
--   taxa = no máximo tantas vezes por segundo; comb = usa o número por segundo do próprio PoB vezes este valor (pulsos, dano contínuo);
--   troca = entra no lugar da parte indicada, então só a diferença conta.
-- Campos da habilidade: max = usos por segundo no máximo; seq = sequência de golpes {parte, vezes}; fator = estágios que o PoB não conta.
local M = {}
-- Frequências contra chefe. São estimativas, iguais para todas as classes, e o app as mostra como estimativas.
local ATORDOA, GELO, APARA, ESTADO, INFUSAO, CARGA, DETONA, GRITO = 1 / 8, 1 / 10, 1 / 4, 1 / 4, 1 / 4, 1 / 4, 1 / 4, 1 / 8
M.FREQ = { ATORDOA = ATORDOA, GELO = GELO, APARA = APARA, ESTADO = ESTADO, INFUSAO = INFUSAO, CARGA = CARGA, DETONA = DETONA, GRITO = GRITO }
local PERFEITO = 0.8 -- de cada 10 solturas, 8 no tempo certo
local function so(s) return { { s = s } } end
M.T = {
  ["Ball Lightning"] = { { s = 1, comb = 1 }, { s = 2, taxa = INFUSAO } },
  ["Blade Plunge"] = { { s = 1 }, { s = 2 } },
  ["Blade Vortex"] = { { s = 2, comb = 1 } },
  ["Blade of Night"] = so(1),
  ["Blood Hunt"] = { { s = 1 }, { s = 2, taxa = ESTADO } },
  ["Bloodied Blade"] = { { s = 1 }, { s = 2, taxa = APARA } },
  ["Boneshatter"] = { { s = 1 }, { s = 2, taxa = ATORDOA } },
  ["Bonestorm"] = { { s = 1, comb = 1 }, { s = 2, comb = 1 } },
  ["Charged Slash"] = so(1),
  ["Cluster Grenade"] = { { s = 1 }, { s = 2, n = 3 } }, -- 18 miniaturas em anel; três caem perto do chefe
  ["Comet"] = { { s = 1 }, { s = 2, taxa = INFUSAO } },
  ["Conductive Runes"] = { max = 1, { s = 2, n = 2 } },
  ["Cross Slash"] = { { s = 1, n = 2 }, { s = 2, taxa = GELO } }, -- "Enemies can be Hit separately by both gouges"
  ["Crushing Earth"] = { fator = 1.06, { s = 1 } }, -- 4 estágios de 80%, cada um custa um tempo de conjuração
  ["Cyclone"] = so(1),
  ["Detonating Arrow"] = { { s = 1 }, { s = 2 } },
  ["Disengage"] = { { s = 1 }, { s = 2, taxa = APARA } },
  ["Earthquake"] = { { s = 1 }, { s = 2, taxa = 1 / 4 } }, -- o chão só estoura depois de 4 segundos
  ["Earthrend"] = { { s = 1 }, { s = 2 } },
  ["Earthshatter"] = { { s = 1 }, { s = 2, taxa = 3 * GRITO } }, -- três pilares por grito
  ["Elemental Sundering"] = { { s = 2, taxa = GELO }, { s = 3, taxa = ESTADO }, { s = 4, taxa = ESTADO } },
  ["Ember Fusillade"] = { { s = 2, comb = 1 } },
  ["Engage"] = { { s = 1 }, { s = 2, taxa = APARA } },
  ["Entangle"] = { max = 1, { s = 1 }, { s = 2 } },
  ["Essence Drain"] = { { s = 1 }, { s = 2, comb = 1 } },
  ["Ethereal Knives"] = { { s = 1, n = 3 } }, -- 12 facas em leque
  ["Explosive Shot"] = so(1), -- a flecha estoura no impacto: o mesmo dano não é contado duas vezes
  ["Explosive Spear"] = { { s = 1 }, { s = 2, taxa = 1.2 }, { s = 3, taxa = CARGA } },
  ["Exsanguinate"] = so(1),
  ["Eye of Winter"] = { { s = 1, n = 4 } }, -- estilhaços em espiral
  ["Falling Thunder"] = { { s = 1 }, { s = 2, taxa = CARGA } },
  ["Fangs of Frost"] = { { s = 1 }, { s = 2, taxa = APARA } },
  ["Fireball"] = so(1),
  ["Firebolt"] = so(1),
  ["Firestorm"] = { { s = 1, comb = 1 }, { s = 2, comb = 0.5 }, { s = 3, comb = 0.5 } },
  ["Flame Wall"] = { { s = 1, comb = 1 } },
  ["Flameblast"] = { { s = 1 } },
  ["Forge Hammer"] = { { s = 1 }, { s = 2, taxa = GRITO } },
  ["Freezing Shards"] = { { s = 1, n = 3 } },
  ["Frost Darts"] = { { s = 1, n = 3 }, { s = 3 } },
  ["Frost Wall"] = { { s = 1 }, { s = 2, taxa = INFUSAO } },
  ["Frostbolt"] = so(1), -- a explosão pede parede
  ["Frozen Locus"] = { { s = 2, taxa = 1 / 2 } },
  ["Furious Slam"] = { { s = 1 }, { s = 2, taxa = ESTADO, troca = 1 } },
  ["Galvanic Rounds"] = so(1),
  ["Gas Arrow"] = { { s = 1 }, { s = 3, taxa = DETONA } },
  ["Gas Grenade"] = { { s = 1 }, { s = 3, taxa = DETONA } },
  ["Gathering Storm"] = { { s = 2, n = PERFEITO }, { s = 3, n = PERFEITO } },
  ["Glacial Bolt"] = so(1),
  ["Glacial Cascade"] = { { s = 1 }, { s = 2 } },
  ["Glacial Lance"] = { { s = 1 }, { s = 2, taxa = CARGA } },
  ["Haemorrhage"] = { seq = { { 1, 2 }, { 2, 1 } } },
  ["Hexblast"] = { max = 0.6, { s = 1 } }, -- consome a maldição, que precisa ser posta de novo
  ["High Velocity Rounds"] = so(1),
  ["Ice Nova"] = { { s = 1 }, { s = 2, taxa = INFUSAO, troca = 1 } },
  ["Ice Shards"] = { { s = 2 } },
  ["Ice Shot"] = so(1), -- os estilhaços saem para trás do alvo
  ["Ice Strike"] = { seq = { { 1, 2 }, { 2, 1 } } },
  ["Incinerate"] = { { s = 1, comb = 0.5 }, { s = 2, comb = 0.5 } }, -- o combustível dura metade do tempo
  ["Lightning Arrow"] = so(1), -- os raios vão para os inimigos em volta
  ["Lightning Spear"] = so(1),
  ["Magnetic Salvo"] = { { s = 2, n = 3 } },
  ["Molten Blast"] = so(1),
  ["Oil Barrage"] = { { s = 1, comb = 1 } },
  ["Oil Grenade"] = so(1),
  ["Perfect Strike"] = { { s = 2, n = PERFEITO } },
  ["Perforate"] = { seq = { { 1, 2 }, { 2, 1, 3 } } }, -- a broca acerta a cada 0,15 s por 0,4 s
  ["Pestilent Volley"] = { { s = 1, n = 2 }, { s = 3, taxa = DETONA / 2 } },
  ["Plasma Blast"] = so(1), -- a explosão pede parede
  ["Poisonburst Arrow"] = { { s = 1 }, { s = 2, comb = 1 } },
  ["Primal Strikes"] = { seq = { { 1, 2 }, { 3, 1 } }, { s = 2, taxa = ESTADO } },
  ["Rapid Assault"] = { { s = 1, n = 5 }, { s = 2 }, { s = 3, taxa = DETONA } },
  ["Rolling Slam"] = { { s = 2 }, { s = 3 } },
  ["Sand Scour"] = so(1),
  ["Sandblast"] = { { s = 2, n = 60, taxa = 6.67 } }, -- o disco gira 10 s e acerta a cada 0,15 s
  ["Shadow Assault"] = { { s = 1 }, { p = 2, n = 1 / 3 } }, -- a sombra corre no terceiro golpe
  ["Shadow Extraction"] = { { s = 1, n = 2 }, { p = 2, taxa = ESTADO } }, -- "Hitting targets around you twice"
  ["Shockchain Arrow"] = { { s = 1 }, { s = 2, n = 0.7 } },
  ["Siege Cascade"] = { { s = 1 }, { s = 2 } },
  ["Siphoning Strike"] = { { s = 1 }, { s = 2, taxa = ESTADO } },
  ["Snap"] = { { s = 1, taxa = GELO }, { s = 2, taxa = ESTADO }, { s = 3, taxa = ESTADO } },
  ["Snipe"] = { { s = 1 }, { s = 2, n = PERFEITO }, { s = 3, taxa = GELO, troca = 2 } },
  ["Solar Orb"] = { { s = 1, comb = 1 }, { s = 2, comb = 1 } },
  ["Soulrend"] = { { s = 1 }, { s = 2, comb = 1 } },
  ["Spark"] = { { s = 1, n = 3 } }, -- 9 faíscas soltas; três acham o chefe
  ["Spear Throw"] = { { s = 1 }, { s = 2, taxa = CARGA } },
  ["Spear of Solaris"] = { { s = 1 }, { s = 2, n = 20 } }, -- 20 pulsos por uso
  ["Spearfield"] = { max = 1, { s = 2, n = 2 } },
  ["Stampede"] = { max = 0.7, { s = 1 }, { s = 2 } }, -- a corrida leva tempo
  ["Storm Lance"] = { { s = 1 }, { s = 3, comb = 3 } }, -- três lanças cravadas
  ["Stormblast Bolts"] = { { s = 1, n = 2 }, { s = 2, taxa = 2 * DETONA } },
  ["Stormcaller Arrow"] = { { s = 1 }, { s = 2 } },
  ["Sunder"] = so(1), -- a onda extra atinge os outros inimigos
  ["Supercharged Slam"] = { { s = 1 } },
  ["Sword Slash"] = so(1),
  ["Tempest Bell"] = { { s = 2 }, { s = 3, n = 4 } }, -- os golpes que juntam o Combo do proximo sino tambem batem no sino
  ["Tempest Flurry"] = { seq = { { 1, 2 }, { 2, 1, 3 }, { 3, 1 } } },
  ["Tornado Shot"] = { { s = 1 }, { s = 2, comb = 1 } },
  ["Toxic Growth"] = { { s = 1, n = 2 }, { s = 2, n = 2 } },
  ["Vaulting Impact"] = so(1),
  ["Vine Arrow"] = { { s = 1 }, { s = 2, comb = 1 } },
  ["Viper's Bite"] = { { s = 1 }, { s = 2, taxa = ESTADO } },
  ["Volcano"] = { { s = 1, taxa = 1 / 2 }, { s = 2, comb = 1 } },
  ["Whirling Slash"] = { { s = 1 }, { s = 2, n = 0.7 } }, -- sair da tempestade a cada poucos golpes
  ["Whirlwind Lance"] = { { s = 1 }, { s = 2, n = 0.5 } },
  ["Wing Blast"] = { { s = 1 }, { s = 2, taxa = ATORDOA } },
  ["Worldcutter"] = { fator = 4 / 3.37, { s = 1 } }, -- 3 estágios: 4 vezes o dano em 3 tempos de ataque, mais 37% de um para soltar
}
return M
