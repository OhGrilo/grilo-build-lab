// Grilo Build Lab — baixa do PoE2DB os dados das gemas usadas pelos guias e gera dados/gemas.js
// Uso: node scripts/atualizar-gemas.mjs
// Lê a lista de gemas dos guias em guias/*.js. Uma requisição por gema, com pausa entre elas.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CABECALHO = { 'User-Agent': 'GriloBuildLab-atualizador/0.2 (uso pessoal, 1 requisicao por gema por patch)' };
const pausa = ms => new Promise(r => setTimeout(r, ms));

// Coleta os nomes de gemas citados nos guias (campos gema: '...' e suportes: [...]).
async function gemasDosGuias() {
  const nomes = new Set();
  for (const arq of await readdir(join(RAIZ, 'guias'))) {
    if (!arq.endsWith('.js')) continue;
    const txt = await readFile(join(RAIZ, 'guias', arq), 'utf8');
    for (const m of txt.matchAll(/gema:\s*'([^']+)'/g)) nomes.add(m[1]);
    for (const m of txt.matchAll(/suportes:\s*\[([^\]]*)\]/g)) for (const s of m[1].matchAll(/'([^']+)'/g)) nomes.add(s[1]);
  }
  return [...nomes];
}

const paraTexto = html => html
  .replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<br\s*\/?>/g, '\n').replace(/<\/(div|p|li|span)>/g, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#039;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&mdash;|—/g, '—')
  .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n')
  .replace(/ *— */g, '—').replace(/\( +/g, '(').replace(/ +\)/g, ')').replace(/ +([,.%:])/g, '$1').replace(/  +/g, ' ');

function interpretar(nome, html) {
  const t = paraTexto(html);
  const ini = t.indexOf(nome + '\n');
  if (ini < 0) throw new Error('nome não encontrado na página');
  const fim = Math.min(...['Place into a Skill', 'Skills can be managed', 'Version history', 'Level Effect'].map(s => { const i = t.indexOf(s, ini); return i < 0 ? Infinity : i; }));
  const bloco = t.slice(ini, fim === Infinity ? ini + 3000 : fim)
    .replace(/[\s\u00a0\u2009\u202f]+/g, ' ')
    .replace(/ ?— ?/g, '—').replace(/\( /g, '(').replace(/ \)/g, ')').replace(/ ([,.%:])/g, '$1').replace(/ +/g, ' ');
  const num = re => { const m = bloco.match(re); return m ? m.slice(1).map(Number) : null; };
  const g = { nome, url: 'https://poe2db.tw/us/' + nome.replace(/ /g, '_').replace(/'/g, '') };
  g.suporte = /\bSupport\b/.test(bloco.slice(nome.length, nome.length + 40));
  const tipo = bloco.slice(nome.length).match(/^\s*(Attack|Buff|Spell|Support|Totem)\s+([A-Za-z ,]*?)\s*Tier:/);
  g.tipo = tipo ? tipo[1] : null;
  g.tags = tipo ? tipo[2].split(',').map(s => s.trim()).filter(Boolean) : [];
  const tier = num(/Tier:\s*(\d+)/); g.tier = tier && tier[0];
  const ng = num(/Level:\s*\((\d+)—(\d+)\)/); if (ng) g.nivelGema = { min: ng[0], max: ng[1] };
  const cd = num(/Cooldown Time:\s*([\d.]+) s/); if (cd) g.recarga = cd[0];
  const sup = bloco.match(/(Supports [^.]+\.)/); if (sup) g.suporta = sup[1];
  const il = num(/Tier:\s*\d+\s*\(Item Level (\d+)\)/); if (il) g.nivelItem = il[0];
  const cat = bloco.match(/Category:\s*(.+?)\s*(Cost Multiplier|Support Requirements|Supports)/); if (cat) g.categoria = cat[1];
  const nv = num(/Requires:\s*Level \((\d+)—(\d+)\)/); if (nv) g.nivel = { min: nv[0], max: nv[1] };
  const str = num(/\((\d+)—(\d+)\) Str/); if (str) g.forca = { min: str[0], max: str[1] };
  const dex = num(/\((\d+)—(\d+)\) Dex/); if (dex) g.destreza = { min: dex[0], max: dex[1] };
  const int = num(/\((\d+)—(\d+)\) Int/); if (int) g.inteligencia = { min: int[0], max: int[1] };
  const res = num(/Reservation:\s*(\d+) Spirit/); if (res) g.espirito = res[0];
  const req = bloco.match(/Support Requirements:\s*\+(\d+) (Str|Dex|Int)/); if (req) g.requisitoSuporte = { valor: +req[1], atributo: req[2] };
  const arma = bloco.match(/Requires:\s+(Crossbows|Bows|Any Martial Weapon|Quarterstaves|Spears)/); if (arma) g.arma = arma[1];
  if (g.suporte) g.efeitos = [...bloco.matchAll(/Supported Skills ([^.]+?)(?=Supported Skills|Projectiles from|Targets |$)/g)].map(m => 'Supported Skills ' + m[1].trim());
  const desc = bloco.match(/(?:Crossbows|Weapon|Spirit|\d+ s|Mana)\s*([A-Z][^.]{20,}\.)/); if (desc) g.descricao = desc[1];
  return g;
}

const nomes = await gemasDosGuias();
const gemas = {}, falhas = [];
for (const nome of nomes) {
  const url = 'https://poe2db.tw/us/' + nome.replace(/ /g, '_').replace(/'/g, '');
  try {
    const r = await fetch(url, { headers: CABECALHO });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    gemas[nome] = interpretar(nome, await r.text());
  } catch (e) { falhas.push(nome + ': ' + e.message); }
  await pausa(800);
}

const saida = { fonte: 'https://poe2db.tw/', baixadoEm: new Date().toLocaleDateString('sv-SE'), gemas, falhas };
await writeFile(join(RAIZ, 'dados', 'gemas.js'), '// Gerado por scripts/atualizar-gemas.mjs — não edite à mão.\nwindow.GEMAS = ' + JSON.stringify(saida, null, 1) + ';\n', 'utf8');
console.log(`OK: ${Object.keys(gemas).length} gemas` + (falhas.length ? `; FALHAS: ${falhas.join(' | ')}` : ''));
