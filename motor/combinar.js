// Melhorar a build tem cinco caminhos: ficar como está, só itens, só gemas, só árvore, ou tudo junto. Somar tudo nem sempre é o melhor:
// uma etapa pode desfazer a outra. Aqui os cinco são comparados na mesma régua, e um que piora o personagem nunca é o recomendado.
(function (raiz, fazer) { if (typeof module === 'object' && module.exports) module.exports = fazer(); else raiz.Combinar = fazer(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const NOMES = { hoje: 'Ficar como está', itens: 'Só itens e joias', gemas: 'Só gemas de suporte', arvore: 'Só árvore', tudo: 'Tudo junto' };
  const TOLERA = 0.005; // meio por cento: abaixo disso é arredondamento
  const num = x => Number.isFinite(x) ? x : 0;
  const pct = (x, y) => y > 0 ? 100 * (x / y - 1) : null;
  // Por que um caminho não serve; null se serve.
  function defeito(x, h) {
    if (!(x.dps > 0) && h.dps > 0) return 'a habilidade deixa de causar dano';
    if (num(x.falta) > num(h.falta) + 0.01) return 'passa a faltar atributo';
    if (Math.min(0, num(x.espiritoLivre)) < Math.min(0, num(h.espiritoLivre))) return 'passa a faltar Espírito';
    const d = x.dps < (1 - TOLERA) * h.dps, v = x.ehp < (1 - TOLERA) * h.ehp, menos = x.dps <= (1 + TOLERA) * h.dps, menosV = x.ehp <= (1 + TOLERA) * h.ehp;
    if (d && menosV || v && menos) return 'perde dano ou defesa e não ganha nada em troca';
    if (!d && !v && menos && menosV) return 'não muda nada que a conta veja';
    return null;
  }
  // r: { hoje, itens, gemas, arvore, tudo }, cada um com { dps, ehp, nota, falta, espiritoLivre }. O que faltar fica marcado como não calculado.
  function comparar(r) {
    const h = r.hoje, ids = Object.keys(NOMES); if (!h) return null;
    const lista = ids.map(id => { const x = r[id]; if (!x) return { id, nome: NOMES[id], falhou: true, motivo: 'não foi calculado' };
      return { id, nome: NOMES[id], dps: x.dps, ehp: x.ehp, nota: num(x.nota), dano: pct(x.dps, h.dps), defesa: pct(x.ehp, h.ehp), motivo: id === 'hoje' ? null : defeito(x, h) }; });
    const servem = lista.filter(x => x.id !== 'hoje' && !x.motivo && x.nota > num(h.nota) + 1e-6).sort((a, b) => b.nota - a.nota || ids.indexOf(a.id) - ids.indexOf(b.id));
    for (const x of lista) if (x.id !== 'hoje' && !x.motivo && !servem.includes(x)) x.motivo = 'no equilíbrio entre dano e defesa, fica abaixo de hoje';
    const melhor = servem[0] || lista[0];
    return { melhor: melhor.id, lista, parcial: lista.some(x => x.falhou) };
  }
  return { NOMES, comparar, defeito };
});
