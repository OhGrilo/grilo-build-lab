// Começar do zero: o caminho vai do nível 1 ao endgame sem buraco, sem exigir item único até o 90, e só manda trocar de build quando ela já rende mais.
'use strict';
const fs = require('fs'), path = require('path'), R = p => path.join(__dirname, '..', p), C = require(R('motor/caminho.js')), w = {}; new Function('window', fs.readFileSync(R('guias/gerados.js'), 'utf8'))(w);
let ok = 0, trocas = 0; const falhas = [], teste = (n, c) => { if (c) ok++; else falhas.push(n); }, UNICO = new Set(w.GUIAS.flatMap(g => ((g.endgame || {}).escada || []).map(x => x.unico)).filter(Boolean));
// regra da troca de habilidade, com um guia inventado
const f = (a, b, gema, dps, contra) => ({ nome: 'x', niveis: [a, b], habilidades: [{ gema, papel: 'Dano principal', suportes: [], dps }], pontosAsc: 0, arma: 'Lança', ehp: 10, contra });
let l = C.montar({ gema: 'Fim', arma: 'Maça', fases: [f(1, 12, 'Cedo', 131, { dps: 45 }), f(13, 24, 'Cedo', 600, { dps: 300 }), f(25, 36, 'Fim', 1500)] });
teste('não diz por que ainda não usar a do fim', /45 de dano, contra 131/.test(l[0].porque)); teste('não avisa a hora da troca', /^Troque Cedo por Fim/.test(l[2].porque)); teste('repete o aviso de troca', !/^Troque/.test(l[1].porque));
for (const g of w.GUIAS) { const a = g.ascensao, l = C.montar(g), subida = l.filter(x => x.tipo === 'campanha' || x.tipo === 'mapas');
  teste(`${a}: não começa no nível 1`, /^1 a/.test(subida[0].niveis)); teste(`${a}: buraco entre os níveis`, subida.every((x, i) => !i || +x.niveis.split(' a ')[0] === +subida[i - 1].niveis.split(' a ')[1] + 1)); teste(`${a}: não chega ao 90`, /a 90$/.test(subida.at(-1).niveis));
  teste(`${a}: fase sem habilidade, dano ou arma`, subida.every(x => x.habilidade && x.dps > 0 && x.arma)); teste(`${a}: ascensão diminui ou não fecha 8`, subida.every((x, i) => !i || x.ascensao >= subida[i - 1].ascensao) && subida.at(-1).ascensao === 8);
  teste(`${a}: a campanha pede item único`, !g.fases.some(x => (x.itens || []).some(i => UNICO.has(String(i.o_que).split(' (')[0])))); teste(`${a}: sem o último passo`, !g.endgame || l.at(-1).tipo === 'fim');
  const t = l.find(x => x.etapa === 'Troca de build' && x.habilidade), farm = l.find(x => x.etapa === 'Farm até poder trocar'); if (t) { trocas++; teste(`${a}: manda trocar para menos dano`, !farm || t.dps >= 0.97 * farm.dps); } }
for (const x of falhas) console.log('FALHOU:', x); console.log(`caminho: ${w.GUIAS.length} guias, ${trocas} trocam de build, ${ok} ok, ${falhas.length} falhas`); process.exitCode = falhas.length ? 1 : 0;
