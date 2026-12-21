// O que cada peça faz pela build, lido do texto do jogo e explicado em português.
// Cada mecânica: id, expressão que a reconhece, nome e explicação. Só mecânicas que mudam como a build joga; bônus simples ficam de fora.
(function (raiz) {
  'use strict';
  const EL = { Fire: 'fogo', Cold: 'frio', Lightning: 'raio', Chaos: 'caos', Physical: 'físico', Elemental: 'elemental' };
  const L = [
    ['impale-raio', /Impales? inflicted .*Electrified/i, 'Impale em raio', 'o Impale extraído vira dano de raio e explode'],
    ['impale-caos', /Impales? inflicted .*Spectral/i, 'Impale em caos', 'o Impale extraído vira dano de caos e explode'],
    ['impale-extrai', /extract.{0,30}additional Impale|remove an additional Impale/i, 'Extrai mais Impales', 'cada golpe tira mais Impales de uma vez'],
    ['impale-magnitude', /Impale Magnitude/i, 'Impale mais forte', 'cada Impale guarda mais dano'],
    ['impale-limite', /Maximum Impales/i, 'Mais Impales no alvo', 'cabem mais Impales no mesmo inimigo'],
    ['impale', /Impal(?:e|es|ing) (?:targets|Frozen|enem|on Hit)|Hits with this Weapon Impale/i, 'Crava Impale', 'guarda parte do dano físico no alvo, para outro golpe extrair'],
    ['wither-hit', /Withered you inflict also increases Chaos Hit/i, 'Wither aumenta golpes', 'o Wither passa a aumentar também os golpes de caos'],
    ['wither', /Wither(?:ed)?\b/i, 'Wither', 'o alvo recebe mais dano de caos'],
    ['sem-dot', /You deal no Damage over Time/i, 'Sem dano contínuo', 'veneno, sangramento e queimadura deixam de causar dano'],
    ['congela', /Freezes? targets|Freeze Buildup|inflict(?:s|ing)? Freeze|chance to Freeze|Frozen/i, 'Congelar', 'congela ou aproveita inimigo congelado'],
    ['choque', /\bShock(?:s|ed|ing)?\b/i, 'Choque', 'o alvo com Shock recebe mais dano'],
    ['queima', /\bIgnit(?:e|es|ed|ing)\b/i, 'Queimadura', 'queima o alvo com o tempo'],
    ['veneno', /\bPoison(?:s|ed|ous)?\b/i, 'Veneno', 'dano contínuo que acumula'],
    ['sangra', /\bBleed(?:s|ing)?\b/i, 'Sangramento', 'dano físico contínuo'],
    ['eletrocuta', /Electrocut/i, 'Eletrocutar', 'paralisa o inimigo com raio'],
    ['atordoa', /Stun Buildup|Heavy Stun|\bDaze/i, 'Atordoar', 'acumula até deixar o inimigo parado'],
    ['prende', /\bPin(?:ned|s)?\b/i, 'Prender', 'segura o inimigo no lugar'],
    ['quebra-armadura', /Break .{0,25}Armour|Armour Break|Broken Armour|Breaking Armour/i, 'Quebra de armadura', 'o alvo passa a receber mais dano físico'],
    ['cega', /\bBlind/i, 'Cegueira', 'o inimigo erra mais'],
    ['maldicao', /\bCurs(?:e|es|ed)\b/i, 'Maldição', 'enfraquece os inimigos da área'],
    ['marca', /\bMark(?:s|ed)?\b/, 'Marca', 'concentra o efeito em um alvo'],
    ['emboscada', /\bAmbush|\bStealth|\bDarkness\b/i, 'Emboscada', 'ataque vindo do Stealth ou alimentado por Darkness'],
    ['mais-projeteis', /additional (?:Projectile|Arrow|Bolt)|number of Projectiles|extra Projectiles/i, 'Mais projéteis', 'sai mais de um projétil por uso'],
    ['corrente', /\bChain(?:s|ing)?\b/, 'Encadear', 'o projétil pula para outro alvo'],
    ['perfura', /\bPierc(?:e|es|ing)\b/, 'Perfurar', 'o projétil atravessa inimigos'],
    ['divide', /\bFork(?:s|ing)?\b/, 'Dividir', 'o projétil se divide ao acertar'],
    ['fonte-vida', /Blood Magic|Mana Cost.{0,20}Life|Skills? Costs? Life|costs? Life instead/i, 'Paga com vida', 'as habilidades gastam vida no lugar de mana'],
    ['mana-antes', /taken from Mana before Life|Mind Over Matter/i, 'Mana como escudo', 'parte do dano sai da mana antes da vida'],
    ['es-mana', /Eldritch Battery|Energy Shield.{0,30}Mana/i, 'Escudo e mana ligados', 'o escudo de energia passa a trabalhar junto com a mana'],
    ['so-um-de-vida', /Chaos Inoculation|Maximum Life (?:is|becomes) 1\b/i, 'Vida em 1', 'imune a caos; toda a defesa vira escudo de energia'],
    ['vida-baixa', /\bLow Life\b/i, 'Vida baixa', 'só vale com a vida baixa'],
    ['vida-cheia', /\bFull Life\b/i, 'Vida cheia', 'só vale com a vida cheia'],
    ['rouba', /\bLeech/i, 'Roubo de vida ou mana', 'recupera ao causar dano'],
    ['recupera-dano', /\bRecoup/i, 'Recuperar dano sofrido', 'devolve aos poucos parte do dano recebido'],
    ['rage', /\bRage\b/, 'Rage', 'recurso que sobe batendo e aumenta o dano'],
    ['combo', /\bCombo\b/, 'Combo', 'precisa juntar golpes antes de usar'],
    ['carga-poder', /Power Charge/i, 'Cargas de poder', 'recurso ligado a crítico'],
    ['carga-frenesi', /Frenzy Charge/i, 'Cargas de frenesi', 'recurso que alguns golpes gastam para ficar mais fortes'],
    ['carga-resistencia', /Endurance Charge/i, 'Cargas de resistência', 'recurso que reduz dano ou alimenta golpes'],
    ['lacaio', /\b(?:Minions?|Companions?)\b/, 'Lacaios', 'parte do dano ou da defesa vem dos aliados'],
    ['totem', /\bTotems?\b/, 'Totens', 'o totem ataca no seu lugar'],
    ['bloqueio', /\bBlock(?:ed|ing)?\b/, 'Bloqueio', 'anula golpes ou dispara algo ao bloquear'],
    ['desvio', /\bDeflect/i, 'Desvio', 'reduz parte do dano dos golpes'],
    ['ward', /Runic Ward/i, 'Runic Ward', 'barreira extra que também paga algumas habilidades'],
    ['sem-critico', /Never deal Critical|Hits can't be Evaded|Resolute Technique/i, 'Nunca erra, nunca dá crítico', 'troca crítico por acerto garantido'],
    ['duas-maos', /Giant's Blood|Two[- ]Hand(?:ed)?.{0,40}One[- ]Hand/i, 'Arma grande em uma mão', 'permite usar arma de duas mãos com outra peça'],
    ['detona-cadaver', /\bCorpses?\b/, 'Cadáveres', 'precisa de corpos no chão'],
    ['gatilho', /\bTrigger(?:s|ed|ing)?\b/, 'Gatilho', 'dispara outra habilidade sozinho'],
  ];
  function conversao(t) {
    const out = [];
    for (const m of t.matchAll(/(\d+)% of (?:.{0,20}?)(Fire|Cold|Lightning|Chaos|Physical|Elemental)? ?Damage Converted to (Fire|Cold|Lightning|Chaos|Physical)/gi)) out.push({ id: 'converte-' + m[3].toLowerCase(), nome: 'Converte em ' + EL[m[3]], texto: `transforma ${m[1]}% do dano${m[2] ? ' ' + EL[m[2]] : ''} em ${EL[m[3]]}` });
    for (const m of t.matchAll(/Gain (\d+)% of (?:.{0,20}?)Damage as Extra (Fire|Cold|Lightning|Chaos|Physical)/gi)) out.push({ id: 'extra-' + m[2].toLowerCase(), nome: 'Dano extra de ' + EL[m[2]], texto: `soma ${m[1]}% do dano como ${EL[m[2]]}` });
    return out;
  }
  // linhas do jogo -> mecânicas, sem repetir
  function ler(linhas) {
    const out = new Map();
    for (const bruta of linhas || []) {
      // "Cannot Support Skills that…" fala do que a gema não aceita, não do que ela faz; "you"/"on you" costuma ser defesa contra o efeito
      const t = String(bruta).replace(/Cannot Support[^.]*\.?/g, '').replace(/[^.\n]*\b(?:on you|inflicted on you|Threshold|Immun\w+|cannot be \w+ed)\b[^.\n]*/gi, '');
      for (const [id, re, nome, texto] of L) if (!out.has(id) && re.test(t)) out.set(id, { id, nome, texto });
      for (const c of conversao(t)) if (!out.has(c.id)) out.set(c.id, c);
    }
    return [...out.values()];
  }
  // peças [{nome, linhas}] -> mecânica -> quem a traz
  function mapa(pecas) {
    const m = new Map();
    for (const p of pecas) for (const x of ler(p.linhas)) { if (!m.has(x.id)) m.set(x.id, { ...x, pecas: [] }); const q = m.get(x.id).pecas; if (!q.includes(p.nome)) q.push(p.nome); }
    return m;
  }
  // O que a troca muda no funcionamento: mecânica que entra, que some e que fica mais forte.
  function comparar(antes, depois) {
    const a = mapa(antes), d = mapa(depois), ja = new Set(antes.map(p => p.nome));
    const novas = [], perdidas = [], fortes = [];
    for (const [id, x] of d) { if (!a.has(id)) novas.push(x); else { const p = x.pecas.filter(n => !ja.has(n)); if (p.length) fortes.push({ ...x, pecas: p }); } }
    for (const [id, x] of a) if (!d.has(id)) perdidas.push(x);
    return { novas, perdidas, fortes };
  }
  // Mecânicas que o cálculo não mede direito: se a peça e a árvore usam a mesma, uma depende da outra.
  const MEDIDAS = /^(?:extra-|converte-|atordoa|bloqueio|desvio|sem-critico|impale-limite)/;
  const PECA = { Helmet: /\bHelmet/, 'Body Armour': /\bBody Armour/, Gloves: /\bGloves/, Boots: /\bBoots/, Amulet: /\bAmulet/, 'Ring 1': /\bRings?\b/, 'Ring 2': /\bRings?\b/, Belt: /\bBelt/, 'Weapon 2': /\b(?:Shield(?!s? (?:from|Recharge))|Focus|Quiver|Sceptre|Off[- ]?hand)\b/i };
  // itens [{slot, linhas}] e nós [{nome, linhas}] -> slot -> { linhas ligadas a pontos da árvore, pontos que falam da própria peça }
  function ligadas(itens, nos) {
    const daArvore = mapa(nos), out = {};
    for (const i of itens) {
      const linhas = [], re = PECA[i.slot];
      for (const l of i.linhas || []) for (const x of ler([l])) { const a = daArvore.get(x.id); if (a && !MEDIDAS.test(x.id)) { linhas.push({ linha: l, mecanica: x.nome, nos: a.pecas.slice(0, 4) }); break; } }
      const usam = re ? nos.filter(n => (n.linhas || []).some(l => re.test(String(l).replace(/Energy Shield/gi, '')))).map(n => ({ nome: n.nome, linhas: n.linhas })) : [];
      if (linhas.length || usam.length) out[i.slot] = { linhas, usam };
    }
    return out;
  }
  // O que a árvore acumula: soma os "% increased" de todos os pontos por assunto. É o que diz que atributo procurar nos itens.
  const DANO = [['dano de ataque', /^Attack Damage/], ['dano físico', /^Physical Damage|Physical Damage$/], ['dano com adagas', /Damage with Daggers$/], ['dano de projétil', /Projectile Damage$/], ['dano corpo a corpo', /Melee.* Damage$/], ['dano de magia', /Spell.* Damage$/], ['dano elemental', /^Elemental Damage/], ['dano de fogo', /^Fire Damage/], ['dano de frio', /^Cold Damage/], ['dano de raio', /^Lightning Damage/], ['dano de caos', /^Chaos Damage/], ['dano de lacaios', /^(?:Minion|Companion)s? .*Damage/], ['dano contínuo', /Damage over Time|Magnitude of (?:Poison|Bleeding|Ignite)/], ['dano de área', /^Area Damage/], ['chance de crítico', /Critical Hit Chance/], ['bônus de dano crítico', /Critical (?:Damage Bonus|Spell Damage Bonus)/], ['velocidade de ataque', /^(?:Attack|Skill) Speed/], ['velocidade de conjuração', /^Cast Speed/], ['força do Impale', /^Impale Magnitude/]];
  const DEFESA = { Armour: ['armadura', /Armour/], Evasion: ['evasão', /Evasion/], EnergyShield: ['escudo de energia', /Energy Shield(?! Recharge)/] };
  function acumula(nos) {
    const dano = new Map(), def = { Armour: 0, Evasion: 0, EnergyShield: 0 }, peso = { ...def }; let desvio = 0, n = 0;
    for (const no of nos) {
      n++;
      for (const l of (no.linhas || []).flatMap(x => String(x).split('\n'))) {
        if (/Broken Armour|Break|[Ee]nem(?:y|ies).*Armour/.test(l)) continue;
        const d = l.match(/Deflection Rating equal to (\d+)% of Evasion/); if (d) desvio += Number(d[1]);
        const m = l.match(/^(\d+)% increased (.+)$/), alvo = m && m[2].replace(/ (?:while|if|when|against|per|for) .*$/, '').replace(/^maximum /, '').trim();
        if (m && !/ (?:while|if|when|against|per) /.test(m[2])) for (const [nome, re] of DANO) if (re.test(alvo)) { dano.set(nome, (dano.get(nome) || 0) + Number(m[1])); break; }
        for (const [k, [, re]] of Object.entries(DEFESA)) if (m && re.test(alvo)) { def[k] += Number(m[1]); peso[k] += Number(m[1]); } else if (!m && re.test(l) && /% of|per \d+ Item|Converts?/.test(l)) peso[k] += 15;
      }
    }
    const maior = Math.max(...Object.values(peso)), serve = Object.fromEntries(Object.entries(peso).map(([k, v]) => [k, maior === 0 || v >= 0.3 * maior]));
    const troca = nos.flatMap(x => x.linhas || []).map(l => String(l).match(/Converts? all (Evasion Rating|Energy Shield|Armour) to (Evasion Rating|Energy Shield|Armour)/)).find(Boolean), id = x => ({ A: 'Armour', E: /Evasion/.test(x) ? 'Evasion' : 'EnergyShield' })[x[0]];
    if (troca && serve[id(troca[2])]) serve[id(troca[1])] = true; // Iron Reflexes: a evasão dos itens vira armadura
    return { pontos: n, desvio, serve, investe: maior > 0, dano: [...dano].filter(x => x[1] >= 15).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([nome, soma]) => ({ nome, soma })), defesa: Object.entries(def).map(([id, soma]) => ({ id, nome: DEFESA[id][0], soma })).sort((a, b) => b.soma - a.soma) };
  }
  // linha de item que fala só de defesa que a árvore não aproveita (ou meia linha, como "Armour and Energy Shield")
  const foraDaArvore = (l, a) => { if (!a.investe || /Break|Broken/.test(l)) return false; const tem = Object.keys(DEFESA).filter(k => DEFESA[k][1].test(l)), serve = tem.filter(k => a.serve[k]).length; return tem.length > 0 && (tem.length > 2 ? serve === 0 : serve < tem.length); };
  // Linha que uma mecânica da build torna inútil. mec = mapa() de tudo o que a build tem hoje (itens, árvore, habilidades).
  // Devolve o motivo em português, ou null. Só regras certas pela mecânica: o que o cálculo deixa de contar (roubo, regeneração) não entra aqui.
  const SEM_USO = [
    [m => m.has('fonte-vida') && !m.has('mana-antes') && !m.has('es-mana'), l => /\bMana\b/.test(l) && !/\bLife\b/.test(l), 'suas habilidades gastam vida, não mana'],
    [m => m.has('so-um-de-vida'), l => /\bLife\b/.test(l) && !/Energy Shield|Mana/.test(l), 'sua vida fica em 1'],
    [m => m.has('sem-dot'), l => /Damage over Time|(?:Poison|Bleeding|Ignite) (?:Damage|Magnitude)|Magnitude of (?:Poison|Bleeding|Ignite)/i.test(l), 'sua build não causa dano contínuo'],
    [m => m.has('sem-critico'), l => /Critical (?:Hit|Damage|Strike)/i.test(l) && !/against you|on you/i.test(l), 'sua build nunca dá crítico'],
    [m => !m.has('lacaio'), l => /^Minions? /.test(l), 'sua build não tem lacaios'],
  ];
  const semUso = (l, mec) => { const t = String(l).replace(/^Bonded: /, ''); for (const [tem, pega, motivo] of SEM_USO) if (tem(mec) && pega(t)) return motivo; return null; };
  raiz.Mecanicas = { ler, mapa, comparar, ligadas, acumula, foraDaArvore, semUso };
})(typeof window !== 'undefined' ? window : globalThis);
