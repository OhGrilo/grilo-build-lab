// Onde fica a imagem de cada base e de cada item único no PoE2DB. Só monta a lista: a imagem é baixada pelo app na primeira vez que aparece.
// Uso: node scripts/gerar-imagens.mjs     Gera dados/imagens.js. Imagens: Grinding Gear Games, via PoE2DB (CC BY-NC-SA 3.0).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), CABECALHO = { 'User-Agent': 'GriloBuildLab-atualizador/0.2 (uso pessoal)' }, ART = 'https://cdn.poe2db.tw/image/Art/2DItems/';
const PAGINAS = ['Body_Armours', 'Helmets', 'Gloves', 'Boots', 'Tower_Shields', 'Crest_Shields', 'Targes', 'Bucklers', 'Foci', 'Quivers', 'Amulets', 'Rings', 'Belts', 'Jewels', 'Bows', 'Crossbows', 'Quarterstaves', 'Spears', 'Talismans', 'Wands', 'Staves', 'Sceptres', 'Daggers', 'Claws', 'Flails', 'One_Hand_Maces', 'Two_Hand_Maces', 'One_Hand_Swords', 'Two_Hand_Swords', 'One_Hand_Axes', 'Two_Hand_Axes', 'Traps', 'Charms', 'Flasks'];
const pausa = ms => new Promise(r => setTimeout(r, ms));
const texto = s => s.replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();
const IMG = /<img[^>]*src="https:\/\/cdn\.poe2db\.tw\/image\/Art\/2DItems\/([\w/.%-]+\.webp)"[^>]*>\s*<\/a><\/div>\s*<div class="flex-grow-1 ms-2">(?:<div>)?<a [^>]*href="[^"]*">(?:<span class="uniqueName">)?([^<]+)</g;
const bases = {}, unicos = {};
async function ler(p, onde) {
  const r = await fetch('https://poe2db.tw/us/' + p, { headers: CABECALHO, signal: AbortSignal.timeout(30e3) });
  if (!r.ok) { console.log('sem página', p, r.status); return 0; }
  let n = 0; for (const m of (await r.text()).matchAll(IMG)) { const k = texto(m[2]); if (!onde[k]) { onde[k] = m[1]; n++; } }
  return n;
}
for (const p of PAGINAS) { console.log(p, await ler(p, bases)); await pausa(400); }
console.log('únicos', await ler('Unique_item', unicos));
const pob = JSON.parse(readFileSync(join(RAIZ, 'dados/bases.js'), 'utf8').replace(/^[\s\S]*?window\.BASES = /, '').replace(/;\s*$/, ''));
const faltam = pob.filter(b => !bases[b]);
console.log(`bases: ${Object.keys(bases).length}, únicos: ${Object.keys(unicos).length}, bases do Path of Building sem imagem: ${faltam.length}`, faltam.slice(0, 15).join(' | '));
writeFileSync(join(RAIZ, 'dados/imagens.js'), `// Gerado por scripts/gerar-imagens.mjs — não edite à mão. Imagens: Grinding Gear Games, via PoE2DB. Caminhos a partir de ${ART}\nwindow.IMAGENS = ${JSON.stringify({ bases, unicos })};\n`);
