// Monta os guias do app a partir dos resultados do otimizador (Path of Building).
// Uso: node otimizador/montar-guias.js
// Lê otimizador/escolhas/*.json (melhor build de cada arma) e otimizador/gemas-pob.json; escreve guias/gerados.js, dados/opcoes.js e dados/gemas-pob.js.
'use strict';
const fs = require('fs'), path = require('path');
const R = p => path.join(__dirname, '..', p);
global.window = {};
require(R('dados/arvore.js')); require(R('dados/gemas.js')); require(R('dados/missoes.js'));
const Q = require(R('motor/missoes.js'));
require(R('motor/mecanicas.js'));
const EXPLICA = require(R('motor/explicar.js')), { noDaClasse } = require(R('motor/rota.js'));
const MEC = (globalThis.window || globalThis).Mecanicas || globalThis.Mecanicas;
const A = window.ARVORE, M = window.MISSOES, GEMAS = window.GEMAS.gemas;

const OBJ = require('../motor/objetivos.js');
const L = require('./lista.js'), { ARMA_NOME, ASCENSOES, ETAPA_A, DIR: DIR_ESCOLHAS, arquivo, ascCalculo } = L;
const HERALD = { Lightning: 'Herald of Thunder', Cold: 'Herald of Ice', Fire: 'Herald of Ash', Physical: 'Herald of Blood', Chaos: 'Herald of Plague' };
const DEFESA = { Warrior: 'Armour', Ranger: 'Evasion', Huntress: 'Evasion', Witch: 'Energy Shield', Sorceress: 'Energy Shield',
  Mercenary: 'Armour/Evasion', Monk: 'Evasion/Energy Shield', Shadow: 'Evasion/Energy Shield', Duelist: 'Armour/Evasion', Druid: 'Armour/Energy Shield' };
const PT_TAG = { Lightning: 'raio', Cold: 'frio', Fire: 'fogo', Chaos: 'caos', Physical: 'físico' };

const fmt = n => Math.round(n || 0).toLocaleString('pt-BR');
const elemento = tags => ['Lightning', 'Cold', 'Fire', 'Chaos'].find(e => (tags || '').includes(e)) || 'Physical';
const temTag = (tags, t) => (tags || '').split(',').map(s => s.trim()).includes(t);
const pct = ganho => Math.round((Math.exp(ganho) - 1) * 1000) / 10;

const ORIGEM = (() => { const t = {}; const g = (() => { const a = path.join(__dirname, 'gemas-pob.json'); return fs.existsSync(a) ? JSON.parse(fs.readFileSync(a, 'utf8')) : {}; })();
  for (const x of (Array.isArray(g) ? g : (g.gemas || Object.values(g)))) if (x && !x.suporte && (x.origemBase || x.origemAscensao)) t[x.nome] = x; return t; })();

const GRATIS = new Set((() => { const a = path.join(__dirname, 'nos-gratis.json'); return fs.existsSync(a) ? JSON.parse(fs.readFileSync(a, 'utf8')) : []; })().map(x => String(x.id)));

function gemasPob() {
  const arq = path.join(__dirname, 'gemas-pob.json');
  return fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : {};
}

// Texto de "como usar" a partir das tags da gema.
function comoUsar(gema, tags, papel) {
  const t = tags || '';
  const partes = [];
  if (papel === 'principal') partes.push('Sua habilidade principal: é a que mais dá dano nesta altura, pelo cálculo.');
  if (papel === 'area') partes.push('Use para limpar grupos de monstros.');
  if (papel === 'alternativa') partes.push('Opção quase tão forte quanto a principal nesta altura. Use se preferir o estilo dela.');
  if (/Ammunition/.test(t)) partes.push('É munição: carregue e dispare os virotes.');
  if (/Grenade/.test(t)) partes.push('É granada: arremesse e ela explode depois de um tempo.');
  if (/Minion/.test(t)) partes.push('Invoca lacaios: mantenha-os vivos e deixe que lutem por você. O dano mostrado é de um lacaio; com vários, some.');
  if (/Totem/.test(t)) partes.push('Coloque o totem perto dos inimigos.');
  if (/Channelling/.test(t)) partes.push('Segure o botão para canalizar.');
  if (/Warcry/.test(t)) partes.push('É grito de guerra: use antes de atacar.');
  if (/Slam/.test(t)) partes.push('Golpe no chão: acerte em área à sua frente.');
  if (/Strike/.test(t) || /Melee/.test(t)) partes.push('Corpo a corpo: fique perto do alvo.');
  if (/Projectile/.test(t) && !/Ammunition/.test(t)) partes.push('Atira projéteis: dá para lutar de longe.');
  if (/Duration/.test(t)) partes.push('O efeito dura alguns segundos: renove quando acabar.');
  const o = ORIGEM[gema];
  if (o && o.origemAscensao) partes.push(`Não é gema: vem de um nó da ascensão ${o.origemAscensao}.`);
  else if (o && o.origemBase && o.origemBase.length) partes.push(`Não é gema: vem da própria arma (${o.origemBase.join(', ')}).`);
  return partes.join(' ');
}

function textoMods(raw) {
  return raw.split('\n').slice(6).join('; ');
}
function vidaDoConjunto(lista) {
  let v = 0;
  for (const it of lista || []) for (const l of it.raw.split('\n')) { const m = l.match(/^\+(\d+) to maximum Life/); if (m) v += +m[1]; }
  return v;
}

// Espírito pelas missões no fim da fase.
function espiritoNoNivel(nivel) { return Q.recompensas(M, Q.atoConcluido(M, nivel, null).ato).espirito; }

// Path Seeker (Pathfinder) libera o começo da árvore de outra classe: diz qual opção escolher.
function caminhoDoPathSeeker(ids, v) {
  const nos = window.ARVORE.nos;
  if (!v.ascensao.some(id => nos[id] && nos[id].n === 'Path Seeker')) return null;
  for (const id of ids) for (const o of nos[id].l) if (/^Path of the /.test(nos[o].n)) return nos[o].n;
  return null;
}
// Com o Path Seeker, os pontos do outro começo só existem depois dele: ele vai primeiro na ascensão e esses pontos vão para o fim da árvore.
function ordenarPathSeeker(v, classe) {
  const A = window.ARVORE, nos = A.nos;
  if (!caminhoDoPathSeeker(v.principal.map(String).filter(id => nos[id]), v)) return v;
  const Rota = require(R('motor/rota.js')), tem = new Set([Rota.inicioDaClasse(A, A.classes.find(c => c.nome === classe))]);
  const liga = p => { const t = new Set(tem), f = new Set(p.caminho.map(String)); for (let m = true; m;) { m = false; for (const x of f) if (nos[x] && nos[x].l.some(o => t.has(o))) { t.add(x); f.delete(x); m = true; } } return f.size ? null : t; };
  let resta = [...v.ordem]; const antes = [];
  for (let m = true; m;) { m = false; resta = resta.filter(p => { const t = liga(p); if (!t) return true; t.forEach(x => tem.add(x)); antes.push(p); m = true; return false; }); }
  const asc = [...v.ordemAsc], i = asc.findIndex(p => p.caminho.map(String).some(x => nos[x] && nos[x].n === 'Path Seeker'));
  const ps = asc[i], pre = asc.filter((p, k) => k < i && nos[ps.caminho[0]].l.includes(String(p.alvo)));
  return { ...v, ordem: antes.concat(resta), ordemAsc: [...pre, ps, ...asc.filter(p => p !== ps && !pre.includes(p))] };
}
// Pontos de ascensão com opções (Choice of Power, Veil of Night...): nome e texto da opção que o cálculo escolheu.
const OPCOES_NO = (() => {
  const arq = R('pob/TreeData/1_0/tree.lua'), t = {}; if (!fs.existsSync(arq)) return t;
  const l = fs.readFileSync(arq, 'utf8').split(/\r?\n/); let no = null, op = null, emOpcoes = false;
  for (const x of l) {
    let m;
    if ((m = x.match(/^\t\t\[(\d+)\]=\{/))) { no = m[1]; emOpcoes = false; op = null; }
    else if (/^\t\t\toptions=\{/.test(x)) emOpcoes = true;
    else if (/^\t\t\t\}/.test(x)) emOpcoes = false;
    else if (emOpcoes) {
      if (/^\t\t\t\t\[\d+\]=\{/.test(x)) op = { s: [] };
      else if ((m = x.match(/^\t{5}effectId=(\d+)/)) && op) (t[no] = t[no] || {})[m[1]] = op;
      else if ((m = x.match(/^\t{5}name="(.*)",?$/)) && op) op.n = m[1];
      else if ((m = x.match(/^\t{6}\[\d+\]="(.*)",?$/)) && op) op.s.push(m[1].replace(/\\n/g, ' '));
    }
  }
  return t;
})();
function opcaoDoNo(v, id) {
  const e = v.variantes && v.variantes[id], o = e && OPCOES_NO[id] && OPCOES_NO[id][e], n = window.ARVORE.nos[id];
  if (!o || (n && n.n === 'Path Seeker')) return null;
  return o.n && (!n || o.n !== n.n) ? o.n : o.s.join('; ');
}
// Segundo conjunto de armas calculado: arma, habilidade, suportes e os pontos que mudam.
function montarConjunto2(c2, v) {
  if (!c2) return null;
  const m = c2.melhor;
  const base = { vale: !!c2.vale, referencia: Math.round(c2.referencia || 0),
    testadas: (c2.testadas || []).filter(t => !t.mesmaArma).map(t => ({ gema: t.gema, arma: ARMA_NOME[t.arma] || t.arma, dps: Math.round(t.dps), atributosOk: t.atributosOk !== false })) };
  // Depois de redistribuir os pontos ainda precisa render 10% a mais.
  if (c2.vale && c2.dps && c2.dps < 1.1 * base.referencia) base.vale = false;
  if (!base.vale || !m) return base;
  // Só o que muda: pontos que estão nos dois conjuntos continuam comuns.
  const tirados = new Set((c2.trocados || []).map(t => String(t.alvo)));
  const nosI = new Set(), nosII = new Set();
  if (c2.pontos) { for (const p of v.ordem) if (tirados.has(String(p.alvo))) p.caminho.forEach(id => nosI.add(String(id))); for (const p of c2.ordem || []) p.caminho.forEach(id => nosII.add(String(id))); }
  const soI = [...nosI].filter(id => !nosII.has(id)), soII = [...nosII].filter(id => !nosI.has(id));
  const mae = (Array.isArray(c2.escolhas) ? c2.escolhas : []).find(x => x.tipo === 'maestria' && x.fica), dela = mae && mae.opcoes.find(o => o.id === mae.fica);
  return { ...base, gema: m.gema, arma: ARMA_NOME[m.arma] || m.arma, suportes: m.suportes || [], como: comoUsar(m.gema, m.tags, 'area') + (dela && (dela.dano >= 0.5 || dela.defesa >= 0.5) ? ` No conjunto II, coloque a maestria ${dela.nome.replace('Weapon Mastery: ', '')}: é a que mais ajuda esta habilidade.` : ''),
    dps: Math.round(c2.dps || m.dps), ehp: Math.round(c2.ehp || m.ehp), pontos: soII.length,
    escolhaCaminho: caminhoDoPathSeeker(soII, v),
    soI, soII, comuns: [...nosII].filter(id => nosI.has(id)),
    itens: (c2.itens || []).map((it, i) => ({ slot: i ? 'Mão secundária' : 'Arma', o_que: `${it.base}. Procure: ${textoMods(it.raw)}.` })) };
}
// Terceiro conjunto (só a Master at Arms com Manifold Master): algo que fica batendo sozinho enquanto a arma principal continua.
function montarConjunto3(c3) {
  if (!c3) return null;
  const nome = t => ARMA_NOME[t.arma] || t.arma, m = c3.melhor;
  const base = { vale: !!(c3.vale && m), testadas: (Array.isArray(c3.testadas) ? c3.testadas : []).map(t => ({ gema: t.gema, arma: nome(t), dps: Math.round(t.dps), ganho: Math.round(100 * t.ganho / Math.max(1, c3.referencia)), atributosOk: t.atributosOk !== false })) };
  if (!base.vale) return base;
  return { ...base, gema: m.gema, arma: nome(m), suportes: Array.isArray(m.suportes) ? m.suportes : [], dps: Math.round(m.dps), dura: Math.round(m.dura), ganho: Math.round(100 * m.ganho / Math.max(1, c3.referencia)), como: comoUsar(m.gema, m.tags, 'area'),
    itens: (Array.isArray(m.itens) ? m.itens : []).map((it, i) => ({ slot: i ? 'Mão secundária' : 'Arma', o_que: `${it.base}. Procure: ${textoMods(it.raw)}.` })) };
}
const SLOT_PT = { Helmet: 'Capacete', 'Body Armour': 'Peitoral', Gloves: 'Luvas', Boots: 'Botas', Amulet: 'Amuleto', 'Ring 1': 'Anel', 'Ring 2': 'Segundo anel', 'Ring 3': 'Terceiro anel (Unfurled Finger)', Belt: 'Cinto', 'Weapon 1': 'Arma', 'Weapon 2': 'Mão secundária' };
function montarInteracoes(x) {
  if (!x) return null;
  const lista = v => Array.isArray(v) ? v : [];
  const u = x.unicos || {};
  const item = i => ({ nome: i.nome, base: i.base, espaco: SLOT_PT[i.slot] || i.slot || '', nivel: i.nivel, dano: i.dano, defesa: i.defesa, linhas: lista(i.linhas), busca: lista(i.busca), ...(i.dpsTotal ? { dpsTotal: Math.round(i.dpsTotal), ehpTotal: Math.round(i.ehpTotal) } : {}) });
  return { testados: u.testados || 0, combo: lista(u.combo).map(item), porEspaco: lista(u.porSlot).map(item),
    ungidos: lista(x.ungidos).filter(i => i.valor > 0.01).map(i => ({ nome: i.nome, linhas: lista(i.linhas), dano: i.dano, defesa: i.defesa })),
    joias: lista(x.joias).map(item), encaixe: x.encaixe || null };
}

const abre = g => (g && g.nivelLiberado) || 1;
// Melhor habilidade comum que já existe no nível 1 para esta arma (pela Etapa A).
let etapaA = null;
function habilidadeInicial(arma, G) {
  etapaA = etapaA || lerJson(ETAPA_A).resultados;
  return etapaA.filter(e => e.arma === arma && e.dps > 0 && G[e.gema] && G[e.gema].tier === 1 && abre(G[e.gema]) === 1 && !/Conditional|Payoff/.test(e.tags || ''))
    .sort((a, b) => b.dps - a.dps)[0] || null;
}

// Vida 1: como o pacote funciona, peça por peça, e quando trocar.
const ESCUDO = { Ranger: 'Evasion/Energy Shield', Huntress: 'Evasion/Energy Shield', Shadow: 'Evasion/Energy Shield', Monk: 'Evasion/Energy Shield', Mercenary: 'Evasion/Energy Shield', Duelist: 'Evasion/Energy Shield', Warrior: 'Armour/Energy Shield', Druid: 'Armour/Energy Shield' };
function explicarVida1(v, ascensao, outro) {
  const l = [`Chaos Inoculation deixa a vida máxima em 1 e dá imunidade a dano de caos e a sangramento. Quem aguenta os golpes é o escudo de energia (${fmt(v.es)} no cálculo).`];
  if (ascensao === 'Blood Mage') {
    l.push(`A Blood Mage paga toda habilidade com vida (Sanguimancy copia o custo de mana). Com 1 de vida, só sai o que custa zero: ${v.gema} custa 0, então funciona. Outra magia com custo de mana trava.`);
    if (v.roubo && v.roubo.porSegundo > 0) l.push(`Vitality Siphon rouba 20% do dano mágico como vida. Com as luvas ${v.roubo.item}, esse roubo vira escudo: ${fmt(v.roubo.porSegundo)} por segundo enquanto você acerta. O preço é defesa: a vida efetiva vai de ${fmt(v.ehp)} para ${fmt(v.roubo.ehp)}, porque as luvas têm menos escudo.`);
  }
  l.push('Troque tudo de uma vez: primeiro o equipamento de escudo, por último o ponto do Chaos Inoculation. Pegar o ponto com equipamento de vida deixa você com 1 de vida e sem defesa.');
  if (outro) l.push(`A mesma busca sem Chaos Inoculation chegou a ${fmt(outro.dps)} de dano e ${fmt(outro.ehp)} de vida efetiva${outro.gema !== v.gema ? ` com ${outro.gema}` : ''}, contra ${fmt(L.comEfeitos(v).dps)} e ${fmt(L.comEfeitos(v).ehp)} desta build, as duas com os efeitos de Espírito e a maldição ligados.`);
  return l;
}
// Endgame: na campanha a build segue um caminho fácil; no endgame a árvore se redistribui pagando ouro, então o guia mostra
// a build mais forte da ascensão com itens de topo (sem olhar o preço), o que mudar para chegar nela e a escada de troca
// de peças, da que mais rende para a que menos rende. Vem de otimizador/escolhas/<classe>-<ascensão>-_endgame.json.
// Nome da arma com o pacote de regra, para listas: o mesmo texto que o guia usa.
const SUFIXO_PACOTE = { gigante: n => `${n} em cada mão (Giant's Blood)`, arqueiro: n => `${n.replace(' e aljava', '')} e varinha (Arcane Archery)`, selvagem: n => `${n} e cetro (Lord of the Wilds)`, instrumentos: n => `${n} e foco (Instruments of Power)`,
  granadeiro: n => `${n} com granadas (Trarthan Ingenuity)`, palma: () => 'Mãos vazias, como bastão (Hollow Palm Technique)', parceria: n => `${n} com dois companheiros (Trusted Kinship)`, maldicao: n => `${n} com duas maldições (Whispers of Doom)` };
const nomeComPacote = f => { const n = ARMA_NOME[f.arma] || f.arma; return SUFIXO_PACOTE[f.pacote] ? SUFIXO_PACOTE[f.pacote](n) : n; };
// O caminho entre as duas builds (otimizador/migrar.js), só com o que a tela usa.
function migracaoDoGuia(m, SLOT, nosClasse) {
  const lst = x => Array.isArray(x) ? x : [], par = x => ({ dps: Math.round(x.dps), ehp: Math.round(x.ehp) }), nome = c => c.unico || c.base;
  const ficha = x => ({ dps: Math.round(x.dps), ehp: Math.round(x.ehp), ...Object.fromEntries(['fogo', 'frio', 'raio', 'caos', 'Str', 'Dex', 'Int'].map(k => [k, Math.round(x[k] || 0)])), espirito: Math.round(x.espiritoLivre || 0) });
  return { antes: ficha(m.farm), depois: ficha(m.depoisDaTroca), fecha: !!m.fecha, pendente: lst(m.pendente), conferencias: m.conferencias, farm: par(m.farm), nova: par(m.nova), fim: par(m.depoisDaTroca), trocarDepois: m.trocarDepois ?? null, melhorDesde: m.melhorDesde ?? null,
    pontos: { sai: m.arvore.sai, entra: m.arvore.entra, voltam: m.arvore.voltam, ordem: lst(m.arvore.pegar).filter(id => nosClasse[id] && nosClasse[id].f & 3).map(id => nosClasse[id].n) }, vestir: lst(m.vestir).map(s => SLOT[s] || s),
    compras: lst(m.compras).map(c => ({ slot: SLOT[c.slot] || c.slot, nome: nome(c), unico: c.unico || null, usarJa: !!c.usarJa, motivo: c.motivo || null, soCom: c.soCom || null, farm: par(c.farm), nova: par(c.nova) })) };
}
function montarEndgame(eg, v, nosClasse) {
  if (!eg || !eg.vencedor || !eg.vencedor.topo) return null;
  const w = eg.vencedor, chave = f => [f.arma, f.gema, f.pacote || '', f.vida1 ? 1 : 0].join('|');
  const nomeArma = f => nomeComPacote(f) + (f.vida1 ? ' com 1 de vida (Chaos Inoculation)' : '');
  const mesma = chave(w) === chave(v);
  const esta = (eg.candidatas || []).find(f => chave(f) === chave(v));
  const grandes = l => new Set((l || []).filter(id => nosClasse[id] && (nosClasse[id].f & 3 || nosClasse[id].asc)).map(String));
  const dif = (a, b) => [...a].filter(id => !b.has(id)).map(id => nosClasse[id].n);
  const pv = grandes(v.principal), pw = grandes(w.principal), av = new Set((v.ascensao || []).map(String)), aw = new Set((w.ascensao || []).map(String));
  const nomesAsc = (a, b) => [...a].filter(id => !b.has(id) && nosClasse[id]).map(id => nosClasse[id].n);
  const SLOT = { 'Weapon 1': 'Arma', 'Weapon 2': { gigante: 'Segunda arma', arqueiro: 'Varinha', selvagem: 'Cetro', instrumentos: 'Foco' }[w.pacote] || 'Mão secundária', Helmet: 'Capacete', 'Body Armour': 'Peitoral', Gloves: 'Luvas', Boots: 'Botas', Amulet: 'Amuleto', 'Ring 1': 'Anel', 'Ring 2': 'Segundo anel', 'Ring 3': 'Terceiro anel (Unfurled Finger)', Belt: 'Cinto' };
  return {
    mesma, gema: w.gema, arma: nomeArma(w), suportes: w.suportes || [], linhagem: eg.linhagem && Array.isArray(eg.linhagem.trocas) ? { trocas: eg.linhagem.trocas, antes: { dps: eg.linhagem.antes.dps, ehp: eg.linhagem.antes.ehp }, dano: Math.round(100 * (eg.linhagem.dps / Math.max(1, eg.linhagem.antes.dps) - 1)) } : null,
    dps: Math.round(w.topo.dps), ehp: Math.round(w.topo.ehp),
    esta: esta ? { dps: Math.round(esta.dps), ehp: Math.round(esta.ehp) } : null,
    tirar: mesma ? [] : dif(pv, pw), por: mesma ? [] : dif(pw, pv),
    pontosMudam: mesma ? 0 : (v.principal || []).map(String).filter(id => !new Set((w.principal || []).map(String)).has(id)).length,
    ascTirar: mesma ? [] : nomesAsc(av, aw), ascPor: mesma ? [] : nomesAsc(aw, av),
    escadaInicio: (eg.escada || {}).inicio || null, escada: ((eg.escada || {}).passos || []).map(x => ({ slot: SLOT[x.slot] || x.slot, slotEn: x.slot, base: x.base, tipo: x.tipo || null, sub: x.sub || null, unico: x.unico || null, busca: Array.isArray(x.busca) ? x.busca : [], naoLidas: Array.isArray(x.naoLidas) ? x.naoLidas : [], linhas: Array.isArray(x.linhas) ? x.linhas : [], dano: x.dano, defesa: x.defesa })),
    ranking: (eg.candidatas || []).slice(0, 6).map(f => ({ gema: f.gema, arma: nomeArma(f), dps: Math.round(f.dps), ehp: Math.round(f.ehp) })),
    migracao: mesma || !eg.migracao ? undefined : migracaoDoGuia(eg.migracao, SLOT, nosClasse),
    aviso: eg.aproveitado || undefined, ordemAcertada: eg.ordemAcertada || undefined,
    calculadoEm: eg.calculadoEm
  };
}
// O modelo de arma traz sempre "+N em habilidades de ...". Se nenhuma habilidade da build é daquele tipo, a linha não faz nada: sai, para ninguém pagar por ela.
function linhaServe(linha, tags) {
  if (/to Level of all Melee Skills/.test(linha)) return /Melee/.test(tags);
  if (/to Level of all Projectile Skills/.test(linha)) return /Projectile/.test(tags);
  if (/to Level of all Minion Skills|^Minions deal \d+% increased Damage/.test(linha)) return /Minion|Companion|Undead/.test(tags);
  return true;
}
function tirarLinhasInuteis(res) {
  const lst = x => Array.isArray(x) ? x : [], v = res.vencedor, fixas = [...lst(v.buffs), v.ciclo && v.ciclo.enquanto].map(x => x && x.tags || '');
  const limpa = (itens, donas) => {
    const tags = [...donas.map(d => d && d.tags || ''), ...fixas].join(', ');
    for (const it of lst(itens)) { if (it.raw) it.raw = it.raw.split('\n').filter(l => linhaServe(l, tags)).join('\n'); if (Array.isArray(it.linhas)) it.linhas = it.linhas.filter(l => linhaServe(l, tags)); }
  };
  limpa(v.itens, [v]); limpa(v.prova && v.prova.itens, [v]); limpa(v.itensTopo, [v]);
  for (const f of lst(res.fases)) limpa(f.itens, lst(f.habilidades));
  if (res.conjunto2) limpa(res.conjunto2.itens, [res.conjunto2.melhor]);
  if (res.conjunto3 && res.conjunto3.melhor) limpa(res.conjunto3.melhor.itens, [res.conjunto3.melhor]);
}
function montar(res, G) {
  if (!res || !res.vencedor || !res.fases) return null; // um arquivo _endgame.json não é guia por si
  tirarLinhasInuteis(res);
  const { classe, ascensao } = res;
  const cls = A.classes.find(c => c.nome === classe);
  const ascInfo = cls && cls.ascensoes.find(a => a.nome === ascensao);
  if (!ascInfo) return null;
  const v = ordenarPathSeeker(res.vencedor, res.classe);
  // Pacote de regra (keystone que muda o que dá para equipar): o nome da arma e a explicação dizem a conta inteira do ponto.
  const PACOTE = {
    gigante: {
      arma: n => `${n} em cada mão (Giant's Blood)`,
      dicas: [
        "Giant's Blood, linha 1: você segura uma arma de duas mãos em cada mão. Os bônus das duas valem juntos: dano, velocidade e os \"+N níveis\" de habilidade de cada uma. É daqui que vem o dano.",
        "Giant's Blood, linha 2: os atributos que as armas pedem triplicam. A build junta Força nos itens e nos pontos de atributo para não desligar as armas: confira antes de trocar qualquer peça.",
        "Giant's Blood, linha 3: a Força dá metade da vida que daria. Por isso a vida vem dos itens e da árvore, não da Força.",
        'Pegue o Giant\'s Blood só quando já tiver Força para segurar as duas armas. Antes disso, jogue com uma arma de duas mãos.'
      ]
    },
    arqueiro: {
      arma: n => `${n.replace(' e aljava', '')} e varinha (Arcane Archery)`, mao2: 'Varinha (Arcane Archery)',
      dicas: [
        'Arcane Archery, linha 1: você equipa uma varinha no lugar da aljava, sem largar o arco. Os bônus da varinha (níveis e dano de magia, velocidade de conjuração) passam a valer para você.',
        'Arcane Archery, linha 2: esses bônus da varinha valem pela metade. Por isso compensa mais uma varinha com "+N níveis de magia" do que uma com dano puro.',
        'Pegue o Arcane Archery por último, quando já tiver a varinha: antes dele, jogue com arco e aljava.'
      ]
    },
    selvagem: {
      arma: n => `${n} e cetro (Lord of the Wilds)`, mao2: 'Cetro (Lord of the Wilds)',
      dicas: [
        'Lord of the Wilds, linha 1: você equipa um cetro raro (não pode ser único) junto com o talismã. O cetro dá Espírito e bônus de lacaio.',
        'Lord of the Wilds, linha 2: o seu Espírito cai pela metade. O que o cetro dá precisa compensar essa metade: por isso procure cetro com "% increased Spirit".',
        'Lord of the Wilds, linha 3: as reservas de habilidades que não são de lacaio rendem metade. Os buffs desta build foram escolhidos já com essa conta.',
        'Pegue o Lord of the Wilds por último, com o cetro na mão: antes dele, jogue só com o talismã.'
      ]
    },
    instrumentos: {
      arma: n => `${n} e foco (Instruments of Power)`, mao2: 'Foco (Instruments of Power)',
      dicas: [
        'Instruments of Power, linha 1: você equipa um foco junto com o cajado. É um ponto da ascensão Disciple of Varashta: sem ele, o cajado ocupa as duas mãos.',
        'Instruments of Power, linha 2: os bônus do foco valem pela metade. O cálculo já conta assim.'
      ]
    },
    granadeiro: {
      arma: n => `${n} com granadas (Trarthan Ingenuity)`,
      dicas: [
        'Trarthan Ingenuity, linha 1: as granadas (habilidades de besta) funcionam com qualquer arma marcial na mão principal. É isso que deixa esta build usar granada sem besta.',
        'Trarthan Ingenuity, linha 2: cada granada gasta 10 cargas do frasco de mana. Use um frasco de mana com muitas cargas e com ganho de cargas; sem carga, não sai granada. O cálculo não mede essa espera.',
        'Pegue o Trarthan Ingenuity logo no começo: sem ele a habilidade principal não funciona com esta arma.'
      ]
    },
    palma: {
      arma: () => 'Mãos vazias, como bastão (Hollow Palm Technique)',
      dicas: [
        'Hollow Palm Technique, linha 1: com as duas mãos vazias, você ataca como se tivesse um bastão de combate. Não equipe arma nenhuma: qualquer arma desliga o keystone.',
        'Hollow Palm Technique, linha 2: o dano base vem do nível da habilidade, não de uma arma. Por isso "+N níveis" de habilidade corpo a corpo valem muito.',
        'Hollow Palm Technique, linha 3: 1% a mais de velocidade de ataque a cada 75 de evasão nas armaduras, e crítico a cada 10 de escudo de energia nelas. Procure evasão e escudo de energia alto nas peças.',
        'Pegue o Hollow Palm Technique logo no começo: sem ele a build não ataca.'
      ]
    },
    parceria: {
      arma: n => `${n} com dois companheiros (Trusted Kinship)`,
      dicas: [
        'Trusted Kinship, linha 1: você pode ter dois companheiros de tipos diferentes ao mesmo tempo. Os dois estão entre os buffs desta build.',
        'Trusted Kinship, linha 2: as habilidades de companheiro reservam 30% menos Espírito; as outras reservam 20% mais. Os buffs foram escolhidos já com essa conta.',
        'Pegue o Trusted Kinship por último, quando tiver Espírito para o segundo companheiro.'
      ]
    },
    maldicao: {
      arma: n => `${n} com duas maldições (Whispers of Doom)`,
      dicas: [
        'Whispers of Doom, linha 1: você aplica uma maldição a mais no inimigo. As duas maldições estão entre os buffs desta build: lance as duas no chefe.',
        'Whispers of Doom, linha 2: as maldições demoram o dobro para ativar. Lance antes de entrar na luta, ou de longe.',
        'Pegue o Whispers of Doom por último, quando já estiver usando a primeira maldição.'
      ]
    }
  }[v.pacote];
  const armaNome = PACOTE ? PACOTE.arma(ARMA_NOME[v.arma] || v.arma) : ARMA_NOME[v.arma] || v.arma;
  const el = elemento(v.tags);
  // A árvore que o cálculo montou diz que defesa procurar; a da classe só vale se a árvore não investe em nenhuma.
  // Vários pontos têm nome e efeito próprios em algumas classes: tudo o que se diz deles sai da versão da classe.
  const daClasse = A.classes.find(c => c.nome === classe), nosClasse = { ...A.nos };
  for (const id of Object.keys((daClasse && daClasse.trocas) || {})) if (A.nos[id]) nosClasse[id] = noDaClasse(A, id, daClasse);
  const arvoreSoma = MEC.acumula([...v.principal, ...v.ascensao].filter(id => A.nos[id]).map(id => ({ nome: nosClasse[id].n, linhas: nosClasse[id].s || [] })));
  const classeUsa = (v.vida1 ? ESCUDO[classe] || 'Energy Shield' : DEFESA[classe] || 'Evasion').split('/').map(x => x.replace('Energy Shield', 'EnergyShield'));
  const soma = Object.fromEntries(arvoreSoma.defesa.map(d => [d.id, d])), serve = classeUsa.filter(k => arvoreSoma.serve[k]), tambem = arvoreSoma.investe ? arvoreSoma.defesa.filter(d => arvoreSoma.serve[d.id] && d.soma > 0 && !classeUsa.includes(d.id)) : [];
  const defesaTxt = (serve.length ? serve : classeUsa).map(k => soma[k].nome).join(' e ') + (tambem.length ? ` (a árvore também fortalece ${tambem.map(d => d.nome).join(' e ')})` : '');
  // Buffs: os que o cálculo mediu (ganho real) e, se não houver, a regra do elemento e da defesa (marcada como não calculada).
  // Habilidade que gasta um recurso: quem junta e quem fornece entram junto com ela.
  const ciclo = v.ciclo && !v.ciclo.semFonte ? v.ciclo : null, fontes = ciclo ? (Array.isArray(ciclo.fontes) ? ciclo.fontes : []).filter(f => f.tipo === 'gema' && f.porSegundo > 0) : [];
  const buffs = fontes.filter(f => f.espirito).map(f => ({ gema: f.nome, espirito: f.espirito, nivel: f.nivel || 1, calculado: true, fonte: true }))
    .concat((v.buffs || []).filter(b => !fontes.some(f => f.nome === b.gema)).map(b => ({ gema: b.gema, espirito: b.espirito, nivel: b.nivel, nivelGema: b.nivelGema, calculado: true })));
  if (!buffs.length) {
    const sugeridos = [HERALD[el]];
    if (serve.includes('Evasion')) sugeridos.push('Wind Dancer');
    else if ((DEFESA[classe] || '').includes('Energy Shield')) sugeridos.push('Ghost Dance');
    // A gema sugerida não pode pedir mais atributo do que a build tem.
    const cabe = g => [['forca', 'Str'], ['destreza', 'Dex'], ['inteligencia', 'Int']].every(([k, a]) => !g[k] || !v.atr || (g[k].max || 0) <= (v.atr[a] || 0) + 10);
    for (const nome of sugeridos) if (G[nome] && cabe(G[nome])) buffs.push({ gema: nome, espirito: G[nome].espirito || 30, nivel: G[nome].nivelLiberado || 1, calculado: false });
  }
  // Alternativas para mapas e conjunto de armas (mesma árvore final).
  // Blood Mage com 1 de vida: habilidade de outra arma custa mana, logo custa vida, e não sai.
  const trava = v.vida1 && ascensao === 'Blood Mage';
  const alts = trava ? [] : res.alternativas || [];
  const areaMesma = alts.find(a => a.mesmaArma);
  const areaOutra = alts.find(a => !a.mesmaArma);
  const mainArea = temTag(v.tags, 'AoE');
  let conjunto = null;
  const conjunto2 = trava ? null : montarConjunto2(res.conjunto2, v);
  const refArea = mainArea ? v.dps : (areaMesma ? areaMesma.dps : 0);
  if (!conjunto2 && areaOutra && areaOutra.dps >= 1.1 * refArea) {
    conjunto = { gema: areaOutra.gema, arma: ARMA_NOME[areaOutra.arma] || areaOutra.arma, dps: areaOutra.dps, ganho: refArea ? Math.round(100 * (areaOutra.dps / refArea - 1)) : null, suportes: areaOutra.suportes };
  }

  // Passivas por fase: a ordem do cálculo, cortada pelos pontos de cada fase.
  const acum = [], acumAsc = [];
  let t = 0; for (const p of v.ordem) { t += p.caminho.length; acum.push(t); }
  t = 0; for (const p of v.ordemAsc) { t += p.caminho.filter(x => !GRATIS.has(String(x))).length; acumAsc.push(t); }
  let antes = 0, antesAsc = 0; const jaAsc = new Set();
  const fases = res.fases.map((fz, i) => {
    const ultima = i === res.fases.length - 1;
    const passivas = [];
    v.ordem.forEach((p, k) => {
      if (acum[k] > antes && acum[k] <= fz.pontos) passivas.push({ id: p.alvo, caminho: p.caminho.map(String), nome: p.nome,
        motivo: p.nome === 'Chaos Inoculation' && v.vida1 ? 'Último ponto: pegue só depois de trocar o equipamento de vida pelo de escudo.' : p.ganho > 0 ? `Escolhido pelo cálculo: maior ganho de dano e defesa por ponto (+${pct(p.ganho)}% por ponto).` : 'Sem ganho medido: completa o caminho ou usa ponto que sobrou.' });
    });
    const ascensaoFase = [];
    v.ordemAsc.forEach((p, k) => {
      const gratis = GRATIS.has(String(p.alvo)), livres = (v.ascensao || []).map(String).filter(x => GRATIS.has(x) && x !== String(p.alvo));
      if (!jaAsc.has(k) && acumAsc[k] <= fz.pontosAsc && (fz.pontosAsc > 0)) { jaAsc.add(k); ascensaoFase.push({ id: p.alvo, caminho: p.caminho.map(String), nome: p.nome, ...(gratis ? { gratis: true } : {}), ...(livres.length ? { livres } : {}),
        motivo: (gratis ? 'Gratuito (não gasta ponto de ascensão). ' : '') + (p.ganho > 0 ? `Escolhido pelo cálculo (+${pct(p.ganho)}% por ponto).` : 'Caminho para os nós seguintes.') }); }
    });
    const ganhouAsc = fz.pontosAsc > antesAsc;
    antes = fz.pontos; antesAsc = fz.pontosAsc;

    let hs = fz.habilidades || [];
    if (ultima) hs = [{ gema: v.gema, suportes: v.suportes, dps: v.dps, tags: v.tags, arma: v.arma, nivelGema: 20 }].concat(hs.filter(h => h.gema !== v.gema));
    else if (!fz.por) { const k = hs.findIndex(h => h.gema === v.gema); if (k > 0 && hs[k].dps >= 0.9 * hs[0].dps) hs = [hs[k]].concat(hs.filter((_, j) => j !== k)); }
    const principal = hs[0];
    const habilidades = [];
    if (principal) habilidades.push({ gema: principal.gema, papel: 'Dano principal', suportes: principal.suportes, como: comoUsar(principal.gema, principal.tags, 'principal'), dps: Math.round(principal.dps) });
    const area = !temTag(principal && principal.tags, 'AoE') && hs.find(h => h !== principal && temTag(h.tags, 'AoE'));
    if (area) habilidades.push({ gema: area.gema, papel: 'Limpar grupos', suportes: area.suportes, como: comoUsar(area.gema, area.tags, 'area'), dps: Math.round(area.dps) });
    else if (ultima && !mainArea && areaMesma) habilidades.push({ gema: areaMesma.gema, papel: 'Limpar grupos', suportes: areaMesma.suportes, como: comoUsar(areaMesma.gema, areaMesma.tags, 'area'), dps: Math.round(areaMesma.dps) });
    if (ciclo && principal && principal.gema === v.gema) {
      const j = ciclo.enquanto, plural = ciclo.recurso !== 'glory' && ciclo.recurso !== 'combo';
      habilidades[0].como = `É o golpe forte: precisa de ${plural ? ciclo.precisa + ' ' + ciclo.nome.toLowerCase() : ciclo.precisa + ' de ' + ciclo.nome} para render tudo. Junte com ${j.gema}, solte e junte de novo.`;
      // Quem faz a maior parte do dano? O disco da Sandblast é um reforço por cima dos golpes, e a pessoa precisa saber disso para escolher o que melhorar.
      const parte = Math.round(100 * ciclo.dela / ciclo.dps), reforco = ciclo.dura > 0 && parte < 50;
      if (reforco) habilidades[0].como = `Fica ligada por ${fmt(ciclo.dura)} segundos e bate sozinha por cima dos seus golpes: cerca de ${parte}% do dano. Os outros ${100 - parte}% vêm de ${j.gema}, então melhore as duas. Precisa de ${ciclo.precisa} de ${ciclo.nome}: junte com ${j.gema} e solte de novo antes de acabar.`;
      const ja = habilidades.findIndex(h => h.gema === j.gema); if (ja > 0) habilidades.splice(ja, 1);
      if (abre(G[j.gema]) <= fz.niveis[1]) habilidades.splice(1, 0, { gema: j.gema, papel: (reforco ? 'Maior parte do dano, e junta ' : 'Para juntar ') + (plural ? 'cargas' : ciclo.nome), suportes: (Array.isArray(j.suportes) ? j.suportes : []).filter(x => (abre(G[x]) > 1 ? abre(G[x]) : (G[x] && G[x].nivelItem) || 1) <= fz.niveis[1]), como: comoUsar(j.gema, j.tags, 'area').replace('Use para limpar grupos de monstros.', `Use enquanto junta ${plural ? 'as cargas' : ciclo.nome}: é com ela que você passa a maior parte da luta.`), dps: ultima ? Math.round(j.dps) : undefined });
      for (const f of fontes) if (!f.espirito && (f.nivel || 1) <= fz.niveis[1]) habilidades.push({ gema: f.nome, papel: 'Dá cargas', suportes: [], como: `Dá carga ${f.quando}.` });
    }
    const segunda = !(ciclo && principal && principal.gema === v.gema) && hs.find(h => h !== principal && h !== area && h.gema !== (habilidades[1] && habilidades[1].gema));
    if (segunda && principal && segunda.dps >= 0.9 * principal.dps) habilidades.push({ gema: segunda.gema, papel: 'Alternativa', suportes: segunda.suportes, como: comoUsar(segunda.gema, segunda.tags, 'alternativa'), dps: Math.round(segunda.dps) });
    // A habilidade da build ainda não abriu no nível 1? Diz com qual começar.
    if (i === 0 && principal && habilidades.every(h => abre(G[h.gema]) > 1)) {
      const c = habilidadeInicial(v.arma, G);
      if (c) habilidades.unshift({ gema: c.gema, papel: `Para começar, até o nível ${abre(G[principal.gema]) - 1}`, suportes: [], inicio: true,
        como: `Use até ${principal.gema} abrir no nível ${abre(G[principal.gema])}. ` + comoUsar(c.gema, c.tags, 'alternativa').replace(/^Opção quase.*?estilo dela\. ?/, '') });
    }
    // Espírito que cabe nesta fase
    let esp = espiritoNoNivel(fz.niveis[1]), usado = 0;
    const buffsFase = [];
    for (const b of buffs) if (b.nivel <= fz.niveis[1] && usado + b.espirito <= esp) { usado += b.espirito; buffsFase.push(b); }
    // Nível da gema: o que entrou na conta na última fase; antes disso, até onde os atributos da pessoa deixarem.
    const ateOnde = b => !b.nivelGema ? '' : ultima ? (b.nivelGema < 20 ? ` Deixe esta gema no nível ${b.nivelGema}: é o máximo que os atributos desta build permitem, e o cálculo já usou esse nível.` : '') : ' Suba o nível dela só até onde seus atributos permitirem.';
    for (const b of buffsFase) habilidades.push(L.MALDICOES.has(b.gema) ? { gema: b.gema, papel: 'Maldição', suportes: [], como: 'Lance no chefe no começo da luta e de novo quando ela acabar. O dano com ela só vale enquanto o inimigo está amaldiçoado.' + ateOnde(b) } : { gema: b.gema, papel: 'Buff de Espírito', suportes: [],
      como: b.fonte ? 'Deixe ligado: é daqui que vem parte das cargas que a habilidade principal gasta.' : b.calculado ? 'O cálculo mostrou ganho com este buff ligado.' + ateOnde(b) : `Sugerido pela regra (${b.gema.startsWith('Herald') ? 'combina com o dano de ' + PT_TAG[el] : 'combina com a defesa da build'}); o Path of Building não mede o ganho dele: confira no jogo.` });

    const arma = (fz.itens || [])[0];
    const itens = [];
    const armaFase = ARMA_NOME[(principal || {}).arma] || armaNome;
    if (arma) itens.push({ slot: 'Arma', o_que: `${armaFase}. Até o fim desta fase, chegue em ${arma.base}${arma.nivel > 1 ? ` (pede nível ${arma.nivel})` : ''}; antes disso, use a melhor que encontrar. Procure: ${textoMods(arma.raw)}.` });
    if ((fz.itens || [])[1]) itens.push({ slot: PACOTE && ultima ? (PACOTE.mao2 || "Segunda arma (Giant's Blood)") : 'Mão secundária', o_que: `${fz.itens[1].base}${fz.itens[1].nivel > 1 ? ` (pede nível ${fz.itens[1].nivel})` : ''}. Procure: ${textoMods(fz.itens[1].raw)}.` });
    itens.push({ slot: 'Armaduras e joias', o_que: ultima && v.vida1 ? `Defesa: ${defesaTxt}. Nenhuma peça precisa de vida: procure escudo de energia em todas, aumento de escudo no amuleto, e feche as resistências a fogo, frio e raio. Chaos Resistance não serve para nada com Chaos Inoculation.` : `Defesa: ${defesaTxt}. Some cerca de ${vidaDoConjunto(fz.armadura)} de vida nas peças e feche as resistências a fogo, frio e raio.` });

    const dicas = [];
    if (ganhouAsc) dicas.push(`Faça a próxima Provação de Ascensão (Sekhemas ou Caos) para chegar a ${fz.pontosAsc} pontos de ascensão.`);
    if (principal && principal.nivelGema) dicas.push(`Gema principal no nível ${principal.nivelGema} (o máximo liberado neste nível do personagem).`);
    if (ultima && v.vida1) dicas.push(...explicarVida1(v, ascensao, L.outroCaminho(res)));
    if (ultima && PACOTE) dicas.push(...PACOTE.dicas);
    if (!ultima && principal && Array.isArray(principal.atributosItens) && principal.atributosItens.length) { // a arma da fase pede mais atributo do que a árvore dá
      const PT_F = { Strength: 'Força', Dexterity: 'Destreza', Intelligence: 'Inteligência' }, somaF = {};
      for (const x of principal.atributosItens) { const m = x.linha.match(/^\+(\d+) to (\w+)$/); if (m) somaF[m[2]] = (somaF[m[2]] || 0) + Number(m[1]); }
      dicas.push(`Para a arma e as gemas desta fase funcionarem, junte ${Object.entries(somaF).map(([k, n]) => `+${n} de ${PT_F[k] || k}`).join(' e ')} nos itens${principal.atributosItens.some(x => x.runa) ? ' (contando runas de atributo nas armaduras)' : ''}. Se não achar, use uma arma de nível mais baixo.`);
    }
    if (ultima) {
      const at = v.atributos, PT_ATR = { Str: 'Força', Dex: 'Destreza', Int: 'Inteligência' };
      if (at) dicas.push(`Nós "Atributo" do caminho: ${['Str', 'Dex', 'Int'].filter(k => at[k]).map(k => `${at[k]} em ${PT_ATR[k]}`).join(', ')}. Cada um dá +5.${v.faltaAtributos > 0 ? ` Ainda faltam ${Math.ceil(v.faltaAtributos)} pontos de atributo: procure nos itens.` : ' Assim os requisitos das gemas e dos itens fecham.'}`);
      if ((v.atributosItens || []).length) { const PT_A = { Strength: 'Força', Dexterity: 'Destreza', Intelligence: 'Inteligência' };
        const runas = v.atributosItens.filter(x => x.runa), nR = {}; for (const x of runas) nR[x.runa] = (nR[x.runa] || 0) + 1;
        if (runas.length) dicas.push(`Ainda faltava atributo para fechar os requisitos: encaixe ${Object.entries(nR).map(([n, q]) => `${q} ${n}`).join(' e ')} nas armaduras (+12 cada). Sem isso a arma fica desligada.`);
        dicas.push(`Os pontos de atributo da árvore não bastam para as armas: o resto vem dos itens. Procure ${v.atributosItens.filter(x => !x.runa).map(x => `${x.linha.replace(/^\+(\d+) to (\w+)$/, (_, n, a) => `+${n} de ${PT_A[a] || a}`)} em ${(SLOT_PT[x.slot] || x.slot).toLowerCase()}`).join(', ')}. Sem isso a arma fica desligada.`); }
      if (v.melhoriaLinhagem) dicas.push(`Melhoria cara: troque ${v.melhoriaLinhagem.substitui} por ${v.melhoriaLinhagem.gema} (suporte de linhagem, raro): +${v.melhoriaLinhagem.ganho}% de dano no cálculo.`);
      if (conjunto2) dicas.push(conjunto2.vale ? `Set secundário: ${conjunto2.arma} com ${conjunto2.gema} para limpar mapas. Veja a aba Set secundário.` : 'Set secundário: o app testou as outras armas e nenhuma rendeu 10% a mais. Use uma arma só.');
      else if (conjunto) dicas.push(`Alternativa calculada: um segundo conjunto de armas com ${conjunto.arma} e ${conjunto.gema} para limpar mapas dá ${fmt(conjunto.dps)} de dano${conjunto.ganho ? ` (+${conjunto.ganho}% sobre a opção de área com a arma principal)` : ''}. Ligue a habilidade a esse conjunto para a troca ser automática.`);
      else dicas.push(trava ? 'Use uma arma só: com 1 de vida, as habilidades das outras armas custam vida e não saem.' : 'O app testou outras armas para um segundo conjunto e nenhuma rendeu 10% a mais: a build segue com uma arma só.');
    }
    // No PoE2 cada gema de suporte só entra em uma habilidade: a principal tem prioridade, as outras perdem o repetido.
    const supUsados = new Set();
    for (const h of habilidades) {
      const antesSup = (h.suportes || []).length;
      h.suportes = (h.suportes || []).filter(x => !supUsados.has(x));
      h.suportes.forEach(x => supUsados.add(x));
      if (h.suportes.length < antesSup) h.como = (h.como ? h.como + ' ' : '') + 'Alguns suportes desta habilidade já estão na principal (cada suporte só pode ser usado uma vez); preencha os soquetes livres com outro suporte que você tiver.';
    }
    for (const x of ascensaoFase) { const o = opcaoDoNo(v, String(x.id)); if (o) { x.opcao = o; dicas.unshift(`Em ${x.nome}, escolha a opção "${o}".`); } }
    if (ultima && v.ascensao.map(String).includes('50098')) dicas.push('O dano calculado conta 10 chamas roxas (Flames of Chayula) coletadas: elas nascem perto de você com Into the Breach ligado. Passe por cima delas durante a luta.');
    const combo = [];
    const opcao = ascensaoFase.some(x => (window.ARVORE.nos[x.id] || {}).n === 'Path Seeker') && caminhoDoPathSeeker(v.principal.map(String).filter(id => window.ARVORE.nos[id]), v);
    if (opcao) dicas.unshift(`Em Path Seeker, escolha a opção "${opcao}". Parte desta árvore começa no início dessa classe.`);
    if (ciclo && principal && principal.gema === v.gema) combo.push(`${ciclo.enquanto.gema} até juntar ${ciclo.recurso === 'glory' || ciclo.recurso === 'combo' ? ciclo.nome : 'as cargas'}`, ciclo.dura > 0 ? `${v.gema} para deixar o efeito ligado, e continue com ${ciclo.enquanto.gema}` : `${v.gema} para descarregar, e recomece`);
    else if (principal) combo.push(`${principal.gema} no alvo principal`);
    if (habilidades[1] && habilidades[1].papel === 'Limpar grupos') combo.push(`${habilidades[1].gema} em grupos de monstros`);
    if (buffsFase.length) combo.push(`Mantenha ligado: ${buffsFase.map(b => b.gema).join(', ')}`);
    return {
      id: 'f' + (i + 1), nome: fz.nome, niveis: fz.niveis,
      objetivo: principal ? `Subir até o nível ${fz.niveis[1]} com ${principal.gema} (${fmt(principal.dps)} de dano por segundo no cálculo, com itens comuns deste nível).` : `Subir até o nível ${fz.niveis[1]}.`,
      arma: armaFase, ehp: principal && principal.ehp ? Math.round(principal.ehp) : ultima ? Math.round(L.comEfeitos(v).ehp) : undefined, pontosAsc: fz.pontosAsc, contra: (() => { const x = principal && principal.gema !== v.gema && (fz.habilidades || []).find(h => h.gema === v.gema); return x ? { dps: Math.round(x.dps), ehp: Math.round(x.ehp) } : undefined; })(),
      habilidades, combo, passivas, ascensao: ascensaoFase, itens, dicas
    };
  });

  const usadas = new Set();
  fases.forEach(f => f.habilidades.forEach(h => { usadas.add(h.gema); (h.suportes || []).forEach(s => usadas.add(s)); }));
  const armaTipos = [...new Set([...usadas].map(n => G[n] && G[n].arma).filter(Boolean))];
  return {
    id: `calc-${classe}-${ascensao}-${v.arma}-${v.gema}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    armaId: v.arma, gema: v.gema, conjunto2, conjunto3: montarConjunto3(res.conjunto3), endgame: montarEndgame(res.endgame, v, nosClasse), atributos: v.atributos || null, itensUnicos: montarInteracoes(res.interacoes), prioridades: (Array.isArray(res.prioridades) ? res.prioridades : []).filter(p => !MEC.foraDaArvore(p.linha, arvoreSoma)).map(p => ({ nome: p.nome, onde: p.onde, linha: p.linha, dano: p.dano, defesa: p.defesa })),
    classe, ascensao, ascensaoId: ascInfo.id,
    nome: `${v.gema} · ${armaNome}`,
    status: 'calculado', gerado: true, patch: '1.0 (Path of Building 0.26.0)', revisadoEm: res.calculadoEm,
    resumo: `${v.gema} com ${armaNome[0].toLowerCase() + armaNome.slice(1)}. No nível 90 chega a ${fmt(L.comEfeitos(v).dps)} de dano por segundo contra chefe e ${fmt(L.comEfeitos(v).ehp)} de vida efetiva, com itens raros comuns e os efeitos de Espírito ligados.${v.vida1 ? ` Joga com 1 de vida (Chaos Inoculation): a defesa é o escudo de energia, ${fmt(v.es)}.` : ''}`,
    arma: armaNome, armaTipos,
    necessidades: {}, arvoreSoma,
    explica: EXPLICA.build(v, nosClasse, { classe, ascensao, armaNome, buffs: (fases.at(-1) || { habilidades: [] }).habilidades.filter(h => h.papel === 'Buff de Espírito' || h.papel === 'Maldição').map(h => h.gema), itens: [...((res.fases.at(-1) || {}).itens || []), ...((res.fases.at(-1) || {}).armadura || [])], opcao: id => { const o = opcaoDoNo(v, id), e = o && OPCOES_NO[id][v.variantes[id]]; return o ? { nome: o, linhas: e.n && o === e.n ? e.s : [] } : null; }, descricao: n => G[n] && G[n].descricao ? `Texto do jogo: ${G[n].descricao}` : null }),
    calculo: {
      dps: Math.round(L.comEfeitos(v).dps), ehp: Math.round(L.comEfeitos(v).ehp), vida: Math.round(v.vida || 0), escudo: Math.round(v.es || 0), vida1: v.vida1 ? explicarVida1(v, ascensao, L.outroCaminho(res)) : null,
      semVida1: v.vida1 ? null : L.outroCaminho(res) ? { gema: L.outroCaminho(res).gema, dps: Math.round(L.outroCaminho(res).dps), ehp: Math.round(L.outroCaminho(res).ehp), perto: !!L.outroCaminho(res).perto, esta: { dps: Math.round(L.comEfeitos(v).dps), ehp: Math.round(L.comEfeitos(v).ehp) } } : res.vida1Custa ? 'custo' : null, pontos: res.pontos, nivel: res.nivel,
      finais: res.finais.map((f, i) => { const n = i ? f : L.comEfeitos(v); return { gema: f.gema, vida1: !!f.vida1, pacote: f.pacote || null, arma: nomeComPacote(f), dps: Math.round(n.dps), ehp: Math.round(n.ehp) }; }),
      decisoes: (Array.isArray(res.decisoes) ? res.decisoes : []).map(d => ({ gema: d.gema, estado: d.estado, motivo: d.motivo, testar: d.testar || undefined, pacote: d.pacote || undefined, vida1: d.vida1 || undefined })),
      triagem: res.triagem.map(f => ({ gema: f.gema, arma: ARMA_NOME[f.arma] || f.arma, dps: Math.round(f.dps) })),
      alternativas: alts.map(a => ({ gema: a.gema, arma: ARMA_NOME[a.arma] || a.arma, dps: Math.round(a.dps), mesmaArma: a.mesmaArma })),
      ligacoes: v.ligacoes ? { ...v.ligacoes, estados: (Array.isArray(v.ligacoes.estados) ? v.ligacoes.estados : []).filter(e => e.recurso || e.ganho >= 0) } : null,
      conjunto, linhagem: v.melhoriaLinhagem || null
    },
    fases
  };
}

let cacheG = null;
// Gemas que o PoE2DB ainda não tem no app entram com os dados do Path of Building.
function gemasExtras() { const pob = gemasPob(), extras = {}; for (const [nome, g] of Object.entries(pob)) if (!GEMAS[nome]) extras[nome] = g; return extras; }
function gemasDoApp() { return cacheG || (cacheG = Object.assign({}, gemasExtras(), GEMAS)); }
const lerJson = a => { try { return JSON.parse(fs.readFileSync(a, 'utf8')); } catch { return null; } };

function main() {
  const extras = gemasExtras(), G = gemasDoApp(), guias = [], melhores = {}, objetivos = {};
  for (const [classe, asc] of ASCENSOES) {
    const porArma = Object.keys(ARMA_NOME).map(arma => lerJson(arquivo(classe, asc, arma, '*'))).filter(r => r && r.vencedor).sort((a, b) => L.comNota(b.vencedor) - L.comNota(a.vencedor));
    let res = porArma[0];
    if (!res) res = lerJson(path.join(__dirname, 'resultados', `${classe}-${ascCalculo(asc).replace(/[^A-Za-z]/g, '')}.json`));
    if (!res || !res.vencedor) { console.log('sem resultado', classe, asc); continue; }
    if (porArma.length) melhores[classe + '/' + asc] = porArma.map(r => ({ arma: r.vencedor.arma, gema: r.vencedor.gema, dps: Math.round(L.comEfeitos(r.vencedor).dps), ehp: Math.round(L.comEfeitos(r.vencedor).ehp) }));
    const ob = OBJ.escolher(porArma); if (ob) objetivos[classe + '/' + asc] = Object.fromEntries(Object.entries(ob).map(([k, y]) => [k, y && { arma: y.arma, nomeArma: nomeComPacote(y), gema: y.gema, vida1: y.vida1 || undefined, dps: k === 'rajada' ? y.em10 : y.dps, ehp: y.ehp, campea: y.campea || undefined }]));
    const cf = L.conferirEndgame(classe, asc), eg = cf.eg; if (!eg) console.log('endgame fechado:', classe, asc + ':', cf.motivo);
    if (eg) eg.migracao = require('./migrar.js').lerMigracao(classe, asc); // só para a build do guia: o caminho parte dela
    const g = montar({ ...res, ascensao: asc, endgame: eg }, G); if (g) g.alcance = require('./alcance.js').lerAlcance(classe, ascCalculo(asc)) || undefined;
    if (!g) { console.log('ascensão fora da árvore do app', classe, asc); continue; }
    if (asc === 'Abyssal Lich') g.fases[0].dicas = (g.fases[0].dicas || []).concat('Nos dados da árvore 1.0 a Abyssal Lich usa os mesmos nós de ascensão da Lich; este guia foi calculado com eles.');
    guias.push(g);
  }
  // Opções de arma e habilidade que o jogador pode escolher.
  const armas = {};
  for (const id of Object.keys(ARMA_NOME)) armas[id] = { nome: ARMA_NOME[id], gemas: [] };
  for (const e of lerJson(ETAPA_A).resultados) if (e.dps > 0 && armas[e.arma]) armas[e.arma].gemas.push({ n: e.gema, nv: (G[e.gema] && G[e.gema].nivelLiberado) || (G[e.gema] && G[e.gema].nivel && G[e.gema].nivel.min) || 1, ...(ORIGEM[e.gema] && ORIGEM[e.gema].origemAscensao ? { asc: ORIGEM[e.gema].origemAscensao } : {}), ...(/Conditional/.test(e.tags || '') ? { cond: true } : {}) });
  for (const a of Object.values(armas)) a.gemas.sort((x, y) => x.n.localeCompare(y.n));
  const cab = '// Gerado por otimizador/montar-guias.js a partir do Path of Building — não edite à mão.\n';
  fs.writeFileSync(R('guias/gerados.js'), cab + '(window.GUIAS = window.GUIAS || []).push(...' + JSON.stringify(guias, null, 1) + ');\n');
  fs.writeFileSync(R('dados/opcoes.js'), cab + 'window.OPCOES = ' + JSON.stringify({ armas, melhores, objetivos, objetivosRegra: OBJ.OBJETIVOS }) + ';\n');
  fs.writeFileSync(R('dados/gemas-pob.js'), cab + '(function () { const G = (window.GEMAS = window.GEMAS || { gemas: {} }).gemas; const extra = ' + JSON.stringify(extras) +
    '; for (const k in extra) if (!G[k]) G[k] = extra[k]; })();\n');
  console.log('guias', guias.length, 'com armas comparadas', Object.keys(melhores).length, 'gemas extras', Object.keys(extras).length);
}
if (require.main === module) main();
module.exports = { montar, gemasDoApp };
