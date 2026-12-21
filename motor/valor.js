// Grilo Build Lab — valor de um item: lê o texto copiado do jogo (Ctrl+C, em inglês) e monta a busca de itens parecidos.
// Não consulta o mercado: devolve a busca, e quem abre é a pessoa.
(function (raiz) {
  'use strict';

  const CATEGORIA = { Rings: 'accessory.ring', Amulets: 'accessory.amulet', Belts: 'accessory.belt', Helmets: 'armour.helmet', 'Body Armours': 'armour.chest', Gloves: 'armour.gloves', Boots: 'armour.boots', Shields: 'armour.shield', Bucklers: 'armour.buckler', Foci: 'armour.focus', Quivers: 'armour.quiver', Jewels: 'jewel',
    Bows: 'weapon.bow', Crossbows: 'weapon.crossbow', Wands: 'weapon.wand', Staves: 'weapon.staff', Quarterstaves: 'weapon.warstaff', Sceptres: 'weapon.sceptre', Spears: 'weapon.spear', Flails: 'weapon.flail', Daggers: 'weapon.dagger', Claws: 'weapon.claw', Talismans: 'weapon.talisman', Traps: 'weapon.trap',
    'One Hand Swords': 'weapon.onesword', 'Two Hand Swords': 'weapon.twosword', 'One Hand Axes': 'weapon.oneaxe', 'Two Hand Axes': 'weapon.twoaxe', 'One Hand Maces': 'weapon.onemace', 'Two Hand Maces': 'weapon.twomace' };
  const NUM = /\d+(?:\.\d+)?/g;
  const modelo = l => l.replace(NUM, '#').replace(/[+-](?=#)/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const numeros = l => (l.match(/[+-]?\d+(?:\.\d+)?/g) || []).map(Number);

  // Acha o código do atributo. Se o mercado só conhece "increased", "15% reduced" vira -15%.
  function achar(T, linha, local) {
    const tenta = (texto, sinal) => {
      const m = modelo(texto), x = T[m]; if (!x) return null;
      const ids = local && x.l || x.g || x.l, n = numeros(texto); if (!ids) return null;
      const v = !/#/.test(m) || !x.n ? null : x.n === 2 ? (n[0] + n[1]) / 2 : n[x.p || 0];
      return { ids, valor: v === null || v === undefined || Number.isNaN(v) ? null : sinal * v };
    };
    // O jogo troca singular e plural conforme o número ("an additional Arrow", "2 additional Arrows"); o mercado guarda uma forma só.
    const um = linha.replace(/\b(?:an|one) additional\b/i, '1 additional'), PAR = /\b(Arrow|Bolt|Slot|Use|Projectile)(s?)\b/i;
    const formas = [linha, um, ...(PAR.test(um) ? [um.replace(PAR, (_, p, s) => s ? p : p + 's')] : [])];
    for (const f of formas) { const r = tenta(f, 1); if (r) return r; }
    for (const f of formas.slice(1)) { const r = T[modelo(f).replace('# additional', 'an additional')]; if (r) return { ids: r.g || r.l, valor: numeros(f)[0] }; }
    return (/\breduced\b/.test(linha) ? tenta(linha.replace(/\breduced\b/, 'increased'), -1) : /\bless\b/.test(linha) ? tenta(linha.replace(/\bless\b/, 'more'), -1) : null) || null;
  }

  // Linhas que quase nunca mudam o preço: aparecem na lista, desmarcadas.
  const FRACA = /Light Radius|Attribute Requirements|Thorns|per Enemy Killed|on Kill|Stun Threshold|Life Regeneration per second|Mana Regeneration Rate|Flask Charges|Charm Charges|reduced (?:Freeze|Shock|Chill|Ignite|Bleeding|Poison)|Stun Buildup/i;
  const RES = /^\+?\d+% to (Fire|Cold|Lightning|all Elemental)(?: and (Fire|Cold|Lightning))? Resistances?$/;
  const DANO_LOCAL = /^Adds \d+ to \d+ \w+ Damage$|^\d+% increased (?:Physical Damage|Attack Speed|Elemental Damage with Attacks)$/;
  const DEFESA_LOCAL = /^\+?\d+%? (?:increased|to) (?:maximum )?(?:(?:Armour|Evasion(?: Rating)?|Energy Shield)(?:, | and )?)+$/;

  function ler(texto, T) {
    const linhas = String(texto || '').replace(/\r/g, '').split('\n').map(l => l.trim());
    const bruto = linhas.join('\n').trim();
    if (/^(?:Raridade|Classe d[eo] Item)\s*:/mi.test(bruto)) return { erro: 'portugues' };
    const partes = bruto.split(/\n?^-{4,}$\n?/m).map(p => p.split('\n').filter(Boolean)).filter(p => p.length);
    const cab = partes.shift() || [], de = k => { const l = cab.find(x => x.startsWith(k + ': ')); return l ? l.slice(k.length + 2).trim() : ''; };
    const classe = de('Item Class'), raridade = de('Rarity'), nomes = cab.filter(l => !/^(?:Item Class|Rarity): /.test(l) && !/^You cannot use this item/.test(l));
    if (!raridade || !nomes.length) return { erro: 'texto' };
    const limpo = n => n.replace(/^(?:Superior|Exceptional) /, '');
    const it = { classe, raridade, nome: nomes[0], base: limpo(nomes[1] || nomes[0]), categoria: CATEGORIA[classe] || null, nivelItem: null, quantidade: 1, nivelGema: null,
      corrompido: partes.some(p => p.includes('Corrupted')), fechado: partes.some(p => p.includes('Unidentified')), mods: [], totais: [], semCodigo: [] };
    const arma = /^weapon\./.test(it.categoria || ''), armadura = /^armour\.(?!quiver)/.test(it.categoria || ''), prop = {};
    const semPeca = !it.categoria;
    for (const p of partes) {
      let tipo = null;
      for (let i = 0; i < p.length; i++) {
        let l = p[i];
        if (/^\{.*\}$/.test(l)) { tipo = /Implicit/.test(l) ? 'implicit' : /Enchant/.test(l) ? 'enchant' : /\bRune\b|Augment/.test(l) ? 'rune' : 'explicit'; continue; } // cópia detalhada
        const x = /^([A-Z][A-Za-z ]+): (.+)$/.exec(l);
        if (x && !/^(?:Grants Skill|Allocates)/.test(l)) {
          prop[x[1]] = x[2];
          if (x[1] === 'Item Level') it.nivelItem = parseInt(x[2], 10);
          if (x[1] === 'Stack Size') it.quantidade = parseInt(x[2].replace(/[.,\s](?=\d{3})/g, ''), 10) || 1;
          if (x[1] === 'Level' && semPeca) it.nivelGema = parseInt(x[2], 10);
          continue;
        }
        const marca = /\s\((implicit|rune|enchant|fractured|desecrated|crafted|augmented|mutated)\)$/.exec(l);
        const t = marca ? marca[1] : tipo || 'explicit', tira = s => s.replace(/\s\((?:implicit|rune|enchant|fractured|desecrated|crafted|augmented|mutated)\)$/, '').replace(/(\d)\(-?[\d.]+--?[\d.]+\)/g, '$1').replace(/ — Unscalable Value$/, '');
        // Um atributo pode ocupar até três linhas: tenta a junção mais longa primeiro.
        let a = null, usou = 1;
        for (let q = Math.min(3, p.length - i); q >= 1 && !a; q--) { const junta = p.slice(i, i + q).map(tira).join(' '); a = achar(T, junta, arma || armadura); if (a) { l = junta; usou = q; } }
        if (!a) { if ((marca || tipo) && !semPeca) it.semCodigo.push(tira(l)); continue; }
        i += usou - 1;
        const r = RES.exec(l), m = { linha: l, tipo: ['implicit', 'rune', 'enchant'].includes(t) ? t : 'explicit', ids: a.ids, valor: a.valor, res: r ? (r[1] === 'all Elemental' ? 3 : r[2] ? 2 : 1) * a.valor : 0 };
        m.coberta = m.tipo !== 'implicit' && (arma && DANO_LOCAL.test(l) || armadura && DEFESA_LOCAL.test(l)); // já conta no total da peça
        it.mods.push(m);
      }
    }
    // Totais da peça: é por eles que arma de ataque e armadura são comparadas.
    const faixa = k => { let s = 0; for (const f of String(prop[k] || '').matchAll(/(\d+)-(\d+)/g)) s += (Number(f[1]) + Number(f[2])) / 2; return s; };
    const aps = parseFloat(prop['Attacks per Second']) || 0;
    if (arma && aps) {
      const fis = faixa('Physical Damage') * aps, ele = (['Elemental Damage', 'Fire Damage', 'Cold Damage', 'Lightning Damage', 'Chaos Damage'].reduce((s, k) => s + faixa(k), 0)) * aps;
      if (fis + ele > 0) it.totais.push(fis >= ele * 2 ? { id: 'pdps', valor: Math.round(fis), nome: 'de dano físico por segundo' } : { id: 'dps', valor: Math.round(fis + ele), nome: 'de dano por segundo' });
    }
    if (armadura) for (const [k, id, nome] of [['Armour', 'ar', 'de armadura'], ['Evasion Rating', 'ev', 'de evasão'], ['Energy Shield', 'es', 'de escudo de energia']]) { const v = parseInt(String(prop[k] || '').replace(/[.,](?=\d{3})/g, ''), 10); if (v) it.totais.push({ id, valor: v, nome }); }
    // Varinha, cajado e cetro de magia valem pelos atributos, não pelo dano de bater.
    if (/wand|\.staff|sceptre/.test(it.categoria || '')) { it.totais = []; for (const m of it.mods) m.coberta = false; }
    it.res = it.mods.filter(m => m.res && m.tipo !== 'rune').reduce((s, m) => s + m.res, 0);
    for (const m of it.mods) m.marcado = m.tipo === 'explicit' && !m.coberta && !m.res && !FRACA.test(m.linha) && !['Unique', 'Normal'].includes(raridade);
    return it;
  }

  // exigencia: 'perto' aceita 10% a menos e, com mais de três atributos, deixa faltar um; 'folga' aceita 25% a menos e deixa faltar mais um.
  // Pedir todos de um item bom é pedir um clone: a busca viria vazia.
  function busca(it, exigencia, usar) {
    const u = usar || { mods: it.mods.map(m => m.marcado), totais: it.totais.map(() => it.raridade !== 'Unique'), res: it.res > 0 && it.raridade !== 'Unique' };
    const k = exigencia === 'folga' ? 0.75 : 0.9, piso = v => { const x = Math.abs(v) < 10 ? Math.floor(v * 10 * k) / 10 : Math.floor(v * k); return Number.isInteger(v) && v > 0 && v < 10 ? Math.max(1, exigencia === 'folga' ? v - 1 : v) : x; };
    const filtro = (id, v) => v === null ? { id } : v < 0 ? { id, value: { max: Math.ceil(v * k) } } : { id, value: { min: piso(v) } };
    const q = { status: { option: 'securable' }, stats: [{ type: 'and', filters: [] }], filters: {} }, unico = it.raridade === 'Unique';
    if (unico) { q.name = it.nome; q.type = it.base; }
    else if (it.raridade === 'Normal' || !it.categoria) { q.type = it.base; if (it.categoria && it.nivelItem) q.filters.misc_filters = { filters: { ilvl: { min: it.nivelItem } } }; }
    const tipo = {}; if (!unico && it.categoria) tipo.category = { option: it.categoria };
    if (it.categoria && !unico) tipo.rarity = { option: it.raridade === 'Normal' ? 'normal' : 'nonunique' };
    if (Object.keys(tipo).length) q.filters.type_filters = { filters: tipo };
    const tot = it.totais.filter((_, i) => u.totais[i]);
    if (tot.length) q.filters.equipment_filters = { filters: Object.fromEntries(tot.map(t => [t.id, { min: Math.floor(t.valor * k) }])) };
    if (!it.corrompido && it.categoria) (q.filters.misc_filters ??= { filters: {} }).filters.corrupted = { option: 'false' };
    if (u.res) q.stats[0].filters.push(filtro('pseudo.pseudo_total_elemental_resistance', it.res));
    const quer = it.mods.filter((_, i) => u.mods[i]);
    const falta = Math.min(quer.length - 1, (quer.length > 3 ? 1 : 0) + (exigencia === 'folga' ? 1 : 0));
    if (falta > 0) q.stats.push({ type: 'count', value: { min: quer.length - falta }, filters: quer.flatMap(m => m.ids.map(id => filtro(codigo(m, id), m.valor))) });
    else for (const m of quer) { const f = m.ids.map(id => filtro(codigo(m, id), m.valor)); if (f.length === 1) q.stats[0].filters.push(f[0]); else q.stats.push({ type: 'count', value: { min: 1 }, filters: f }); }
    return q;
  }
  const codigo = (m, id) => /\./.test(id) ? id : (m.tipo === 'rune' ? 'rune' : m.tipo === 'explicit' ? 'explicit' : m.tipo) + '.' + id;

  // Preço já publicado para o que não depende de atributo: moeda, runa, essência, gema, único.
  function precoPronto(it, tabela) {
    if (!tabela || ['Rare', 'Magic'].includes(it.raridade)) return null;
    const chaves = it.raridade === 'Unique' ? (it.fechado ? [] : [it.nome + '|' + it.base, it.nome]) : it.categoria ? [] : [...(it.nivelGema ? [`${it.nome} (Level ${it.nivelGema})`] : []), it.nome, it.base];
    for (const c of chaves) if (Object.hasOwn(tabela, c) && typeof tabela[c] === 'number') return tabela[c];
    return null;
  }

  const api = { ler, busca, achar, precoPronto, modelo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Valor = api;
})(typeof window !== 'undefined' ? window : globalThis);
