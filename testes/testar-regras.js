// Keystones que mudam regra (o que dá para equipar, quantos você pode ter, o que você pode usar) só rendem com o pacote em volta:
// medidos sozinhos, mostram só o custo. Este teste lê TODOS os keystones da árvore e falha se algum que muda regra ficar sem pacote
// no otimizador (pob/grilo-otimizar.lua) e sem estar na lista do que ainda falta fazer. Uso: node testes/testar-regras.js
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
global.window = {}; require(path.join(R, 'dados/arvore.js')); const A = window.ARVORE;
const lua = fs.readFileSync(path.join(R, 'pob/grilo-otimizar.lua'), 'utf8');
let ok = 0, falhas = 0;
const teste = (nome, c) => { if (c) ok++; else { falhas++; console.log('FALHOU:', nome); } };
// Linhas que mudam regra: liberam uma peça, um uso ou um limite novo.
const REGRA = /\bYou can (wield|equip|use|have|apply)\b|\bCan Attack as though\b|\bMaximum Life is 1\b/i;
// Com pacote no otimizador: o id do keystone aparece na tabela PACOTES (ou é o Chaos Inoculation, a vida 1).
const comPacote = new Set([...lua.matchAll(/no = (\d+), nome = "/g)].map(m => Number(m[1])));
const ci = Number((lua.match(/local VIDA1, CI = false, (\d+)/) || [])[1]);
if (ci) comPacote.add(ci);
// Ainda sem pacote, com o motivo. Tirar daqui exige pôr o pacote no otimizador.
const FALTA = {}; // todos os keystones que mudam regra já têm pacote no otimizador
const vistos = new Set(), regras = [];
for (const [id, n] of Object.entries(A.nos)) {
  if (!(n.f & 2) || vistos.has(n.n)) continue; vistos.add(n.n);
  if ((n.s || []).some(l => REGRA.test(l))) regras.push([Number(id), n.n]);
}
teste('a árvore tem keystones que mudam regra', regras.length >= 5);
for (const [id, nome] of regras) teste(`${nome}: muda regra e precisa de pacote no otimizador`, comPacote.has(id) || FALTA[nome]);
teste("Giant's Blood tem pacote (duas armas de duas mãos)", regras.some(([id, n]) => n === "Giant's Blood" && comPacote.has(id)));
// Pontos de ascensão e notáveis também mudam regra (cajado com foco, terceiro anel). Cada um precisa de pacote, de um tratamento próprio
// no otimizador (o id ou o nome aparece no código) ou de um motivo escrito aqui.
const REGRA2 = /\bYou can (wield|equip)\b|\bCan Socket\b|\bRing Slot\b|\bCan have up to\b/i;
const SABIDO = {
  'Crystalline Phylactery': 'o Path of Building não calcula a joia do Phylactery (linha vazia no ModParser)',
  "Prospero's Blade": 'as moedas dependem de pactos que caem de chefes; não há peça para simular',
  'The Natural Order': 'fera única domada: o Path of Building não tem a lista delas'
};
const TRATADO = { 'Unfurled Finger': /slot = "Ring 3"/ };
const nomes2 = new Set();
for (const [id, n] of Object.entries(A.nos)) if (!(n.f & 2) && n.n && !nomes2.has(n.n) && (n.s || []).some(l => REGRA2.test(l))) {
  nomes2.add(n.n);
  teste(`${n.n} (${id}): ponto que muda o que dá para equipar, sem pacote nem motivo`, comPacote.has(Number(id)) || SABIDO[n.n] || (TRATADO[n.n] && TRATADO[n.n].test(lua)));
}
teste('Instruments of Power e Unfurled Finger foram vistos', nomes2.has('Instruments of Power') && nomes2.has('Unfurled Finger'));
console.log('pontos comuns e de ascensão que mudam regra:', [...nomes2].join(', '));
teste('a lista do que falta não tem keystone que já ganhou pacote', !regras.some(([id, n]) => FALTA[n] && comPacote.has(id)));
console.log(`${ok} ok, ${falhas} falhas. Keystones que mudam regra: ${regras.length}; com pacote: ${regras.filter(([id]) => comPacote.has(id)).map(x => x[1]).join(', ')}; faltam: ${Object.keys(FALTA).join(', ')}`);
if (falhas) process.exitCode = 1;
