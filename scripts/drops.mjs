// Drops: grava o filtro com preços na pasta do jogo e liga a janelinha do Ctrl+C. Só age quando a pessoa clica no app.
// Regras da GGG para programas que leem a área de transferência: uma leitura por tecla que a pessoa aperta, sabendo o que o app faz com ela.
// Por isso a janelinha não aperta tecla nenhuma, não lê a memória nem a tela do jogo, e só olha a cópia feita com o jogo na frente.
import { spawn, execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { readFile, writeFile, rename, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
const Valor = require('../motor/valor.js'), Drops = require('../motor/drops.js'), Traduzir = require('../motor/traduzir.js'), FAIXAS = require('../dados/faixas.js');
export const NOME = 'PQP.filter', MARCA = '# PQP: filtro';
// Listas grandes: só entram na memória quando a pessoa usa.
const listas = {}, lista = (arq, nome) => { if (!listas[nome]) { const w = {}; new Function('window', readFileSync(join(RAIZ, 'dados', arq), 'utf8'))(w); listas[nome] = w[nome]; } return listas[nome]; };
export function nomesValidos() {
  const T = lista('traducao-pt.js', 'TRADUCAO_PT'), s = new Set(lista('bases.js', 'BASES')), junta = v => { if (typeof v === 'string') s.add(v); else if (Array.isArray(v)) v.forEach(junta); };
  Object.values(T.bases).forEach(junta); return s;
}

// ---------- configuração ----------
let arqConfig = null; const PADRAO = { minimo: 5, esconder: false, junto: null, janelinha: false };
export const guardarEm = arq => { arqConfig = arq; };
export async function config() { try { return { ...PADRAO, ...JSON.parse(await readFile(arqConfig, 'utf8')) }; } catch { return { ...PADRAO }; } }
async function salvar(c) { await writeFile(arqConfig + '.tmp', JSON.stringify(c)); await rename(arqConfig + '.tmp', arqConfig); }

// ---------- pasta do jogo ----------
// "Documentos" pode estar no OneDrive: quem sabe o lugar certo é o Windows.
const documentos = () => new Promise(ok => execFile('reg.exe', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders', '/v', 'Personal'], { windowsHide: true, encoding: 'utf8' }, (e, s) => {
  const m = !e && /REG_\w+\s+(.+)/.exec(s); ok(m ? m[1].trim().replace(/%(\w+)%/g, (t, n) => process.env[n] || t) : join(process.env.USERPROFILE || '', 'Documents'));
}));
export async function pastaDoJogo() {
  const p = process.env.PQP_PASTA_JOGO || join(await documentos(), 'My Games', 'Path of Exile 2'); return existsSync(p) ? p : null;
}
const serveNome = n => /^[^"\\/:*?<>|\r\n]{1,120}\.filter$/i.test(n) && n.toLowerCase() !== NOME.toLowerCase();
export async function filtros(pasta) {
  const nomes = (await readdir(pasta)).filter(serveNome).sort(); let emUso = null;
  try { const m = /^item_filter=(.+)$/m.exec(await readFile(join(pasta, 'poe2_production_Config.ini'), 'utf8')); emUso = m ? m[1].trim() : null; } catch { /* sem o arquivo, a pessoa escolhe */ }
  return { nomes, emUso };
}
export async function estado() {
  const c = await config(), pasta = await pastaDoJogo(), f = pasta ? await filtros(pasta) : { nomes: [], emUso: null };
  let feito = null; if (pasta) try { const t = await readFile(join(pasta, NOME), 'utf8'); if (t.startsWith(MARCA)) feito = (/^# Feito em (.+?)\. Gere/m.exec(t) || [])[1] || 'antes'; } catch { /* ainda não existe */ }
  const junto = c.junto === null ? (f.nomes.includes(f.emUso) ? f.emUso : '') : f.nomes.includes(c.junto) ? c.junto : '';
  return { minimo: c.minimo, esconder: c.esconder, junto, filtros: f.nomes, usandoPqp: f.emUso === NOME, temPasta: !!pasta, feito, janelinha: situacao() };
}
function limpar(q) {
  const r = {};
  if (typeof q.minimo === 'number' && q.minimo >= 0.1 && q.minimo <= 100000) r.minimo = q.minimo;
  if (typeof q.esconder === 'boolean') r.esconder = q.esconder;
  if (q.junto === '' || typeof q.junto === 'string' && serveNome(q.junto)) r.junto = q.junto;
  if (typeof q.janelinha === 'boolean') r.janelinha = q.janelinha;
  return r;
}
export async function mudar(q, porta) {
  const c = { ...await config(), ...limpar(q) }; await salvar(c);
  if (typeof q.janelinha === 'boolean') { if (q.janelinha) ligar(porta); else desligar(); }
  return c;
}

// ---------- filtro ----------
export async function gravarFiltro(precos) {
  const pasta = await pastaDoJogo(); if (!pasta) return [404, 'Não achei a pasta do Path of Exile 2 em Documentos. Abra o jogo uma vez e tente de novo.'];
  if (!precos.cambio) return [502, 'Os preços vieram sem o câmbio. Tente de novo em alguns minutos.'];
  const alvo = join(pasta, NOME); if (existsSync(alvo) && !(await readFile(alvo, 'utf8')).startsWith(MARCA)) return [409, `Já existe um ${NOME} que não foi feito por este app. Não mexi nele.`];
  const e = await estado(), r = Drops.montarFiltro({ itens: precos.itens, liga: precos.liga, minimo: e.minimo / precos.cambio.exalted, validos: nomesValidos(), junto: e.junto || null, esconder: e.esconder, quando: new Date().toLocaleString('pt-BR') });
  await writeFile(alvo + '.tmp', r.texto); await rename(alvo + '.tmp', alvo);
  return [200, { nome: NOME, junto: e.junto, conta: r.conta, talvez: r.talvez, fora: r.fora, faltou: precos.faltou || 0, liga: precos.liga }];
}

// ---------- item copiado ----------
const num = v => v.toLocaleString('pt-BR', { maximumFractionDigits: v < 10 ? 1 : 0 });
export function emMoeda(v, c) { if (v >= 1 || !c) return num(v) + ' Divine'; const ex = v * c.exalted; return ex >= 0.1 ? num(ex) + ' Exalted' : 'menos de 0,1 Exalted'; }
export const linkMercado = (q, liga) => `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(liga).replace(/%20/g, '+')}/${gzipSync(JSON.stringify(q)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_')}`;
function lerItem(texto) {
  if (typeof texto !== 'string' || !/^(?:Item Class|Rarity|Classe d[eo] Item|Raridade):/m.test(texto)) return null;
  const en = Traduzir.ehPortugues(texto) ? Traduzir.paraIngles(texto, lista('traducao-pt.js', 'TRADUCAO_PT')).texto : texto;
  const it = Valor.ler(en, lista('mercado-tudo.js', 'MERCADO_TUDO')); if (it.erro) return null;
  return it;
}
// Primeira resposta, na hora: preço do poe.ninja ou estimativa. `buscar` diz se falta procurar o preço nos anúncios.
export async function olhar(texto, precos) {
  const it = lerItem(texto); if (!it) return null;
  const c = await config(), cambio = precos && precos.cambio, a = Drops.avaliar(it, { tabela: precos && precos.itens, minimo: c.minimo / (cambio ? cambio.exalted : 300), faixas: FAIXAS });
  const nomes = { leva: 'LEVA', confere: 'CONFERE', larga: 'LARGA', identifique: 'IDENTIFIQUE' }, buscar = a.total === undefined && !it.fechado && !!cambio && temBusca(it), link = buscar ? linkMercado(Valor.busca(it, 'perto'), precos.mercado) : '';
  return { aviso: a.aviso, titulo: nomes[a.aviso], nome: it.nome, preco: a.total !== undefined ? emMoeda(a.total, cambio) : '', porque: a.porque + (a.estimado ? ' (estimativa)' : ''), link: '', buscar, site: link };
}
// Sem nenhum atributo que conte, a busca traria qualquer peça do tipo: o preço não diria nada deste item.
const temBusca = it => it.raridade === 'Unique' || !it.categoria || it.mods.some(m => m.marcado) || it.totais.length > 0 || it.res > 0;
// Segunda resposta: o preço dos parecidos à venda. Uma busca por item que a pessoa copia; a mesma peça não é buscada de novo por 10 minutos.
const vistos = new Map();
export async function preco(texto, precos, procurar) {
  const antes = await olhar(texto, precos), it = lerItem(texto); if (!antes || !antes.buscar) return antes;
  const pronto = (x, site) => ({ ...antes, buscar: false, link: site ? antes.site : '', ...x }), g = vistos.get(texto), c = await config(); let r = g && Date.now() - g.em < 600e3 ? g.r : null;
  try {
    if (!r) { const a = await procurar(precos.mercado, Valor.busca(it, 'perto')); r = { a, folga: false }; if (!a.total) r = { a: await procurar(precos.mercado, Valor.busca(it, 'folga')), folga: true }; vistos.set(texto, { r, em: Date.now() }); if (vistos.size > 200) vistos.delete(vistos.keys().next().value); }
  } catch (e) { const m = /^pausa:(\d+)/.exec(e.message); return pronto({ porque: `${m ? `O mercado pediu para esperar ${m[1]} segundos.` : e.message === 'verificacao' ? 'O mercado pediu verificação no site.' : 'O mercado não respondeu.'} ${antes.porque}` }, true); }
  const p = Drops.precoDosAnuncios(r.a, precos.cambio); if (!p) return pronto({ preco: 'sem parecidos', aviso: antes.aviso === 'larga' ? 'larga' : 'confere', titulo: antes.aviso === 'larga' ? 'LARGA' : 'CONFERE', porque: `Nenhum parecido à venda. ${antes.porque}` });
  const vale = p.valor >= c.minimo / precos.cambio.exalted, m = v => emMoeda(v, precos.cambio);
  return pronto({ aviso: vale ? 'leva' : 'larga', titulo: vale ? 'LEVA' : 'LARGA', preco: (r.folga ? 'a partir de ' : '≈ ') + m(p.valor), porque: `${p.total >= 10000 ? 'Mais de 10 mil' : p.total} ${p.total === 1 ? 'parecido' : 'parecidos'} à venda${r.folga ? ', um pouco piores que o seu' : ''}. ${p.quantos > 1 ? `Os mais baratos pedem de ${m(p.de)} a ${m(p.ate)}.` : 'É o preço pedido por ele.'}` });
}

// ---------- janelinha ----------
let proc = null, erro = null;
export const situacao = () => ({ ligada: !!proc, erro });
export function ligar(porta) {
  if (proc) return; erro = null;
  if (process.platform !== 'win32') { erro = 'A janelinha só funciona no Windows.'; return; }
  const p = spawn(join(process.env.SystemRoot || 'C:\\Windows', 'System32\\WindowsPowerShell\\v1.0\\powershell.exe'), ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', join(RAIZ, 'scripts', 'janelinha.ps1'), '-Porta', String(porta), '-Pai', String(process.pid)], { stdio: 'ignore', windowsHide: true });
  proc = p;
  p.on('error', () => { if (proc === p) { proc = null; erro = 'Não consegui abrir a janelinha.'; } });
  p.on('close', c => { if (proc === p) { proc = null; if (c) erro = 'A janelinha fechou sozinha. O antivírus pode ter bloqueado.'; } });
}
export function desligar() { const p = proc; proc = null; if (p) p.kill(); }
