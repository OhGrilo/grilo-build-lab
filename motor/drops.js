// PQP — drops: o aviso rápido de um item (leva, confere ou larga) e o filtro de itens com os preços do dia.
// Só faz conta. Quem lê o Ctrl+C, busca preço e grava arquivo é o servidor.
(function (raiz) {
  'use strict';
  const Valor = typeof module !== 'undefined' && module.exports ? require('./valor.js') : raiz.Valor;

  // ---------- aviso de um item ----------
  // Peso de cada atributo para quem compra. Raro não tem preço fixo: isto é uma estimativa, e na dúvida o aviso é "confere".
  const PESOS = [
    [/^\+?\d+ to Level of all .*Skills/, 2.5], [/Movement Speed/, 2], [/to Spirit$/, 2], [/additional (?:Arrow|Projectile)|Arrows?$/, 2], [/of Damage as Extra/, 2],
    [/increased Physical Damage$/, 2], [/^Adds .* (?:Fire|Cold|Lightning|Physical|Chaos) Damage$/, 1.5], [/(?:increased|more) (?:Spell|Elemental|Fire|Cold|Lightning|Chaos|Spell Physical) Damage/, 1.5],
    [/to maximum Life$/, 1.5], [/to maximum Energy Shield$/, 1.5], [/to all Elemental Resistances/, 1.5], [/(?:Attack|Cast) Speed/, 1.5], [/Critical (?:Hit Chance|Damage Bonus|Spell)/, 1.5], [/^Adds .* to Attacks$/, 1.5],
    [/^\+?\d+% increased .*(?:Armour|Evasion|Energy Shield)/, 1.5], [/Deflection Rating|Armour also applies/, 1.5], [/Rarity of Items/, 1.5], [/Elemental Damage with Attacks/, 1.5], [/maximum .* Resistance/, 2],
    [/to Chaos Resistance/, 1], [/to (?:Fire|Cold|Lightning) Resistance/, 1], [/to maximum Mana$/, 0.75], [/to (?:Strength|Dexterity|Intelligence|all Attributes)$/, 0.5]];
  const pesoDe = l => { const p = PESOS.find(([r]) => r.test(l)); return p ? p[1] : 0; };
  // Cada atributo vale o peso inteiro perto do máximo do jogo, metade no meio do caminho e nada quando é fraco.
  function forca(it, faixas) {
    const F = faixas[it.categoria]; if (!F) return null;
    let nota = 0; const fortes = [];
    for (const m of it.mods) {
      if (m.tipo !== 'explicit') continue;
      const limpa = m.linha.replace(/\s\((?:fractured|desecrated|crafted|augmented|mutated)\)$/, '').replace(/(\d)\(-?[\d.]+--?[\d.]+\)/g, '$1'), topo = F[Valor.modelo(limpa)], p = pesoDe(limpa); if (!topo || !p) continue;
      const n = (limpa.match(/\d+(?:\.\d+)?/g) || []).map(Number), v = / to \d/.test(limpa) && n.length > 1 ? (n[0] + n[1]) / 2 : n[0], r = v / topo;
      const f = r >= 0.75 ? 1 : r >= 0.5 ? 0.5 : 0; nota += p * f; if (f === 1 && p >= 1) fortes.push(limpa);
    }
    if (it.categoria === 'armour.boots' && !it.mods.some(m => /Movement Speed/.test(m.linha))) nota -= 1.5;
    return { nota, fortes };
  }
  const LEVA = 5.5, CONFERE = 3;
  // tabela: preços em Divine; minimo: em Divine. Devolve { aviso: 'leva'|'confere'|'larga'|'identifique', porque, preco? }.
  function avaliar(it, { tabela, minimo, faixas }) {
    if (it.erro) return null;
    if (it.fechado) return { aviso: 'identifique', porque: it.raridade === 'Unique' ? 'Único sem identificar: a base serve a mais de um.' : 'Sem identificar: o valor depende dos atributos.' };
    const p = Valor.precoPronto(it, tabela);
    if (p !== null) {
      const total = p * it.quantidade, unico = it.raridade === 'Unique';
      return { aviso: total >= minimo ? 'leva' : unico && total >= minimo / 3 ? 'confere' : 'larga', preco: p, total, porque: unico ? 'É o preço comum deste único. Com atributos muito altos vale mais.' : it.quantidade > 1 ? `Preço dos ${it.quantidade} juntos.` : 'Preço do poe.ninja.' };
    }
    if (it.raridade === 'Unique' || !it.categoria) return { aviso: 'confere', porque: tabela ? 'O poe.ninja não tem preço para este item.' : 'Os preços não carregaram.' };
    if (it.raridade === 'Normal') return /^(?:Exceptional) /.test(it.nome) ? { aviso: 'confere', porque: 'Base excepcional.' } : { aviso: 'larga', porque: 'Item branco comum.' };
    const f = forca(it, faixas); if (!f) return { aviso: 'confere', porque: 'Não sei avaliar este tipo de peça só pelos atributos.' };
    const lista = f.fortes.length ? 'Atributos fortes: ' + f.fortes.slice(0, 4).join(' · ') : 'Nenhum atributo forte.';
    if (it.raridade === 'Magic') return { aviso: f.fortes.length >= 2 || f.nota >= 2.5 ? 'confere' : 'larga', porque: lista, estimado: true };
    return { aviso: f.nota >= LEVA ? 'leva' : f.nota >= CONFERE ? 'confere' : 'larga', porque: lista, estimado: true, nota: f.nota };
  }

  // Preço pelos anúncios parecidos. O mais barato costuma ser isca ou erro, então vale o do meio entre os cinco primeiros.
  // anuncios: { total, precos: [{ valor, moeda }] }. Devolve em Divine, ou null se nenhum preço der para converter.
  function precoDosAnuncios(anuncios, cambio) {
    const em = { divine: 1, exalted: cambio && 1 / cambio.exalted, chaos: cambio && 1 / cambio.chaos };
    const l = anuncios.precos.map(p => p.valor * (em[p.moeda] || NaN)).filter(Number.isFinite).sort((a, b) => a - b).slice(0, 5); if (!l.length) return null;
    return { valor: l[Math.floor((l.length - 1) / 2)], de: l[0], ate: l[l.length - 1], quantos: l.length, total: anuncios.total };
  }

  // ---------- filtro do jogo ----------
  const FAIXAS = [ // do mais valioso para o menos
    { id: 'fortuna', nome: '1 Divine ou mais', de: () => 1, som: 6, fundo: '255 255 255 255', texto: '200 0 0 255', borda: '200 0 0 255', tam: 45, cor: 'Red', forma: 'Star', mapa: 0 },
    { id: 'alto', nome: 'um décimo de Divine ou mais', de: min => Math.max(0.1, min), som: 1, fundo: '150 60 0 255', texto: '255 255 255 255', borda: '255 200 60 255', tam: 43, cor: 'Orange', forma: 'Diamond', mapa: 1 },
    { id: 'minimo', nome: 'acima do seu mínimo', de: min => min, som: 2, fundo: '10 70 40 250', texto: '255 255 255 255', borda: '90 230 150 255', tam: 40, cor: 'Green', forma: 'Circle', mapa: 1 }];
  const PILHAS = [1, 2, 3, 5, 10, 20]; // montes: 10 moedas baratas juntas podem passar do mínimo
  const aspas = l => l.map(x => `"${x}"`).join(' ');
  function bloco(f, conds, quem) {
    return [`Show # PQP: ${quem}, ${f.nome}`, ...conds.map(c => '\t' + c), `\tSetFontSize ${f.tam}`, `\tSetTextColor ${f.texto}`, `\tSetBorderColor ${f.borda}`, `\tSetBackgroundColor ${f.fundo}`, `\tPlayAlertSound ${f.som} 300`, `\tPlayEffect ${f.cor}`, `\tMinimapIcon ${f.mapa} ${f.cor} ${f.forma}`, ''].join('\n');
  }
  // validos: nomes de item que o jogo conhece. Um nome errado faz o jogo recusar o arquivo inteiro, então o que não está na lista fica de fora.
  function montarFiltro({ itens, liga, minimo, validos, junto, esconder, quando }) {
    const unicos = new Map(), nomesUnicos = new Set(), moedas = [], gemas = [], fora = [];
    for (const [k, v] of Object.entries(itens)) if (k.includes('|')) { const [nome, base] = k.split('|'); nomesUnicos.add(nome); if (validos.has(base)) { if (!unicos.has(base)) unicos.set(base, []); unicos.get(base).push(v); } else if (!fora.includes(base)) fora.push(base); }
    for (const [k, v] of Object.entries(itens)) {
      if (k.includes('|') || nomesUnicos.has(k)) continue;
      const g = /^(Uncut (?:Skill|Spirit|Support) Gem) \(Level (\d+)\)$/.exec(k);
      if (g) gemas.push({ base: g[1], nivel: Number(g[2]), v }); else if (validos.has(k) && !/["\n\r]/.test(k)) moedas.push({ nome: k, v }); else fora.push(k);
    }
    const out = [`# PQP: filtro com os preços da liga ${String(liga).replace(/[\r\n]/g, ' ')}`, `# Feito em ${quando}. Gere de novo no PQP para atualizar os preços.`, '# This product isn\'t affiliated with or endorsed by Grinding Gear Games in any way.', ''];
    const conta = { fortuna: 0, alto: 0, minimo: 0 }, usadas = new Set();
    for (const [i, f] of FAIXAS.entries()) {
      const piso = f.de(minimo); if (i === 0 ? false : piso >= FAIXAS[i - 1].de(minimo)) continue;
      const serve = v => v >= piso;
      for (const n of PILHAS) {
        const l = moedas.filter(m => serve(m.v * n) && !usadas.has(f.id + m.nome)); if (!l.length) continue;
        for (const m of l) usadas.add(f.id + m.nome); if (n === 1) conta[f.id] += l.filter(m => i === 0 || m.v < FAIXAS[i - 1].de(minimo)).length;
        out.push(bloco(f, [...(n > 1 ? [`StackSize >= ${n}`] : []), `BaseType == ${aspas(l.map(m => m.nome).sort())}`], n > 1 ? `montes de ${n}` : 'moedas e outros'));
      }
      for (const b of ['Uncut Skill Gem', 'Uncut Spirit Gem', 'Uncut Support Gem']) for (const g of gemas.filter(x => x.base === b && serve(x.v))) out.push(bloco(f, [`GemLevel ${g.nivel}`, `BaseType "${b}"`], `gema nível ${g.nivel}`));
      // Único cai sem nome: a base só garante o valor se todos os únicos dela valem. O som forte fica para esses.
      const certos = [...unicos].filter(([, v]) => serve(Math.min(...v))).map(([b]) => b).sort();
      if (certos.length) out.push(bloco(f, ['Rarity Unique', `BaseType == ${aspas(certos)}`], 'únicos'));
    }
    const talvez = [...unicos].filter(([, v]) => Math.max(...v) >= Math.max(0.5, minimo)).map(([b]) => b).sort();
    if (talvez.length) out.push(bloco({ nome: 'algum único desta base vale bem', tam: 42, texto: '255 255 255 255', borda: '220 130 40 255', fundo: '90 45 10 255', som: 3, cor: 'Brown', forma: 'Star', mapa: 1 }, ['Rarity Unique', `BaseType == ${aspas(talvez)}`], 'único que pode valer'));
    const fraco = moedas.filter(m => m.v * PILHAS.at(-1) < minimo && m.nome !== 'Gold').map(m => m.nome).sort();
    if (fraco.length) out.push([`${esconder ? 'Hide' : 'Show'} # PQP: nem 20 juntos chegam no seu mínimo`, `\tBaseType == ${aspas(fraco)}`, '\tSetFontSize 28', '\tSetBackgroundColor 0 0 0 120', ''].join('\n'));
    if (junto) out.push('# Daqui para baixo vale o filtro que você já usava, sem nenhuma mudança.', `Import "${junto}"`, '');
    else out.push('Show # PQP: raros de nível alto', '\tRarity Rare', '\tItemLevel >= 75', '\tSetFontSize 38', '\tSetBorderColor 255 255 120 200', '',
      `${esconder ? 'Hide' : 'Show'} # PQP: brancos e azuis comuns nos mapas`, '\tRarity <= Magic', '\tAreaLevel >= 65', '\tQuality < 10', '\tClass == "Amulets" "Belts" "Body Armours" "Boots" "Bows" "Bucklers" "Crossbows" "Foci" "Gloves" "Helmets" "One Hand Maces" "Quarterstaves" "Quivers" "Rings" "Sceptres" "Spears" "Staves" "Two Hand Maces" "Wands"', '\tSetFontSize 28', '');
    return { texto: out.join('\r\n').replace(/\r?\n/g, '\r\n'), conta, fora, moedas: moedas.length, bases: unicos.size, talvez: talvez.length };
  }
  const api = { avaliar, precoDosAnuncios, forca, montarFiltro, pesoDe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Drops = api;
})(typeof window !== 'undefined' ? window : globalThis);
