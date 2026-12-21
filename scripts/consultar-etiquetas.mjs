// Grilo Build Lab: cruza o catálogo de etiquetas para uma habilidade, classe, ascensão e arma.
// Uso: node scripts/consultar-etiquetas.mjs --habilidade "Eviscerate" [--ascensao "Master at Arms"] [--parte arvore|itens|personagens|tudo] [--json]
//      node scripts/consultar-etiquetas.mjs --etiqueta carga:frenesi        (quem dá e quem precisa de uma etiqueta)
//      node scripts/consultar-etiquetas.mjs --peca "Giant's Blood"           (as linhas de uma peça, com as etiquetas)
// Responde: o que a habilidade precisa e quem dá isso; o que ela dá e quem aproveita; e os laços (um alimenta o outro).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = JSON.parse(fs.readFileSync(path.join(RAIZ, 'dados', 'etiquetas.json'), 'utf8'));
const P = C.pecas;

const args = {}; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) { const v = process.argv[i + 1]; if (!v || v.startsWith('--')) args[a.slice(2)] = true; else { args[a.slice(2)] = v; i++; } } }
const PARTES = { arvore: ['no', 'ascensao'], itens: ['unico', 'atributo'], personagens: ['gema', 'suporte', 'ascensao'], tudo: ['no', 'ascensao', 'gema', 'suporte', 'unico', 'atributo'] };
const tipos = new Set(PARTES[args.parte || 'tudo'] || PARTES.tudo);
const ROTULO = { no: 'árvore', ascensao: 'ascensão', gema: 'habilidade', suporte: 'suporte', unico: 'item único', atributo: 'atributo de item' };
const nomeEtq = e => C.vocabulario[e] ? `${e} (${C.vocabulario[e]})` : e;
const serve = p => tipos.has(p.tipo) && (p.tipo !== 'ascensao' || !args.ascensao || p.ascensao === args.ascensao);
const etq = (p, campo) => [...new Set(p.linhas.flatMap(l => l[campo]))];
const linhaCom = (p, campo, e) => (p.linhas.find(l => l[campo].includes(e)) || {}).texto || '';
// Etiquetas genéricas demais para ligar duas peças (todo ataque tem "tipo:Attack"): só contam se pedidas pelo nome.
const GENERICA = e => /^tipo:(Attack|Hit|Spell|Damage|Area|Duration|Melee|Projectile|Physical|Cold|Fire|Lightning|Chaos|Multistrikeable|UsableWhileMoving|CanRapidFire|Cooldown|Sustained)$/.test(e);
const lista = (ids, filtro) => (ids || []).map(i => P[i]).filter(p => serve(p) && (!filtro || filtro(p)));
function agrupa(pecas, campo, e) {
  const g = {}; for (const p of pecas) (g[p.tipo] = g[p.tipo] || []).push(p);
  return Object.entries(g).map(([t, l]) => ({ tipo: ROTULO[t], pecas: l.map(p => ({ nome: p.nome, ...(p.ascensao ? { ascensao: p.ascensao } : {}), texto: linhaCom(p, campo, e) })) }));
}

const saida = {};
if (args.etiqueta) {
  const e = args.etiqueta;
  saida.etiqueta = nomeEtq(e);
  saida.quemDa = agrupa(lista(C.quemDa[e]), 'da', e);
  saida.quemPrecisa = agrupa(lista(C.quemPrecisa[e]), 'precisa', e);
} else if (args.peca) {
  saida.pecas = P.filter(p => p.nome.toLowerCase() === String(args.peca).toLowerCase()).map(p => ({ tipo: ROTULO[p.tipo], nome: p.nome, ascensao: p.ascensao, linhas: p.linhas }));
} else if (args.habilidade) {
  const h = P.find(p => p.tipo === 'gema' && p.nome.toLowerCase() === String(args.habilidade).toLowerCase());
  if (!h) { console.error('Habilidade não encontrada no catálogo:', args.habilidade); process.exit(1); }
  const precisa = etq(h, 'precisa'), da = etq(h, 'da').filter(e => !GENERICA(e));
  saida.habilidade = { nome: h.nome, arma: h.arma, texto: h.linhas.map(l => l.texto).join(' ') };
  saida.precisa = precisa.map(e => ({ etiqueta: nomeEtq(e), quemDa: agrupa(lista(C.quemDa[e], p => p !== h), 'da', e), ninguem: !lista(C.quemDa[e], p => p !== h).length }));
  saida.da = da.map(e => ({ etiqueta: nomeEtq(e), quemAproveita: agrupa(lista(C.quemPrecisa[e], p => p !== h), 'precisa', e) })).filter(x => x.quemAproveita.length);
  // Laço: a habilidade dá X; uma peça precisa de X e dá Y; a habilidade precisa de Y.
  const lacos = [];
  for (const x of da) for (const p of lista(C.quemPrecisa[x], q => q !== h)) for (const y of etq(p, 'da')) if (precisa.includes(y))
    lacos.push({ peca: p.nome, tipo: ROTULO[p.tipo], como: `${h.nome} dá ${nomeEtq(x)} → ${p.nome} precisa disso e dá ${nomeEtq(y)} → ${h.nome} precisa disso` });
  saida.lacos = lacos;
} else {
  console.log('Use --habilidade, --etiqueta ou --peca. Veja o começo deste arquivo.'); process.exit(1);
}

if (args.json) { console.log(JSON.stringify(saida, null, 1)); process.exit(0); }
// Texto para ler: curto, um bloco por etiqueta.
const corta = t => t.length > 150 ? t.slice(0, 147) + '...' : t;
const mostra = grupos => grupos.map(g => `    ${g.tipo} (${g.pecas.length}): ` + g.pecas.slice(0, 12).map(p => p.nome + (p.ascensao ? ` [${p.ascensao}]` : '')).join(', ') + (g.pecas.length > 12 ? ', ...' : '')).join('\n');
if (saida.habilidade) {
  console.log(`${saida.habilidade.nome} (${saida.habilidade.arma || 'qualquer arma'})\n  ${corta(saida.habilidade.texto)}\n`);
  console.log('PRECISA DE:'); for (const x of saida.precisa) console.log(`  ${x.etiqueta}${x.ninguem ? '  ⚠ ninguém nesta parte dá isso' : ''}\n${mostra(x.quemDa)}`);
  console.log('\nDÁ (e quem aproveita):'); for (const x of saida.da) console.log(`  ${x.etiqueta}\n${mostra(x.quemAproveita)}`);
  console.log('\nLAÇOS (um alimenta o outro):'); for (const l of saida.lacos) console.log(`  ${l.tipo}: ${l.como}`); if (!saida.lacos.length) console.log('  nenhum nesta parte');
} else if (saida.etiqueta) {
  console.log(saida.etiqueta); console.log('QUEM DÁ:\n' + mostra(saida.quemDa)); console.log('QUEM PRECISA:\n' + mostra(saida.quemPrecisa));
} else console.log(JSON.stringify(saida.pecas, null, 1));
