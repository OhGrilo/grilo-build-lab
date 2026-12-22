// Grilo Build Lab — baixa do PoE2DB em português a descrição oficial de cada habilidade e gera dados/gemas-pt.js
// Uso: node scripts/gerar-gemas-pt.mjs   (uns 12 minutos: uma página por habilidade, com pausa entre elas)
// O texto em inglês (dados/gemas*.js) continua sendo o que o motor lê; este arquivo é só para mostrar à pessoa.
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const SAIDA = join(RAIZ, 'dados', 'gemas-pt.js');
const CABECALHO = { 'User-Agent': 'GriloBuildLab-atualizador/0.3 (uso pessoal, 1 requisicao por habilidade por patch)' };
const pausa = ms => new Promise(r => setTimeout(r, ms));
const entidades = s => s.replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

global.window = {}; const req = createRequire(import.meta.url);
req(join(RAIZ, 'dados', 'gemas.js')); req(join(RAIZ, 'dados', 'gemas-pob.js'));
const nomes = Object.values(window.GEMAS.gemas).filter(g => !g.suporte && g.descricao).map(g => g.nome).sort();

// Continua de onde parou, se rodar de novo.
const feito = {};
if (existsSync(SAIDA)) { const t = await readFile(SAIDA, 'utf8'); const m = t.match(/window\.GEMAS_PT = (\{[\s\S]*\});/); if (m) Object.assign(feito, JSON.parse(m[1])); }
const salvar = () => writeFile(SAIDA, `// Gerado por scripts/gerar-gemas-pt.mjs a partir do PoE2DB em português (CC BY-NC-SA 3.0) — não edite à mão.\nwindow.GEMAS_PT = ${JSON.stringify(feito)};\n`);

const ingles = t => /\[DNT\]/.test(t) || (t.match(/\b(the|your|and|enemies|you|of|to|with)\b/g) || []).length >= 3;
for (const k of Object.keys(feito)) if (ingles(feito[k].descricao)) delete feito[k];
let falhas = 0, n = 0;
for (const nome of nomes) {
  if (feito[nome]) continue;
  const url = 'https://poe2db.tw/pt/' + encodeURIComponent(nome.replace(/ /g, '_').replace(/'/g, ''));
  try {
    const r = await fetch(url, { headers: CABECALHO });
    if (r.status === 429) { await pausa(30000); continue; }
    const html = r.ok ? await r.text() : '';
    const desc = (html.match(/<meta property="og:description" content="([^"]*)"/) || [])[1];
    const titulo = (html.match(/<meta property="og:title" content="([^"]*)"/) || [])[1];
    // Algumas o próprio jogo ainda não traduziu (texto em inglês ou marcado [DNT]): nessas o app mostra o texto do Path of Building.
    if (desc && desc.trim() && !ingles(desc)) feito[nome] = { nome: entidades((titulo || '').split(' - ')[0].trim()), descricao: entidades(desc.trim()) };
    else falhas++;
  } catch { falhas++; }
  if (++n % 25 === 0) { await salvar(); console.log(`${n} baixadas, ${Object.keys(feito).length} com texto`); }
  await pausa(700);
}
await salvar();
console.log(`Pronto: ${Object.keys(feito).length} de ${nomes.length} habilidades em português, ${falhas} sem página.`);
