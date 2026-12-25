// Conversa com o poe.ninja: link do personagem -> build em XML, e preços atuais em Divine.
// Links de build do Path of Building: só os sites da lista SITES_POB. Do link aproveita só o código da build, nunca o endereço inteiro.
import { inflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
const BASE = 'https://poe.ninja/poe2/', MAX_CODIGO = 2e6, MAX_XML = 12e6, MAX_PRECOS = 8e6;

const parte = s => { let t; try { t = decodeURIComponent(s); } catch { return null; } return /^[\p{L}\p{N}_#. -]{1,60}$/u.test(t) && !/^\.+$/.test(t) ? t : null; };
export function lerLink(texto) {
  let u; try { u = new URL(String(texto).trim()); } catch { return null; }
  if (u.protocol !== 'https:' || !['poe.ninja', 'www.poe.ninja'].includes(u.hostname) || u.port || u.username) return null;
  const p = u.pathname.split('/').filter(Boolean);
  if (p[0] !== 'poe2') return null;
  // /poe2/profile/<conta>/<liga>/character/<nome>  ou  /poe2/builds/<liga>/character/<conta>/<nome>
  let conta, liga, nome;
  if (p[1] === 'profile' && p[4] === 'character') [conta, liga, nome] = [p[2], p[3], p[5]];
  else if (p[1] === 'builds' && p[3] === 'character') [liga, conta, nome] = [p[2], p[4], p[5]];
  else return null;
  if (!conta || !liga || !nome) return null;
  [conta, liga, nome] = [conta, liga, nome].map(parte);
  return conta && liga && nome ? { conta: conta.replace('#', '-'), liga, nome } : null;
}
// Sites em que se compartilha uma build do Path of Building: de onde vem o código de cada um.
const SITES_POB = { 'pobb.in': [/^\/([\w-]{4,40})\/?$/, id => `https://pobb.in/pob/${id}`], 'poe.ninja': [/^\/poe2\/pob\/([\w-]{1,40})\/?$/, id => `https://poe.ninja/poe2/pob/raw/${id}`],
  'maxroll.gg': [/^\/poe2\/pob\/([\w-]{4,40})\/?$/, id => `https://maxroll.gg/poe2/api/pob/${id}`], 'poe2db.tw': [/^(?:\/[a-z]{2})?\/pob\/([\w-]{4,40})\/?$/, id => `https://poe2db.tw/pob/${id}/raw`] };
// O que a pessoa colou: personagem do poe.ninja, link de PoB ou o próprio código do PoB.
export function lerEntrada(texto) {
  const t = String(texto).trim(), ninja = lerLink(t);
  if (ninja) return { tipo: 'ninja', ...ninja };
  if (/^https?:/i.test(t)) {
    let u; try { u = new URL(t); } catch { return null; }
    const s = u.protocol === 'https:' && !u.port && !u.username && Object.hasOwn(SITES_POB, u.hostname.replace(/^www\./, '')) && SITES_POB[u.hostname.replace(/^www\./, '')], m = s && s[0].exec(u.pathname);
    return m ? { tipo: 'pob', url: s[1](m[1]), nome: null, liga: '' } : null;
  }
  return t.length > 200 && t.length <= MAX_CODIGO && /^[\w+/=-]+$/.test(t) ? { tipo: 'codigo', codigo: t, nome: null, liga: '' } : null;
}
async function baixar(url, limite) {
  const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!r.ok) throw Object.assign(new Error('http'), { status: r.status });
  const partes = []; let n = 0;
  for await (const b of r.body) { n += b.length; if (n > limite) throw new Error('resposta grande demais'); partes.push(b); }
  return Buffer.concat(partes);
}
export async function baixarXml(e) {
  const url = e.tipo === 'pob' ? e.url : `${BASE}pob/raw/profile/code/${[e.conta, e.liga, e.nome].map(x => encodeURIComponent(x || '')).join('/')}`;
  const codigo = e.tipo === 'codigo' ? e.codigo : (await baixar(url, MAX_CODIGO)).toString('utf8').trim();
  if (!/^[\w+/=-]+$/.test(codigo)) throw new Error('código inválido');
  const xml = inflateSync(Buffer.from(codigo.replace(/-/g, '+').replace(/_/g, '/'), 'base64'), { maxOutputLength: MAX_XML }).toString('utf8');
  if (/<PathOfBuilding>/.test(xml.slice(0, 300))) throw Object.assign(new Error('poe1'), { poe1: true });
  if (!/<PathOfBuilding2>/.test(xml.slice(0, 300)) || /<!(DOCTYPE|ENTITY)/i.test(xml)) throw new Error('build inválida');
  return xml;
}

// Preços: únicos e suportes de linhagem da liga, em Divine. Guardados por 2 horas.
const guardados = new Map();
// Quantos Exalted e Chaos valem 1 Divine.
function cambioDe(core) {
  const r = core && core.primary === 'divine' && core.rates;
  return r && r.exalted > 0 && r.chaos > 0 ? { exalted: Number(r.exalted), chaos: Number(r.chaos) } : null;
}
export async function precos(ligaUrl) {
  if (process.env.PQP_PRECOS_TESTE) return { ...JSON.parse(readFileSync(process.env.PQP_PRECOS_TESTE, 'utf8')), em: Date.now() }; // só os testes
  const g = guardados.get(ligaUrl);
  if (g && Date.now() - g.em < 2 * 3600e3) return g;
  const ligas = JSON.parse(await baixar(BASE + 'api/data/index-state', MAX_PRECOS)).economyLeagues || [];
  const liga = ligas.find(l => l.url === ligaUrl) || ligas.find(l => l.indexed && !l.hardcore) || ligas[0];
  if (!liga) throw new Error('sem liga');
  const q = encodeURIComponent(liga.name), out = {};
  const por = (k, v) => { if (Number.isFinite(v) && v >= 0 && (out[k] === undefined || v < out[k])) out[k] = Math.round(v * 1000) / 1000; };
  await Promise.all(['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueJewels'].map(async t => {
    for (const l of JSON.parse(await baixar(`${BASE}api/economy/stash/current/item/overview?league=${q}&type=${t}`, MAX_PRECOS)).lines || []) {
      if (typeof l.name !== 'string') continue;
      por(l.name + '|' + l.baseType, l.primaryValue); por(l.name, l.primaryValue);
    }
  }));
  const lin = JSON.parse(await baixar(`${BASE}api/economy/exchange/current/overview?league=${q}&type=LineageSupportGems`, MAX_PRECOS));
  const nomes = new Map((lin.items || []).map(i => [i.id, i.name]));
  for (const l of lin.lines || []) if (nomes.has(l.id)) por(nomes.get(l.id), l.primaryValue);
  const r = { em: Date.now(), liga: liga.displayName || liga.name, mercado: liga.name, cambio: cambioDe(lin.core), itens: out };
  guardados.set(ligaUrl, r);
  return r;
}

// Preços do que cai nos mapas e não depende de atributo: moedas, runas, essências, gemas e todos os únicos. Só quando a pessoa abre "Quanto vale meu item".
const TROCA = ['Currency', 'Fragments', 'Runes', 'Essences', 'Expedition', 'Delirium', 'Ritual', 'Abyss', 'Idols', 'SoulCores', 'Breach', 'UncutGems', 'Verisium'];
const OUTROS_UNICOS = ['UniqueFlasks', 'UniqueCharms', 'UniqueTablets', 'UniqueSanctumRelics'];
const guardadosTudo = new Map();
export async function precosDeTudo(ligaUrl) {
  const base = await precos(ligaUrl), g = guardadosTudo.get(base.mercado);
  if (g && Date.now() - g.em < 2 * 3600e3) return g;
  const q = encodeURIComponent(base.mercado), itens = { ...base.itens }; let falhou = 0;
  const por = (k, v) => { if (typeof k === 'string' && Number.isFinite(v) && v >= 0) itens[k] = Math.round(v * 1e6) / 1e6; };
  const seguro = f => f().catch(() => { falhou++; });
  await Promise.all([...TROCA.map(t => seguro(async () => {
    const j = JSON.parse(await baixar(`${BASE}api/economy/exchange/current/overview?league=${q}&type=${t}`, MAX_PRECOS)), nomes = new Map((j.items || []).map(i => [i.id, i.name]));
    for (const l of j.lines || []) por(nomes.get(l.id), l.primaryValue);
  })), ...OUTROS_UNICOS.map(t => seguro(async () => {
    for (const l of JSON.parse(await baixar(`${BASE}api/economy/stash/current/item/overview?league=${q}&type=${t}`, MAX_PRECOS)).lines || []) { por(l.name + '|' + l.baseType, l.primaryValue); por(l.name, l.primaryValue); }
  }))]);
  const r = { ...base, em: Date.now(), itens, faltou: falhou };
  if (!falhou) guardadosTudo.set(base.mercado, r);
  return r;
}
