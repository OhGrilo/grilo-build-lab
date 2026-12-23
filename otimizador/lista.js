// Classes, ascensões e armas que o otimizador conhece, e os nomes dos arquivos de resultado.
'use strict';
const path = require('path');
const ASCENSOES = [
  ['Witch', 'Infernalist'], ['Witch', 'Blood Mage'], ['Witch', 'Lich'], ['Witch', 'Abyssal Lich'],
  ['Ranger', 'Deadeye'], ['Ranger', 'Pathfinder'], ['Duelist', 'Master at Arms'], ['Duelist', 'Knight'],
  ['Shadow', 'Assassin'], ['Shadow', 'Infiltrator'], ['Warrior', 'Titan'], ['Warrior', 'Warbringer'], ['Warrior', 'Smith of Kitava'],
  ['Sorceress', 'Stormweaver'], ['Sorceress', 'Chronomancer'], ['Sorceress', 'Disciple of Varashta'],
  ['Huntress', 'Amazon'], ['Huntress', 'Spirit Walker'], ['Huntress', 'Ritualist'],
  ['Mercenary', 'Tactician'], ['Mercenary', 'Witchhunter'], ['Mercenary', 'Gemling Legionnaire'],
  ['Monk', 'Martial Artist'], ['Monk', 'Invoker'], ['Monk', 'Acolyte of Chayula'], ['Druid', 'Oracle'], ['Druid', 'Shaman']
];
const ARMA_NOME = {
  bow: 'Arco e aljava', crossbow: 'Besta', spear: 'Lança e broquel', quarterstaff: 'Bastão de combate (quarterstaff)', dagger: 'Duas adagas',
  sword1d: 'Duas espadas de uma mão', mace1d: 'Duas maças de uma mão',
  sword1: 'Espada de uma mão e escudo', sword2: 'Espada de duas mãos', mace1: 'Maça de uma mão e escudo', mace2: 'Maça de duas mãos',
  talisman: 'Talismã', staff: 'Cajado', wand: 'Varinha e foco', sceptre: 'Cetro e foco'
};
// O pacote de dois cliques traz o LuaJIT em runtime/; quem instalou pelo winget usa o da pasta de programas.
const LUAJIT = process.env.LUAJIT || [path.join(__dirname, '..', 'runtime', 'luajit', 'luajit.exe'), path.join(process.env.LOCALAPPDATA || '', 'Programs/LuaJIT/bin/luajit.exe')].find(p => require('fs').existsSync(p)) || 'luajit';
const POB = path.join(__dirname, '..', 'pob');
const ETAPA_A = path.join(__dirname, 'etapaA.json');
const DIR = path.join(__dirname, 'escolhas');
// Nos dados da árvore 1.0 a Abyssal Lich não tem nós próprios: usa o cálculo da Lich.
const ascCalculo = asc => asc === 'Abyssal Lich' ? 'Lich' : asc;
const limpo = t => t.replace(/[^A-Za-z0-9]/g, '');
// gema "*" = a melhor habilidade com aquela arma
const arquivo = (classe, asc, arma, gema) => {
  const nome = path.join(DIR, `${classe}-${limpo(ascCalculo(asc))}-${arma}-${gema === '*' ? '_melhor' : limpo(gema)}.json`);
  // O Windows não abre caminhos com mais de 260 letras: os longos viram um código curto.
  return nome.length <= 255 ? nome : path.join(DIR, require('crypto').createHash('sha256').update([classe, ascCalculo(asc), arma, gema].join('|')).digest('hex').slice(0, 16) + '.json');
};
// antes: resultados já calculados que entram na disputa; completar: só procura as habilidades que eles ainda não têm
const argumentos = (classe, asc, arma, gema, saida, antes = [], completar = false) => ['grilo-otimizar.lua', 'escolha', classe, ascCalculo(asc), ETAPA_A, saida, arma, gema, ...(antes.length ? [antes.join('|'), completar ? 'completar' : ''] : [])];
// A build mais forte da ascensão no endgame, com itens de topo (modo "endgame" do otimizador).
const arquivoEndgame = (classe, asc) => path.join(DIR, `${classe}-${limpo(ascCalculo(asc))}-_endgame.json`);
const argumentosEndgame = (classe, asc, saida, resultados) => ['grilo-otimizar.lua', 'endgame', classe, ascCalculo(asc), ETAPA_A, saida, resultados.join('|')];
// A vencedora é gravada sem os efeitos ligados (Espírito e maldição) e as finalistas com eles: para comparar, ponha tudo com eles.
const comEfeitos = v => ({ dps: v.ciclo ? Math.max(v.dps, v.dpsComBuffs || 0) : v.dpsComBuffs || v.dps, ehp: v.ehpComBuffs || v.ehp });
// Maldição não gasta Espírito nem fica ligada: o jogador lança no inimigo.
const MALDICOES = new Set(['Elemental Weakness', 'Despair', 'Temporal Chains', 'Enfeeble', 'Vulnerability']);
// A mesma nota do otimizador no nível 90. comNota: a nota da build com os efeitos de Espírito e a maldição, para comparar armas na mesma régua.
const notaDe = o => Math.log(o.dps + 1) + 0.8 * Math.log(Math.min(o.ehp, 100000) + 1) + 0.2 * Math.log(Math.max(1, o.ehp / 100000)) + 1.2 * Math.log(Math.min(o.ehp, 26000) / 26000);
const comNota = v => v.nota + notaDe(comEfeitos(v)) - notaDe(v);
// Endgame calculado antes das builds por arma está com números velhos: não entra em guia nenhum até ser refeito (node otimizador/rodar-armas.js --so-endgame).
function lerEndgame(classe, asc) {
  const ler = f => { try { return JSON.parse(require('fs').readFileSync(f, 'utf8')); } catch { return null; } };
  const eg = ler(arquivoEndgame(classe, asc)); if (!eg) return null;
  return Object.keys(ARMA_NOME).some(w => String((ler(arquivo(classe, asc, w, '*')) || {}).calculadoEm || '') > String(eg.calculadoEm)) ? null : eg;
}
module.exports = { lerEndgame, comEfeitos, notaDe, comNota, MALDICOES, ASCENSOES, ARMA_NOME, LUAJIT, POB, ETAPA_A, DIR, ascCalculo, arquivo, argumentos, arquivoEndgame, argumentosEndgame };
