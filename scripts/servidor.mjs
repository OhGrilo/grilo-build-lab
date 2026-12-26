// Servidor local do PQP: node scripts/servidor.mjs  →  http://127.0.0.1:5173
// Só atende este computador, só arquivos da pasta do projeto, e calcula builds sob pedido com o Path of Building.
import { createServer } from 'node:http';
import { readFile, writeFile, rename, rm, mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, normalize, extname, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { rodarEmPartes, cabeEmPartes } from './partes.mjs';
import { buscar as buscarMercado, precosDe, guardarEm as limiteDoMercadoEm } from './mercado.mjs';
import { lerEntrada, baixarXml, precos, precosDeTudo } from './ninja.mjs';
import * as drops from './drops.mjs';
import { criar as criarOfertas } from './ofertas.mjs';
import { criarPedidos } from './pedidos.mjs';
import { atualizar, lerManifesto, MANIFESTO, REINICIAR } from './atualizar-app.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
const PORTA = Number(process.env.PORTA) || 5173;
const HOSTS = new Set([`127.0.0.1:${PORTA}`, `localhost:${PORTA}`]);
const ORIGENS = new Set([...HOSTS].map(h => 'http://' + h));
const SEGURANCA = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-cache',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" };

// ---------- cálculo sob pedido ----------
const require = createRequire(import.meta.url);
const L = require('../otimizador/lista.js'), { noDaClasse } = require('../motor/rota.js');
const { montar, gemasDoApp } = require('../otimizador/montar-guias.js');
const MAX_JUNTOS = 2, MAX_FILA = 10, LIMITE_MS = 20 * 60 * 1000, LIMITE_BUILD_MS = 60 * 60 * 1000; // build nova: uns 17 minutos num PC bom, bem mais num lento
const pares = new Set(JSON.parse(readFileSync(L.ETAPA_A, 'utf8')).resultados.filter(e => e.dps > 0).map(e => e.arma + '|' + e.gema));
const tarefas = new Map(); // arquivo de saída -> { estado, inicio, erro }
const fila = []; let rodando = 0;

// Só passa combinação que existe nas listas: nada do pedido vira caminho ou comando sem estar nelas.
function validar(q) {
  const t = k => typeof q[k] === 'string' ? q[k] : '';
  const [classe, asc, arma, gema] = [t('classe'), t('asc'), t('arma'), t('gema')];
  if (!L.ASCENSOES.some(([c, a]) => c === classe && a === asc) || !Object.hasOwn(L.ARMA_NOME, arma)) return null;
  if (gema !== '*' && !pares.has(arma + '|' + gema)) return null;
  return { classe, asc, arma, gema };
}
async function lerGuia(p) {
  const ler = async arq => { try { return JSON.parse(await readFile(arq, 'utf8')); } catch { return null; } };
  let res = await ler(L.arquivo(p.classe, p.asc, p.arma, p.gema));
  // a habilidade pedida pode ser justamente a melhor daquela arma, já calculada
  if (!res && p.gema !== '*') { const m = await ler(L.arquivo(p.classe, p.asc, p.arma, '*')); if (m && m.vencedor && m.vencedor.gema === p.gema) res = m; }
  if (!res) return null;
  if (res.erro || !res.vencedor) return { erro: res.erro || 'Nenhuma build calculada.' };
  return { guia: montar({ ...res, ascensao: p.asc, endgame: L.lerEndgame(p.classe, p.asc) }, gemasDoApp()) };
}
function andar() {
  while (rodando < MAX_JUNTOS && fila.length) {
    const x = fila.shift(), { args, saida, junto, partes } = x, t = tarefas.get(saida), tmp = saida + '.tmp';
    rodando++; t.estado = 'calculando'; t.inicio = t.inicio || Date.now();
    if (partes && cabeEmPartes()) { // com memória livre, o pedido se divide em vários processos; se der errado, volta para a fila no modo de um processo só
      rodarEmPartes({ prog: L.LUAJIT, pasta: L.POB, ...partes, saida: tmp, limite: LIMITE_MS }).then(async ok => { if (ok) await rename(tmp, saida); return ok; }).catch(() => false)
        .then(ok => { rodando--; if (ok) tarefas.delete(saida); else fila.unshift({ ...x, partes: null }); andar(); });
      continue;
    }
    let fim = false;
    const proc = spawn(L.LUAJIT, args(tmp), { cwd: L.POB, stdio: 'ignore', windowsHide: true });
    const limite = setTimeout(() => proc.kill(), LIMITE_BUILD_MS);
    const segundo = junto ? junto.rodar() : null; // o mesmo pedido pelo caminho da vida 1, ao mesmo tempo
    const acabar = async ok => {
      if (fim) return; fim = true; clearTimeout(limite); rodando--;
      try { if (ok && segundo) await junto.unir(tmp, await segundo); if (ok) { await rename(tmp, saida); tarefas.delete(saida); } else { await rm(tmp, { force: true }); Object.assign(t, { estado: 'erro', erro: 'O cálculo falhou. Tente de novo.' }); } }
      catch { Object.assign(t, { estado: 'erro', erro: 'Não consegui guardar o resultado.' }); }
      andar();
    };
    proc.on('error', () => { acabar(false).then(() => { t.erro = 'Não encontrei o LuaJIT neste computador: sem ele, só as builds já calculadas abrem.'; }); });
    proc.on('close', code => acabar(code === 0 && existsSync(tmp)));
  }
}
const CHEIO = 'Já há muitos cálculos na fila. Espere um terminar.';
function enfileirar(saida, args, junto, partes) {
  if (fila.length >= MAX_FILA) return false;
  tarefas.set(saida, { estado: 'fila', inicio: 0 }); fila.push({ args, saida, junto, partes }); andar();
  return true;
}

// ---------- personagem do poe.ninja ----------
const PERS = join(RAIZ, 'otimizador', 'pers');
const ID = /^[0-9a-f]{16}$/;
const resumoHash = t => createHash('sha256').update(t).digest('hex').slice(0, 16);
const lerJson = async arq => { try { return JSON.parse(await readFile(arq, 'utf8')); } catch { return null; } };
let importando = false;
function rodarLua(args, limite) {
  return new Promise(ok => {
    const proc = spawn(L.LUAJIT, args, { cwd: L.POB, stdio: 'ignore', windowsHide: true });
    const tempo = setTimeout(() => proc.kill(), limite);
    proc.on('error', () => { clearTimeout(tempo); ok(false); });
    proc.on('close', c => { clearTimeout(tempo); ok(c === 0); });
  });
}
// Chaos Inoculation só funciona como pacote (escudo no equipamento e na árvore), então é um cálculo à parte.
// Fica o caminho com a maior nota; o outro vai junto, para a pessoa comparar.
function caminhoVida1(v, pedido) {
  const ped = pedido.replace(/\.pedido$/, '-v1.pedido'), tmp = pedido.replace(/\.pedido$/, '-v1.tmp');
  const curto = r => ({ dps: r.depoisDeTudo.dps, ehp: r.depoisDeTudo.ehp, vida: r.depoisDeTudo.vida, es: r.depoisDeTudo.es });
  return {
    rodar: async () => { await writeFile(ped, JSON.stringify({ ...JSON.parse(await readFile(pedido, 'utf8')), vida1: true })); await rodarLua(['grilo-otimizar.lua', 'mudar', join(PERS, v.p.id + '.xml'), ped, tmp], LIMITE_MS); const r = await lerJson(tmp); await rm(tmp, { force: true }); await rm(ped, { force: true }); return r; },
    unir: async (arq, b) => {
      const a = await lerJson(arq); if (!a || !b || a.usaVida1 || a.saiuCI) return;
      if (b.semVida1) a.vida1 = { motivo: b.semVida1 };
      else if (b.nota > a.nota + 0.3 && b.depoisDeTudo.dps >= a.depoisDeTudo.dps && b.depoisDeTudo.ehp >= a.depoisDeTudo.ehp) { b.vida1 = { outro: curto(a) }; await writeFile(arq, JSON.stringify(b)); return; }
      else a.vida1 = { testado: curto(b), perto: b.nota > a.nota };
      await writeFile(arq, JSON.stringify(a));
    }
  };
}
// Máximo poder: o conjunto inteiro de itens muda junto, com os atributos repostos. É demorado, então roda ao lado dos outros planos.
function caminhoApice(v, pedido) {
  const raiz = pedido.replace(/\.pedido$/, ''), so = async (nome, extra) => {
    const ped = `${raiz}-${nome}.pedido`, tmp = `${raiz}-${nome}.tmp`;
    await writeFile(ped, JSON.stringify({ ...JSON.parse(await readFile(pedido, 'utf8')), ...extra })); await rodarLua(['grilo-otimizar.lua', 'mudar', join(PERS, v.p.id + '.xml'), ped, tmp], LIMITE_MS);
    const r = await lerJson(tmp); await rm(tmp, { force: true }); await rm(ped, { force: true }); return r || {};
  };
  return { // depois do máximo poder, só gemas e só árvore: os caminhos que se comparam com tudo junto (motor/combinar.js)
    rodar: async () => ({ apice: (await so('ap', { soApice: true })).apice, gemas: (await so('so-gemas', { so: 'gemas' })).caminho, arvore: (await so('so-arvore', { so: 'arvore' })).caminho }),
    unir: async (arq, b) => { const a = await lerJson(arq); if (!a || !b) return; if (a.planos && b.apice) a.planos.apice = b.apice; a.caminhos = { ...(b.gemas ? { gemas: b.gemas } : {}), ...(b.arvore ? { arvore: b.arvore } : {}) }; await writeFile(arq, JSON.stringify(a)); }
  };
}
// Abre a busca no navegador padrão da pessoa. Só aceita buscas do mercado oficial e não passa por shell.
const MERCADO = /^https:\/\/www\.pathofexile\.com\/trade2\/search\/poe2\/[A-Za-z0-9+%._-]{1,80}\/[A-Za-z0-9_=-]{20,1800}$/;
function abrirMercado(link) {
  if (typeof link !== 'string' || !MERCADO.test(link)) return false;
  const [prog, args] = process.platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler', link]] : process.platform === 'darwin' ? ['open', [link]] : ['xdg-open', [link]];
  const proc = spawn(prog, args, { stdio: 'ignore', detached: true });
  proc.on('error', () => { /* sem navegador padrão */ }); proc.unref();
  return true;
}
// Personagem lido por uma versão antiga do app é lido de novo do mesmo arquivo.
async function lerPersonagem(id) {
  const saida = join(PERS, id + '.json'), arq = join(PERS, id + '.xml'); let p = await lerJson(saida);
  if (p && p.v !== 10 && existsSync(arq) && await rodarLua(['grilo-otimizar.lua', 'personagem', arq, saida + '.tmp'], 90e3) && existsSync(saida + '.tmp')) {
    p = { ...await lerJson(saida + '.tmp'), id, nome: p.nome, liga: p.liga, ...(p.veioDe ? { veioDe: p.veioDe } : {}) };
    await rm(saida + '.tmp', { force: true }); await writeFile(saida, JSON.stringify(p));
  }
  return p;
}
async function importar(link) {
  const alvo = typeof link === 'string' ? lerEntrada(link) : null;
  if (!alvo) return [400, 'Não reconheci este link. Cole o endereço do seu personagem no poe.ninja, um link de build do Path of Building (pobb.in, poe.ninja, maxroll ou poe2db) ou o código exportado por ele.'];
  if (importando) return [429, 'Já estou lendo um personagem. Espere alguns segundos.'];
  importando = true;
  try {
    let xml;
    try { xml = await baixarXml(alvo); } catch (e) {
      if (e.poe1) return [422, 'Esta build é do Path of Exile 1. O app só entende builds do Path of Exile 2.'];
      if (alvo.tipo === 'codigo') return [400, 'O código do Path of Building está incompleto ou danificado. Copie de novo, inteiro.'];
      if (alvo.tipo === 'pob') return [502, e.status === 404 ? 'Esta build não existe mais no site. Confira o link.' : 'O site da build não respondeu como esperado. Tente de novo, ou cole o código do Path of Building.'];
      return [502, e.status === 404 ? 'O poe.ninja não encontrou este personagem. Confira o link e se o perfil está público.' : 'O poe.ninja não respondeu como esperado. Tente de novo em um minuto.'];
    }
    const id = resumoHash(xml), arq = join(PERS, id + '.xml'), saida = join(PERS, id + '.json');
    let p = await lerPersonagem(id);
    if (!p) {
      await writeFile(arq, xml);
      if (!await rodarLua(['grilo-otimizar.lua', 'personagem', arq, saida + '.tmp'], 90e3) || !existsSync(saida + '.tmp')) return [500, 'Não consegui ler esta build no Path of Building.'];
      p = { ...await lerJson(saida + '.tmp'), id, nome: alvo.nome || 'Build do Path of Building', liga: alvo.liga };
      await rm(saida + '.tmp', { force: true });
      if (!L.ASCENSOES.some(([c]) => c === p.classe)) return [422, 'Ainda não sei mudar builds desta classe.'];
      await writeFile(saida, JSON.stringify(p));
    }
    return [200, p];
  } finally { importando = false; }
}
const ofertas = criarOfertas({ PERS, rodarLua, precos });
// O personagem depois de uma troca: um personagem novo, lido do zero, com o de antes guardado para poder voltar.
async function salvarNovo(p, xml, trocas, r) {
  const id = resumoHash(xml), arq = join(PERS, id + '.xml'), saida = join(PERS, id + '.json');
  await writeFile(arq, xml);
  if (!await rodarLua(['grilo-otimizar.lua', 'personagem', arq, saida + '.tmp'], 90e3) || !existsSync(saida + '.tmp')) return [500, 'Não consegui ler o personagem depois da troca.'];
  const novo = { ...await lerJson(saida + '.tmp'), id, nome: p.nome, liga: p.liga, veioDe: { id: p.id, trocas, antes: { dps: r.antes.dps, ehp: r.antes.ehp }, historico: [...((p.veioDe || {}).historico || []), { id: p.id, trocas }].slice(-30) } };
  await rm(saida + '.tmp', { force: true }); await writeFile(saida, JSON.stringify(novo));
  return [200, novo];
}
const precosComRunas = async liga => { try { return await precosDeTudo(liga); } catch { return precos(liga); } };
const pedidos = criarPedidos({ PERS, rodarLua, precos: precosComRunas, lerPersonagem, buscarMercado, salvarNovo });
// Peça copiada do jogo ou do mercado: mede na build da pessoa. O texto só vai para o leitor de itens do Path of Building.
let medindo = false;
async function medirPeca(q) {
  const p = typeof q.id === 'string' && ID.test(q.id) ? await lerPersonagem(q.id) : null;
  if (!p) return [404, 'Leia o personagem de novo.'];
  const texto = typeof q.texto === 'string' ? q.texto.replace(/\r/g, '').replace(/[^\n\x20-\uffff]/g, '').trim() : '';
  if (/^(?:Raridade|Classe d[eo] Item)\s*:/mi.test(texto)) return [400, 'Este item foi copiado com o jogo em português, e o cálculo só entende o texto em inglês. Copie pelo mercado oficial (www.pathofexile.com) ou mude o idioma do jogo para inglês.'];
  if (texto.length < 20 || !/^Rarity: \w+/m.test(texto)) return [400, 'Não parece um item copiado. No jogo, passe o mouse no item e aperte Ctrl+C. No mercado, use o botão de copiar do anúncio.'];
  if (medindo) return [429, 'Já estou medindo uma peça. Espere alguns segundos.'];
  medindo = true;
  const base = join(PERS, `${q.id}-peca`);
  try {
    await writeFile(base + '.pedido', JSON.stringify({ texto, principal: (p.habilidades.find(h => h.principal) || {}).gema }));
    const ok = await rodarLua(['grilo-otimizar.lua', 'peca', join(PERS, q.id + '.xml'), base + '.pedido', base + '.tmp'], 90e3), r = ok && await lerJson(base + '.tmp');
    if (!r) return [500, 'Não consegui medir esta peça.'];
    if (r.erro === 'item') return [422, 'Não reconheci este item. Confira se copiou o texto inteiro, em inglês.'];
    if (r.erro === 'espaco') return [422, 'Esta peça não cabe em nenhum espaço da sua build.'];
    return [200, r];
  } finally { medindo = false; await Promise.all(['.pedido', '.tmp'].map(x => rm(base + x, { force: true }))); }
}
// Anúncios medidos todos na build de hoje: os da página que a pessoa copiou, ou os que o app trouxe da API do mercado.
const ESPACOS = new Set(['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Belt', 'Joia']);
async function medirAnuncios(q) {
  const p = typeof q.id === 'string' && ID.test(q.id) ? await lerPersonagem(q.id) : null;
  if (!p) return [404, 'Leia o personagem de novo.'];
  const limpo = t => typeof t === 'string' ? t.replace(/[^\n\x20-\uffff]/g, '').slice(0, 400) : '';
  const itens = Array.isArray(q.itens) ? q.itens.map(a => ({ topo: limpo(a && a.topo), linhas: Array.isArray(a && a.linhas) ? a.linhas.slice(0, 40).map(l => limpo(l).replace(/\n/g, ' ')) : [], corrompido: Boolean(a && a.corrompido), marcado: Boolean(a && a.marcado) })) : [];
  return medirLista(p, q.slot, itens);
}
async function medirLista(p, slot, itens) {
  if (!ESPACOS.has(slot) || !itens.length || itens.length > 200 || itens.some(a => !/^Rarity: (?:Rare|Unique)\n/.test(a.topo) || !a.linhas.length)) return [400, 'Não consegui ler os anúncios.'];
  if (medindo) return [429, 'Já estou medindo outra peça. Espere alguns segundos e cole de novo.'];
  medindo = true;
  const base = join(PERS, `${p.id}-anuncios`);
  try {
    await writeFile(base + '.pedido', JSON.stringify({ itens, slot, principal: (p.habilidades.find(h => h.principal) || {}).gema }));
    const ok = await rodarLua(['grilo-otimizar.lua', 'anuncios', join(PERS, p.id + '.xml'), base + '.pedido', base + '.tmp'], 180e3), r = ok && await lerJson(base + '.tmp');
    return r ? [200, r] : [500, 'Não consegui medir os anúncios.'];
  } finally { medindo = false; await Promise.all(['.pedido', '.tmp'].map(x => rm(base + x, { force: true }))); }
}
// Peso de cada atributo nesta build e nesta base, para a busca trazer primeiro o que mais rende. Guardado enquanto o personagem não muda.
const pesosFeitos = new Map();
async function pesosDe(p, slot, base) {
  const xml = join(PERS, p.id + '.xml'), chave = JSON.stringify([p.id, slot, base, existsSync(xml) && statSync(xml).mtimeMs]);
  if (pesosFeitos.has(chave)) return pesosFeitos.get(chave);
  const arq = join(PERS, `${p.id}-pesos`);
  try {
    await writeFile(arq + '.pedido', JSON.stringify({ slot, base, principal: (p.habilidades.find(h => h.principal) || {}).gema }));
    const r = await rodarLua(['grilo-otimizar.lua', 'pesos', xml, arq + '.pedido', arq + '.tmp'], 120e3) && await lerJson(arq + '.tmp');
    if (r && Array.isArray(r.pesos)) pesosFeitos.set(chave, r);
    return r && Array.isArray(r.pesos) ? r : null;
  } finally { await Promise.all(['.pedido', '.tmp'].map(x => rm(arq + x, { force: true }))); }
}
// Sem login, o mercado recusa a busca por soma com peso ("complexa demais"). Então a segunda metade vem em ordem do atributo que mais
// rende para a build entre os que a busca ainda não exige. A resistência somada e a defesa total da peça já estão na busca.
const numeroDe = l => { const n = String(l).match(/\d+(?:\.\d+)?/g) || []; return n.length > 1 ? (Number(n[0]) + Number(n[1])) / 2 : Number(n[0] || 0); };
function porAtributo(consulta, pesos) {
  const tem = new Set(JSON.stringify(consulta).match(/(?:explicit|pseudo)\.[\w.]+/g) || []), q = JSON.stringify(consulta);
  const res = /pseudo_total_elemental_resistance/.test(q), def = /"(?:ar|ev|es)":/.test(q);
  const l = pesos.filter(x => x.w > 1e-5 && /^explicit\.stat_\d+$/.test(x.id) && !tem.has(x.id) && !(res && /Resistance/.test(x.linha) && !/Chaos/.test(x.linha)) && !(def && /increased (?:Armour|Evasion|Energy Shield)|^\+\d+ to (?:Armour|Evasion Rating|maximum Energy Shield)$/.test(x.linha)))
    .map(x => ({ ...x, rende: x.w * numeroDe(x.linha) })).sort((a, b) => b.rende - a.rende)[0];
  if (!l) return null;
  const stats = JSON.parse(JSON.stringify(consulta.stats || [{ type: 'and', filters: [] }])), e = stats.find(s => s.type === 'and') || (stats.unshift({ type: 'and', filters: [] }), stats[0]);
  e.filters.push({ id: l.id, value: { min: 1 } });
  return { busca: { query: { ...consulta, stats }, sort: { ['stat.' + l.id]: 'desc' } }, linha: l.linha.replace(/[+-]?\d+(?:\.\d+)?%?\s*(?:to\s)?/g, '').trim() };
}
// O app busca sozinho: a consulta é a mesma do botão Buscar. Se vier vazia, tenta a mais aberta.
const AVISO_MERCADO = { verificacao: 'O mercado pediu a verificação "sou humano". Clique em Buscar, passe pela verificação no site e cole a página aqui.', consulta: 'O mercado não aceitou esta busca.', site: 'O mercado não respondeu direito. Tente de novo daqui a pouco.' };
async function buscarAnuncios(q) {
  const p = typeof q.id === 'string' && ID.test(q.id) ? await lerPersonagem(q.id) : null;
  if (!p) return [404, 'Leia o personagem de novo.'];
  const ok = c => c && typeof c === 'object' && !Array.isArray(c) && JSON.stringify(c).length < 8000;
  if (!ESPACOS.has(q.slot) || !ok(q.consulta) || (q.ampla && !ok(q.ampla)) || typeof q.liga !== 'string' || !/^[\w '.-]{2,60}$/.test(q.liga)) return [400, 'Não consegui montar a busca.'];
  let r, ampla = false, pesos = null;
  if (q.raro && q.slot !== 'Joia') pesos = await pesosDe(p, q.slot, typeof q.base === 'string' ? q.base.slice(0, 60) : null);
  const ordem = c => pesos && porAtributo(c, pesos.pesos);
  let o = ordem(q.consulta);
  try {
    r = await buscarMercado(q.liga, q.consulta, o && o.busca);
    if (!r.anuncios.length && q.ampla) { ampla = true; o = ordem(q.ampla); r = await buscarMercado(q.liga, q.ampla, o && o.busca); }
  } catch (e) {
    const m = /^pausa:(\d+)/.exec(e.message);
    return [503, m ? `Para o mercado não bloquear, espere ${m[1] >= 90 ? `uns ${Math.ceil(m[1] / 60)} minutos` : `${m[1]} segundos`} antes de buscar de novo. Enquanto isso, dá para usar "Ou cole a página do mercado".` : AVISO_MERCADO[e.message] || 'Não consegui falar com o mercado. Confira a internet.'];
  }
  const nome = typeof q.nome === 'string' ? q.nome : null, an = r.anuncios.filter(a => !nome || a.nome === nome);
  if (!an.length) return [200, { total: r.total, ampla, anuncios: [], itens: [] }];
  const [cod, m] = await medirLista(p, q.slot, an.map(a => ({ topo: a.topo, linhas: a.marcadas, corrompido: a.corrompido, marcado: true })));
  return cod === 200 ? [200, { total: r.total, lidos: r.lidos, ampla, porAtributo: o ? o.linha : null, anuncios: an.map(({ marcadas, marcado, ...a }) => a), itens: m.itens }] : [cod, m];
}
// O que uma habilidade faz pelo chefe antes do dano principal, tirado do texto do jogo.
const PREPARA = /Freez|Electrocut|Pin(?:s|ning)? |Stun|Break(?:s|ing)? .{0,20}Armour|Armour Break|Curs|Mark|Exposure|Wither|Maim|Immobilis/i;
const textoGema = (() => { let t; return n => ((t ??= gemasDoApp())[n] || {}).descricao || ''; })();
function candidatasSecundarias(arma, uso, gema, armaAtual, gemaAtual) {
  const todas = JSON.parse(readFileSync(L.ETAPA_A, 'utf8')).resultados.filter(e => e.dps > 0 && e.tipo !== 'Minion' && e.gema !== gemaAtual && (arma === 'auto' ? e.arma !== armaAtual : e.arma === arma)).sort((a, b) => b.dps - a.dps);
  let l = gema ? todas.filter(e => e.gema === gema) : uso === 'chefe' ? todas.filter(e => PREPARA.test(textoGema(e.gema))) : todas.filter(e => /AoE/.test(e.tags || ''));
  if (arma === 'auto') { const vistas = new Set(); l = l.filter(e => !vistas.has(e.arma) && vistas.add(e.arma)); }
  return l.slice(0, 14).map(({ arma: a, gema: g, id, tags }) => ({ arma: a, gema: g, id, tags }));
}
// Confere o pedido de mudança contra o personagem e as listas do app.
async function validarMudanca(q) {
  const id = typeof q.id === 'string' && ID.test(q.id) ? q.id : null, p = id && await lerJson(join(PERS, id + '.json'));
  if (!p) return null;
  const { asc, arma } = q; let { gema } = q;
  if (!L.ASCENSOES.some(([c, a]) => c === p.classe && a === asc) || typeof arma !== 'string' || !Object.hasOwn(L.ARMA_NOME, arma) || typeof gema !== 'string') return null;
  const dele = arma === p.arma && p.habilidades.some(h => h.gema === gema && h.dps > 0);
  if (gema === '*') { const g = await lerGuia({ classe: p.classe, asc, arma, gema }); gema = g && g.guia ? g.guia.gema : (JSON.parse(readFileSync(L.ETAPA_A, 'utf8')).resultados.find(e => e.arma === arma && e.dps > 0) || {}).gema; }
  if (!gema || !(dele || pares.has(arma + '|' + gema))) return null;
  const m = { asc: asc === p.ascensao ? asc : L.ascCalculo(asc), arma, gema, porItem: 10, foco: q.foco === 'itens' ? 'itens' : 'tudo' };
  // Arma secundária (conjunto II): as habilidades que o cálculo vai medir saem da lista do app, nunca do pedido.
  if (q.sec) {
    if (q.sec !== 'auto' && !Object.hasOwn(L.ARMA_NOME, q.sec)) return null;
    const uso = ['mapas', 'chefe'].includes(q.uso) ? q.uso : 'mapas', escolhida = typeof q.sgema === 'string' && q.sgema && q.sgema !== '*' ? q.sgema : null;
    const c = candidatasSecundarias(q.sec, uso, escolhida, p.arma, gema);
    if (!c.length) return null;
    m.sec = { arma: q.sec, uso, gema: escolhida, candidatas: c };
  }
  return { p, m, saida: join(PERS, `${id}-${resumoHash('v29' + JSON.stringify(m) + new Date().toISOString().slice(0, 10)).slice(0, 10)}.json`) };
}
// Linhas de cada item que dependem de pontos da árvore ou da ascensão: o cálculo não pode tirar.
const arvoreLida = (() => { let a; return () => { if (!a) { const t = readFileSync(join(RAIZ, 'dados', 'arvore.js'), 'utf8'); a = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } return a; }; })();
function ligadasDe(p) {
  require('../motor/mecanicas.js');
  const A = arvoreLida(), nos = [...p.nos.map(x => x.id), ...(Array.isArray(p.ascensaoNos) ? p.ascensaoNos : [])].filter(id => A.nos[id]).map(id => noDaClasse(A, id, A.classes.find(c => c.nome === p.classe))).map(n => ({ nome: n.n, linhas: n.s || [] }));
  return Object.fromEntries(Object.entries((globalThis.window || globalThis).Mecanicas.ligadas(p.itens, nos)).filter(([, v]) => v.linhas.length).map(([s, v]) => [s, v.linhas.map(x => x.linha)]));
}
function situacao(saida) {
  const t = tarefas.get(saida);
  if (!t) return { estado: 'nao' };
  if (t.estado === 'erro') return { estado: 'erro', erro: t.erro };
  return { estado: t.estado, segundos: t.inicio ? Math.round((Date.now() - t.inicio) / 1000) : 0 };
}
function lerCorpo(req, maximo = 1024) {
  return new Promise((ok, falha) => {
    let s = ''; req.setEncoding('utf8');
    req.on('data', d => { s += d; if (s.length > maximo) { falha(new Error('grande')); req.destroy(); } });
    req.on('end', () => { try { const j = JSON.parse(s); j && typeof j === 'object' ? ok(j) : falha(new Error('corpo')); } catch (e) { falha(e); } });
    req.on('error', falha);
  });
}
// Imagem de uma peça (base ou item único), do PoE2DB. Baixada na primeira vez que aparece e guardada no computador.
const IMG_DIR = join(PERS, 'img'), ART = 'https://cdn.poe2db.tw/image/Art/2DItems/';
let imagens = null; const baixando = new Map();
function listaImagens() {
  if (imagens) return imagens;
  try { imagens = JSON.parse(readFileSync(join(RAIZ, 'dados/imagens.js'), 'utf8').replace(/^[\s\S]*?window\.IMAGENS = /, '').replace(/;\s*$/, '')); } catch { imagens = { bases: {}, unicos: {} }; }
  return imagens;
}
async function imagemDe(unico, base) { // item único pelo nome; se não for único, a imagem da base
  const l = listaImagens(), tem = (t, n) => typeof n === 'string' && Object.hasOwn(t, n) && t[n], cam = tem(l.unicos, unico) || tem(l.bases, base);
  if (!cam || !/^[\w/.%-]+\.webp$/.test(cam) || cam.includes('..')) return null;
  const arq = join(IMG_DIR, createHash('sha1').update(cam).digest('hex') + '.webp');
  if (existsSync(arq)) return readFile(arq);
  if (!baixando.has(arq)) baixando.set(arq, (async () => {
    try {
      const r = await fetch(ART + cam, { redirect: 'error', signal: AbortSignal.timeout(15e3), headers: { 'User-Agent': 'GriloBuildLab/0.2' } });
      if (!r.ok || !/^image\/webp/.test(r.headers.get('content-type') || '')) return null;
      const b = Buffer.from(await r.arrayBuffer()); if (b.length > 400e3 || b.toString('latin1', 8, 12) !== 'WEBP') return null;
      await mkdir(IMG_DIR, { recursive: true }); await writeFile(arq, b); return b;
    } catch { return null; } finally { baixando.delete(arq); }
  })());
  return baixando.get(arq);
}
// Versão nova: compara a etiqueta do último Release no GitHub (v0.3.0) com dados/versao.js. Guarda a resposta por 6 horas.
const REPO = 'OhGrilo/grilo-build-lab';
let versaoGuardada = null;
const partesVersao = v => String(v || '').replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
const maisNova = (a, b) => { const x = partesVersao(a), y = partesVersao(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
// Endereço da lista de arquivos da versão nova, se o Release trouxer uma.
const manifestoDe = j => { const a = Array.isArray(j.assets) && j.assets.find(x => x && x.name === MANIFESTO), u = a && a.browser_download_url; return typeof u === 'string' && u.startsWith(`https://github.com/${REPO}/releases/download/`) ? u : null; };
async function versao() {
  if (versaoGuardada && Date.now() - versaoGuardada.em < 6 * 3600e3) return versaoGuardada.r;
  const atual = (readFileSync(join(RAIZ, 'dados/versao.js'), 'utf8').match(/VERSAO = '([\d.]+)'/) || [])[1] || '0';
  let nova = null;
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { redirect: 'error', signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'GriloBuildLab', Accept: 'application/vnd.github+json' } });
    if (r.ok) { const j = await r.json(); if (typeof j.tag_name === 'string' && maisNova(j.tag_name, atual)) nova = { versao: j.tag_name.replace(/^v/, ''), pagina: `https://github.com/${REPO}/releases/latest`, manifesto: manifestoDe(j) }; }
  } catch { /* sem internet: sem aviso */ }
  versaoGuardada = { em: Date.now(), r: { atual, nova } };
  return versaoGuardada.r;
}
// Atualizar agora: só com o clique da pessoa, e nunca no meio de um cálculo.
let atualizacao = { estado: 'parado' };
async function atualizarAgora() {
  if (atualizacao.estado === 'baixando') return;
  if (existsSync(join(RAIZ, '.git'))) { atualizacao = { estado: 'erro', erro: 'Esta pasta é a de quem desenvolve o app: atualize pelo Git.' }; return; }
  if (rodando) { atualizacao = { estado: 'erro', erro: 'Há um cálculo rodando. Espere terminar e tente de novo.' }; return; }
  atualizacao = { estado: 'baixando', feitos: 0, total: 0 };
  try {
    const { nova } = await versao(); if (!nova || !nova.manifesto) throw new Error('sem manifesto');
    const manifesto = await lerManifesto(nova.manifesto, nova.versao, RAIZ);
    const r = await atualizar({ manifesto, base: `https://raw.githubusercontent.com/${REPO}/v${nova.versao}/`, raiz: RAIZ, avisar: (feitos, total) => { atualizacao = { estado: 'baixando', feitos, total }; } });
    atualizacao = r.pacote ? { estado: 'erro', erro: 'Esta versão mudou também os programas de dentro do pacote. Desta vez é preciso baixar o arquivo inteiro.' } : { estado: 'pronto', versao: nova.versao, trocados: r.trocados };
  } catch (e) { console.error('Atualização:', e.message); atualizacao = { estado: 'erro', erro: 'Não consegui atualizar. Nada foi trocado: o app continua na versão de antes.' }; }
}
// PDF da tela: o app manda o documento montado; o Edge (ou o Chrome) do computador, sem janela, abre a página e salva em PDF.
// A pessoa recebe o arquivo pronto, sem a janela de impressão. Um PDF de cada vez; a página do documento some depois de 2 minutos.
const docsPdf = new Map(); let fazendoPdf = false;
const NAVEGADORES = [[process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'], [process.env.ProgramFiles, 'Microsoft/Edge/Application/msedge.exe'],
  [process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'], [process.env['ProgramFiles(x86)'], 'Google/Chrome/Application/chrome.exe'], [process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'],
  [process.env.ProgramFiles, 'BraveSoftware/Brave-Browser/Application/brave.exe'], [process.env.LOCALAPPDATA, 'BraveSoftware/Brave-Browser/Application/brave.exe']].filter(([a]) => a).map(([a, b]) => join(a, b));
const esperar = ms => new Promise(r => setTimeout(r, ms));
const escHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function gerarPdf(q) {
  if (typeof q.html !== 'string' || !q.html.startsWith('<div id="impressao"')) return [400, 'Documento inválido.'];
  const nav = NAVEGADORES.find(existsSync); if (!nav) return [503, 'Não achei o Edge nem o Chrome neste computador.'];
  if (fazendoPdf) return [429, 'Já estou gerando um PDF. Espere alguns segundos.'];
  fazendoPdf = true;
  const id = randomUUID(), pasta = await mkdtemp(join(tmpdir(), 'grilo-pdf-')), saida = join(pasta, 'guia.pdf');
  docsPdf.set(id, `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escHtml(q.titulo || 'PQP')}</title><link rel="stylesheet" href="/app/estilo.css"></head><body class="imprimindo">${q.html}</body></html>`);
  setTimeout(() => docsPdf.delete(id), 120e3);
  try {
    const p = spawn(nav, ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--no-pdf-header-footer', `--user-data-dir=${join(pasta, 'perfil')}`, `--print-to-pdf=${saida}`, `http://127.0.0.1:${PORTA}/api/pdf/${id}`], { stdio: 'ignore', windowsHide: true });
    p.on('error', () => {});
    // O Edge às vezes passa o trabalho para outro processo e sai na hora: o certo é esperar o arquivo aparecer e parar de crescer.
    let tam = -1;
    for (let i = 0; i < 120; i++) { await esperar(500); if (existsSync(saida)) { const t = statSync(saida).size; if (t > 0 && t === tam) break; tam = t; } }
    if (!existsSync(saida) || !statSync(saida).size) return [500, 'O navegador não gerou o PDF. Tente de novo.'];
    const pdf = await readFile(saida); if (process.env.GRILO_PDF_COPIA) await writeFile(process.env.GRILO_PDF_COPIA, pdf); // só para testes
    return [200, pdf];
  } finally {
    fazendoPdf = false; docsPdf.delete(id);
    setTimeout(() => rm(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }).catch(() => {}), 5000);
  }
}
async function api(req, res, url) {
  const json = (cod, obj) => res.writeHead(cod, { ...SEGURANCA, 'Content-Type': 'application/json' }).end(JSON.stringify(obj));
  if (url.pathname === '/api/versao' && req.method === 'GET') return json(200, await versao());
  if (url.pathname === '/api/atualizar' && req.method === 'GET') return json(200, atualizacao);
  if (url.pathname === '/api/drops' && req.method === 'GET') return json(200, await drops.estado());
  if (req.method === 'POST' && ['/api/atualizar', '/api/reabrir', '/api/drops', '/api/filtro', '/api/olhar', '/api/preco'].includes(url.pathname)) {
    if (!ORIGENS.has(req.headers.origin) || !/^application\/json\b/.test(req.headers['content-type'] || '')) return json(403, { erro: 'Pedido recusado.' });
    const corpo = await lerCorpo(req, /^\/api\/(?:olhar|preco)$/.test(url.pathname) ? 20000 : 2048);
    if (url.pathname === '/api/atualizar') { atualizarAgora(); return json(202, atualizacao); }
    if (url.pathname === '/api/reabrir') { if (atualizacao.estado !== 'pronto') return json(409, { erro: 'Nada para reabrir.' }); json(200, { ok: true }); drops.desligar(); setTimeout(() => process.exit(REINICIAR), 300); return; }
    if (url.pathname === '/api/drops') { await drops.mudar(corpo, PORTA); if (corpo.janelinha) precosDeTudo('').catch(() => {}); /* a primeira resposta já sai rápida */ return json(200, await drops.estado()); }
    let tudo = null; try { tudo = await precosDeTudo(''); } catch { /* sem preços: a janelinha ainda avalia os atributos */ }
    if (url.pathname === '/api/olhar') return json(200, await drops.olhar(corpo.texto, tudo) || {});
    if (url.pathname === '/api/preco') return json(200, await drops.preco(corpo.texto, tudo, precosDe) || {});
    if (!tudo) return json(502, { erro: 'O poe.ninja não respondeu. O filtro de antes continua valendo.' });
    const [cod, r] = await drops.gravarFiltro(tudo); return json(cod, typeof r === 'string' ? { erro: r } : r);
  }
  if (url.pathname.startsWith('/api/pdf/') && req.method === 'GET') {
    const d = docsPdf.get(url.pathname.slice(9)); if (!d) { res.writeHead(404, SEGURANCA).end(); return; }
    res.writeHead(200, { ...SEGURANCA, 'Content-Type': 'text/html; charset=utf-8' }).end(d); return;
  }
  if (url.pathname === '/api/pdf' && req.method === 'POST') {
    if (!ORIGENS.has(req.headers.origin) || !/^application\/json\b/.test(req.headers['content-type'] || '')) return json(403, { erro: 'Pedido recusado.' });
    let q; try { q = await lerCorpo(req, 3e7); } catch { return json(413, { erro: 'Documento grande demais.' }); }
    const [cod, r] = await gerarPdf(q);
    if (cod !== 200) return json(cod, { erro: r });
    const nome = String(q.titulo || 'PQP').replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').slice(0, 90).trim() + '.pdf';
    res.writeHead(200, { ...SEGURANCA, 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="grilo.pdf"; filename*=UTF-8''${encodeURIComponent(nome)}` }).end(r); return;
  }
  if (url.pathname === '/api/imagem' && req.method === 'GET') {
    const img = await imagemDe(url.searchParams.get('u'), url.searchParams.get('b'));
    if (!img) { res.writeHead(404, SEGURANCA).end(); return; }
    res.writeHead(200, { ...SEGURANCA, 'Content-Type': 'image/webp', 'Cache-Control': 'max-age=604800' }).end(img); return;
  }
  if (url.pathname === '/api/guia' && req.method === 'GET') {
    const p = validar(Object.fromEntries(url.searchParams));
    if (!p) return json(400, { estado: 'erro', erro: 'Combinação inválida.' });
    const pronto = await lerGuia(p);
    if (pronto) return json(200, pronto.erro ? { estado: 'erro', erro: pronto.erro } : { estado: 'pronto', guia: pronto.guia });
    return json(200, situacao(L.arquivo(p.classe, p.asc, p.arma, p.gema)));
  }
  if (url.pathname === '/api/calcular' && req.method === 'POST') {
    // Outro site aberto no navegador não pode mandar este computador calcular.
    if (!ORIGENS.has(req.headers.origin) || !/^application\/json\b/.test(req.headers['content-type'] || '')) return json(403, { estado: 'erro', erro: 'Pedido recusado.' });
    const p = validar(await lerCorpo(req));
    if (!p) return json(400, { estado: 'erro', erro: 'Combinação inválida.' });
    const saida = L.arquivo(p.classe, p.asc, p.arma, p.gema), t = tarefas.get(saida);
    if (!existsSync(saida) && (!t || t.estado === 'erro')) {
      if (!enfileirar(saida, tmp => L.argumentos(p.classe, p.asc, p.arma, p.gema, tmp))) return json(429, { estado: 'erro', erro: CHEIO });
    }
    return json(202, situacao(saida));
  }
  if (url.pathname === '/api/precos' && req.method === 'GET') {
    const id = url.searchParams.get('id') || '', p = ID.test(id) && await lerJson(join(PERS, id + '.json'));
    try { return json(200, await (url.searchParams.get('tudo') === '1' ? precosDeTudo : precos)(p ? p.liga : '')); } catch { return json(502, { erro: 'O poe.ninja não respondeu.' }); }
  }
  if (url.pathname === '/api/personagem' && req.method === 'GET') {
    const id = url.searchParams.get('id') || '', p = ID.test(id) && await lerPersonagem(id);
    return p ? json(200, p) : json(404, { erro: 'Leia o personagem de novo.' });
  }
  if (url.pathname === '/api/mudar' && req.method === 'GET') {
    const v = await validarMudanca(Object.fromEntries(url.searchParams));
    if (!v) return json(400, { estado: 'erro', erro: 'Combinação inválida.' });
    const r = await lerJson(v.saida);
    return json(200, r ? { estado: 'pronto', mudanca: r } : situacao(v.saida));
  }
  if (req.method === 'POST' && (url.pathname === '/api/importar' || url.pathname === '/api/mudar' || url.pathname === '/api/abrir' || url.pathname === '/api/peca' || url.pathname === '/api/anuncios' || url.pathname === '/api/mercado' || url.pathname === '/api/ofertas' || url.pathname === '/api/oferta' || url.pathname === '/api/melhoria' || url.pathname === '/api/melhoria/anuncios' || url.pathname === '/api/equipar')) {
    if (!ORIGENS.has(req.headers.origin) || !/^application\/json\b/.test(req.headers['content-type'] || '')) return json(403, { estado: 'erro', erro: 'Pedido recusado.' });
    const corpo = await lerCorpo(req, url.pathname === '/api/importar' ? 6e5 : url.pathname === '/api/peca' ? 8000 : url.pathname === '/api/anuncios' || url.pathname === '/api/ofertas' || url.pathname === '/api/melhoria/anuncios' ? 4e5 : url.pathname === '/api/mercado' ? 20000 : 2048);
    if (url.pathname === '/api/ofertas') {
      const p = typeof corpo.id === 'string' && ID.test(corpo.id) ? await lerPersonagem(corpo.id) : null; if (!p) return json(404, { erro: 'Leia o personagem de novo.' });
      const [cod, r] = typeof corpo.ver === 'string' ? ofertas.ver(corpo.ver, corpo) : ofertas.pedir(p, corpo); return json(cod, typeof r === 'string' ? { erro: r } : r);
    }
    if (url.pathname === '/api/melhoria' || url.pathname === '/api/equipar') {
      const p = typeof corpo.id === 'string' && ID.test(corpo.id) ? await lerPersonagem(corpo.id) : null; if (!p) return json(404, { erro: 'Leia o personagem de novo.' });
      if (url.pathname === '/api/equipar' && typeof corpo.trabalho === 'string') { const a = ofertas.anuncio(corpo.trabalho, String(corpo.oferta || '')); if (!a) return json(404, { erro: 'Peça as ofertas de novo.' }); corpo.trocas = [{ slot: a.slot, topo: a.topo, linhas: a.marcadas, corrompido: a.corrompido, nome: a.nome }]; } else delete corpo.trocas;
      const [cod, r] = url.pathname === '/api/equipar' ? await pedidos.equipar(p, corpo) : typeof corpo.ver === 'string' ? pedidos.ver(corpo.ver) : pedidos.pedir(p, corpo); return json(cod, typeof r === 'string' ? { erro: r } : r);
    }
    if (url.pathname === '/api/melhoria/anuncios') {
      const alvo = [String(corpo.pedido || ''), corpo.solucao, String(corpo.slot || '')], limpo = t => typeof t === 'string' ? t.replace(/[^\n\x20-\uffff]/g, '').slice(0, 400) : '';
      let cod, r;
      if (Array.isArray(corpo.anuncios)) { // página colada pela pessoa
        const an = corpo.anuncios.slice(0, 100).map(a => ({ topo: limpo(a && a.topo), linhas: Array.isArray(a && a.linhas) ? a.linhas.slice(0, 40).map(l => limpo(l).replace(/\n/g, ' ')) : [], corrompido: Boolean(a && a.corrompido), nome: limpo(a && a.nome).slice(0, 80), preco: a && a.preco && typeof a.preco.valor === 'number' ? { valor: a.preco.valor, moeda: limpo(a.preco.moeda).slice(0, 20) } : null, vendedor: limpo(a && a.vendedor).slice(0, 80) })).filter(a => /^Rarity: (?:Rare|Unique)\n/.test(a.topo) && a.linhas.length);
        [cod, r] = an.length ? await pedidos.conferir(...alvo, an) : [400, 'Não achei anúncios neste texto.'];
      } else if (corpo.aceitou !== true) [cod, r] = [403, 'Ligue a consulta ao mercado antes, ou cole a página de resultados.'];
      else if (!corpo.consulta || typeof corpo.consulta !== 'object' || JSON.stringify(corpo.consulta).length > 8000 || typeof corpo.liga !== 'string' || !/^[\w '.-]{2,60}$/.test(corpo.liga)) [cod, r] = [400, 'Não consegui montar a busca.'];
      else [cod, r] = await pedidos.mercado(...alvo, corpo.liga, corpo.consulta);
      return json(cod, typeof r === 'string' ? { erro: r } : r);
    }
    if (url.pathname === '/api/oferta') { const [cod, r] = await ofertas.conferir(String(corpo.trabalho || ''), String(corpo.oferta || '')); return json(cod, typeof r === 'string' ? { erro: r } : r); }
    if (url.pathname === '/api/abrir') return abrirMercado(corpo.link) ? json(200, { ok: true }) : json(400, { erro: 'Link recusado.' });
    if (url.pathname === '/api/importar') { const [cod, r] = await importar(corpo.link); return json(cod, typeof r === 'string' ? { erro: r } : r); }
    if (url.pathname === '/api/peca') { const [cod, r] = await medirPeca(corpo); return json(cod, typeof r === 'string' ? { erro: r } : r); }
    if (url.pathname === '/api/mercado') { const [cod, r] = await buscarAnuncios(corpo); return json(cod, typeof r === 'string' ? { erro: r } : r); }
    if (url.pathname === '/api/anuncios') { const [cod, r] = await medirAnuncios(corpo); return json(cod, typeof r === 'string' ? { erro: r } : r); }
    const v = await validarMudanca(corpo);
    if (!v) return json(400, { estado: 'erro', erro: 'Combinação inválida para este personagem.' });
    const t = tarefas.get(v.saida);
    if (!existsSync(v.saida) && (!t || t.estado === 'erro')) {
      if (fila.length >= MAX_FILA) return json(429, { estado: 'erro', erro: CHEIO });
      let lista = {}; try { lista = (await precos(v.p.liga)).itens; } catch { /* sem preços: só sugere itens raros */ }
      const pedido = v.saida.replace(/\.json$/, '.pedido');
      await writeFile(pedido, JSON.stringify({ ...v.m, principal: (v.p.habilidades.find(h => h.principal) || {}).gema, precos: lista, ligadas: v.m.foco === 'itens' ? ligadasDe(v.p) : {} }));
      if (!enfileirar(v.saida, tmp => ['grilo-otimizar.lua', 'mudar', join(PERS, v.p.id + '.xml'), pedido, tmp], v.m.foco === 'tudo' && (v.p.atual || {}).vida !== 1 ? caminhoVida1(v, pedido) : v.m.foco === 'itens' ? caminhoApice(v, pedido) : undefined, v.m.foco === 'itens' && v.m.gema === (v.p.habilidades.find(h => h.principal) || {}).gema ? { xml: join(PERS, v.p.id + '.xml'), pedido } : null)) return json(429, { estado: 'erro', erro: CHEIO });
    }
    return json(202, situacao(v.saida));
  }
  return json(404, { estado: 'erro', erro: 'Não existe.' });
}

await mkdir(L.DIR, { recursive: true });
await mkdir(PERS, { recursive: true });
limiteDoMercadoEm(join(PERS, 'mercado-limite.json'));
drops.guardarEm(join(PERS, 'drops.cfg'));
process.on('exit', () => drops.desligar());
createServer(async (req, res) => {
  try {
    if (!HOSTS.has(req.headers.host)) { res.writeHead(403).end(); return; }
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) { await api(req, res, url); return; }
    const caminho = decodeURIComponent(url.pathname);
    const arquivo = normalize(join(RAIZ, caminho === '/' ? 'PQP.html' : caminho));
    if (!arquivo.startsWith(RAIZ + sep) || !TIPOS[extname(arquivo)] || !/^[\\/](PQP\.html|(app|dados|guias|motor)[\\/][\w.-]+|app[\\/]icones[\\/][\w-]+\.(png|webp))$/.test(arquivo.slice(RAIZ.length))) { res.writeHead(404).end(); return; }
    const corpo = await readFile(arquivo);
    res.writeHead(200, { ...SEGURANCA, 'Content-Type': TIPOS[extname(arquivo)] }).end(corpo);
  } catch (e) { if (e.code !== 'ENOENT') console.error(req.method, e); if (!res.headersSent) res.writeHead(404); res.end(); }
}).listen(PORTA, '127.0.0.1', () => { console.log(`PQP em http://127.0.0.1:${PORTA}`); drops.config().then(c => { if (c.janelinha) drops.ligar(PORTA); }); });
