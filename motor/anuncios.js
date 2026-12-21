// Grilo Build Lab — lê a página de resultados do mercado oficial que a pessoa copiou (Ctrl+A, Ctrl+C) e separa os anúncios.
// Não acessa o mercado: só lê o texto colado. Cada anúncio começa no nome da base, e tudo até a próxima base é dele,
// então a ordem de preço, vendedor e botões dentro do anúncio não importa.
(function (raiz) {
  'use strict';
  const MOEDA = { divine: 'divine', exalted: 'exalted', chaos: 'chaos' };
  // Tira o que a página põe em volta do atributo: nível do afixo (P2, S1) e faixa sorteada [40—49].
  const limpa = l => l.replace(/[\u200b\ufeff]/g, '').replace(/[\u2212\u2013\u2014]/g, '-').replace(/\[[^\]]*\]/g, ' ').replace(/(\d)\((?:-?[\d.]+)-(?:-?[\d.]+)\)/g, '$1').replace(/\s\((?:augmented|implicit|explicit|crafted|fractured|desecrated|enchant|rune)\)$/i, '')
    .replace(/^\s*(?:[PS]\d{1,2}(?:\s*\+\s*[PS]\d{1,2})*\s+|[PS]\d(?=[+\d-]))/, '').replace(/\s*(?:\b[PS]\d{1,2}(?:\s*\+\s*[PS]\d{1,2})*)\s*$/, '').replace(/\s+/g, ' ').trim();
  const numero = s => Number(s.replace(',', '.'));

  function preco(texto) {
    const i = texto.search(/\b(?:Asking|Exact) Price\b/i), t = i >= 0 ? texto.slice(i) : texto;
    const m = /(\d+(?:[.,]\d+)?)\s*(?:[×x]\s*)?(Divine|Exalted|Chaos)(?: Orbs?)?\b/i.exec(t);
    if (m) return { valor: numero(m[1]), moeda: MOEDA[m[2].toLowerCase()] };
    const o = /(\d+(?:[.,]\d+)?)\s*[×x]\s*((?![^\n]*#\d|Listed|Travel|Direct|Online|Offline|IGN|Fee)[A-Z][A-Za-z' ]{3,40})?/.exec(t); // outra moeda, ou só a figura dela
    return o ? { valor: numero(o[1]), moeda: o[2] ? 'outra' : null, nome: (o[2] || '').trim() } : null;
  }

  // Devolve { total, anuncios: [{ posicao, nome, base, linhas, vendedor, preco, topo, corrompido }] }. `topo` + `linhas` formam o texto que o cálculo lê.
  function ler(pagina, bases, T, achar, unico) {
    const tem = new Set(bases), L = String(pagina || '').replace(/\r/g, '').split(/[\n\t]/).map(limpa).filter(Boolean);
    const semQualidade = l => l.replace(/^(?:Superior|Exceptional) /, ''), inicios = [];
    L.forEach((l, i) => { const b = semQualidade(l); if (i && tem.has(b)) inicios.push({ i, base: b, nome: L[i - 1] }); });
    if (!inicios.length) { // nome e base na mesma linha
      const por = [...bases].sort((a, b) => b.length - a.length);
      L.forEach((l, i) => { if (/[:\d]/.test(l) || l.length > 90) return; const b = por.find(x => l.endsWith(' ' + x)); if (b) inicios.push({ i, base: b, nome: l.slice(0, -b.length - 1) }); });
    }
    const out = [], vistos = new Set(); let total = 0;
    inicios.forEach((c, k) => {
      const parte = L.slice(c.i + 1, k + 1 < inicios.length ? inicios[k + 1].i : L.length), usadas = new Set();
      for (let i = 0; i < parte.length; i++) {
        if (/^[A-Z][A-Za-z ]+:/.test(parte[i]) && !/^(?:Grants Skill|Allocates|Bonded)/.test(parte[i])) continue;
        for (let q = Math.min(3, parte.length - i); q >= 1; q--) if (achar(T, parte.slice(i, i + q).join(' '), true)) { for (let j = 0; j < q; j++) usadas.add(i + j); i += q - 1; break; }
      }
      const idx = [...usadas], ini = Math.min(...idx), fim = Math.max(...idx), resto = parte.filter((_, i) => !usadas.has(i)), t = resto.join('\n');
      const v = /[^\s#:]{2,60}#\d{3,6}\b/.exec(t), p = preco(t);
      if (!v && !p) return; // nome de base solto no filtro da página
      total++;
      if (!idx.length || /^Unidentified$/m.test(t)) return;
      // Linha com cara de atributo que a lista do mercado não conhece: vai junto, para o cálculo avisar que não mediu.
      const linhas = parte.filter((l, i) => usadas.has(i) || i > ini && i < fim && /[a-z]/.test(l) && l.split(' ').length > 2 && !/:/.test(l)), id = [v && v[0], c.nome, ...linhas].join('|');
      if (vistos.has(id)) return; vistos.add(id);
      const q = /Quality(?: \([^)]*\))?:?\s*\+?(\d+)%/.exec(t), n = /Item Level:?\s*(\d+)/.exec(t);
      const topo = [`Rarity: ${unico ? 'Unique' : 'Rare'}`, c.nome, c.base, '--------', ...(q ? [`Quality: +${q[1]}%`, '--------'] : []), `Item Level: ${n ? n[1] : 80}`].join('\n');
      out.push({ posicao: total, nome: c.nome, base: c.base, linhas, vendedor: v ? v[0] : null, preco: p, topo, corrompido: /^Corrupted$/m.test(t) });
    });
    return { total, anuncios: out };
  }

  // Converte para Divine. Sem câmbio, só serve quando a moeda é a mesma do limite.
  const emDivine = (p, c) => !p || !p.moeda || p.moeda === 'outra' ? null : p.moeda === 'divine' ? p.valor : c && c[p.moeda] > 0 ? p.valor / c[p.moeda] : null;
  function cabe(p, limite, c) {
    if (!p || p.moeda === 'outra') return null;
    if (!p.moeda || p.moeda === limite.moeda) return p.valor <= limite.valor;
    const a = emDivine(p, c), b = emDivine(limite, c); return a === null || b === null ? null : a <= b * 1.001;
  }
  // Dentro do limite e sem desligar nada: a que mais ajuda. Quem entrega 97% do ganho por menos passa na frente.
  function escolher(l, limite, c) {
    const caros = l.filter(x => cabe(x.preco, limite, c) === false), semPreco = l.filter(x => cabe(x.preco, limite, c) === null), no = l.filter(x => cabe(x.preco, limite, c));
    const custo = x => x.preco.moeda ? emDivine(x.preco, c) ?? x.preco.valor : emDivine({ valor: x.preco.valor, moeda: limite.moeda }, c) ?? x.preco.valor;
    const boas = no.filter(x => !x.graves && x.v > 0.005).sort((a, b) => b.v - a.v || custo(a) - custo(b)), topo = boas[0];
    const melhor = topo ? boas.filter(x => x.v >= 0.97 * topo.v).sort((a, b) => custo(a) - custo(b) || b.v - a.v)[0] : null;
    return { melhor, topo, outras: boas.filter(x => x !== melhor), caros, semPreco, graves: no.filter(x => x.graves), piores: no.filter(x => !x.graves && x.v <= 0.005) };
  }
  const api = { ler, preco, escolher, limpa };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Anuncios = api;
})(typeof window !== 'undefined' ? window : globalThis);
