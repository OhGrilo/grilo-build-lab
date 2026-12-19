// Guia piloto: Shadow / Infiltrator — Besta elétrica.
// Escrito para o patch 1.0.0C com dados do PoE2DB (árvore e gemas). Rotas e custos são calculados pelo app.
// Cada interação tem um status: 'texto' = confirmada pelo texto oficial das gemas/nós; 'testar' = depende de teste no jogo.
(window.GUIAS = window.GUIAS || []).push({
  id: 'shadow-infiltrator-besta',
  classe: 'Shadow',
  ascensao: 'Infiltrator',
  ascensaoId: 'Shadow2',
  nome: 'Besta elétrica',
  status: 'piloto',
  patch: '1.0.0C',
  revisadoEm: '2026-12-17',
  resumo: 'Você marca os inimigos com choque usando Galvanic Rounds, espalha virotes do Stormblast Bolts no chão e explode tudo de uma vez com Explosive Shot. A ascensão Infiltrator aumenta o dano dessa detonação (Leave No Trace) e dá usos extras às habilidades com recarga (Expert Planning).',
  arma: 'Besta (Crossbow). Todas as habilidades principais exigem besta.',
  armaTipos: ['Crossbows', 'Any Martial Weapon'],
  necessidades: { choque: true, espiritoTotal: 60 },

  fases: [
    {
      id: 'f1', nome: 'Começo da campanha', niveis: [1, 13],
      objetivo: 'Matar com segurança usando gelo: congelar e estilhaçar.',
      habilidades: [
        { gema: 'Permafrost Bolts', papel: 'Congelar', suportes: ['Rapid Attacks I'],
          como: 'Atire até o inimigo congelar. Os virotes de gelo são muito fortes para congelar.' },
        { gema: 'Fragmentation Rounds', papel: 'Dano principal', suportes: ['Pierce I', 'Double Barrel I'],
          como: 'Atire em inimigos congelados: o tiro consome o congelamento e explode em estilhaços.' },
        { gema: 'Flash Grenade', papel: 'Defesa', a_partir: 6, suportes: [],
          como: 'Jogue em grupos perigosos: cega e atordoa. Recarga de 5 s.' },
        { gema: 'Wind Dancer', papel: 'Defesa passiva', a_partir: 10, suportes: [],
          como: 'Ligue quando ganhar os primeiros 30 de Espírito: mate The King in the Mists em Freythorn (Ato 1). Dá evasão em acúmulos e empurra inimigos quando você é atingido.' }
      ],
      combo: ['Permafrost Bolts até congelar', 'Fragmentation Rounds no alvo congelado', 'Flash Grenade quando cercado'],
      passivas: [
        { nome: 'Nimble Hands', motivo: 'Velocidade de habilidade e atributos logo no início.' },
        { nome: 'Infused Flesh', motivo: 'Vida e recuperação de vida: sobrevivência na campanha.' }
      ],
      itens: [
        { slot: 'Arma', o_que: 'Qualquer besta com mais dano físico do que a atual. Troque sempre que achar uma melhor.' },
        { slot: 'Armaduras', o_que: 'Vida e resistências. Não se preocupe com perfeição.' },
        { slot: 'Botas', o_que: 'Velocidade de movimento, se aparecer.' }
      ],
      dicas: ['Os nós "Attribute" do caminho: escolha Destreza, a não ser que o app mostre falta de Força.', 'Guarde as moedas: elas valem mais depois.']
    },
    {
      id: 'f2', nome: 'Entrando no raio', niveis: [14, 21],
      objetivo: 'Trocar o gelo pelo raio e ativar o Herald of Thunder.',
      habilidades: [
        { gema: 'Galvanic Rounds', papel: 'Limpar grupos + choque', suportes: ['Multishot I', 'Rapid Attacks I'],
          como: 'Rajada rápida: os raios saltam para 2 inimigos e chocam com muita facilidade.' },
        { gema: 'Herald of Thunder', papel: 'Dano extra em grupos', a_partir: 10, suportes: [],
          como: 'Ligue quando tiver Galvanic. Ao matar um inimigo chocado, seus próximos ataques soltam raios em volta.' },
        { gema: 'Permafrost Bolts', papel: 'Reserva', suportes: [],
          como: 'Use só se um chefe resistir muito ao raio.' },
        { gema: 'Flash Grenade', papel: 'Defesa', suportes: [], como: 'Cegar e atordoar grupos perigosos.' }
      ],
      combo: ['Galvanic Rounds no grupo (choque)', 'Os abates ativam o Herald of Thunder', 'Recarregue usando a habilidade de novo'],
      passivas: [
        { nome: 'Honed Instincts', motivo: 'Velocidade de ataque, de projétil e Destreza.' },
        { nome: 'General Electric', motivo: 'Mais chance de choque e ataques de raio mais rápidos.' }
      ],
      itens: [
        { slot: 'Arma', o_que: 'Besta com dano físico alto. Dano de raio adicionado também ajuda.' },
        { slot: 'Geral', o_que: 'Feche resistências a fogo, frio e raio. Pegue vida em tudo.' }
      ],
      dicas: ['Espírito: nesta altura as missões dão só 30 (The King in the Mists, Ato 1). Troque a Wind Dancer pelo Herald of Thunder. A Wind Dancer volta no Ato 3, quando a Ignagduk dá mais 30, ou antes, se achar um amuleto com Espírito.']
    },
    {
      id: 'f3', nome: 'Detonação', niveis: [22, 40],
      objetivo: 'Montar a primeira detonação: granada elétrica + Explosive Shot.',
      ascensao: [
        { nome: 'Detonator Area', motivo: 'Caminho obrigatório até Leave No Trace.' },
        { nome: 'Leave No Trace', motivo: 'Tudo o que for detonado por um Detonador causa 20% mais dano.' }
      ],
      habilidades: [
        { gema: 'Galvanic Rounds', papel: 'Limpar grupos + choque', suportes: ['Multishot II', 'Rapid Attacks I', 'Ammo Conservation I'], como: 'Continua sendo o ataque de mapa: rápido e espalha choque.' },
        { gema: 'Explosive Shot', papel: 'Detonador', suportes: ['Fire Attunement', 'Double Barrel I'],
          como: 'Virote de fogo que explode no impacto e também explode as granadas na área.' },
        { gema: 'Voltaic Grenade', papel: 'Eletrocutar', suportes: ['Short Fuse I'],
          como: 'Granada que pula e, ao explodir, faz todo dano de raio acumular eletrocução. Pavio de 2,5 s, 3 usos.' },
        { gema: 'Herald of Thunder', papel: 'Dano extra em grupos', suportes: [], como: 'Deixe ligada: abates de inimigos chocados fazem seus próximos ataques soltarem raios em volta.' },
        { gema: 'Wind Dancer', papel: 'Defesa passiva', suportes: [], como: 'Deixe ligada: mais evasão e empurrão ao ser atingido.' }
      ],
      combo: ['Voltaic Grenade no alvo forte', 'Galvanic Rounds para chocar', 'Explosive Shot em cima da granada: ela explode na hora'],
      passivas: [
        { nome: 'Echoing Thunder', motivo: '30% mais dano elemental depois de chocar, o que acontece o tempo todo.' },
        { nome: 'Breath of Lightning', motivo: 'Penetra 15% da resistência a raio dos inimigos.' }
      ],
      itens: [
        { slot: 'Arma', o_que: 'Besta com dano físico e velocidade de recarga.' },
        { slot: 'Joias e amuleto', o_que: 'Força, se o app mostrar falta para as gemas.' }
      ],
      dicas: ['Faça a primeira Provação de Ascensão assim que puder: Leave No Trace muda o dano da build.']
    },
    {
      id: 'f4', nome: 'Build completa', niveis: [41, 64],
      objetivo: 'Entrar com Stormblast Bolts: o dano de chefe da build.',
      ascensao: [
        { nome: 'Cooldown Recovery Rate', motivo: 'Caminho até Expert Planning.' },
        { nome: 'Expert Planning', motivo: '+1 uso nas habilidades com recarga (granadas) e 30% recarga mais rápida.' }
      ],
      habilidades: [
        { gema: 'Stormblast Bolts', papel: 'Dano em chefes', suportes: ['Elemental Armament II', 'Lightning Attunement', 'Double Barrel II'],
          como: 'Mira para o alto: 3 virotes caem em volta do alvo e ficam no chão por 10 s (até 30). Explodem quando um Detonador os atinge ou quando um raio salta até eles.' },
        { gema: 'Explosive Shot', papel: 'Detonador', suportes: ['Fire Attunement', 'Double Barrel I', 'Execute II'], como: 'Detona os virotes e as granadas de uma vez.' },
        { gema: 'Galvanic Rounds', papel: 'Limpar grupos + choque', suportes: ['Multishot II', 'Lightning Exposure', 'Ammo Conservation II', 'Rapid Attacks II'], como: 'Mapas e choque inicial nos chefes.' },
        { gema: 'Voltaic Grenade', papel: 'Eletrocutar', suportes: ['Short Fuse II', 'Prolonged Electrocution', 'Grounding Rod'], como: 'Agora com 4 usos (Expert Planning).' },
        { gema: 'Emergency Reload', papel: 'Abrir a luta', suportes: ['Cooldown Recovery II'],
          como: 'Recarrega todos os pentes na hora e deixa os virotes com 22–31% mais dano por alguns segundos. Recarga de 45 s.' },
        { gema: 'Herald of Thunder', papel: 'Dano extra em grupos', suportes: [], como: 'Deixe ligada: abates de inimigos chocados fazem seus próximos ataques soltarem raios em volta.' },
        { gema: 'Wind Dancer', papel: 'Defesa passiva', suportes: [], como: 'Deixe ligada: mais evasão e empurrão ao ser atingido.' },
        { gema: 'Flash Grenade', papel: 'Defesa', suportes: [], como: 'Cegar e atordoar grupos.' }
      ],
      combo: [
        'Emergency Reload (fortalece os virotes)',
        'Galvanic Rounds até o chefe ficar chocado e depois PARE: os raios do Galvanic explodem os virotes do Stormblast antes da hora',
        'Voltaic Grenade aos pés do chefe',
        'Stormblast Bolts: gaste o pente inteiro em volta do chefe',
        'Explosive Shot no meio dos virotes: tudo explode junto, com os 20% do Leave No Trace',
        'Repita a partir do Stormblast; o Galvanic só volta quando o choque acabar'
      ],
      comboMapas: ['Galvanic Rounds nos grupos', 'Em grupos fortes: Stormblast Bolts e um Galvanic por cima (o raio detona os virotes na hora)'],
      passivas: [
        { nome: 'Specialised Shots', motivo: '20% mais dano com besta e virotes mais rápidos.' },
        { nome: 'Rapid Reload', motivo: '40% recarga mais rápida: menos tempo parado.' },
        { nome: 'Reusable Ammunition', motivo: '30% de chance de não gastar munição após recarregar.' },
        { nome: 'Full Salvo', motivo: '+25% de dano por tipo de munição usada em 10 s. Galvanic, Stormblast e Explosive dão +75%.' }
      ],
      itens: [
        { slot: 'Arma', o_que: 'A peça mais importante: dano físico alto, velocidade de ataque e de recarga.' },
        { slot: 'Amuleto', o_que: '+níveis de habilidades de projétil, se puder.' },
        { slot: 'Geral', o_que: 'Resistências fechadas (75%), vida, e Força/Destreza para as gemas.' }
      ],
      dicas: ['Full Salvo recompensa trocar de munição: não fique só no Galvanic durante os chefes.']
    },
    {
      id: 'f5', nome: 'Mapas', niveis: [65, 79],
      objetivo: 'Ficar resistente para os mapas e aumentar o dano contra eletrocutados.',
      ascensao: [
        { nome: 'Runic Ward', motivo: 'Caminho até Cadigan\'s Forge.' },
        { nome: "Target: Cadigan's Forge", motivo: 'Ganha Runic Ward pela Armadura e Evasão do peitoral: uma camada extra de defesa.' }
      ],
      habilidades: [
        { gema: 'Stormblast Bolts', papel: 'Dano em chefes', suportes: ['Elemental Armament II', 'Lightning Attunement', 'Double Barrel III', 'Rapid Attacks II'], como: 'Gaste o pente em volta do chefe: cada uso solta 3 virotes que ficam 10 s no chão (até 30). Depois detone tudo com Explosive Shot.' },
        { gema: 'Explosive Shot', papel: 'Detonador', suportes: ['Fire Attunement', 'Nimble Reload', 'Execute II'], como: 'Atire no meio dos virotes do Stormblast e da granada: tudo explode junto, com 20% mais dano (Leave No Trace).' },
        { gema: 'Galvanic Rounds', papel: 'Limpar grupos + choque', suportes: ['Multishot II', 'Lightning Exposure', 'Ammo Conservation II', 'Pierce III'], como: 'Ataque de mapa. Nos chefes, só para aplicar o choque, antes de soltar o Stormblast.' },
        { gema: 'Voltaic Grenade', papel: 'Eletrocutar', suportes: ['Short Fuse II', 'Prolonged Electrocution', 'Grounding Rod'], como: 'Grounding Rod: os raios do Galvanic em alvos eletrocutados disparam explosões extras.' },
        { gema: 'Emergency Reload', papel: 'Abrir a luta', suportes: ['Cooldown Recovery II', 'Efficiency II'], como: 'Use no começo de cada luta de chefe: recarrega tudo e fortalece os virotes por alguns segundos.' },
        { gema: 'Herald of Thunder', papel: 'Dano extra em grupos', suportes: [], como: 'Deixe ligada: abates de inimigos chocados fazem seus próximos ataques soltarem raios em volta.' },
        { gema: 'Wind Dancer', papel: 'Defesa passiva', suportes: [], como: 'Deixe ligada: mais evasão e empurrão ao ser atingido.' },
        { gema: 'Flash Grenade', papel: 'Defesa', suportes: [], como: 'Cegar e atordoar grupos.' }
      ],
      combo: ['Emergency Reload', 'Galvanic Rounds até o chefe ficar chocado e depois PARE', 'Voltaic Grenade aos pés do chefe: eletrocutados recebem 20% mais dano (Electrocution)', 'Stormblast Bolts: o pente inteiro em volta do chefe', 'Explosive Shot no meio dos virotes e da granada', 'Repita a partir da Voltaic Grenade'],
      comboMapas: ['Galvanic Rounds nos grupos', 'Grupos fortes: Stormblast Bolts e um Galvanic por cima (o raio detona na hora)'],
      passivas: [
        { nome: 'Efficient Loading', motivo: '30% de chance de recarga instantânea.' },
        { nome: 'Electrocution', motivo: 'Inimigos eletrocutados recebem 20% mais dano.' },
        { nome: 'Electrocuting Exposure', motivo: 'Ganha 25% do dano físico como raio extra contra eletrocutados.' },
        { nome: 'Enhanced Reflexes', motivo: 'Evasão e Deflexão: defesa.' }
      ],
      itens: [
        { slot: 'Peitoral', o_que: 'Muita evasão (o Cadigan\'s Forge converte isso em Runic Ward) e vida.' },
        { slot: 'Geral', o_que: 'Resistência a caos começa a importar. Mantenha as elementais em 75%.' }
      ],
      dicas: ['Antes de investir em dano, confira a aba Conflitos: atributos faltando desligam gemas.']
    },
    {
      id: 'f6', nome: 'Endgame', niveis: [80, 100],
      objetivo: 'Fechar a defesa e completar o equipamento final.',
      ascensao: [
        { nome: 'Blind Effect', motivo: 'Caminho até Stolen Sight.' },
        { nome: 'Stolen Sight', motivo: 'Inimigos cegos (Flash Grenade) têm 30% menos chance de crítico em você.' }
      ],
      habilidades: 'mesmas',
      combo: ['Flash Grenade no chefe: cego, ele tem 30% menos chance de crítico (Stolen Sight)', 'Emergency Reload', 'Galvanic Rounds até chocar e depois PARE', 'Voltaic Grenade aos pés do chefe', 'Stormblast Bolts: o pente inteiro em volta do chefe', 'Explosive Shot no meio dos virotes e da granada', 'Repita a partir da Voltaic Grenade; Flash Grenade de novo quando a cegueira acabar'],
      comboMapas: ['Galvanic Rounds nos grupos', 'Grupos fortes: Stormblast Bolts e um Galvanic por cima'],
      passivas: [
        { nome: 'The Wild Cat', motivo: 'Deflexão pela Evasão e evasão em movimento.' },
        { nome: 'Chakra of Life', motivo: '3% de vida máxima e recuperação.' },
        { nome: 'Grenadier', motivo: '+1 uso das granadas (Voltaic e Flash).' }
      ],
      opcionais: [
        { nome: 'Lightning Quick', motivo: 'Dano e velocidade de raio, se sobrarem pontos.' },
        { nome: 'Thunderstruck', motivo: 'Mais eletrocução contra chocados.' }
      ],
      itens: 'conjunto',
      dicas: ['As gemas só chegam ao nível 20 com o personagem no nível 90: o dano continua subindo até lá.']
    }
  ],

  // Conjunto de referência (cotação histórica de 17/12/2026: NÃO são ofertas disponíveis).
  conjunto: [
    { slot: 'Arma', nome: 'Vortex Core', preco: 6, nivel: 79, essencial: true, desc: '502,2 DPS físico · 1,80 APS · +4 níveis de projétil · recarga 0,65 s', vida: 0, for: 0, fogo: 0, frio: 0, raio: 0, caos: 0 },
    { slot: 'Amuleto', nome: 'Vengeance Locket', preco: 1, nivel: 64, essencial: true, desc: '+2 níveis de projétil · 122 vida · 18% todas elementais · 10 FOR', vida: 122, for: 10, fogo: 18, frio: 18, raio: 18, caos: 0 },
    { slot: 'Peitoral', nome: 'Dread Shroud', preco: 1, nivel: 73, essencial: true, desc: '1.538 evasão · 203 vida · 53 frio · 44 raio · imune a sangramento', vida: 203, for: 0, fogo: 0, frio: 53, raio: 44, caos: 0 },
    { slot: 'Luvas', nome: 'Gloom Nails', preco: 1, nivel: 80, desc: '128 vida · 12% vel. ataque · 28 FOR · 39 frio · dano físico e de raio adicionado', vida: 128, for: 28, fogo: 0, frio: 39, raio: 0, caos: 0 },
    { slot: 'Botas', nome: 'Loath Urge', preco: 1, nivel: 80, desc: '35% movimento · 96 vida · 45 fogo · 31 raio', vida: 96, for: 0, fogo: 45, frio: 0, raio: 31, caos: 0 },
    { slot: 'Capacete', nome: 'Brimstone Visage', preco: 1, nivel: 64, desc: '163 vida · 33 fogo · 30 raio · 27 caos', vida: 163, for: 0, fogo: 33, frio: 0, raio: 30, caos: 27 },
    { slot: 'Anel I', nome: 'Woe Knuckle', preco: 1, nivel: 65, desc: 'dano físico adicionado · 85 vida · 42 fogo · 21 raio · 19 caos', vida: 85, for: 0, fogo: 42, frio: 0, raio: 21, caos: 19 },
    { slot: 'Anel II', nome: 'Morbid Twirl', preco: 2, nivel: 52, desc: 'dano físico adicionado · 138 vida · 23 fogo · 28 frio · 19 caos', vida: 138, for: 0, fogo: 23, frio: 28, raio: 0, caos: 19 },
    { slot: 'Cinto', nome: 'Spirit Trap', preco: 3, nivel: 54, desc: '155 vida · 19 raio · 31 frio · 23 caos · 1 espaço de talismã', vida: 155, for: 0, fogo: 0, frio: 31, raio: 19, caos: 23 },
    { slot: 'Gemas e espaços', nome: 'Gemas de suporte e espaços', preco: 12, nivel: 41, provisao: true, desc: 'Provisão: suportes da fase 4 em diante e espaços extras.' },
    { slot: 'Joias e ajustes', nome: 'Joias e ajustes finais', preco: 11, nivel: 65, provisao: true, desc: 'Provisão: joias para os encaixes da árvore e correções de resistência.' }
  ],

  // Interações que o app mostra em "Conflitos e interações".
  // Conjuntos de armas no endgame. O app compara as variações e mostra a melhor para o foco escolhido.
  // valor = peso de cada notável (0 a 3) nos mapas e nos chefes, escolhido pelo autor do guia a partir do texto do nó.
  conjuntosArmas: {
    penalidadeTroca: 1,
    valor: {
      'Storm Surge': { mapas: 2, chefes: 2.5 },
      'Storm Swell': { mapas: 1.5, chefes: 2 },
      'Exposed to the Storm': { mapas: 1.5, chefes: 2.5 },
      'Honed Blade': { mapas: 0.5, chefes: 3 },
      'Giantslayer': { mapas: 0.5, chefes: 3 },
      'Locked On': { mapas: 0.5, chefes: 2 },
      'Electrotherapy': { mapas: 0.5, chefes: 2.5 },
      'Coursing Energy': { mapas: 0.5, chefes: 1.5 },
      'Repeating Explosives': { mapas: 1, chefes: 1.5 },
      'Spreading Shocks': { mapas: 3, chefes: 0.5 },
      'Branching Bolts': { mapas: 3, chefes: 0.5 },
      'Clean Shot': { mapas: 2, chefes: 1 },
      'Ricochet': { mapas: 2, chefes: 0.5 },
      'Shrapnel': { mapas: 2, chefes: 0.5 },
      'Volatile Grenades': { mapas: 1, chefes: 1 },
      'Precision Salvo': { mapas: 1, chefes: 1 }
    },
    // Parte do dano de cada habilidade em cada situação (estimativa do guia, soma 1).
    uso: {
      mapas: { 'Galvanic Rounds': 0.6, 'Stormblast Bolts': 0.15, 'Explosive Shot': 0.15, 'Voltaic Grenade': 0.1 },
      chefes: { 'Stormblast Bolts': 0.45, 'Explosive Shot': 0.3, 'Voltaic Grenade': 0.15, 'Galvanic Rounds': 0.1 }
    },
    // Habilidades de dano: nunca podem ficar só num conjunto de utilidade.
    principais: ['Galvanic Rounds', 'Stormblast Bolts', 'Explosive Shot'],
    // Só vale comprar a segunda besta se o ganho passar disto (%).
    ganhoMinimoSegundaArma: 10,
    penalidadeTroca: 0.3,
    variantes: [
      { id: 'um', padrao: true, nome: 'Uma besta, passivas mistas',
        resumo: 'Os pontos de conjunto vão para notáveis que servem um pouco em tudo. Nunca troca de arma.',
        conjuntos: [
          { nome: 'I', arma: 'sua besta', armaTipos: ['Crossbows', 'Any Martial Weapon'], habilidades: 'todas',
            alvos: [{ nome: 'Storm Surge' }, { nome: 'Spreading Shocks' }, { nome: 'Honed Blade' }, { nome: 'Branching Bolts' }, { nome: 'Electrotherapy' }, { nome: 'Storm Swell' }, { nome: 'Exposed to the Storm' }, { nome: 'Clean Shot' }, { nome: 'Giantslayer' }, { nome: 'Ricochet' }] }
        ] },
      { id: 'um-chefe', nome: 'Uma besta, passivas de chefe',
        resumo: 'Todos os pontos de conjunto vão para dano contra chefes. Os mapas ficam um pouco mais lentos.',
        conjuntos: [
          { nome: 'I', arma: 'sua besta', armaTipos: ['Crossbows', 'Any Martial Weapon'], habilidades: 'todas',
            alvos: [{ nome: 'Storm Surge' }, { nome: 'Honed Blade' }, { nome: 'Electrotherapy' }, { nome: 'Exposed to the Storm' }, { nome: 'Giantslayer' }, { nome: 'Storm Swell' }, { nome: 'Locked On' }, { nome: 'Coursing Energy' }, { nome: 'Repeating Explosives' }] }
        ] },
      { id: 'um-mapa', nome: 'Uma besta, passivas de mapa',
        resumo: 'Todos os pontos de conjunto vão para limpar grupos. Os chefes demoram mais.',
        conjuntos: [
          { nome: 'I', arma: 'sua besta', armaTipos: ['Crossbows', 'Any Martial Weapon'], habilidades: 'todas',
            alvos: [{ nome: 'Spreading Shocks' }, { nome: 'Branching Bolts' }, { nome: 'Storm Surge' }, { nome: 'Clean Shot' }, { nome: 'Ricochet' }, { nome: 'Shrapnel' }, { nome: 'Volatile Grenades' }, { nome: 'Precision Salvo' }] }
        ] },
      { id: 'auto', nome: 'Duas bestas, troca automática por habilidade',
        resumo: 'Galvanic Rounds fica presa ao conjunto I, com passivas de espalhar choque e encadear. Stormblast, Explosive Shot, Voltaic, Flash e Emergency Reload ficam presas ao II, com passivas de dano contra chefes. Você só aperta a habilidade e o jogo troca de arma sozinho.',
        custoExtra: { div: 6, texto: 'uma segunda besta do mesmo nível (≈ 6 Div pela cotação de referência)' },
        conjuntos: [
          { nome: 'I', arma: 'besta 1', armaTipos: ['Crossbows', 'Any Martial Weapon'], habilidades: ['Galvanic Rounds'],
            alvos: [{ nome: 'Spreading Shocks' }, { nome: 'Branching Bolts' }, { nome: 'Storm Surge' }, { nome: 'Clean Shot' }, { nome: 'Ricochet' }, { nome: 'Shrapnel' }, { nome: 'Volatile Grenades' }, { nome: 'Precision Salvo' }] },
          { nome: 'II', arma: 'besta 2', armaTipos: ['Crossbows', 'Any Martial Weapon'], habilidades: ['Stormblast Bolts', 'Explosive Shot', 'Voltaic Grenade', 'Flash Grenade', 'Emergency Reload'],
            alvos: [{ nome: 'Storm Surge' }, { nome: 'Honed Blade' }, { nome: 'Electrotherapy' }, { nome: 'Exposed to the Storm' }, { nome: 'Giantslayer' }, { nome: 'Storm Swell' }, { nome: 'Locked On' }, { nome: 'Coursing Energy' }, { nome: 'Repeating Explosives' }] }
        ],
        cuidados: ['A segunda besta precisa ter dano parecido com a principal: Stormblast e Explosive Shot vão sair dela.', 'Herald of Thunder e Wind Dancer ficam ligados nos dois conjuntos.'] },
      { id: 'manual', nome: 'Duas bestas, troca na mão ao entrar no chefe', trocaManual: true,
        resumo: 'Nenhuma habilidade fica presa. O conjunto I tem passivas de mapa e o II passivas de chefe; você aperta a tecla de troca ao entrar na arena e todas as habilidades passam a usar o II.',
        custoExtra: { div: 6, texto: 'uma segunda besta do mesmo nível (≈ 6 Div pela cotação de referência)' },
        conjuntos: [
          { nome: 'I', arma: 'besta 1', armaTipos: ['Crossbows', 'Any Martial Weapon'], usos: ['mapas'], habilidades: 'todas',
            alvos: [{ nome: 'Spreading Shocks' }, { nome: 'Branching Bolts' }, { nome: 'Storm Surge' }, { nome: 'Clean Shot' }, { nome: 'Ricochet' }, { nome: 'Shrapnel' }, { nome: 'Volatile Grenades' }, { nome: 'Precision Salvo' }] },
          { nome: 'II', arma: 'besta 2', armaTipos: ['Crossbows', 'Any Martial Weapon'], usos: ['chefes'], habilidades: 'todas',
            alvos: [{ nome: 'Storm Surge' }, { nome: 'Honed Blade' }, { nome: 'Electrotherapy' }, { nome: 'Exposed to the Storm' }, { nome: 'Giantslayer' }, { nome: 'Storm Swell' }, { nome: 'Locked On' }, { nome: 'Coursing Energy' }, { nome: 'Repeating Explosives' }] }
        ],
        cuidados: ['Você precisa lembrar de trocar ao entrar e ao sair da arena.'] }
    ]
  },

  interacoes: [
    { tipo: 'atencao', status: 'testar', titulo: 'Troca de conjunto de armas',
      texto: 'Pelo PoE2DB, cada conjunto distribui os pontos de conjunto do seu jeito. Uma habilidade presa a um conjunto faz o jogo trocar de arma sozinho quando você a usa. Confira no jogo quanto tempo leva essa troca e se a munição carregada de cada besta se mantém depois da troca.',
      fontes: ['https://poe2db.tw/us/Weapon_Set_Passive_Skill_Points'] },
    { tipo: 'atencao', status: 'texto', titulo: 'Galvanic explode os virotes antes da hora',
      texto: 'Stormblast Bolts explode quando um raio salta até os virotes. Os raios do Galvanic fazem isso, mas a explosão não vem de um Detonador e perde os 20% do Leave No Trace. Em chefes: choque primeiro, depois Stormblast, e só então Explosive Shot.',
      fontes: ['https://poe2db.tw/us/Stormblast_Bolts', 'https://poe2db.tw/us/Infiltrator'] },
    { tipo: 'sinergia', status: 'texto', titulo: 'Explosive Shot detona granadas e virotes',
      texto: 'Explosive Shot tem a tag Detonator e faz explodir qualquer granada na área. Voltaic Grenade + Stormblast + Explosive Shot explodem juntos.',
      fontes: ['https://poe2db.tw/us/Explosive_Shot'] },
    { tipo: 'sinergia', status: 'texto', titulo: 'Full Salvo com três munições',
      texto: 'Galvanic Rounds, Stormblast Bolts e Explosive Shot são três tipos de munição: +75% de dano com besta se as três forem usadas em 10 s.',
      fontes: ['https://poe2db.tw/us/passive-skill-tree/'] },
    { tipo: 'testar', status: 'testar', titulo: 'Expert Planning e Emergency Reload',
      texto: 'Expert Planning dá +1 uso a habilidades com recarga que NÃO são instantâneas. Emergency Reload recarrega "instantaneamente" e pode não receber o uso extra. As granadas recebem com certeza.',
      fontes: ['https://poe2db.tw/us/Infiltrator', 'https://poe2db.tw/us/Emergency_Reload'] },
    { tipo: 'testar', status: 'testar', titulo: 'Stolen Sight',
      texto: 'O PoE2DB não detalha o bônus "Stolen Sight". Os 30% a menos de crítico dos inimigos cegos são certos; o resto precisa de teste.',
      fontes: ['https://poe2db.tw/us/Infiltrator'] },
    { tipo: 'atencao', status: 'texto', titulo: 'Números do Stormblast no PoE2DB',
      texto: 'A tabela por nível dá 347% de dano de explosão no nível 20 e 542% no 26. O histórico de versões cita 632% no nível 20, o que não bate com a tabela. O app usa a tabela.',
      fontes: ['https://poe2db.tw/us/Stormblast_Bolts'] }
  ]
});
