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
// PQP_ESCOLHAS aponta para outra pasta de resultados: um recálculo pode ser conferido e testado sem tocar nos que estão no app.
const DIR = process.env.PQP_ESCOLHAS ? path.resolve(process.env.PQP_ESCOLHAS) : path.join(__dirname, 'escolhas');
// A triagem de habilidades (etapa A) usa os mesmos itens-modelo: um recálculo separado traz a dele ao lado, em <pasta>-etapaA.json.
const ETAPA_A = process.env.PQP_ESCOLHAS && require('fs').existsSync(DIR + '-etapaA.json') ? DIR + '-etapaA.json' : path.join(__dirname, 'etapaA.json');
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
const argumentos = (classe, asc, arma, gema, saida, antes = [], completar = false) => ['grilo-otimizar.lua', 'escolha', classe, ascCalculo(asc), ETAPA_A, saida, arma, gema, ...(antes.length ? [antes.join('|'), completar === true ? 'completar' : completar || ''] : [])];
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
// Arma do guia principal quando duas builds empatam na nota: o dono escolheu a lança na Amazon (mais dano sustentado). Só vale no empate, até 0,01 da melhor.
const PREFERIDA = { 'Huntress/Amazon': 'spear' }, EMPATE = 0.01;
const doGuia = (classe, asc, lista, vencedor = r => r.vencedor) => {
  const l = [...lista].sort((a, b) => comNota(vencedor(b)) - comNota(vencedor(a))), i = l.findIndex(r => vencedor(r).arma === PREFERIDA[classe + '/' + asc]);
  if (i > 0 && comNota(vencedor(l[0])) - comNota(vencedor(l[i])) <= EMPATE) l.unshift(...l.splice(i, 1));
  return l;
};
// O Endgame só entra em guia, servidor ou tela se passar pelo mesmo controle (validade.js): motor, patch, entradas e arquivo do lote. Refazer: node otimizador/rodar-armas.js --so-endgame
const conferirEndgame = (classe, asc) => require('./validade.js').conferir({ dir: DIR, saida: arquivoEndgame(classe, asc), armas: Object.keys(ARMA_NOME).map(w => arquivo(classe, asc, w, '*')) }, classe, ascCalculo(asc));
const lerEndgame = (classe, asc) => conferirEndgame(classe, asc).eg;
// O "outro caminho" (com ou sem Chaos Inoculation) só é oferecido se a build dele fecha: com atributo faltando ela não funciona no jogo.
const falta = f => (f.faltaAtributos || 0) > 0.01;
const outroCaminho = res => { const o = res.outroCaminho; if (!o) return null; return (res.finais || []).some(f => f.gema === o.gema && !!f.vida1 === !!o.vida1 && Math.abs(f.dps - o.dps) < 1 && falta(f)) ? null : o; };
module.exports = { doGuia, PREFERIDA, outroCaminho, falta, conferirEndgame, lerEndgame, comEfeitos, notaDe, comNota, MALDICOES, ASCENSOES, ARMA_NOME, LUAJIT, POB, ETAPA_A, DIR, ascCalculo, arquivo, argumentos, arquivoEndgame, argumentosEndgame };
