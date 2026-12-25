// Conserta no próprio arquivo a ordem de subida que mandava pegar um ponto trancado antes de abrir (ordem.js). Só troca a ordem dos passos:
// nenhum ponto entra ou sai, e nenhum número muda. Atualiza o resumo no manifesto. Uso: node otimizador/acertar-ordem.js [--ver]
'use strict';
const fs = require('fs'), path = require('path'), V = require('./validade.js'), O = require('./ordem.js'), L = require('./lista.js');
const ver = process.argv.includes('--ver'), man = V.lerManifesto(L.DIR); let mudou = 0, ruim = 0;
const pontos = o => o.flatMap(p => p.caminho.map(Number)).sort((a, b) => a - b).join();
for (const [c, a] of L.ASCENSOES) {
  if (a === 'Abyssal Lich') continue;
  const f = L.arquivoEndgame(c, a), k = V.chave(c, a), b = fs.readFileSync(f), eg = JSON.parse(b), v = eg.vencedor;
  if (!O.tranca(v.ordem, v.ascensao).length) continue;
  const nova = O.fimLegal(v) && O.religar(v.ordem, v.ascensao);
  if (!nova || pontos(nova) !== pontos(v.ordem)) { ruim++; console.log(a, 'NÃO tem conserto só trocando a ordem: precisa recalcular'); continue; }
  if (!man.ascensoes[k] || man.ascensoes[k].saida !== V.resumo(b)) { ruim++; console.log(a, 'o arquivo não é o do manifesto: não mexo'); continue; }
  mudou++; console.log(a, ver ? 'precisa de conserto' : 'consertada'); if (ver) continue;
  v.ordem = nova; eg.ordemAcertada = true; fs.writeFileSync(f + '.tmp', JSON.stringify(eg, null, 1)); man.ascensoes[k].saida = V.resumoArq(f + '.tmp'); fs.renameSync(f + '.tmp', f);
}
if (mudou && !ver) { const f = path.join(L.DIR, V.NOME); fs.writeFileSync(f + '.tmp', JSON.stringify(man, null, 1)); fs.renameSync(f + '.tmp', f); }
console.log(mudou, ver ? 'com ordem errada' : 'consertadas', ruim, 'sem conserto'); process.exitCode = ruim || (ver && mudou) ? 1 : 0;
