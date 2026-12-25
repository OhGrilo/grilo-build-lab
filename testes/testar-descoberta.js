// Nenhuma habilidade some sem ter sido testada, com e sem as regras especiais, e toda eliminada tem motivo escrito.
// Usa a medição guardada (testes/ficha/previas-ma-sword2.json; refazer: node testes/medir-previas.mjs Duelist "Master at Arms" sword2 saida.json, uns 10 min)
// e os resultados de busca que já têm o registro de decisões. Uso: node testes/testar-descoberta.js [pasta de resultados]
'use strict';
const fs = require('fs'), path = require('path'), R = p => path.join(__dirname, '..', p), lista = x => Array.isArray(x) ? x : [];
let ok = 0; const falhas = [], teste = (n, c, x) => { if (c) ok++; else falhas.push(n + (x === undefined ? '' : ' ' + JSON.stringify(x).slice(0, 200))); };
const P = JSON.parse(fs.readFileSync(R('testes/ficha/previas-ma-sword2.json'), 'utf8')).previas, de = g => P.find(x => x.gema === g), melhor = x => Math.max(x.previa, ...Object.values(x.regras || {}));
teste('alguma habilidade ficou sem prévia', P.length === 19 && P.every(x => x.previa > 0 && x.regras && x.regras.gigante > 0), P.length);
teste('a regra especial só foi testada com a primeira da lista', P.filter(x => x.regras.gigante > x.previa).length > 1);
const ordem = [...P].sort((a, b) => melhor(b) - melhor(a)).map(x => x.gema), sem = [...P].sort((a, b) => b.previa - a.previa).map(x => x.gema);
teste('Skewer: a que parece fraca sozinha e vence com a regra não chega à final', ordem.indexOf('Skewer') < 2 && sem.indexOf('Skewer') > 5, [ordem.indexOf('Skewer'), sem.indexOf('Skewer')]);
teste('Cyclone não foi medida', Boolean(de('Cyclone')));
const pasta = process.argv[2] || R('otimizador/escolhas'); let novas = 0, velhas = 0;
for (const f of fs.readdirSync(pasta).filter(f => f.endsWith('.json') && !/_endgame/.test(f))) { let j; try { j = JSON.parse(fs.readFileSync(path.join(pasta, f), 'utf8')); } catch { continue; } const d = lista(j.decisoes || (j.vencedor || {}).decisoes); if (!d.some(x => x.regras)) { velhas++; continue; } novas++;
  const tem = new Set(d.map(x => x.gema)); teste(`${f}: eliminada sem registro`, lista(j.triagem).every(t => tem.has(t.gema)), lista(j.triagem).filter(t => !tem.has(t.gema)).map(t => t.gema)); teste(`${f}: decisão sem motivo`, d.every(x => x.motivo && x.estado)); teste(`${f}: perto da melhor e não marcada para testar`, d.every(x => x.motivo !== 'a prévia não terminou' || x.testar)); }
for (const x of falhas) console.log('FALHOU:', x); console.log(`descoberta: ${P.length} habilidades medidas, ${novas} buscas com registro completo, ${velhas} antigas sem registro, ${ok} ok, ${falhas.length} falhas`); process.exitCode = falhas.length ? 1 : 0;
