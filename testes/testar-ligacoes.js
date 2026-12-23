// Testes das ligações entre peças (dados/ligacoes.json + pob/grilo-ligar.lua): quem cria um efeito, com que chance e sob qual condição.
// Uso: node testes/testar-ligacoes.js. Não calcula build: monta situações pequenas e pergunta à busca quais efeitos ela liga.
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const R = p => path.join(__dirname, '..', p), L = require(R('otimizador/lista.js'));
let ok = 0, falhas = 0;
const teste = (n, c, x) => { if (c) ok++; else { falhas++; console.log('FALHOU:', n, x === undefined ? '' : x); } };

const D = JSON.parse(fs.readFileSync(R('dados/ligacoes.json'), 'utf8')), T = D.linhas;
const acha = (texto, id) => (T[texto] || []).find(f => f.id === id);
// 1. O arquivo: cada linha com a condição certa
const caso = (t, id, x = {}) => { const f = acha(t, id); teste(`"${t}" cria ${id}`, f && Object.entries(x).every(([k, v]) => JSON.stringify(f[k]) === JSON.stringify(v)), JSON.stringify(T[t])); };
caso('#% chance for Attacks to Maim on Hit against Poisoned Enemies', 'maim', { se: ['veneno'], chance: true, com: ['ataque'] });
caso('#% chance for Attacks to Maim on Hit against Bleeding Enemies', 'maim', { se: ['sangra'] });
caso('Attacks have #% chance to Maim on Hit', 'maim', { chance: true, com: ['ataque'] });
caso('#% chance to Hinder Enemies on Hit with Spells', 'hinder', { com: ['magia'] });
caso('Enemies you Curse are Hindered, with #% reduced Movement Speed', 'hinder', { se: ['maldicao'] });
caso('Enemies you Fully Armour Break are Maimed', 'maim', { se: ['quebra'] });
caso('Targets you Electrocute are Shocked', 'choque', { se: ['eletrocuta'] });
caso('Gain # Rage on Melee Axe Hit', 'rage', { arma: 'Axe' });
caso('Gain # Rage when your Hit Ignites a target', 'rage', { se: ['queima'] });
caso("Gain # Rage on Melee Hit if you've spent a Frenzy Charge Recently", 'rage', { gasta: 'Frenzy' });
caso('Gain a Power Charge when you consume an Elemental Infusion', 'poder', { se: ['infusao'] });
caso('Gain Power Charges instead of Frenzy Charges', 'poder', { se: ['frenesi'], troca: true });
caso('#% chance to Gain Arcane Surge when you deal a Critical Hit', 'arcano', { critico: true, chance: true });
caso('Blind Targets when you Poison them', 'cega', { se: ['veneno'] });
caso('Enemies you Hinder are Dazed', 'atordoado', { se: ['hinder'] });
// o que NÃO cria o efeito contra um chefe
for (const t of ['#% chance to gain Onslaught for # seconds on kill', 'Gain # Rage when Hit by an Enemy', 'Gain # Rage when you use a Life Flask', '#% increased Magnitude of Shock you inflict', 'Immune to Maim', 'Immune to Hinder',
  'Remove Ignite when you Warcry', '#% increased Blind Effect', 'Minions have #% chance to Blind Enemies on hit', '#% chance to grant a Frenzy Charge to Allies in your Presence on Hit', 'Skills have +# to Rage cost', 'Hits Daze enemies that are on full life', 'Ignites you cause are reflected back to you'])
  teste(`"${t}" não conta como fonte`, !T[t], JSON.stringify(T[t]));
teste('toda condição é um efeito conhecido', Object.values(T).flat().every(f => (f.se || []).every(s => D.estados.includes(s)) && D.estados.includes(f.id)));

// toda ligação que a busca conhece tem explicação para quem nunca jogou
const { CORRENTE, correntes } = require(R('motor/explicar.js')), lua = fs.readFileSync(R('pob/grilo-ligar.lua'), 'utf8');
const ids = [...lua.slice(lua.indexOf('local ESTADOS = {'), lua.indexOf('M.ESTADOS, M.RECURSOS')).matchAll(/^  \{ id = "(\w+)"/gm)].map(m => m[1]);
teste('achou os efeitos da busca', ids.length > 35, ids.length);
for (const id of ids) teste(`efeito ${id} explicado em português`, CORRENTE[id] && CORRENTE[id].every(t => t.length > 8));
teste('todo efeito do arquivo existe na busca', D.estados.every(e => ids.includes(e)), D.estados.filter(e => !ids.includes(e)).join());
const ex = correntes({ estados: [{ id: 'maim', ganho: 4, cria: [{ nome: 'Crippling Toxins', tipo: 'ponto', precisa: ['Poison'] }], usa: [] }] })[0];
teste('a corrente diz a condição', ex.quem === 'Crippling Toxins (só porque o inimigo está envenenado)', ex.quem);

teste('build antiga não repete o Maim de 10% de chance', correntes({ estados: [{ id: 'maim', ganho: 4, cria: [{ nome: 'Impair', tipo: 'ponto' }], usa: [] }] }, true).length === 0);

// 2. A busca: situações pequenas, sem calcular dano
const sit = [
  { nome: 'envenena e tem Crippling Toxins', pontos: ['100% chance for Attacks to Maim on Hit against Poisoned Enemies'], saida: { PoisonChanceOnHit: 100 }, liga: ['veneno', 'maim'] },
  { nome: 'Crippling Toxins sem veneno', pontos: ['100% chance for Attacks to Maim on Hit against Poisoned Enemies'], nao: ['maim'] },
  { nome: 'corrente de três elos: veneno, cega, com item', itens: { 'Ring 1': ['Blind Targets when you Poison them'] }, saida: { PoisonChanceOnHit: 100 }, liga: ['veneno', 'cega'] },
  { nome: 'mesmo item sem veneno', itens: { 'Ring 1': ['Blind Targets when you Poison them'] }, nao: ['cega'] },
  { nome: 'chance pequena não conta', pontos: ['Attacks have 5% chance to Maim on Hit'], nao: ['maim'] },
  { nome: 'chances pequenas se somam', pontos: ['Attacks have 25% chance to Maim on Hit', 'Attacks have 10% chance to Maim on Hit'], liga: ['maim'] },
  { nome: 'chance de magia não serve para ataque', pontos: ['50% chance to Hinder Enemies on Hit with Spells'], nao: ['hinder'] },
  { nome: 'chance de magia com magia', magia: true, pontos: ['50% chance to Hinder Enemies on Hit with Spells'], liga: ['hinder'] },
  { nome: 'Rage de machado com machado', arma: 'One Hand Axe', pontos: ['Gain 2 Rage on Melee Axe Hit'], liga: ['rage'] },
  { nome: 'Rage de machado com espada', pontos: ['Gain 2 Rage on Melee Axe Hit'], nao: ['rage'] },
  { nome: 'Rage a distância não vem de golpe corpo a corpo', arma: 'Bow', tags: 'Attack, Projectile', pontos: ['Gain 1 Rage on Melee Hit'], nao: ['rage'] },
  { nome: 'Rage por queimadura com golpe rápido', pontos: ['Gain 1 Rage when your Hit Ignites a target'], saida: { IgniteChanceOnHit: 100 }, liga: ['queima', 'rage'] },
  { nome: 'Rage por queimadura com um tiro a cada 4 s', pontos: ['Gain 1 Rage when your Hit Ignites a target'], saida: { IgniteChanceOnHit: 100, Speed: 0.26 }, liga: ['queima'], nao: ['rage'] },
  { nome: 'Rageforged gasta 10 por uso: 1 por golpe não paga', suportes: ['Rageforged I'], pontos: ['Gain 1 Rage when your Hit Ignites a target'], saida: { IgniteChanceOnHit: 100 }, liga: ['queima'], nao: ['rage'] },
  { nome: 'Rageforged com Rage de sobra', suportes: ['Rageforged I'], pontos: ['Gain 12 Rage on Melee Hit'], saida: { Speed: 1 }, liga: ['rage'] },
  { nome: 'só um golpe a cada 0,5 s junta Rage', suportes: ['Rageforged I'], pontos: ['Gain 5 Rage on Melee Hit'], saida: { Speed: 6 }, nao: ['rage'] },
  { nome: 'Rage III com martelo lento', suportes: ['Rage III'], saida: { Speed: 0.2 }, nao: ['rage'] },
  { nome: 'Rage III com golpe comum', suportes: ['Rage III'], saida: { Speed: 1.2 }, liga: ['rage'] },
  { nome: 'eletrocutar só dura um instante, então o Shock também', desc: 'Electrocutes enemies', pontos: ['Targets you Electrocute are Shocked'], rajada: ['eletrocuta', 'choque'], nao: ['choque'] },
  { nome: 'Storm Lord sem eletrocutar', pontos: ['Targets you Electrocute are Shocked'], nao: ['choque'] },
  { nome: 'Resonance sem cargas de frenesi', pontos: ['Gain Power Charges instead of Frenzy Charges'], nao: ['poder'] },
  { nome: 'Resonance troca a carga, não soma as três', pontos: ['Gain Power Charges instead of Frenzy Charges', 'Gain Frenzy Charges instead of Endurance Charges', 'Gain Endurance Charges instead of Power Charges', 'Gain a Frenzy Charge on Critical Hit'], saida: { CritChance: 80 }, liga: ['poder'], nao: ['frenesi', 'resist'] },
  { nome: 'quem gasta a carga não conta com ela cheia', desc: 'Consumes Frenzy Charges', pontos: ['Gain a Frenzy Charge on Critical Hit'], saida: { CritChance: 80 }, nao: ['frenesi'] },
  { nome: 'Combat Frenzy não mantém as cargas cheias', outras: [{ nome: 'Combat Frenzy', desc: 'While active, grants you a Frenzy Charge when you Freeze, Electrocute or Pin an enemy.' }], nao: ['frenesi'] },
  { nome: 'Lingering Illusion não mantém as cargas cheias', outras: [{ nome: 'Lingering Illusion', desc: 'copies that are destroyed by an enemy will drop a Remnant that grants you a Power Charge on pickup.' }], nao: ['poder'] },
  { nome: 'outra gema ainda liga o que é constante', outras: [{ nome: 'Teste 2', desc: 'Generates Rage' }], nao: ['poder', 'frenesi'] },
  { nome: 'quem gasta e gera a carga não luta com ela cheia', desc: 'Consumes Power Charges. Grants you a Power Charge', nao: ['poder'] },
  { nome: 'habilidade que só gera a carga conta', desc: 'Grants you a Power Charge', liga: ['poder'] },
  { nome: 'Bloodthirst com sangramento', suportes: ['Bloodthirst'], saida: { BleedChanceOnHit: 100 }, liga: ['sangra', 'rage'] },
  { nome: 'Bloodthirst sem sangramento', suportes: ['Bloodthirst'], nao: ['rage'] },
  { nome: 'aliado não liga efeito do golpe', tags: 'Minion', pontos: ['Attacks have 100% chance to Maim on Hit'], nao: ['maim'] },
  { nome: 'item testado no lugar de outro', itens: { 'Ring 1': ['Blind Targets when you Poison them'] }, troca: { slot: 'Ring 1', linhas: ['+10 to Strength'] }, saida: { PoisonChanceOnHit: 100 }, liga: ['veneno'], nao: ['cega'] },
  { nome: 'tirar o ponto desliga o efeito', pontos: ['Attacks have 100% chance to Maim on Hit'], tira: [1], nao: ['maim'] },
];
const tmp = path.join(require('os').tmpdir(), 'grilo-lig-' + process.pid + '.json');
fs.writeFileSync(tmp, JSON.stringify(sit));
const r = spawnSync(L.LUAJIT, ['grilo-testar-ligar.lua', tmp], { cwd: L.POB, encoding: 'utf8', windowsHide: true }); fs.unlinkSync(tmp);
let res = null; try { res = JSON.parse(r.stdout); } catch { /* tratado abaixo */ }
teste('a busca respondeu', Array.isArray(res) && res.length === sit.length, (r.stderr || r.stdout || '').slice(0, 400));
if (Array.isArray(res)) sit.forEach((s, i) => {
  const f = res[i].firme, j = res[i].rajada;
  for (const e of s.liga || []) teste(`${s.nome}: liga ${e}`, f[e], JSON.stringify(res[i]));
  for (const e of s.nao || []) teste(`${s.nome}: não liga ${e}`, !f[e], JSON.stringify(res[i]));
  for (const e of s.rajada || []) teste(`${s.nome}: ${e} por instantes`, j[e], JSON.stringify(res[i]));
});
console.log(`Ligações: ${ok} ok, ${falhas} falhas (${Object.keys(T).length} linhas que criam efeito)`);
process.exit(falhas ? 1 : 0);
