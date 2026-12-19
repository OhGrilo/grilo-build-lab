// Grilo Build Lab — baixa a árvore passiva do PoE2DB e gera dados/arvore.js
// Uso: node scripts/atualizar-arvore.mjs
// Rode uma vez por patch. Fonte: poe2db.tw (conteúdo CC BY-NC-SA 3.0; dados do jogo © Grinding Gear Games).
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const URL_ARVORE = 'https://poe2db.tw/data/passive-skill-tree/1.0/data_us.json';
const URL_HOME = 'https://poe2db.tw/us/';
const CABECALHO = { 'User-Agent': 'GriloBuildLab-atualizador/0.2 (uso pessoal, 1 requisicao por patch)' };

const limpar = s => s.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, '$2').replace(/<[^>]+>/g, '').replace(/[{}]/g, '');

async function baixar(url, comoJson) {
  const r = await fetch(url, { headers: CABECALHO });
  if (!r.ok) throw new Error(`${url} respondeu HTTP ${r.status}`);
  return comoJson ? r.json() : r.text();
}

const bruto = await baixar(URL_ARVORE, true);
let patch = 'desconhecido';
try {
  const home = await baixar(URL_HOME, false);
  patch = (home.match(/Version\s+(\d+\.\d+\.\d+[A-Za-z]?)/) || [])[1] || patch;
} catch { /* o patch é só informativo */ }

// Validação mínima: se o formato mudar, falha alto em vez de gerar dados errados.
for (const campo of ['nodes', 'classes', 'skillOverrides']) {
  if (!bruto[campo]) throw new Error(`Formato inesperado: campo "${campo}" ausente`);
}

const nos = {};
for (const [id, n] of Object.entries(bruto.nodes)) {
  if (!n || n.isMastery) continue;
  let f = 0;
  if (n.isNotable) f |= 1;
  if (n.isKeystone) f |= 2;
  if (n.isJewelSocket) f |= 4;
  if (n.isGenericAttribute) f |= 8;
  if (n.isAscendancyStart) f |= 16;
  if (n.isMultipleChoiceOption) f |= 32;
  const ligacoes = [...new Set([...(n.out || []), ...(n.in || [])].map(String))];
  const no = { n: limpar(n.name || ''), s: (n.stats || []).map(limpar), x: Math.round(n.x), y: Math.round(n.y), f, l: ligacoes };
  if (n.ascendancyName) no.a = n.ascendancyName;
  if (n.classStartIndex) no.c = n.classStartIndex;
  nos[id] = no;
}
// Remove ligações para nós descartados e torna o grafo simétrico.
for (const [id, no] of Object.entries(nos)) {
  no.l = no.l.filter(o => nos[o]);
  for (const o of no.l) if (!nos[o].l.includes(id)) nos[o].l.push(id);
}

const substituicoes = {};
for (const [k, v] of Object.entries(bruto.skillOverrides)) substituicoes[k] = { n: limpar(v.name || ''), s: (v.stats || []).map(limpar) };

const classes = bruto.classes.map((c, i) => ({
  i, nome: c.name, for: c.base_str, des: c.base_dex, int: c.base_int,
  ascensoes: (c.ascendancies || []).map(a => ({ id: a.id, nome: a.name })),
  trocas: c.overridePairs || {}
}));

const saida = {
  fonte: 'https://poe2db.tw/us/passive-skill-tree/',
  licenca: 'Conteúdo do PoE2DB sob CC BY-NC-SA 3.0. Dados do jogo © Grinding Gear Games.',
  patch,
  baixadoEm: new Date().toLocaleDateString('sv-SE'),
  totalNos: Object.keys(nos).length,
  classes, substituicoes, nos
};

const destino = join(RAIZ, 'dados', 'arvore.js');
await mkdir(dirname(destino), { recursive: true });
await writeFile(destino, '// Gerado por scripts/atualizar-arvore.mjs — não edite à mão.\nwindow.ARVORE = ' + JSON.stringify(saida) + ';\n', 'utf8');
console.log(`OK: ${saida.totalNos} nós, patch ${patch}, ${destino}`);
