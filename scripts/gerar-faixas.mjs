// Lista, para cada tipo de peça, os atributos que podem sair nela e o maior valor de cada um. Uso: node scripts/gerar-faixas.mjs
// Serve ao aviso rápido da janelinha: "este atributo está perto do máximo?". Atributos da Genesis Tree ficam fora, como nas peças de referência.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), { modelo } = createRequire(import.meta.url)('../motor/valor.js');
const ler = p => readFileSync(join(RAIZ, 'pob/Data', p), 'utf8');
const FORA = new Set(['genesis_tree_caster', 'genesis_tree_minion']);
const TIPO = { ring: 'accessory.ring', amulet: 'accessory.amulet', belt: 'accessory.belt', helmet: 'armour.helmet', body: 'armour.chest', gloves: 'armour.gloves', boots: 'armour.boots', focus: 'armour.focus', quiver: 'armour.quiver',
  bow: 'weapon.bow', crossbow: 'weapon.crossbow', wand: 'weapon.wand', sceptre: 'weapon.sceptre', spear: 'weapon.spear', flail: 'weapon.flail', dagger: 'weapon.dagger', claw: 'weapon.claw', talisman: 'weapon.talisman', traptool: 'weapon.trap' };
function categoria(arq, tags) {
  if (arq === 'shield') return tags.has('buckler') ? 'armour.buckler' : 'armour.shield';
  if (arq === 'staff') return tags.has('warstaff') ? 'weapon.warstaff' : 'weapon.staff';
  if (['sword', 'axe', 'mace'].includes(arq)) return `weapon.${tags.has('two_hand_weapon') ? 'two' : 'one'}${arq}`;
  return TIPO[arq] || null;
}
const grupos = new Map(); // categoria -> conjuntos de marcas das bases dela
for (const a of readdirSync(join(RAIZ, 'pob/Data/Bases'))) for (const m of ler('Bases/' + a).matchAll(/^\ttags = \{([^}]*)\}/gm)) {
  const tags = new Set([...m[1].matchAll(/(\w+) = true/g)].map(x => x[1]).filter(t => !FORA.has(t))); if (tags.has('not_for_sale')) continue;
  const c = categoria(a.replace('.lua', ''), tags); if (!c) continue;
  if (!grupos.has(c)) grupos.set(c, new Map()); grupos.get(c).set([...tags].sort().join(), tags);
}
// Como o jogo faz: vale o peso da primeira marca da lista que a peça tem.
const sai = (chaves, pesos, tags) => { for (let i = 0; i < chaves.length; i++) if (tags.has(chaves[i])) return pesos[i] > 0; return false; };
const saida = {};
for (const l of ler('ModItem.lua').split('\n')) {
  const m = /type = "(Prefix|Suffix)", affix = "[^"]*", (.*?), statOrder = .*?weightKey = \{([^}]*)\}, weightVal = \{([^}]*)\}/.exec(l); if (!m) continue;
  const linhas = [...m[2].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(x => x[1]), chaves = [...m[3].matchAll(/"(\w+)"/g)].map(x => x[1]), pesos = m[4].split(',').map(Number);
  for (const [c, bases] of grupos) if ([...bases.values()].some(t => sai(chaves, pesos, t))) for (const x of linhas) {
    const topo = x.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (_, a, b) => Math.abs(a) > Math.abs(b) ? a : b), n = (topo.match(/\d+(?:\.\d+)?/g) || []).map(Number); if (!n.length) continue;
    const v = / to \d/.test(topo) && n.length >= 2 ? (n[0] + n[1]) / 2 : n[0], k = modelo(topo), o = (saida[c] ??= {});
    if (!(o[k] >= v)) o[k] = v;
  }
}
writeFileSync(join(RAIZ, 'dados/faixas.js'), `// Gerado por scripts/gerar-faixas.mjs — não edite à mão.\n(function (r) { const F = ${JSON.stringify(saida)};\nif (typeof module !== 'undefined' && module.exports) module.exports = F; else r.FAIXAS = F; })(typeof window !== 'undefined' ? window : globalThis);\n`);
console.log(Object.entries(saida).map(([c, o]) => c + ' ' + Object.keys(o).length).join(', '));
