// Busca anúncios na API do mercado oficial (a mesma que o site e o Path of Building usam), sem login.
// Obedece o limite que o próprio site informa em cada resposta; se ele pedir pausa ou mostrar verificação, para e avisa.
const SITE = /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.PQP_MERCADO_TESTE || '') ? process.env.PQP_MERCADO_TESTE : 'https://pathofexile2.com/api/trade' /* só os testes trocam, e só por este computador */, CABECA = { 'User-Agent': 'GriloBuildLab/0.2', Accept: 'application/json' };
import { readFileSync, writeFileSync } from 'node:fs';
let estado = {}, parado = 0, arquivo = null; // por regra do site: { regras: [[max, periodo]], cont: [contagem], em: hora da resposta }
// Guarda a contagem num arquivo: reiniciar o app não zera o que o site já contou.
export function guardarEm(a) { arquivo = a; try { const j = JSON.parse(readFileSync(a, 'utf8')); estado = j.estado || {}; parado = Number(j.parado) || 0; } catch { /* primeira vez */ } }
const gravar = () => { if (arquivo) try { writeFileSync(arquivo, JSON.stringify({ estado, parado })); } catch { /* sem disco: vale só na memória */ } };
const espera = ms => new Promise(ok => setTimeout(ok, ms));
const ler = t => (t || '').split(',').map(x => x.split(':').map(Number)).filter(x => x.length >= 2 && x.every(Number.isFinite));
function guardar(politica, h) {
  const regras = ler(h.get('x-rate-limit-ip')), cont = ler(h.get('x-rate-limit-ip-state'));
  if (regras.length) estado[politica] = { regras, cont, em: Date.now() };
  if (cont.some(c => c[2] > 0)) parado = Math.max(parado, Date.now() + Math.max(...cont.map(c => c[2])) * 1000);
  gravar();
}
// Antes de pedir: se alguma regra está a um pedido do limite, espera a janela dela passar (até 30 s). Mais que isso, para antes de o site bloquear.
async function vez(politica, maxEspera = 30e3) {
  if (Date.now() < parado) throw new Error(`pausa:${Math.ceil((parado - Date.now()) / 1000)}`);
  const e = estado[politica]; if (!e) return;
  let ms = 0;
  e.regras.forEach(([max, per], i) => { const c = (e.cont[i] || [0])[0], passou = Date.now() - e.em; if (c >= max - 1 && passou < per * 1000) ms = Math.max(ms, per * 1000 - passou + 300); });
  if (ms > maxEspera) throw new Error(`pausa:${Math.ceil(ms / 1000)}`);
  if (ms) await espera(ms);
}
async function pedir(politica, url, corpo, maxEspera) {
  await vez(politica, maxEspera);
  const r = await fetch(url, corpo ? { method: 'POST', headers: { ...CABECA, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(20e3) } : { headers: CABECA, signal: AbortSignal.timeout(20e3) });
  guardar(politica, r.headers);
  if (r.status === 429) { parado = Math.max(parado, Date.now() + (Number(r.headers.get('retry-after')) || 60) * 1000); gravar(); throw new Error(`pausa:${Math.ceil((parado - Date.now()) / 1000)}`); }
  if (!/json/.test(r.headers.get('content-type') || '')) throw new Error('verificacao'); // página de verificação no lugar da resposta
  const j = await r.json();
  if (!r.ok) throw new Error(j && j.error && j.error.code === 2 ? 'consulta' : 'site');
  return j;
}
// [Evasion|Evasion Rating] vira Evasion Rating; [Poison] vira Poison.
const texto = m => String(typeof m === 'string' ? m : m && m.description || '').replace(/\[([^\]|]*)\|([^\]]*)\]/g, '$2').replace(/\[([^\]]*)\]/g, '$1');
const MARCA = { implicitMods: ' (implicit)', runeMods: ' (rune)', enchantMods: ' (enchant)' };
function anuncio(r, posicao) {
  const it = r.item || {}, l = r.listing || {}, unico = it.rarity === 'Unique';
  if (!it.identified || !['Rare', 'Unique'].includes(it.rarity)) return null;
  const linhas = [], codigos = [];
  for (const k of ['runeMods', 'enchantMods', 'implicitMods', 'fracturedMods', 'explicitMods', 'desecratedMods']) for (const m of it[k] || []) for (const t of texto(m).split('\n')) if (t.trim()) { linhas.push(t.trim() + (MARCA[k] || '')); codigos.push(typeof m === 'object' && typeof m.hash === 'string' ? m.hash.replace(/^stat\./, '') : null); }
  if (!linhas.length) return null;
  const q = (it.properties || []).find(p => /Quality/.test(p.name)), qual = q && q.values && q.values[0] && /(\d+)/.exec(q.values[0][0]);
  const base = it.baseType || it.typeLine, nome = unico || it.name ? it.name || base : base;
  const p = l.price, moeda = p && ({ divine: 'divine', exalted: 'exalted', chaos: 'chaos' })[p.currency];
  return { id: typeof r.id === 'string' ? r.id : null, posicao, nome, base, linhas: linhas.map(x => x.replace(/ \((?:implicit|rune|enchant)\)$/, '')), marcadas: linhas, codigos, marcado: true, corrompido: Boolean(it.corrupted),
    topo: [`Rarity: ${it.rarity}`, nome, base, '--------', ...(qual ? [`Quality: +${qual[1]}%`, '--------'] : []), `Item Level: ${it.ilvl || 80}`].join('\n'),
    vendedor: l.account && l.account.name || null, online: Boolean(l.account && l.account.online), mensagem: typeof l.whisper === 'string' ? l.whisper.slice(0, 400) : null,
    preco: p && Number.isFinite(p.amount) ? { valor: p.amount, moeda: moeda || 'outra', nome: moeda ? undefined : String(p.currency || '') } : null };
}
// Baixa os `quantos` mais baratos e, se houver mais, os `quantos` mais caros dentro do teto de preço da busca: a melhor peça costuma estar perto do limite.
let fila = Promise.resolve(); // uma busca por vez, para o limite valer para todas
export function buscar(liga, query, outra) { const r = fila.then(() => buscarJa(liga, query, outra)); fila = r.catch(() => {}); return r; }
async function buscarJa(liga, query, outra) { // o site deixa baixar 50 lotes de 10 a cada 5 minutos: 100 anúncios por busca dá 5 buscas nesse tempo
  // outra = { query, sort }: a segunda metade vem em ordem do atributo que mais rende para a build, em vez de só a mais cara.
  const quantos = 50, url = `${SITE}/search/poe2/${encodeURIComponent(liga)}`, s = await pedir('busca', url, { query, sort: { price: 'asc' } });
  const lotes = [[s.id, (s.result || []).slice(0, quantos)]], vistos = new Set(lotes[0][1]);
  if ((s.total || 0) > quantos) { const d = await pedir('busca', url, outra || { query, sort: { price: 'desc' } }); lotes.push([d.id, (d.result || []).slice(0, quantos).filter(x => !vistos.has(x))]); }
  const out = []; let n = 0;
  for (const [q, ids] of lotes) for (let i = 0; i < ids.length; i += 10) {
    const f = await pedir('baixar', `${SITE}/fetch/${ids.slice(i, i + 10).join(',')}?query=${encodeURIComponent(q)}&realm=poe2`);
    for (const r of f.result || []) { const a = r && anuncio(r, ++n); if (a) out.push(a); }
  }
  return { total: s.total || 0, lidos: n, anuncios: out };
}
// Só os preços dos 10 mais baratos, para a janelinha: uma busca e um lote por item copiado.
export function precosDe(liga, query) { const r = fila.then(() => precosJa(liga, query)); fila = r.catch(() => {}); return r; }
async function precosJa(liga, query) {
  const s = await pedir('busca', `${SITE}/search/poe2/${encodeURIComponent(liga)}`, { query, sort: { price: 'asc' } }), ids = (s.result || []).slice(0, 10); if (!ids.length) return { total: 0, precos: [] };
  const f = await pedir('baixar', `${SITE}/fetch/${ids.join(',')}?query=${encodeURIComponent(s.id)}&realm=poe2`);
  return { total: s.total || ids.length, precos: (f.result || []).map(r => r && r.listing && r.listing.price).filter(p => p && Number.isFinite(p.amount) && p.amount > 0).map(p => ({ valor: p.amount, moeda: String(p.currency || '') })) };
}
// ---------- ofertas do "Melhorar" ----------
// Quais resultados ler: os primeiros da ordem pedida e o resto espalhado pela lista inteira. O melhor negócio costuma estar no meio, não nas pontas.
export function amostra(ids, lotes, pulo = 0) {
  const n = lotes * 10; if (ids.length <= n) return pulo ? [] : ids;
  const topo = Math.ceil(n / 2), resto = ids.slice(topo), q = n - topo, passo = resto.length / q, meio = Array.from({ length: q }, (_, i) => resto[Math.floor(i * passo)]);
  if (!pulo) return [...new Set([...ids.slice(0, topo), ...meio])];
  const vistos = new Set(amostra(ids, lotes)); return ids.filter(x => !vistos.has(x)).slice((pulo - 1) * n, pulo * n);
}
export function buscarOfertas(liga, query, ordem, lotes, pulo) { const r = fila.then(() => ofertasJa(liga, query, ordem, lotes, pulo)); fila = r.catch(() => {}); return r; }
async function ofertasJa(liga, query, ordem, lotes = 2, pulo = 0) {
  const s = await pedir('busca', `${SITE}/search/poe2/${encodeURIComponent(liga)}`, { query, sort: ordem || { price: 'asc' } }, 65e3), ids = amostra((s.result || []).filter(x => typeof x === 'string'), lotes, pulo), out = []; let n = 0;
  for (let i = 0; i < ids.length; i += 10) { const f = await pedir('baixar', `${SITE}/fetch/${ids.slice(i, i + 10).join(',')}?query=${encodeURIComponent(s.id)}&realm=poe2`, null, 65e3); for (const r of f.result || []) { n++; const a = r && r.listing && anuncio(r, n); if (a && a.id) out.push({ ...a, visto: Date.now() }); } }
  return { total: s.total || 0, lidos: n, anuncios: out };
}
// O anúncio ainda existe? Devolve o anúncio de agora, ou null se saiu.
export function conferir(id) { const r = fila.then(async () => { const f = await pedir('baixar', `${SITE}/fetch/${encodeURIComponent(id)}?realm=poe2`), x = (f.result || [])[0]; return x && x.listing && x.id === id ? anuncio(x, 1) : null; }); fila = r.catch(() => {}); return r; }
export const _teste = { anuncio, texto, ler };
