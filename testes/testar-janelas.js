// Rajada e sustentado: a média longa tem de voltar ao dano sustentado, e quem não gasta recurso é igual em qualquer janela.
'use strict';
const fs = require('fs'), path = require('path'), R = p => path.join(__dirname, '..', p), { janelas } = require(R('motor/janelas.js')), L = require(R('otimizador/lista.js'));
let ok = 0; const falhas = [], teste = (n, c) => { if (c) ok++; else falhas.push(n); }, perto = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const s = janelas(1000, null); teste('sem recurso, tudo igual', s.igual && s.em10 === 1000 && s.pico === 1000);
const c = { segundos: 10, usa: 2, junta: 8, dela: 600, dps: 1000 }, j = janelas(1000, c); // solta 3000 por 2 s, junta 500 por 8 s
teste('pico', perto(j.pico, 3000)); teste('uma volta inteira dá o sustentado', perto(j.em10, 1000)); teste('três voltas também', perto(j.em30, 1000));
const m = janelas(1000, { ...c, segundos: 20, junta: 18 }); teste('chegar carregado vale mais nos 10 primeiros segundos', m.em10 > m.em30 && m.em10 > m.semCarga10);
let n = 0; for (const f of fs.readdirSync(L.ESCOLHAS || R('otimizador/escolhas')).filter(f => f.endsWith('.json'))) { const v = JSON.parse(fs.readFileSync(path.join(L.ESCOLHAS || R('otimizador/escolhas'), f), 'utf8')).vencedor; if (!v || !v.ciclo || v.ciclo.semFonte) continue; n++; const x = janelas(v.ciclo.dps, v.ciclo);
  teste(`${f}: rajada menor que o sustentado`, x.pico >= x.sustentado * 0.999); teste(`${f}: 30 s longe demais do sustentado`, x.em30 >= 0.7 * x.sustentado && x.em30 <= x.pico + 1); }
for (const x of falhas) console.log('FALHOU:', x); console.log(`janelas: ${n} builds que gastam recurso, ${ok} ok, ${falhas.length} falhas`); process.exitCode = falhas.length ? 1 : 0;
