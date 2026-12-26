// "Quero exatamente isto": a pessoa diz o que o personagem precisa ter e o app procura quem dá aquilo em todas as fontes (grilo-pedidos.lua).
// Aqui ficam a fila, a divisão em partes, a união das respostas e a conferência de anúncios. Nada é procurado no mercado sem clique.
import { writeFile, readFile, rm } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { cpus, freemem } from 'node:os';
import { createHash } from 'node:crypto';

const lista = x => Array.isArray(x) ? x : [], hash = t => createHash('sha256').update(JSON.stringify(t)).digest('hex').slice(0, 16);
export const IDS = ['movimento', 'imune_congelamento', 'imune_lentidao', 'imune_choque', 'imune_queimadura', 'imune_sangramento', 'imune_veneno', 'imune_atordoamento', 'imune_maim', 'imune_hinder', 'imune_corrupted_blood', 'res_fogo', 'res_frio', 'res_raio', 'res_caos', 'forca', 'destreza', 'inteligencia', 'vida', 'escudo', 'mana', 'armadura', 'evasao', 'desvio', 'bloqueio', 'espirito', 'regenVida', 'dano', 'vidaEfetiva'];
const ONDE = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Ring 3', 'Belt', 'Anel', 'Arma', 'Joia'];
const PRESERVA = ['vidaEfetiva', 'vida', 'escudo', 'armadura', 'evasao', 'desvio', 'res_fogo', 'res_frio', 'res_raio', 'res_caos', 'espiritoLivre', 'espirito', 'mana', 'bloqueio', 'movimento', 'regenVida', 'dano'];
const num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : null;

export function lerPedido(q) {
  const ex = [];
  for (const e of lista(q.exigencias).slice(0, 6)) {
    if (!e || typeof e !== 'object') continue;
    const onde = ONDE.includes(e.onde) ? e.onde : undefined, tipo = e.tipo === 'preferencial' ? 'preferencial' : 'obrigatorio', min = num(e.min, -100, 1e7);
    if (IDS.includes(e.id)) { if (/^imune_/.test(e.id) || min !== null) ex.push({ id: e.id, onde, tipo, min: min ?? 100 }); }
    else if (typeof e.linha === 'string' && /^[\w\s%#+().,:'’/-]{4,160}$/.test(e.linha.trim())) ex.push({ linha: e.linha.trim(), onde, tipo, min: min ?? 1 });
  }
  if (!ex.length) return null;
  const pres = Array.isArray(q.preservar) ? [...new Set(q.preservar.filter(x => PRESERVA.includes(x)))] : undefined;
  return { exigencias: ex, ...(pres ? { preservar: pres } : {}), folga: num(q.folga, 0, 50) ?? 3, travados: [...new Set(lista(q.travados).filter(x => ONDE.includes(x)))], arvore: q.arvore !== false, unicos: q.unicos !== false };
}
// Junta o que cada parte mediu. A ordem é a do pedido: atende tudo, não perde nada do que era para preservar, e depois a nota (menos perda de dano).
export function unir(partes) {
  const a = partes[0], vistas = new Set(), sol = [];
  for (const p of partes) for (const s of lista(p.solucoes)) { const k = lista(s.trocas).map(t => `${t.slot || t.no}|${t.tipo}|${t.nome}|${lista(t.texto)}`).sort().join('/'); if (!vistas.has(k)) { vistas.add(k); sol.push(s); } }
  sol.sort((x, y) => (y.atende - x.atende) || (!lista(y.perdas).length - !lista(x.perdas).length) || y.nota - x.nota);
  const boas = sol.filter(s => s.atende && !lista(s.perdas).length), base = boas.length ? boas : sol.filter(s => s.atende);
  const marca = (s, t) => { if (s) (s.marcas ??= []).push(t); };
  marca([...base].sort((x, y) => y.dano - x.dano)[0], 'menor perda de dano');
  marca([...base].sort((x, y) => lista(x.trocas).length - lista(y.trocas).length || y.dano - x.dano)[0], 'menos trocas');
  marca(base.filter(s => lista(s.trocas).every(t => t.tipo === 'runa' || t.tipo === 'uncao' || t.tipo === 'ponto')).sort((x, y) => y.dano - x.dano)[0], 'sem trocar nenhuma peça');
  marca([...base].sort((x, y) => y.vida - x.vida)[0], 'mais vida efetiva');
  return { ...a, solucoes: sol.slice(0, 12), medidas: partes.reduce((n, p) => n + (p.medidas || 0), 0), semTempo: partes.reduce((n, p) => n + (p.semTempo || 0), 0), voltou: partes.every(p => p.voltou) };
}
export function criarPedidos({ PERS, rodarLua, precos, lerPersonagem, buscarMercado, salvarNovo }) {
  const trabalhos = new Map(); let ocupado = null;
  const processos = () => Math.max(1, Math.min(4, Math.floor(cpus().length / 3), Math.floor(freemem() / 1.2e9)));
  const principal = p => (p.habilidades.find(h => h.principal) || {}).gema;
  async function lua(p, pedido, nome) {
    const arq = join(PERS, `${p.id}-pd${nome}-${Math.random().toString(36).slice(2, 7)}`);
    try {
      await writeFile(arq + '.pedido', JSON.stringify({ ...pedido, principal: principal(p) }));
      if (!await rodarLua(['grilo-otimizar.lua', 'anuncios', join(PERS, p.id + '.xml'), arq + '.pedido', arq + '.tmp'], 420e3) || !existsSync(arq + '.tmp')) return null;
      return JSON.parse(await readFile(arq + '.tmp', 'utf8'));
    } finally { await Promise.all(['.pedido', '.tmp'].map(x => rm(arq + x, { force: true }))); }
  }
  const limpo = s => ({ ...s, trocas: lista(s.trocas).map(({ cru, ...t }) => t) });
  function resposta(t) {
    if (t.estado !== 'pronto') return { estado: t.estado, id: t.id, segundos: Math.round((Date.now() - t.inicio) / 1000), erro: t.erro };
    return { estado: 'pronto', id: t.id, ...t.r, solucoes: lista(t.r.solucoes).map(limpo), precosEm: t.precosEm };
  }
  async function andar(t) {
    try {
      let itens = {}; try { const x = await precos(t.p.liga); itens = x.itens; t.precosEm = x.em; t.cambio = x.cambio; } catch { /* sem preços: os únicos entram todos, sem valor */ }
      const n = processos(), l = (await Promise.all(Array.from({ length: n }, (_, i) => lua(t.p, { ofertas: 'melhoria', ...t.o, precos: itens, parte: [i + 1, n], tempo: 90 }, i)))).filter(Boolean);
      if (!l.length || l.some(x => !x.voltou)) throw new Error('conta');
      t.r = { ...unir(l), incompleto: l.length < n }; t.estado = 'pronto'; t.fim = Date.now();
    } catch (e) { console.error('Pedido:', e.message); t.estado = 'erro'; t.erro = 'O cálculo falhou. Tente de novo.'; }
  }
  const acha = (id, i) => { const t = trabalhos.get(id); return t && t.estado === 'pronto' && Number.isInteger(i) && t.r.solucoes[i] ? [t, t.r.solucoes[i]] : [null]; };
  return {
    pedir(p, q) {
      const o = lerPedido(q); if (!o) return [400, 'Diga pelo menos uma coisa que o personagem precisa ter.'];
      const xml = join(PERS, p.id + '.xml'), id = hash([p.id, existsSync(xml) && statSync(xml).mtimeMs, principal(p), o]), v = trabalhos.get(id);
      if (v && v.estado !== 'erro') return [200, resposta(v)];
      if (ocupado) return [429, 'Já estou procurando um pedido. Espere terminar.'];
      const t = { id, p, o, estado: 'calculando', inicio: Date.now() }; trabalhos.set(id, t); if (trabalhos.size > 12) trabalhos.delete(trabalhos.keys().next().value);
      ocupado = t; andar(t).finally(() => { ocupado = null; }); return [202, resposta(t)];
    },
    ver(id) { const t = trabalhos.get(id); return t ? [200, resposta(t)] : [404, 'Faça o pedido de novo.']; },
    // Anúncios (da consulta com clique ou da página colada) medidos com o resto da solução já vestido, contra o pedido inteiro.
    async conferir(id, i, slot, anuncios) {
      const [t, s] = acha(id, i); if (!t || !lista(s.trocas).some(x => x.slot === slot)) return [404, 'Faça o pedido de novo.'];
      const r = await lua(t.p, { ofertas: 'melhoria', ...t.o, conferir: slot, base: s.trocas.map(({ slot: sl, cru, no, sai }) => ({ slot: sl, cru, no, sai })), itens: anuncios.map(a => ({ topo: a.topo, linhas: a.marcadas || a.linhas, corrompido: a.corrompido })) }, 'c');
      if (!r) return [500, 'Não consegui medir os anúncios.'];
      t.achados ??= new Map(); const itens = r.itens.map((x, k) => { const { cru, ...y } = x; const cod = hash([slot, cru || k]); if (cru) t.achados.set(cod, { slot, cru, nome: anuncios[k].nome }); return { ...y, cod, anuncio: (({ marcadas, topo, ...a }) => a)(anuncios[k]) }; });
      return [200, { itens: itens.sort((a, b) => (b.atende === true) - (a.atende === true) || (!lista(b.perdas).length && !b.erro) - (!lista(a.perdas).length && !a.erro) || (b.nota ?? -99) - (a.nota ?? -99)) }];
    },
    async mercado(id, i, slot, liga, consulta) {
      let r; try { r = await buscarMercado(liga, consulta); } catch (e) { const m = /^pausa:(\d+)/.exec(e.message); return [503, m ? `Para o mercado não bloquear, espere ${m[1]} segundos antes de buscar de novo.` : 'O mercado não respondeu direito. Tente de novo daqui a pouco.']; }
      if (!r.anuncios.length) return [200, { total: r.total || 0, itens: [] }];
      const [c, x] = await this.conferir(id, i, slot, r.anuncios); return c === 200 ? [200, { total: r.total, lidos: r.lidos, ...x }] : [c, x];
    },
    // "Já equipei": o personagem muda de verdade, e tudo é calculado de novo em cima dele. O de antes continua guardado.
    async equipar(p, q) {
      let trocas = null, nomes = [];
      if (q.pedido) { const [t, s] = acha(String(q.pedido), q.solucao); if (!t || t.p.id !== p.id) return [404, 'Faça o pedido de novo.'];
        const so = Array.isArray(q.so) ? q.so : null, l = s.trocas.filter((x, k) => !so || so.includes(k));
        trocas = l.map(x => { const an = q.anuncios && t.achados && t.achados.get(q.anuncios[x.slot]); return an ? { slot: an.slot, cru: an.cru } : { slot: x.slot, cru: x.cru, no: x.no, sai: x.sai }; }); nomes = l.map(x => ({ slot: x.slot, nome: x.nome, tipo: x.tipo })); }
      else if (Array.isArray(q.trocas)) { trocas = q.trocas.slice(0, 12); nomes = trocas.map(x => ({ slot: x.slot, nome: x.nome })); }
      if (!trocas || !trocas.length) return [400, 'Não há troca para fazer.'];
      const r = await lua(p, { ofertas: 'equipar', trocas }, 'e'); if (!r || typeof r.xml !== 'string') return [500, 'Não consegui vestir esta troca no personagem.'];
      return salvarNovo(p, r.xml, nomes, r);
    }
  };
}
