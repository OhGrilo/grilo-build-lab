// Por que um ponto está na build quando a conta do Path of Building dá zero para ele.
// Cada texto sai da leitura do que o ponto faz no jogo. "t" descreve a habilidade principal: { gema, magia, ataque, projetil, corpo, slam, strike, area, espera, vida1 }.
(function (raiz) {
  'use strict';
  const POR = {
    // Druid
    4197: 'Dá uma onda que você solta quando o inimigo está quase caindo, congelando ou sendo eletrocutado: surge uma cópia dele, e parte do dano na cópia passa para o original. É dano extra em chefe, se você acertar o momento.',
    55135: 'Faz o crítico depender menos da sorte.',
    5571: 'Abre os caminhos que ninguém mais pode pegar. O valor está nos pontos seguintes, não nele.',
    // Duelist
    50042: 'É a porta das maestrias: libera a terceira arma e uma maestria grátis para cada conjunto. Também faz a arma exigir 20% menos atributos.',
    34566: 'É a porta das três culturas. O valor está na que você escolhe.',
    635: 'Libera uma habilidade de bando de guerra e os pontos que a fortalecem.',
    14460: 'Cada vez que você entra em Honourbound, ganha um bônus sorteado. Nenhum deles é de dano, por isso o número não muda.',
    39210: t => t.strike ? 'Batendo em chefe você junta Valour. Cheio, seus golpes soltam ondas de energia para a frente.' : 'Os golpes corpo a corpo (Strikes) soltariam ondas para a frente. A sua habilidade principal não é desse tipo, então aqui ele serve de caminho.',
    7040: 'Dá uma carruagem que atropela e derruba os inimigos. Serve para chegar na luta e atordoar, não para o dano principal.',
    // Huntress
    3065: 'Faz o roubo de vida funcionar também com dano de fogo, frio e raio. Só rende se algum item seu der roubo de vida.',
    55796: 'Mostra pontos fracos em chefes. Acerte um deles e o chefe leva 25% mais dano. O cálculo não conta isso, porque depende da sua mira.',
    7979: t => t.projetil && t.ataque ? 'Cada carga gasta faz os seus projéteis explodirem no fim do voo. Só rende se a build gastar cargas.' : 'As explosões só saem de projéteis de ataque. Na sua habilidade ele serve de caminho.',
    9294: 'Transforma o acerto que passa de 100% em chance de crítico. Rende mais quanto mais precisão você tiver nos itens.',
    4367: t => t.projetil ? 'Rolar passa a gastar até 3 penas de uma vez, e o bônus de projéteis fica bem maior.' : 'Aumenta o bônus das penas de coruja, que só vale para projéteis. Aqui ele serve de caminho.',
    46070: t => t.projetil ? 'A cada 4 segundos você ganha uma pena. Role antes de atirar: o próximo tiro sai com projéteis a mais. O cálculo não conta esse bônus.' : 'O bônus das penas é para projéteis, e a sua habilidade não usa. Aqui ele serve de caminho.',
    62743: 'Um urso luta ao seu lado: aleija os inimigos e ruge para eles levarem mais dano. O cálculo mede só o seu dano, não o do urso.',
    765: 'O seu animal bate com 60% do dano da sua arma. O cálculo mede só o seu dano, não o dele.',
    34785: 'Dá espaço para mais um anel. É um item inteiro a mais: o ganho depende do anel que você colocar.',
    4891: 'Dá mais um charm, que liga sozinho e salva você de congelar, sangrar ou ficar atordoado.',
    // Mercenary
    1988: 'Chama ajudantes que atiram de longe onde você manda. O dano é deles, por isso não aparece no seu número.',
    44371: 'Parte da sua armadura vira chance de desviar (Deflection), e o golpe desviado dói menos. Também segura melhor congelamento e choque.',
    44746: 'Você prende, congela ou eletrocuta o inimigo mais rápido. Inimigo parado não bate em você.',
    54838: t => t.projetil ? 'Os seus projéteis prendem o inimigo, e preso ele não ataca. Ajuda a apanhar menos em grupos.' : 'Só funciona com projéteis. Aqui ele serve de caminho.',
    3704: 'O inimigo ganha uma barra de concentração que os seus golpes quebram. O cálculo não conta essa barra.',
    37078: 'Inimigo morto pode explodir e matar quem está perto. Limpa mapas rápido; contra chefe sozinho não faz nada.',
    8272: 'Deixa você ter uma árvore para cada arma. Só rende se você usar duas armas diferentes.',
    11641: 'Dá uma barreira de pedras preciosas que fica mais forte com o tempo e perde uma pedra a cada golpe que você leva.',
    30996: 'Dá um bônus conforme a cor dos suportes que você mais usa: vermelho protege de crítico, azul barateia as habilidades, verde deixa andar melhor enquanto ataca.',
    53108: 'Faz o seu maior atributo valer para todas as gemas. Libera você de buscar atributo nos itens.',
    // Monk
    17356: 'Um sino nas suas costas toca a cada crítico seu e fere quem está perto. O dano do sino não entra no número da habilidade principal.',
    1739: t => t.corpo ? 'Cria imagens suas que repetem um golpe corpo a corpo. O dano delas não entra no número da habilidade principal.' : 'As imagens só usam golpes corpo a corpo, e a sua habilidade principal não é. Aqui ele serve de caminho.',
    19370: 'Sinos aparecem perto de você. Acertar um deles fere todos em volta e derruba quem já estava quase caindo.',
    41751: 'Junta Combo em dobro e faz o escudo voltar mais cedo quando você gasta Combo.',
    63713: 'O seu crítico ignora a resistência dos inimigos a fogo, frio e raio. Quanto mais crítico, mais vale.',
    8143: 'O peitoral passa a dar Spirit, a energia que mantém os efeitos ligados. Em troca, os outros itens deixam de dar.',
    50098: 'Faz nascer chamas perto de você. Passe por cima delas: as roxas aumentam o seu dano. É o motor desta ascensão.',
    // Ranger
    12033: t => t.projetil ? 'Sai um projétil a mais em cada tiro. Pega mais inimigos; num chefe sozinho, nem sempre os dois acertam, por isso o número não sobe.' : 'Só ajuda quem atira projéteis. Aqui ele serve de caminho.',
    30: 'Cada habilidade usada junta Tailwind, um vento que deixa você mais rápido e mais difícil de acertar.',
    5817: t => t.projetil && t.ataque ? 'Cria uma miragem sua que atira junto. O dano dela não entra no seu número.' : 'A miragem só usa ataques de projétil. Aqui ele serve de caminho.',
    16433: 'Deixa a sua árvore começar também no início de outra classe. É ele que torna possível parte dos pontos desta build.',
    24868: 'Nada deixa você lento: nem frio, nem chão que prende. Fica mais fácil sair do golpe.',
    // Shadow
    1053: 'Chefes passam a soltar moedas especiais, e você usa duas. Cada uma dá um bônus à sua escolha, por isso não dá para somar antes.',
    11312: 'Quando você leva um golpe, some das vistas do inimigo e deixa uma sombra no lugar.',
    19530: 'Escolhe uma presa e deixa você escondido. Matar a presa cura você.',
    1226: 'A sua sombra leva 20% do dano no seu lugar. O cálculo mede você sem sombra por perto, então a defesa real é maior.',
    15622: 'Dá uma barreira extra (Runic Ward) que cresce com a defesa do peitoral, e uma habilidade de runas para gastá-la.',
    27091: 'Com um inimigo cego por perto, nenhum deles dá crítico em você. Só vale se algo seu cegar.',
    29322: 'O dano que você guarda no alvo (Impale) vira caos e explode. O cálculo não mede Impale direito. Só rende se a build usar Impale.',
    // Sorceress
    12882: t => t.magia ? 'O seu crítico com magia solta uma tempestade sozinha. O dano dela não entra no número da habilidade principal.' : 'Só funciona com crítico de magia. Aqui ele serve de caminho.',
    2857: 'Cabem dois choques seus no mesmo inimigo. Só rende se você der choque sempre.',
    39204: 'Parte do dano sai da mana antes da vida: a mana vira uma segunda barra de vida.',
    8867: t => t.magia ? 'Você conjura mais rápido e recupera mana o tempo todo, sem precisar fazer nada.' : 'Acelera magias e a volta da mana. No seu ataque ele ajuda só na mana.',
    10731: 'Dá Sands of Time, um recurso próprio desta ascensão. O cálculo não conta esse recurso.',
    10987: t => t.magia ? 'Uma em cada cinco magias pode sair de novo de graça. Nem toda magia repete; a conta não inclui esse extra.' : 'Só repete magias. Aqui ele serve de caminho.',
    3605: 'Zera o tempo de espera das outras habilidades. Use logo depois da mais forte para soltá-la duas vezes.',
    10561: 'O seu gênio de água quebra o chão gelado e congela quem está em cima. O dano é dele, não aparece no seu número.',
    32705: 'Dá um gênio de água que não morre e cura você quando você manda.',
    46091: 'O escudo volta mais cedo e mais rápido quando está baixo. O cálculo mede quanto você aguenta de uma vez, não o quanto recupera.',
    // Warrior
    60634: 'Dá só espaço na mochila. Não ajuda na luta: está aqui como caminho.',
    12000: t => t.vida1 ? 'Com 1 de vida, aumentar a vida não faz nada. Aqui ele serve de caminho.' : 'Aumenta bastante a sua vida total.',
    6127: 'Você junta camadas de jade e, com um botão, elas viram um escudo. Aperte antes do golpe grande do chefe.',
    110: 'O crítico do inimigo deixa de doer a mais em você. Protege você de morrer em um golpe só.',
    13772: 'A armadura passa a segurar também fogo, frio e raio.',
    8525: 'Você recupera 3% da vida por segundo, parado ou lutando. O cálculo mede quanto você aguenta de uma vez, não o quanto recupera.',
    9988: 'É a base do peitoral forjado: cada ponto importante ligado a ele dá mais armadura. O preço é usar um peitoral comum (branco).',
    9997: 'Parte da pancada física vira fogo, que a sua resistência corta em 75%.',
    // Witch
    13174: 'Chama um demônio que luta por você. O dano é dele, não aparece no seu número.',
    17754: 'Chama um cão infernal que queima quem chega perto. O dano é dele, não aparece no seu número.',
    25239: t => t.magia ? 'Vira demônio: as magias ficam muito mais fortes, mas a vida vai caindo. Use em momentos curtos.' : 'A forma de demônio só fortalece magias. Aqui ele serve de caminho.',
    23416: t => t.vida1 ? 'Rouba vida com as magias. Com 1 de vida, só serve se um item transformar esse roubo em escudo.' : t.magia ? 'Um quinto do dano das suas magias volta como vida. É o que paga o custo de vida das habilidades.' : 'Só rouba vida com magias. A sua habilidade principal é ataque: aqui ele serve de caminho.',
    26282: 'Dá um jato de sangue que salta entre os inimigos. É uma segunda habilidade; o dano dela não entra no número da principal.',
    56162: t => t.vida1 ? 'Adia perda de vida. Com 1 de vida não protege nada.' : 'Parte da vida que você perderia de uma vez sai aos poucos, e dá tempo de se curar.',
    8415: 'Vem de graça com a ascensão. As habilidades passam a custar vida, e em troca os inimigos soltam sangue que cura você.',
    // Árvore
    56349: 'A vida cai para 1 e quem protege você é o escudo de energia. Em troca, dano de caos e sangramento não fazem nada. A build inteira foi montada em volta disso.'
  };
  // Maestrias da Master at Arms e culturas: quando cada opção serve.
  const OPCAO = {
    32805: ['Ruin', 'seus golpes corpo a corpo acertam também quem está ao lado e o grito fortalece mais um ataque', t => t.strike ? 'ajuda em grupos, não em um chefe sozinho' : `${t.gema} não é golpe corpo a corpo em um alvo`],
    18262: ['Consideration', '15% a mais de chance de bloquear e mais Spirit', () => 'o bloqueio não muda a defesa desta build'],
    49122: ['Pinpoint', 'queimadura mais longa, recarga 20% mais rápida e menos lentidão ao atacar andando', t => t.espera ? 'a recarga mais rápida não mudou o dano medido' : `${t.gema} não tem tempo de espera`],
    13437: ['Conviction', 'o dano físico é sorteado duas vezes e vale o maior', t => t.magia ? `${t.gema} não depende de dano físico` : 'o dano desta habilidade quase não é físico'],
    18378: ['Bombardment', 'ataques que repetem têm 20% de chance de sair de novo, projéteis podem pular para outro alvo e cabe mais 1 veneno', t => t.repete ? 'a repetição pode render, mas o cálculo não mede' : t.projetil ? `${t.gema} não é um ataque que repete, e pular para outro alvo não ajuda contra um chefe sozinho` : `${t.gema} não é um ataque de projétil que repete`],
    8478: ['Malice', 'ataques fortalecidos por grito cravam Impale, golpes de surpresa sangram e você ganha Darkness', () => 'ela só rende para quem usa grito, golpe de surpresa ou Darkness, e aqui a conta não mudou'],
    46444: ['Determination', 'enfraquece inimigos quando você mata, aparar dura mais e um golpe a cada 6 segundos sai mais forte', () => 'ela só rende para quem mata em série ou apara golpes, e aqui a conta não mudou'],
    49874: ['Karui Artefacts', '200 de vida a mais, e o frasco de mana vira um escudo por 4 segundos', () => 'a vida extra não ajuda esta build'],
    1718: ['Vaal Artefacts', 'a arma exige 30% menos atributos e o sangramento piora', () => 'ela só rende para quem vive de sangramento ou não alcança os atributos da arma'],
    37: ['Maraketh Artefacts', '15% a mais de Força', () => 'mais Força não mudou a conta desta build']
  };
  // Opção de um ponto que muda de efeito.
  const VARIANTE = {
    19496: 'As suas pancadas no chão fazem lâminas brotarem no lugar do golpe. Das três opções, é a única que se liga às pancadas.',
    49529: t => t.vida1 ? 'Os seus golpes físicos abrem feridas no inimigo. As outras duas dependem de pancadas no chão ou de derrubar o inimigo.' : 'Os seus golpes físicos abrem feridas no inimigo, e você recupera vida com elas. As outras duas dependem de pancadas no chão ou de derrubar o inimigo.',
    52303: 'Quando o inimigo cai, surge um disco de areia que o fere. As outras duas não servem: uma pede pancada no chão e a outra pede dano físico.',
    176: 'Você desvia de muitos golpes, e com esta opção o golpe desviado não revela você: dá para continuar escondido.',
    7897: 'Você desvia de poucos golpes. Com esta opção, escondido, você desvia de todos.',
    59542: 'Dá mais dano de longe, até 20%. Fique a 7 metros ou mais do inimigo.',
    41875: 'Dá mais dano de perto, até 20%. Fique a menos de 3 metros e meio do inimigo.',
    664: 'Entre as três cores de chama, a roxa é a que aumenta o dano.'
  };
  // Pontos da árvore: o que cada tipo de linha faz fora da conta.
  const LINHA = [
    [/Passive Skill Point/, 'O ganho está no que esse ponto a mais compra na árvore.'],
    [/Low Life/, 'Só rende com o inimigo quase morto.'],
    [/Flask|Charm/, 'Ajuda os frascos e charms, que a conta não mede.'],
    [/Critical.*(?:on you|against you)|(?:on you|against you).*Critical/i, 'Faz o crítico do inimigo doer menos, o que a conta de defesa não mostra.'],
    [/Heavy Stunned/, 'Só rende nos segundos em que o inimigo está caído, e a conta mede o chefe de pé.'],
    [/Immobilised|Pinned|Unpinned/, 'Só rende com o inimigo preso, congelado ou caído.'],
    [/Maimed|Dazed|Hindered|targets with Ailments|affected by Ailments|Surrounded/, 'Só rende em uma situação que a conta não supõe garantida.'],
    [/on Kill|\bKill\b|Corpse/, 'Ajuda contra grupos, não contra um chefe sozinho.'],
    [/Minion|Companion/, 'Fala de criaturas, e a conta mede só o seu dano.'],
    [/Blood Ground|Remnants|Plants|Archon|Fissure|Rage on Hit/, 'Depende de um efeito que só algumas habilidades criam.'],
    [/Bleeding/, 'Melhora o sangramento, que não pesou na conta desta build.'],
    [/Recoup|Regenerat\w+|Recharge|Leech|Satiated/, 'Melhora a recuperação. A conta mede só quanto você aguenta de uma vez.'],
    [/Block chance/i, 'Só protege quem bloqueia.'],
    [/Threshold|Curses on you|Exposure|to Maximum Resistances/i, 'Protege contra efeitos ruins, o que a conta não mede.'],
    [/Movement Speed/, 'Ajuda a andar e a fugir, e a conta mede a luta parado.'],
    [/Buildup|chance to Shock|inflict Ailments|Flammability|Break \d+% increased Armour|Ailments on Enemies|Blind|Chill/, 'Ajuda a controlar o inimigo, sem mudar o dano medido.'],
    [/Strike Range|Projectile Speed|Area of Effect/, 'Aumenta o alcance.'],
    [/(?:Skill|Attack|Cast|Attack and Cast) Speed/, t => t.espera ? 'Acelera a habilidade, mas ela tem tempo de espera entre os usos.' : 'Acelera a habilidade, sem ganho medido aqui.'],
    [/to (?:Strength|Dexterity|Intelligence|all Attributes)|Attributes/, 'Dá atributo, que você precisa para usar a arma, as gemas e os itens.'],
    [/Accuracy/, 'Ajuda a acertar, e a conta não mudou com isso.'],
    [/Critical/, 'Melhora o crítico, que não pesou na conta desta build.'],
    [/Armour|Evasion|Energy Shield|Life|Resistance/, 'Reforça a defesa, com efeito pequeno aqui.'],
    [/Mana/, 'Ajuda a mana a durar, o que a conta não mede.'],
    [/Duration/, 'Faz o efeito durar mais tempo.'],
    [/Damage/, 'O bônus de dano não entrou na conta da sua habilidade.']
  ];
  const junta = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
  const val = (f, t) => typeof f === 'function' ? f(t) : f;
  const pc = n => String(Math.round(Math.abs(n) * 10) / 10).replace('.', ',');
  function tipo(v) {
    const g = v.tags || '';
    return { gema: v.gema, magia: /Spell/.test(g), ataque: !/Spell/.test(g), projetil: /Projectile|Ammunition|Grenade/.test(g), corpo: /Melee|Slam|Strike/.test(g), slam: /Slam/.test(g), strike: /Strike/.test(g), area: /AoE/.test(g), espera: (v.suportes || []).includes('Hourglass'), repete: !!(v.prova && v.prova.repete), vida1: !!v.vida1 };
  }
  const efeito = o => junta([o.dano >= 0.5 ? `${pc(o.dano)}% mais dano${o.estimado ? ' (estimativa, contando a repetição)' : ''}` : '', o.defesa >= 0.5 ? `aguenta ${pc(o.defesa)}% mais` : '', o.dano <= -0.5 ? `perde ${pc(o.dano)}% do dano` : '', o.defesa <= -0.5 ? `aguenta ${pc(o.defesa)}% menos` : ''].filter(Boolean));
  // Escolha entre irmãos (maestria, cultura): por que esta e por que não as outras.
  function escolha(id, prova, t) {
    const g = (Array.isArray(prova.escolhas) ? prova.escolhas : []).find(x => String(x.fica) === String(id)); if (!g) return null;
    const eu = g.opcoes.find(o => String(o.id) === String(id)), outras = g.opcoes.filter(o => o !== eu), nome = o => (OPCAO[o.id] || [o.nome])[0], m = g.tipo === 'maestria';
    const e = efeito(eu), abre = `Entre as ${g.opcoes.length} ${m ? 'maestrias' : 'culturas'}, `;
    const boas = outras.filter(o => efeito(o)).sort((a, b) => b.dano + b.defesa - a.dano - a.defesa), nada = outras.filter(o => !efeito(o));
    return { porque: abre + (e ? `esta é a que mais ajuda ${t.gema}: ${e}.` : `nenhuma muda a conta de ${t.gema}. Esta faz ${OPCAO[id] ? OPCAO[id][1] : 'o efeito acima'}.`) + (m ? ' Cada conjunto de armas tem a sua maestria, e só vale a do conjunto que está na sua mão: coloque esta no conjunto I.' : ' Só dá para ter uma.'),
      outras: [...boas.map(o => `${nome(o)}: ${efeito(o)}. Somando dano e defesa, fica atrás.`), ...nada.map(o => OPCAO[o.id] ? `${nome(o)}: ${OPCAO[o.id][1]}. Não escolhi porque ${val(OPCAO[o.id][2], t)}.` : `${nome(o)}: não muda nada aqui.`)] };
  }
  // n: ponto; x: o que a prova mediu; nomeDe(id): nome de outro ponto. Devolve { porque, sem } ou null.
  function explicar(id, n, x, v, nomeDe) {
    const deAsc = (v.ascensao || []).some(i => String(i) === String(id));
    const t = tipo(v), p = v.prova || {}, e = escolha(id, p, t); if (e) return e;
    const medido = x && (x.dano <= -0.5 || x.defesa <= -0.5); if (medido && String(id) !== '56349') return null;
    const variante = v.variantes && VARIANTE[v.variantes[id]], abre = x && x.abre, nomes = abre ? [...new Set(abre.pontos.map(nomeDe).filter(Boolean))].slice(0, 4) : [];
    const perde = abre && (abre.dano <= -0.5 || abre.defesa <= -0.5), porta = nomes.length ? `É o caminho para ${junta(nomes)}.` : '';
    let porque = [val(POR[id], t), val(variante, t)].filter(Boolean).join(' ');
    // quem não abre nada não é caminho: diz isso, e que dá para trocar
    if (x && !abre) porque = porque.replace(/(?:, então |: |\. )(?:aqui|na sua habilidade) ele serve de caminho\./i, '. Aqui ele não ajuda: dá para trocar por outro ponto da ascensão sem perder dano nem defesa na conta.');
    if (!porque && (n.s || []).length) {
      const ls = [...new Set(n.s.map(s => { const r = LINHA.find(y => y[0].test(s)); return r && val(r[1], t); }).filter(Boolean))];
      porque = ls.length ? `${ls.slice(0, 2).join(' ')}` : '';
      if (!porta) porque += (porque ? ' ' : '') + (deAsc ? 'É um ponto pequeno da ascensão, e o que ele soma é pouco.' : 'É dos menos importantes da build: se precisar de um ponto, tire daqui.');
    }
    porque = [porque, porta].filter(Boolean).join(' ');
    const sobe = x ? [x.dano >= 0.5 ? `${pc(x.dano)}% mais dano` : '', x.defesa >= 0.5 ? `${pc(x.defesa)}% mais resistência a golpes` : ''].filter(Boolean) : [];
    const sem = medido ? null : sobe.length ? `Tem um preço: sem ele, a conta daria ${junta(sobe)}.` : perde ? `Sem ele, você perde também o que ele abre: ${junta([abre.dano <= -0.5 ? `${pc(abre.dano)}% do dano` : '', abre.defesa <= -0.5 ? `${pc(abre.defesa)}% do que aguenta` : ''].filter(Boolean))}.` : x && (x.dano < 0 || x.defesa < 0) ? 'Ajuda pouco sozinho: menos de 0,5%.' : x ? 'O efeito dele não entra no número de dano nem no de defesa.' : null;
    return { porque: porque || null, sem };
  }
  const api = { explicar, POR, OPCAO, VARIANTE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Porque = api;
})(typeof window !== 'undefined' ? window : globalThis);
