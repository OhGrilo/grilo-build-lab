// Gera dados/ligacoes.json a partir do catálogo (dados/etiquetas.json): só as linhas que CRIAM um efeito numa luta contra chefe,
// com a chance e a condição de cada uma. É o que a busca (pob/grilo-ligar.lua) lê para ligar as peças. Uso: node scripts/gerar-ligacoes.mjs
// O catálogo diz QUAL efeito a linha dá e do que ela precisa; as formas abaixo dizem se a linha realmente cria o efeito (e não só aumenta).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cat = JSON.parse(fs.readFileSync(path.join(RAIZ, 'dados', 'etiquetas.json'), 'utf8'));

// etiqueta do catálogo -> efeito que a busca sabe ligar no cálculo
const EFEITO = { 'inimigo:chocado': 'choque', 'inimigo:queimando': 'queima', 'inimigo:resfriado': 'frio', 'inimigo:sangrando': 'sangra', 'inimigo:envenenado': 'veneno', 'inimigo:armadura-quebrada': 'quebra',
  'inimigo:cego': 'cega', 'inimigo:daze': 'atordoado', 'inimigo:maim': 'maim', 'inimigo:hinder': 'hinder', 'inimigo:wither': 'wither', 'eu:rage': 'rage', 'carga:poder': 'poder', 'carga:frenesi': 'frenesi',
  'carga:resistencia': 'resist', 'inimigo:marcado': 'marca', 'inimigo:amaldicoado': 'maldicao', 'inimigo:congelado': 'congela', 'inimigo:eletrocutado': 'eletrocuta', 'inimigo:preso': 'prende',
  'inimigo:atordoado': 'derruba', 'eu:InfusionConsumedRecently': 'infusao', 'eu:onslaught': 'onslaught', 'eu:ArcaneSurge': 'arcano' };
const ESTADOS = [...new Set(Object.values(EFEITO))];

// Depende de matar, apanhar, bloquear, frasco, aliado... Contra um chefe não dá para contar com isso.
const NAO = /\b(kill|killing|culling|killed|dies|die|flask|charm|when hit|hit by|blocks?|blocking|allies|ally|minions?|companions?|totems?|shades|attackers|sprinting|full life|opening blows|immun|cannot|remove|reflected|on you\b|reach|corpse|rampage|per necrotic|necrotic|shapeshift|stationary|jewel|ruby|radius|dnt-unused|take a|taken|warcr|channelling|parr|buried blade|swap)/i;
const f = (id, x = {}) => ({ id, ...x });
// [forma da linha com os números trocados por #, o que ela cria]
const FORMAS = [
  [/^(?:Attacks have |Projectiles have )?(#% (?:Global )?chance (?:for Attacks )?to |Always )?(Maim|Blind|Daze|Dazes|Hinder|Wither|Poison)(?: Enemies| Targets| Cursed Enemies| Chilled enemies)? on (Critical )?[Hh]it\b(.*)$/, (m, t) => {
    const id = { Maim: 'maim', Blind: 'cega', Daze: 'atordoado', Dazes: 'atordoado', Hinder: 'hinder', Wither: 'wither', Poison: 'veneno' }[m[2]];
    if (id === 'veneno' && !/Cursed/.test(t)) return null; // a chance de envenenar o próprio cálculo já mede
    if (!/^(?: with Spells| with Attacks| with [Tt]his [Ww]eapon| for # seconds| against (?:Poisoned|Bleeding|Cursed) Enemies)*$/.test(m[4])) return null;
    return f(id, { chance: !!(m[1] && m[1][0] === '#'), critico: !!m[3], com: [/^Attacks|for Attacks|with Attacks|^Projectiles/.test(t) && 'ataque', /with Spells/.test(t) && 'magia', /^Projectiles/.test(t) && 'projetil'].filter(Boolean) });
  }],
  [/^#% chance to Wither on Hit for # seconds with Ambushing Dagger Skills$/, () => f('wither', { chance: true, com: ['emboscada'], arma: 'Dagger' })],
  [/^Attacks with this Weapon Maim on hit$/i, () => f('maim', { com: ['ataque'] })],
  [/^Enemies you Curse are Hindered/, () => f('hinder', { se: ['maldicao'] })],
  [/^(?:Enemies in your Presence|Nearby Enemies) are (Hindered|Blinded)/, m => f(m[1] === 'Hindered' ? 'hinder' : 'cega')],
  [/^(?:Enemies|Targets) you Fully Armour Break are Maimed$/, () => f('maim', { se: ['quebra'] })],
  [/^Targets you Electrocute are Shocked$/, () => f('choque', { se: ['eletrocuta'] })],
  [/^Enemies you Shock are Blinded/, () => f('cega', { se: ['choque'] })],
  [/^Enemies you Hinder are Dazed$/, () => f('atordoado', { se: ['hinder'] })],
  [/^Blind Targets when you Poison them$/, () => f('cega', { se: ['veneno'] })],
  [/^Break Armour equal to #% of (?:Hit|Physical|Fire) Damage dealt$/i, m => f('quebra', { minimo: 10, ...(/Fire/.test(m[0]) ? { parte: 'Fire' } : /Physical/.test(m[0]) ? { parte: 'Physical' } : {}) })],
  [/^Gain # Rage on Melee (Axe |Mace |Sword )?Hit( if you've spent a Frenzy Charge Recently)?$/, m => f('rage', { com: ['ataque', 'corpo'], ...(m[1] ? { arma: m[1].trim() } : {}), ...(m[2] ? { gasta: 'Frenzy' } : {}) })],
  [/^(?:Gain|Grants) # Rage on Hit$/, () => f('rage', { com: ['ataque'] })],
  [/^Gain # Rage when your Hit Ignites a target$/, () => f('rage', { se: ['queima'] })],
  [/^Regenerate #(?:% of your maximum)? Rage per second$/, () => f('rage', { com: ['ataque'] })],
  [/^(?:(#% chance to )?gain|Gain) an? (Power|Frenzy|Endurance) Charge (on Hit|on Critical Hit|if an Attack Ignites an Enemy|when you consume an Elemental Infusion|when you Heavy Stun a Rare or Unique Enemy)$/i, m => {
    const q = m[3].toLowerCase();
    return f({ power: 'poder', frenzy: 'frenesi', endurance: 'resist' }[m[2].toLowerCase()], { carga: m[2], chance: !!m[1], critico: q === 'on critical hit', ...(q.includes('ignites') ? { se: ['queima'], com: ['ataque'] } : q.includes('infusion') ? { se: ['infusao'] } : q.includes('stun') ? { se: ['derruba'] } : {}) });
  }],
  [/^#% chance to gain a (Power|Frenzy|Endurance) Charge on (Hit|Critical Hit)$/, m => f({ Power: 'poder', Frenzy: 'frenesi', Endurance: 'resist' }[m[1]], { carga: m[1], chance: true, critico: m[2] !== 'Hit' })],
  [/^Gain (Power|Frenzy|Endurance) Charges instead of (Power|Frenzy|Endurance) Charges$/, m => { const n = { Power: 'poder', Frenzy: 'frenesi', Endurance: 'resist' }; return f(n[m[1]], { carga: m[1], se: [n[m[2]]], troca: true }); }],
  [/^#% chance to Gain Arcane Surge when you deal a Critical Hit$/, () => f('arcano', { chance: true, critico: true })],
  [/^Gain Arcane Surge on Hit with Spells while at maximum Power Charges$/, () => f('arcano', { se: ['poder'], com: ['magia'] })],
  [/^#% chance to gain Onslaught for # seconds on Hit$/, () => f('onslaught', { chance: true })],
  [/^You gain Onslaught for # seconds on Critical Hit$/, () => f('onslaught', { critico: true })],
  [/^Gain Onslaught for # seconds on Hit while at maximum Frenzy Charges$/, () => f('onslaught', { se: ['frenesi'] })],
  [/^You have Onslaught while at maximum Endurance Charges$/, () => f('onslaught', { se: ['resist'] })],
];
const SUPORTES = [
  [/generate Rage on Hitting a Bleeding target/, () => f('rage', { se: ['sangra'], com: ['ataque', 'corpo'] })],
  [/grant Rage on Hit/, () => f('rage', { com: ['ataque', 'corpo'] })],
  [/Break Armour of targets it Freezes or Electrocutes/, () => f('quebra', { seUm: ['congela', 'eletrocuta'] })],
];

const molde = t => t.replace(/\(\d+(?:\.\d+)?-\d+(?:\.\d+)?\)/g, '#').replace(/\d+(?:\.\d+)?/g, '#').replace(/\s+/g, ' ').trim();
const enxuga = x => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== false && v !== undefined && !(Array.isArray(v) && !v.length)));
const linhas = {}, suportes = {}, usa = {}, sobra = new Map();
for (const p of cat.pecas) for (const l of p.linhas) {
  const da = [...new Set(l.da.map(e => EFEITO[e]).filter(Boolean))], pr = [...new Set(l.precisa.map(e => EFEITO[e]).filter(Boolean))];
  if (p.tipo === 'suporte') { for (const [re, faz] of SUPORTES) if (re.test(l.texto)) (suportes[p.nome] = suportes[p.nome] || []).push(enxuga(faz())); continue; }
  if (!['no', 'ascensao', 'atributo', 'unico'].includes(p.tipo)) continue;
  const t = molde(l.texto);
  if (pr.length && ['no', 'ascensao'].includes(p.tipo)) usa[t] = [...new Set([...(usa[t] || []), ...pr])]; // quem aproveita, para comprar junto com quem cria
  if (!da.length || linhas[t]) continue;
  if (NAO.test(t) || /Magnitude|Buildup|Duration|Threshold|faster|increased|less |more /.test(t.replace(/reduced Movement Speed/, ''))) continue;
  let x = null;
  for (const [re, faz] of FORMAS) { const m = t.match(re); if (m && (x = faz(m, t))) break; }
  if (!x) { if (['no', 'ascensao'].includes(p.tipo)) sobra.set(t, p.nome); continue; }
  // a condição escrita na linha vem do catálogo: "contra envenenados", "contra sangrando"...
  if (!da.includes(x.id)) { console.error('O catálogo não diz que esta linha dá', x.id, '->', t); process.exitCode = 1; continue; }
  if (!x.gasta) x.se = [...new Set([...(x.se || []), ...pr.filter(e => e !== x.id)])];
  linhas[t] = [enxuga(x)];
}
fs.writeFileSync(path.join(RAIZ, 'dados', 'ligacoes.json'), JSON.stringify({ geradoEm: cat.geradoEm, patch: cat.patch, estados: ESTADOS, linhas, suportes, usa }, null, 1));
console.log(`linhas que criam efeito: ${Object.keys(linhas).length}, suportes: ${Object.keys(suportes).length}, linhas que aproveitam: ${Object.keys(usa).length}`);
if (process.argv.includes('--ver')) { for (const [t, x] of Object.entries(linhas)) console.log(' ', t, JSON.stringify(x[0])); console.log(suportes); console.log('\nNa árvore, parecem dar algo mas não contam:'); for (const [t, n] of sobra) console.log(' ', n, '|', t); }
