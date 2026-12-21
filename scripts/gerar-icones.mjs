// Grilo Build Lab — imagem de cada gema. Habilidades: saem da cópia do Path of Building. Suportes: baixados do PoE2DB (só os que faltam).
// Uso: node scripts/gerar-icones.mjs     Gera app/icones/* e dados/icones.js
import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zstdDecompressSync, deflateSync, crc32 } from 'node:zlib';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), SAIDA = join(RAIZ, 'app', 'icones'), SK = join(RAIZ, 'pob', 'Data', 'Skills');
const CABECALHO = { 'User-Agent': 'GriloBuildLab-atualizador/0.2 (uso pessoal)' };
const pausa = ms => new Promise(r => setTimeout(r, ms));
const arquivoDe = c => c.split('/').pop().replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9_-]/g, '');

// ---------- DDS -> PNG ----------
function pedaco(tipo, dados) {
  const b = Buffer.alloc(12 + dados.length); b.writeUInt32BE(dados.length, 0); b.write(tipo, 4, 'latin1'); dados.copy(b, 8);
  b.writeUInt32BE(crc32(b.subarray(4, 8 + dados.length)), 8 + dados.length); return b;
}
function png(l, a, rgba) {
  const cab = Buffer.alloc(13); cab.writeUInt32BE(l, 0); cab.writeUInt32BE(a, 4); cab[8] = 8; cab[9] = 6;
  const cru = Buffer.alloc((l * 4 + 1) * a); for (let y = 0; y < a; y++) rgba.copy(cru, y * (l * 4 + 1) + 1, y * l * 4, (y + 1) * l * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pedaco('IHDR', cab), pedaco('IDAT', deflateSync(cru, { level: 9 })), pedaco('IEND', Buffer.alloc(0))]);
}
const cor565 = v => [(v >> 11) * 255 / 31, ((v >> 5) & 63) * 255 / 63, (v & 31) * 255 / 31];
function bc1(b, ini, l, a) {
  const s = Buffer.alloc(l * a * 4);
  for (let by = 0, p = ini; by < a; by += 4) for (let bx = 0; bx < l; bx += 4, p += 8) {
    const c0 = b.readUInt16LE(p), c1 = b.readUInt16LE(p + 2), idx = b.readUInt32LE(p + 4), x = cor565(c0), y = cor565(c1);
    const mix = (i, j, d) => x.map((v, k) => (v * i + y[k] * j) / d);
    const cores = c0 > c1 ? [x, y, mix(2, 1, 3), mix(1, 2, 3)] : [x, y, mix(1, 1, 2), null];
    for (let i = 0; i < 16; i++) { const px = bx + i % 4, py = by + (i >> 2); if (px >= l || py >= a) continue; const c = cores[(idx >>> (2 * i)) & 3], o = (py * l + px) * 4; if (c) { s[o] = c[0]; s[o + 1] = c[1]; s[o + 2] = c[2]; s[o + 3] = 255; } }
  }
  return s;
}
const folhas = new Map();
async function doPob(folha, n) {
  if (!folhas.has(folha)) folhas.set(folha, zstdDecompressSync(await readFile(join(SK, folha))));
  const b = folhas.get(folha), a = b.readUInt32LE(12), l = b.readUInt32LE(16), mips = b.readUInt32LE(28), fmt = b.readUInt32LE(128);
  const tam = (x, y) => fmt === 28 ? x * y * 4 : Math.max(1, Math.ceil(x / 4)) * Math.max(1, Math.ceil(y / 4)) * 8;
  let camada = 0; for (let m = 0; m < mips; m++) camada += tam(Math.max(1, l >> m), Math.max(1, a >> m));
  const ini = 148 + (n - 1) * camada;
  return png(l, a, fmt === 28 ? b.subarray(ini, ini + l * a * 4) : bc1(b, ini, l, a));
}

// ---------- gemas ----------
const ler = f => readFile(join(RAIZ, f), 'utf8');
const mapa = {}, camadas = new Map(), icone = new Map(), suportes = [];
for (const m of (await ler('pob/Data/Skills/SkillAssets.lua')).matchAll(/\["(gem-icons[^"]+)"\]=\{([\s\S]*?)\n\t\t\}/g)) for (const k of m[2].matchAll(/\["([^"]+)"\]=(\d+)/g)) camadas.set(k[1], [m[1], +k[2]]);
for (const f of (await readdir(SK)).filter(f => /^(act|sup|other).*\.lua$/.test(f))) for (const m of (await ler('pob/Data/Skills/' + f)).matchAll(/\r?\nskills\["([^"]+)"\] = \{([\s\S]*?)\r?\n\}/g)) { const i = m[2].match(/\n\ticon = "([^"]+)"/); if (i) icone.set(m[1], i[1]); }
await mkdir(SAIDA, { recursive: true });
for (const g of (await ler('pob/Data/Gems.lua')).split(/\r?\n\t\["/).slice(1)) {
  const nome = g.match(/\n\t\tname = "([^"]+)"/)[1], onde = icone.get(g.match(/grantedEffectId = "([^"]+)"/)[1]);
  if (/support = true/.test(g)) { suportes.push(nome); continue; }
  const c = camadas.get(onde); if (!c) continue;
  const arq = arquivoDe(onde) + '.png'; if (!existsSync(join(SAIDA, arq))) await writeFile(join(SAIDA, arq), await doPob(...c)); mapa[nome] = arq;
}
const habilidades = Object.keys(mapa).length;

const texto = s => s.replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const pagina = async p => { const r = await fetch('https://poe2db.tw/us/' + p, { headers: CABECALHO }); if (!r.ok) throw new Error(p + ' ' + r.status); return r.text(); };
const url = new Map(), porEndereco = new Map(), endereco = n => n.replace(/ /g, '_').replace(/'/g, '');
for (const p of ['Support_Gems', 'Lineage_Supports']) { const html = await pagina(p);
  for (const m of html.matchAll(/href="\/us\/([^"]+)"[^>]*><img[^>]*src="(https:\/\/cdn\.poe2db\.tw\/image\/[\w/.%-]+\.webp)"/g)) if (!porEndereco.has(m[1])) porEndereco.set(decodeURIComponent(m[1]), m[2]);
  for (const m of html.matchAll(/<img[^>]*src="(https:\/\/cdn\.poe2db\.tw\/image\/[\w/.%-]+\.webp)"[^>]*>\s*<\/a>(?:<\/div>\s*<figcaption[^>]*>|\s*(?:<\/td>)?\s*<td[^>]*>)\s*<a[^>]*>([^<]+)<\/a>/g)) { const n = texto(m[2]).trim(); if (!url.has(n) || /SkillIcons\/Support/i.test(m[1]) && !/\/4k\//.test(m[1])) url.set(n, m[1]); } }
let baixados = 0; const faltam = [], ruins = [];
for (const nome of suportes) {
  const u = url.get(nome) || porEndereco.get(endereco(nome)); if (!u) { faltam.push(nome); continue; }
  const arq = 's-' + arquivoDe(u) + '.webp';
  if (!existsSync(join(SAIDA, arq)) && !ruins.includes(u)) {
    const r = await fetch(u, { headers: CABECALHO }), b = Buffer.from(await r.arrayBuffer());
    if (!r.ok || b.length > 300000 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') { ruins.push(u); continue; } // só guarda imagem de verdade
    await writeFile(join(SAIDA, arq), b); baixados++; await pausa(60);
  }
  if (existsSync(join(SAIDA, arq))) mapa[nome] = arq;
}
await writeFile(join(RAIZ, 'dados', 'icones.js'), '// Gerado por scripts/gerar-icones.mjs — não edite à mão. Imagens: Grinding Gear Games, via Path of Building e PoE2DB.\nwindow.ICONES = ' + JSON.stringify(mapa, null, 1) + ';\n');
console.log(`habilidades ${habilidades}, suportes ${Object.keys(mapa).length - habilidades} de ${suportes.length}, baixados ${baixados}`); if (faltam.length) console.log('sem imagem na lista:', faltam.length, faltam.slice(0, 40).join(', ')); if (ruins.length) console.log('não baixou:', ruins.length, ruins.slice(0, 5).join(' '));
