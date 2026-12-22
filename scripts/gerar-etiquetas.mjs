// Grilo Build Lab: catálogo de etiquetas. Para cada linha de cada peça do jogo: o que ela PRECISA, o que ela DÁ e o que ela AUMENTA.
// Uso: node scripts/gerar-etiquetas.mjs   (roda o pob/grilo-etiquetas.lua e grava dados/etiquetas.json)
// Um vocabulário só para árvore, ascensão, gemas, suportes, únicos e atributos de item: "carga:frenesi" é a mesma coisa venha de onde vier.
// Fontes, da mais confiável para a menos: condições que o Path of Building marca, regras internas das gemas, nomes de regra do PoB e, por último, o texto.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const POB = path.join(RAIZ, 'pob');
const LUAJIT = process.env.LUAJIT || [path.join(POB, '..', 'runtime', 'luajit', 'luajit.exe'), path.join(process.env.LOCALAPPDATA || '', 'Programs/LuaJIT/bin/luajit.exe')].find(p => fs.existsSync(p)) || 'luajit';

// ---------------------------------------------------------------- vocabulário
// Cada conceito: como o Path of Building marca quando uma linha PRECISA dele (marca), nomes de regra que DÃO,
// regras internas de gema que dão ou precisam, e as palavras do texto (verbo = faz acontecer; adjetivo = precisa que esteja assim).
const CARGAS = [['frenesi', 'Frenzy'], ['poder', 'Power'], ['resistencia', 'Endurance']];
const VOCAB = [];
for (const [id, en] of CARGAS) {
  VOCAB.push({ id: 'carga:' + id, nome: `carga de ${id === 'resistencia' ? 'resistência' : id}`,
    marca: new RegExp(`^(Multiplier|StatThreshold):eu:${en}Charges?$`), regraDa: new RegExp(`^${en}ChargesMin$`), regraPrecisa: new RegExp(`^${en}Charges?(Max|Duration)$`),
    statPrecisa: new RegExp(`requires_X_(${en.toLowerCase()}|power_or_endurance)_charges|requires_X_${en.toLowerCase()}`), statDa: new RegExp(`(^|_)gains?_(x_|a_|an_|\\d+_)?${en.toLowerCase()}_charges?(_|$)|${en.toLowerCase()}_charges?_on_`),
    textoDa: new RegExp(`\\b(gains?|grants?|generates?)\\b( you)?( an?| \\d+| all| additional| up to \\d+| maximum)? ${en} Charges?`, 'i'),
    textoPrecisa: new RegExp(`(per|for each) ${en} Charge|while you have (an? |at least \\d+ |no )?${en} Charges?|${en} Charges? (you have|consumed)|Maximum ${en} Charges?|${en} Charge Duration|instead of ${en} Charges|when you gain an? ${en} Charge|would gain ${en} Charges`, 'i'),
    insteadOf: new RegExp(`instead of ${en} Charges`, 'i'),
    consome: new RegExp(`\\bconsum(e|es|ing)\\b[^.,;]{0,25}\\b${en} Charges?`, 'i') });
  VOCAB.push({ id: 'gasta:' + id, nome: `gastar carga de ${id === 'resistencia' ? 'resistência' : id}`,
    marca: new RegExp(`^Multiplier:eu:Removable${en}Charge$`), regraPrecisa: new RegExp(`^Multiplier:Consumed${en}ChargeEffect$`),
    tipoDa: new RegExp(`^SkillConsumes${en}ChargesOnUse$`), statDa: new RegExp(`consume[s_]\\w*${en.toLowerCase()}_charge`),
    textoPrecisa: new RegExp(`(if|when) you('ve| have)? (consumed?|spent) an? ${en} Charge|consuming an? ${en} Charge|that have consumed an? ${en} Charge|consuming ${en} Charges`, 'i') });
}
// Estados do inimigo: [id, nome, verbo (faz), adjetivo (está), variável do PoB, regras que dão]
const INIMIGO = [
  ['congelado', 'inimigo congelado', 'Freez(e|es|ing)', 'Frozen', 'Frozen', /^(\w*CanFreeze|EnemyFreezeChance|EnemyFreezeBuildup)$/],
  ['resfriado', 'inimigo resfriado (Chill)', 'Chill(s|ing)?', 'Chilled', 'Chilled', null],
  ['chocado', 'inimigo com Shock', 'Shock(s|ing)?', 'Shocked', 'Shocked', /^(\w*CanShock|EnemyShockChance|ShockBase)$/],
  ['eletrocutado', 'inimigo eletrocutado', 'Electrocut(e|es|ing)', 'Electrocuted', 'Electrocuted', null],
  ['queimando', 'inimigo queimando (Ignite)', 'Ignit(e|es|ing)', '(Ignited|Burning)', 'Ignited', /^(\w*CanIgnite|EnemyIgniteChance)$/],
  ['sangrando', 'inimigo sangrando', '(Bleed|Aggravat(e|es|ing) Bleeding|inflicts? Bleeding|causes? Bleeding)', 'Bleeding', 'Bleeding', /^(\w*CanBleed|BleedChance)$/],
  ['envenenado', 'inimigo envenenado', '(Poison(s|ing)?)', 'Poisoned', 'Poisoned', /^(CanPoison|PoisonChance)$/],
  ['cego', 'inimigo cego', 'Blind(s|ing)?', 'Blinded', 'Blinded', /^BlindChance$/],
  ['daze', 'inimigo em Daze', 'Daz(e|es|ing)', 'Dazed', 'Dazed', /^DazeChance$/],
  ['preso', 'inimigo preso (Pin)', 'Pin(s|ning)?', 'Pinned', 'Pinned', /^(\w*CanPin|EnemyPinBuildup)$/],
  ['atordoado', 'inimigo atordoado pesado', 'Heavy Stun(s|ning)?|Heavily Stun', '(Heavy Stunned|Heavily Stunned)', 'HeavyStunned', null],
  ['maim', 'inimigo com Maim', 'Maim(s|ing)?', 'Maimed', 'Maimed', null],
  ['hinder', 'inimigo com Hinder', 'Hinder(s|ing)?', 'Hindered', 'Hindered', null],
  ['armadura-quebrada', 'armadura do inimigo quebrada', '(Break(s|ing)? (their |its |enemy )?Armour|Armour Break)', '(Broken Armour|Fully Broken Armour)', 'ArmourBroken', /^Condition:CanArmourBreak/],
  ['wither', 'inimigo com Wither', 'Wither(s|ing)?', 'Withered', 'Withered', /^Condition:CanWither$/],
  ['exposicao', 'inimigo com Exposure', '(inflicts?|applies|apply) \\w* ?Exposure', 'Exposure', 'Exposure', /^Condition:CanApply\w+Exposure$/],
  ['impale', 'inimigo com Impale', 'Impal(e|es|ing)', 'Impaled', 'Impaled', null],
  ['marcado', 'inimigo marcado (Mark)', 'Mark(s)? (a |an |the )?(target|enemy|enemies)', 'Marked', 'Marked', null],
  ['amaldicoado', 'inimigo amaldiçoado', 'Curs(e|es|ing) (a |an |the )?(target|enem)', 'Cursed', 'Cursed', null],
  ['imobilizado', 'inimigo imobilizado', 'Immobilis(e|es|ing)', 'Immobilised', 'Immobilised', null],
];
for (const [id, nome, verbo, adj, varPob, regraDa] of INIMIGO) VOCAB.push({ id: 'inimigo:' + id, nome, regraDa,
  marca: new RegExp(`^(ActorCondition|Condition|Multiplier):(inimigo|eu):${varPob}(Enemy)?(Recently)?$`),
  verbo: new RegExp(`\\b${verbo}\\b`), adjetivo: new RegExp(`\\b${adj}\\b`) });
// Congelar, prender e eletrocutar também imobilizam.
const TAMBEM = { 'inimigo:congelado': ['inimigo:imobilizado'], 'inimigo:preso': ['inimigo:imobilizado'], 'inimigo:eletrocutado': ['inimigo:imobilizado'] };
VOCAB.push({ id: 'acao:desmembrar', nome: 'desmembrar', verbo: /\bDismember(s|ing)?\b/, adjetivo: /\bDismembered\b/, statDa: /dismember/ });
VOCAB.push({ id: 'acao:matar', nome: 'matar recentemente', marca: /^Condition:eu:KilledRecently$/ });
// Estados e recursos seus.
VOCAB.push({ id: 'eu:stealth', nome: 'estar em Stealth', marca: /^Condition:eu:(InStealth|Stealthed)$/,
  textoDa: /\benters? Stealth|counts? as (being )?(used )?from Stealth|gains? Stealth|in Stealth for/i, textoPrecisa: /\b(while|from) (in )?Stealth|Stealthed|\bAmbush(ing)?\b/i });
VOCAB.push({ id: 'eu:darkness', nome: 'Darkness', textoDa: /\b(gains?|grants?|restores?) [^.,;]{0,20}Darkness|maximum Darkness/i, textoPrecisa: /Darkness (expended|spent)|by gaining Darkness|consum(e|es|ing) [^.,;]{0,15}Darkness/i });
VOCAB.push({ id: 'eu:glory', nome: 'Glory', statDa: /generates?\w*glory|glory_per/, statPrecisa: /requires_X_glory/, textoDa: /\b(build|builds|generate|generates|gain|gains)\b Glory/i, textoPrecisa: /maximum Glory|consum(e|es|ing) [^.,;]{0,15}Glory|Glory cost/i });
VOCAB.push({ id: 'eu:combo', nome: 'Combo', statDa: /combo_gain|gain\w*combo/, statPrecisa: /required_number_of_combo_stacks|per_combo/, textoDa: /\b(build|builds|gain|gains)\b Combo/i, textoPrecisa: /\bCombo (stacks?|count)|per Combo|consum(e|es|ing) [^.,;]{0,15}Combo/i });
VOCAB.push({ id: 'eu:rage', nome: 'Rage', marca: /^Multiplier:eu:Rage(Effect)?$/, regraDa: /^(Condition:CanGainRage|RageRegen\w*)$/, regraPrecisa: /^(RageCost\w*|RageEffect)$/,
  statDa: /gain\w*rage|rage_regeneration/, textoDa: /\b(gains?|generates?|grants?)\b( \d+)? Rage\b/i, textoPrecisa: /consum(e|es|ing) [^.,;]{0,20}Rage|per Rage|Rage also grants/i });
VOCAB.push({ id: 'eu:shapeshift', nome: 'transformado (Shapeshift)', marca: /^Condition:eu:Shapeshifted$/, tipoDa: /^Shapeshift$/ });
VOCAB.push({ id: 'eu:totem', nome: 'ter um totem', marca: /^Condition:eu:HaveTotem$/, tipoDa: /^SummonsTotem$|^Totem$/ });
VOCAB.push({ id: 'eu:empowered', nome: 'ataque Empowered', marca: /^Condition:eu:Empowered$/, regraDa: /^Condition:Empowered$/, textoDa: /\bEmpower(s|ing)?\b/ });
VOCAB.push({ id: 'eu:leech', nome: 'roubando vida ou mana (Leech)', marca: /^Condition:eu:Leeching(Life|Mana)?$/, regraDa: /Leech/ });
VOCAB.push({ id: 'eu:onslaught', nome: 'Onslaught', marca: /^Condition:eu:Onslaught$/, regraDa: /^Condition:Onslaught$/, textoDa: /\bgains? Onslaught/i });
VOCAB.push({ id: 'eu:companheiro', nome: 'companheiro por perto', marca: /^Condition:eu:CompanionInPresence$/, tipoDa: /^Companion$/ });
VOCAB.push({ id: 'eu:lacaio', nome: 'ter lacaios', tipoDa: /^Minion$/ });
const POR_ID = Object.fromEntries(VOCAB.map(v => [v.id, v]));

// ---------------------------------------------------------------- texto: separa condição de efeito
// "When Supported Skills Dismember a target, you gain a Frenzy Charge": a parte "When..." é o que precisa, o resto é o que dá.
// A condição vai até o ponto final ou até uma vírgula seguida de palavra minúscula; "Freeze, Electrocute or Pin" fica junto.
const CONDICAO = /\b(when(ever)?|if|after|by|while|against|for each|per|on (kill|hit|crit\w*|dismember\w*)|with hits against|from enemies)\b[^.;]*?(?=,\s*[a-z]|[.;]|$)/gi;
function separar(texto) {
  const cond = [], efeito = [];
  for (const frase of texto.split(/(?<=[.;])\s+|\s*\/\s*/)) {
    const c = frase.match(CONDICAO) || [];
    cond.push(...c);
    let e = frase; for (const x of c) e = e.replace(x, ' ');
    efeito.push(e);
  }
  return { cond: cond.join(' | '), efeito: efeito.join(' | '), tudo: texto };
}
const PASSIVA = adj => new RegExp(`\\b(are|is|be|become|becomes|get|gets)\\s+(\\w+\\s+)?${adj.source.replace(/^\\b|\\b$/g, '')}`, 'i');

// "Cannot generate Frenzy Charges", "Cannot be Frozen": o que vem depois de um "não" não dá nem precisa de nada.
const NEGA = /\b(cannot|can't|can not|never|unable to|does not|do not|is not|are not)\b[^.,;]*/gi;
function doTexto(texto, precisa, da) {
  if (!texto) return;
  const { cond, efeito, tudo } = separar(texto.replace(NEGA, ' '));
  for (const v of VOCAB) {
    if (v.consome && v.consome.test(tudo)) { precisa.add(v.id); da.add(v.id.replace('carga:', 'gasta:')); }
    if (v.textoDa && v.textoDa.test(efeito) && !(v.insteadOf && v.insteadOf.test(tudo) && !new RegExp(v.textoDa.source + '[^.,;]*instead of', 'i').test(tudo))) da.add(v.id);
    if (v.textoPrecisa && v.textoPrecisa.test(tudo) && !(v.textoDa && v.textoDa.test(tudo) && !v.textoPrecisa.test(cond))) precisa.add(v.id);
    if (v.textoDa && v.textoDa.test(cond)) precisa.add(v.id);
    if (v.verbo) { if (v.verbo.test(efeito)) da.add(v.id); if (v.verbo.test(cond)) precisa.add(v.id); }
    if (v.adjetivo) { if (PASSIVA(v.adjetivo).test(efeito)) da.add(v.id); else if (v.adjetivo.test(tudo)) precisa.add(v.id); }
  }
}

// ---------------------------------------------------------------- uma linha
const semTraducao = {};
function etiquetar(peca, l) {
  const precisa = new Set(), da = new Set(), aumenta = new Set();
  for (const m of l.marcas || []) {
    const v = VOCAB.find(x => x.marca && x.marca.test(m));
    if (v) precisa.add(v.id);
    else if (m.startsWith('SkillType:')) precisa.add('tipo:' + m.slice(10));
    else if (m.startsWith('SkillName:')) precisa.add('habilidade:' + m.slice(10));
    else { const [, quem, nome] = m.split(':'); const id = (quem === 'inimigo' ? 'inimigo:' : 'eu:') + nome; precisa.add(id); semTraducao[id] = (semTraducao[id] || 0) + 1; }
  }
  for (const r of l.regras || []) {
    let usada = false;
    for (const v of VOCAB) {
      if (v.regraDa && v.regraDa.test(r)) { da.add(v.id); usada = true; }
      if (v.regraPrecisa && v.regraPrecisa.test(r)) { precisa.add(v.id); usada = true; }
    }
    if (r.startsWith('Keystone:')) { da.add('keystone:' + r.slice(9)); usada = true; }
    if (!usada && !r.startsWith('Condition:')) aumenta.add(r);
    else if (!usada) da.add('eu:' + r.slice(10));
  }
  for (const s of (peca.statsInternos || []).filter(s => !/(^|_)(cannot|never|no|not)_/.test(s))) for (const v of VOCAB) {
    if (v.statDa && v.statDa.test(s)) da.add(v.id);
    if (v.statPrecisa && v.statPrecisa.test(s)) precisa.add(v.id);
  }
  for (const t of peca.tiposHabilidade || []) {
    for (const v of VOCAB) if (v.tipoDa && v.tipoDa.test(t)) da.add(v.id);
    if (peca.tipo === 'gema') da.add('tipo:' + t);
  }
  doTexto(l.texto, precisa, da);
  for (const [de, mais] of Object.entries(TAMBEM)) if (da.has(de)) for (const x of mais) da.add(x);
  if (peca.keystone) da.add('keystone:' + peca.nome);
  // Quem precisa e dá a mesma coisa numa linha só (ex.: "consome Rage para..."), fica nas duas listas; quem dá a si mesmo por texto ambíguo, não.
  return { texto: l.texto, precisa: [...precisa], da: [...da], aumenta: [...aumenta], entendidaPeloPob: !!l.entendida };
}

// ---------------------------------------------------------------- monta
const tmp = path.join(os.tmpdir(), 'grilo-etiquetas-' + process.pid + '.json');
const r = spawnSync(LUAJIT, ['grilo-etiquetas.lua', tmp], { cwd: POB, encoding: 'utf8', maxBuffer: 1e9 });
if (r.status !== 0 || !fs.existsSync(tmp)) { console.error(r.stdout, r.stderr); process.exit(1); }
const bruto = JSON.parse(fs.readFileSync(tmp, 'utf8')); fs.unlinkSync(tmp);

const pecas = bruto.pecas.map(p => ({
  tipo: p.tipo, nome: p.nome, ...(p.ascensao ? { ascensao: p.ascensao } : {}), ...(p.keystone ? { keystone: true } : {}), ...(p.notavel ? { notavel: true } : {}),
  ...(p.ids ? { ids: p.ids } : {}), ...(p.arma ? { arma: p.arma } : {}), ...(p.base ? { base: p.base } : {}), ...(p.fonte ? { fonte: p.fonte } : {}),
  ...(p.tiposHabilidade ? { tiposHabilidade: p.tiposHabilidade } : {}),
  linhas: p.linhas.map(l => etiquetar(p, l)),
}));
const quemDa = {}, quemPrecisa = {};
pecas.forEach((p, i) => {
  for (const l of p.linhas) {
    for (const e of l.da) (quemDa[e] = quemDa[e] || []).includes(i) || quemDa[e].push(i);
    for (const e of l.precisa) (quemPrecisa[e] = quemPrecisa[e] || []).includes(i) || quemPrecisa[e].push(i);
  }
});
const naoEntendidas = [];
pecas.forEach((p, i) => p.linhas.forEach((l, j) => { if (!l.precisa.length && !l.da.length && !l.aumenta.length) naoEntendidas.push({ peca: i, linha: j, tipo: p.tipo, nome: p.nome, texto: l.texto }); }));
// Coisa que alguém precisa e ninguém dá (ou o contrário): é sinal de etiqueta faltando, e vai para a lista.
const semFonte = Object.keys(quemPrecisa).filter(e => !quemDa[e]).map(e => ({ etiqueta: e, quantos: quemPrecisa[e].length })).sort((a, b) => b.quantos - a.quantos);

const vocabulario = Object.fromEntries(VOCAB.map(v => [v.id, v.nome]));
const saida = { geradoEm: new Date().toISOString().slice(0, 10), patch: bruto.patch, vocabulario, pecas, quemDa, quemPrecisa, naoEntendidas, semFonte,
  semTraducao: Object.entries(semTraducao).sort((a, b) => b[1] - a[1]).map(([etiqueta, quantos]) => ({ etiqueta, quantos })) };
fs.writeFileSync(path.join(RAIZ, 'dados', 'etiquetas.json'), JSON.stringify(saida));
const linhas = pecas.reduce((t, p) => t + p.linhas.length, 0);
console.log(`peças ${pecas.length}, linhas ${linhas}, sem etiqueta ${naoEntendidas.length}, etiquetas sem quem dê ${semFonte.length}`);
