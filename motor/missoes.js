// Grilo Build Lab — recompensas das missões: pontos de passiva e Espírito.
(function (raiz) {
  'use strict';

  // Último ato concluído: o informado (0 a 7) ou uma estimativa pelo nível.
  function atoConcluido(M, nivel, informado) {
    if (Number.isInteger(informado) && informado >= 0 && informado <= 7) return { ato: informado, estimado: false };
    let ato = 0;
    for (const [n, a] of M.atoPorNivel) if (nivel >= n) ato = a;
    return { ato, estimado: true };
  }

  // Soma das recompensas das missões até o ato concluído.
  function recompensas(M, ato) {
    const feitas = M.lista.filter(q => q.ato <= ato);
    return {
      passivas: feitas.reduce((s, q) => s + (q.passivas || 0), 0),
      espirito: feitas.reduce((s, q) => s + (q.espirito || 0), 0),
      feitas
    };
  }

  // Pontos de passiva totais: nível − 1 + pontos de missão. Os de missão também servem de pontos de conjunto.
  function pontosTotais(M, nivel, ato) {
    const r = recompensas(M, ato);
    return { nivel: Math.max(0, nivel - 1), missao: r.passivas, total: Math.max(0, nivel - 1) + r.passivas };
  }

  const api = { atoConcluido, recompensas, pontosTotais };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Missoes = api;
})(typeof window !== 'undefined' ? window : globalThis);
