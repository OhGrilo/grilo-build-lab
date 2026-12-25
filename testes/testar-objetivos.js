// Chefe, mapas, sobrevivência e equilíbrio saem separados e cada um obedece à própria regra, em todas as ascensões.
'use strict';
const fs = require('fs'), path = require('path'), R = p => path.join(__dirname, '..', p), L = require(R('otimizador/lista.js')), O = require(R('motor/objetivos.js'));
let ok = 0, dif = 0; const falhas = [], teste = (n, c) => { if (c) ok++; else falhas.push(n); };
const f = (gema, dps, ehp, tags = 'Attack', mais = {}) => ({ gema, arma: 'bow', dps, ehp, tags, ...mais }), r = (...x) => ({ vencedor: x[0], finais: x });
let x = O.escolher([r(f('Meio', 60000, 40000), f('Forte', 90000, 16000), f('Fraca de vida', 200000, 9000), f('Muro', 31000, 90000), f('Muro sem dano', 5000, 300000), f('Área', 50000, 30000, 'Attack, AoE'))]);
teste('chefe: a de mais dano que aguenta', x.chefe.gema === 'Forte'); teste('defesa: não vale quem não mata', x.sobrevivencia.gema === 'Muro'); teste('mapas: só quem acerta em área', x.mapas.gema === 'Área');
x = O.escolher([r(f('A', 10, 20000), f('Falta', 99999, 99999, 'AoE', { faltaAtributos: 5 }))]); teste('build que não fecha atributo não ganha nada', x.chefe.gema === 'A' && x.mapas === null); teste('sem resultado: nada', O.escolher([]) === null);
for (const [c, a] of L.ASCENSOES) {
  const rs = Object.keys(L.ARMA_NOME).map(w => { try { return JSON.parse(fs.readFileSync(L.arquivo(c, a, w, '*'), 'utf8')); } catch { return null; } }), o = O.escolher(rs);
  teste(`${a}: falta um objetivo`, o && ['chefe', 'mapas', 'sobrevivencia', 'equilibrio'].every(k => o[k])); if (!o) continue;
  teste(`${a}: chefe tem menos dano que o equilíbrio`, o.equilibrio.ehp < O.MINIMO || o.chefe.dps >= o.equilibrio.dps); teste(`${a}: sobrevivência tem menos vida que o equilíbrio`, o.sobrevivencia.ehp >= o.equilibrio.ehp); teste(`${a}: mapas sem área`, o.mapas.area);
  dif += new Set(Object.values(o).map(y => y.arma + y.gema + y.vida1 + y.pacote)).size > 1; if (process.argv.includes('--ver')) console.log(a, Object.entries(o).map(([k, y]) => `${k}: ${y.gema} ${y.arma}${y.pacote ? ' +' + y.pacote : ''}${y.vida1 ? ' vida1' : ''} ${y.dps}/${y.ehp}`).join(' | '));
}
for (const y of falhas) console.log('FALHOU:', y); console.log(`objetivos: ${dif} ascensões com mais de uma vencedora, ${ok} ok, ${falhas.length} falhas`); process.exitCode = falhas.length ? 1 : 0;
