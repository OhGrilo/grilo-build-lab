// Rajada e sustentado: a média longa tem de voltar ao dano sustentado, e quem não gasta recurso é igual em qualquer janela.
'use strict';
const fs = require('fs'), path = require('path'), R = p => path.join(__dirname, '..', p), { janelas } = require(R('motor/janelas.js')), L = require(R('otimizador/lista.js'));
let ok = 0; const falhas = [], teste = (n, c) => { if (c) ok++; else falhas.push(n); }, perto = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const s = janelas(1000, null); teste('sem recurso, tudo igual', s.igual && s.em10 === 1000 && s.pico === 1000);
const c = { segundos: 10, usa: 2, junta: 8, dela: 600, dps: 1000 }, j = janelas(1000, c); // solta 3000 por 2 s, junta 500 por 8 s
teste('pico', perto(j.pico, 3000)); teste('uma volta inteira dá o sustentado', perto(j.em10, 1000)); teste('três voltas também', perto(j.em30, 1000));
const m = janelas(1000, { ...c, segundos: 20, junta: 18 }); teste('chegar carregado vale mais nos 10 primeiros segundos', m.em10 > m.em30 && m.em10 > m.semCarga10);
// habilidade que fica ligada: disco sempre no ar (dura mais que a volta) e golpes por cima. Nada do dano pode sumir.
const d = { segundos: 5, usa: 1, junta: 4, dela: 400, dps: 1000, dura: 10 }, w = janelas(1000, d); teste('disco e golpes batem juntos', perto(w.pico, 400 + 600 * 5 / 4)); teste('com disco, voltas inteiras dão o sustentado', perto(w.em10, 1000) && perto(w.em30, 1000)); teste('sem carga começa mais devagar', w.semCarga10 < w.em10);
let n = 0; for (const f of fs.readdirSync(L.ESCOLHAS || R('otimizador/escolhas')).filter(f => f.endsWith('.json'))) { const v = JSON.parse(fs.readFileSync(path.join(L.ESCOLHAS || R('otimizador/escolhas'), f), 'utf8')).vencedor; if (!v || !v.ciclo || v.ciclo.semFonte) continue; n++; const x = janelas(v.ciclo.dps, v.ciclo);
  teste(`${f}: rajada menor que o sustentado`, x.pico >= x.sustentado * 0.999); teste(`${f}: 30 s longe demais do sustentado`, x.em30 >= 0.7 * x.sustentado && x.em30 <= x.pico + 1); }
// Quem mata tem de ser quem faz a maior parte do dano, em toda build com efeito que fica ligado.
{ const { build } = require(R('motor/explicar.js')); let c = 0; global.window = global.window || {}; require(R('dados/arvore.js')); for (const f of fs.readdirSync(R('otimizador/escolhas')).filter(f => f.endsWith('_melhor.json'))) { const v = JSON.parse(fs.readFileSync(R('otimizador/escolhas/' + f), 'utf8')).vencedor; if (!v || !v.ciclo || v.ciclo.semFonte || !(v.ciclo.dura > 0)) continue; c++;
  const h = build(v, window.ARVORE.nos, { classe: '', ascensao: '', armaNome: 'x', buffs: [], itens: [] }).grupos[0].pecas, mata = h.find(x => /^Quem mata/.test(x.papel)); teste(`${f}: quem mata é ${mata && mata.nome}, com a menor parte do dano`, mata && (mata.nome === v.gema) === (v.ciclo.dela >= 0.495 * v.ciclo.dps)); } teste('há builds com efeito ligado para conferir', c > 10); }
for (const x of falhas) console.log('FALHOU:', x); console.log(`janelas: ${n} builds que gastam recurso, ${ok} ok, ${falhas.length} falhas`); process.exitCode = falhas.length ? 1 : 0;
