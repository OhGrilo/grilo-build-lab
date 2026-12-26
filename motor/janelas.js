// Dano sustentado e dano de rajada. Uma habilidade que gasta recurso (cargas, Combo, Glory) bate muito no começo e depois junta de novo.
// ciclo: a volta completa medida pelo motor (pob/grilo-ciclo.lua). Sem ciclo, a habilidade bate igual o tempo todo.
(function (raiz) {
  'use strict';
  function janelas(dps, ciclo) {
    if (!ciclo || ciclo.semFonte || !(ciclo.segundos > 0) || !(ciclo.junta > 0)) return { sustentado: dps, em10: dps, em30: dps, semCarga10: dps, pico: dps, igual: true };
    // Habilidade que fica ligada (o disco da Sandblast): ela bate junto com os golpes que recarregam, e não no lugar deles.
    if (ciclo.dura > 0) {
      const v = ciclo.segundos, k = ciclo.dps > 0 ? dps / ciclo.dps : 1, lig = Math.min(v, ciclo.dura), disco = k * ciclo.dela * v / lig, golpe = k * Math.max(0, ciclo.dps - ciclo.dela) * v / ciclo.junta, junto = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
      const usa = Math.max(0, v - ciclo.junta), soma = (T, cheio) => { let d = 0; const t0 = cheio ? 0 : ciclo.junta; if (!cheio) d += golpe * Math.min(T, ciclo.junta); for (let t = t0; t < T; t += v) d += disco * junto(0, T, t, t + lig) + golpe * junto(0, T, t + usa, t + v); return d / T; };
      return { sustentado: dps, em10: soma(10, true), em30: soma(30, true), semCarga10: soma(10, false), pico: disco + golpe, segundos: v, igual: false };
    }
    const v = ciclo.segundos, k = ciclo.dps > 0 ? dps / ciclo.dps : 1, usa = Math.min(v, Math.max(ciclo.usa, 0.01, ciclo.dura || 0)), solta = k * ciclo.dela * v / usa, resto = v - usa, junta = resto > 0 ? k * Math.max(0, ciclo.dps - ciclo.dela) * v / resto : 0;
    // média de dano nos primeiros T segundos. cheio: já entra com o recurso junto.
    const media = (T, cheio) => { let t = 0, d = 0, gasta = cheio && true; while (t < T - 1e-9) { const dura = Math.min(gasta ? usa : resto, T - t); d += dura * (gasta ? solta : junta); t += dura; if (!(dura > 0)) { if (!(usa > 0 && resto >= 0)) break; } gasta = !gasta; } return d / T; };
    return { sustentado: dps, em10: media(10, true), em30: media(30, true), semCarga10: media(10, false), pico: solta, segundos: v, igual: false };
  }
  const api = { janelas }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Janelas = api;
})(typeof window !== 'undefined' ? window : globalThis);
