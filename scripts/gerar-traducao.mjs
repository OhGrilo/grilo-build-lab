// Tradução do item copiado do jogo em português para o texto em inglês que o app e o Path of Building entendem.
// Uso: node scripts/gerar-traducao.mjs     Gera dados/traducao-pt.js
// Fontes: os textos de atributo do mercado oficial (www e br.pathofexile.com, mesmo código nos dois idiomas) e a lista de nomes e
// atributos em português do Exiled Exchange 2 (github.com/Kvan7/Exiled-Exchange-2, licença MIT). Os textos são do jogo (Grinding Gear Games).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), CAB = { 'User-Agent': 'GriloBuildLab-atualizador/0.2 (uso pessoal)' };
const EE2 = 'https://raw.githubusercontent.com/Kvan7/Exiled-Exchange-2/master/renderer/public/data/pt/';
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function baixar(url, json = true) { const r = await fetch(url, { headers: CAB, redirect: 'error', signal: AbortSignal.timeout(60e3) }); if (!r.ok) throw new Error(url + ' ' + r.status); return json ? r.json() : r.text(); }
const ndjson = t => t.trim().split('\n').map(l => JSON.parse(l));
// O inglês do contrário: "reduced" no lugar de "increased" e parecidos. Sem palavra para trocar, o número fica negativo.
const TROCA = [['increased', 'reduced'], ['more', 'less'], ['faster', 'slower'], ['Gain', 'Lose']];
const contrario = en => { for (const [a, b] of TROCA) if (new RegExp(`\\b${a}\\b`).test(en)) return en.replace(new RegExp(`\\b${a}\\b`), b); return null; };

// Um texto em português pode valer mais de um em inglês (o da arma e o geral, por exemplo). Cada opção leva uma marca de onde vale:
// L = atributo local (da própria arma ou armadura), W = arma, A = armadura, ou o tipo do item ("Body Armour"); vazio vale em qualquer peça.
const mods = new Map(); // texto em português (minúsculo) -> [português, [[inglês, marca], ...]]
const por = (pt, en, marca = '') => {
  if (!pt || !en || /[\n]/.test(pt)) return; const k = pt.toLowerCase();
  if (!mods.has(k)) mods.set(k, [pt, []]);
  const l = mods.get(k)[1]; if (!l.some(([e, m]) => e === en && m === marca)) l.push([en, marca]);
};
for (const s of ndjson(await baixar(EE2 + 'stats.ndjson', false))) (s.stats || [s]).forEach((x, n) => {
  const t = s.resolve && s.resolve.strat === 'select' ? s.resolve.test[n] : null;
  const marca = t === 'WEAPON' ? 'W' : t === 'ARMOUR' ? 'A' : typeof t === 'string' ? t : /^local_/.test(x.id || '') ? 'L' : '';
  for (const m of x.matchers || []) {
    if (!m.string || m.advanced) continue;
    if (m.negate) { const en = contrario(x.ref); if (en) por(m.string, en, marca); } else por(m.string, x.ref, marca);
  }
});
const ee2 = mods.size;
const [en, br] = [await baixar('https://www.pathofexile.com/api/trade2/data/stats'), (await pausa(1500), await baixar('https://br.pathofexile.com/api/trade2/data/stats'))];
const emIngles = new Map(en.result.flatMap(g => g.entries.map(e => [e.id, e.text])));
for (const g of br.result) if (g.id !== 'pseudo') for (const e of g.entries) { const k = e.text.replace(/ \(Local\)$/, '').toLowerCase(); if (!mods.has(k)) por(e.text.replace(/ \(Local\)$/, ''), (emIngles.get(e.id) || '').replace(/ \(Local\)$/, ''), / \(Local\)$/.test(e.text) ? 'L' : ''); }

// Nomes: bases e itens únicos. A classe do item sai da base, porque o nome da classe em português não vem em lista nenhuma.
const CLASSE = { 'Body Armour': 'Body Armours', Helmet: 'Helmets', Gloves: 'Gloves', Boots: 'Boots', Shield: 'Shields', CrestShield: 'Shields', Targe: 'Shields', Buckler: 'Bucklers', Focus: 'Foci', Quiver: 'Quivers',
  Amulet: 'Amulets', Ring: 'Rings', Belt: 'Belts', Jewel: 'Jewels', Bow: 'Bows', Crossbow: 'Crossbows', Wand: 'Wands', Staff: 'Staves', Warstaff: 'Quarterstaves', Sceptre: 'Sceptres', Spear: 'Spears', Flail: 'Flails',
  Dagger: 'Daggers', Claw: 'Claws', Talisman: 'Talismans', TrapTool: 'Traps', 'One Hand Sword': 'One Hand Swords', 'Two Hand Sword': 'Two Hand Swords', 'One Hand Axe': 'One Hand Axes', 'Two Hand Axe': 'Two Hand Axes',
  'One Hand Mace': 'One Hand Maces', 'Two Hand Mace': 'Two Hand Maces', Flask: 'Flasks', Charm: 'Charms', 'Support Skill Gem': 'Support Skill Gems', 'Active Skill Gem': 'Skill Gems', Currency: 'Stackable Currency' };
const bases = {}, unicos = {}, classe = {};
for (const i of ndjson(await baixar(EE2 + 'items.ndjson', false))) {
  if (i.namespace === 'UNIQUE' && i.unique) unicos[i.name] = [i.refName, i.unique.base];
  else if (i.name && i.refName) { bases[i.name] = i.refName; const c = i.craftable && CLASSE[i.craftable.category]; if (c) classe[i.refName] = c; }
}
const lista = [...mods.values()].sort((a, b) => b[0].length - a[0].length);
writeFileSync(join(RAIZ, 'dados/traducao-pt.js'), `// Gerado por scripts/gerar-traducao.mjs — não edite à mão. Textos do jogo (Grinding Gear Games), via mercado oficial e Exiled Exchange 2 (MIT).\nwindow.TRADUCAO_PT = ${JSON.stringify({ mods: lista, bases, unicos, classe })};\n`);
console.log(`atributos: ${lista.length} (${ee2} do Exiled Exchange 2), bases e gemas: ${Object.keys(bases).length}, únicos: ${Object.keys(unicos).length}, classes: ${Object.keys(classe).length}`);
