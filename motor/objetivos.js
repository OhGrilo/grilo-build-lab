// A melhor build da ascensão para cada objetivo: chefe, mapas, sobrevivência e equilíbrio. Uma lista só e uma nota só escondem a build que ganha em
// outra coisa. Usa apenas as builds que passaram pela conta inteira; popularidade não entra. Nada aqui é cálculo novo: escolhe entre números medidos.
'use strict';
const L = require('../otimizador/lista.js'), { janelas } = require('./janelas.js');
const MINIMO = 15000, METADE = 0.5; // vida efetiva de quem ainda aguenta o chefe; dano que uma build de defesa ainda precisa ter
const AREA = /\bAoE\b|\bChaining\b|\bNova\b/;
const OBJETIVOS = {
  rajada: { nome: 'Primeiros 10 segundos', regra: 'mais dano na abertura, chegando com as cargas prontas' },
  chefe: { nome: 'Chefe', regra: `mais dano num alvo só, com pelo menos ${MINIMO.toLocaleString('pt-BR')} de vida efetiva` },
  mapas: { nome: 'Mapas', regra: 'melhor equilíbrio entre as que acertam em área', estimado: 'O cálculo mede um alvo só. A limpeza de mapa é estimada pelo tipo da habilidade.' },
  sobrevivencia: { nome: 'Sobrevivência', regra: 'mais vida efetiva, com pelo menos metade do dano da mais equilibrada' },
  equilibrio: { nome: 'Equilíbrio', regra: 'a melhor soma de dano e vida efetiva' }
};
// resultados: os arquivos por arma de uma ascensão. Devolve { chefe, mapas, sobrevivencia, equilibrio }, cada um com a build ou null.
function escolher(resultados) {
  const l = [];
  for (const r of resultados) if (r && r.vencedor) for (const f of [{ ...r.vencedor, ...L.comEfeitos(r.vencedor) }, ...(r.finais || []).slice(1)]) {
    if (L.falta(f) || (f.ciclo && f.ciclo.semFonte) || !(f.dps > 0) || !(f.ehp > 0)) continue;
    l.push({ arma: f.arma, gema: f.gema, pacote: f.pacote || null, vida1: !!f.vida1, dps: Math.round(f.dps), ehp: Math.round(f.ehp), nota: L.notaDe(f), em10: Math.round(janelas(f.dps, f.ciclo).em10), area: AREA.test(f.tags || ''), buscaDe: r.escolha && r.escolha.arma || f.arma, campea: f.gema === r.vencedor.gema && !!f.vida1 === !!r.vencedor.vida1 && (f.pacote || '') === (r.vencedor.pacote || '') });
  }
  const maior = (x, por) => x.reduce((m, y) => !m || por(y) > por(m) ? y : m, null), eq = maior(l, x => x.nota);
  if (!eq) return null;
  return { equilibrio: eq, rajada: maior(l.filter(x => x.ehp >= MINIMO), x => x.em10), chefe: maior(l.filter(x => x.ehp >= MINIMO), x => x.dps) || maior(l, x => x.dps), mapas: maior(l.filter(x => x.area), x => x.nota), sobrevivencia: maior(l.filter(x => x.dps >= METADE * eq.dps), x => x.ehp) };
}
module.exports = { OBJETIVOS, escolher, MINIMO, METADE };
