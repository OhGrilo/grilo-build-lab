// As três ofertas do "Melhorar a build atual". Quatro passos separados: descobrir o que procurar, consultar o mercado, medir cada anúncio no
// personagem inteiro (Path of Building) e escolher. A escolha (motor/ofertas.js) é refeita sem consultar de novo quando só muda um limite.
import { writeFile, readFile, rm } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cpus, freemem } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { buscarOfertas, conferir } from './mercado.mjs';
const O = createRequire(import.meta.url)('../motor/ofertas.js');
const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 20), lista = x => Array.isArray(x) ? x : [];
const PASSADA = 14, LOTES = q => q.faixa === 'maximo' && q.raridade === 'rara' ? 4 : 2, FUNDO = 2, // sem teto há milhares de anúncios: lê o dobro
  VALE_BUSCA = 10 * 60e3, PLATAFORMA = 'PC';
const POSICAO = /^(?:Weapon [12]|Helmet|Body Armour|Gloves|Boots|Amulet|Ring [123]|Belt|Joia)$/;
const trabalhos = new Map(), buscas = new Map(), medidas = new Map(), candidatos = new Map();
const limitar = (m, n) => { while (m.size > n) m.delete(m.keys().next().value); };
const num = (v, min, max) => Number.isFinite(v) && v >= min && v <= max ? v : null;

// O pedido vira só valores conhecidos: nada dele é usado como caminho, comando ou texto de busca.
export function lerPedido(q) {
  const o = q.orcamento && typeof q.orcamento === 'object' ? { valor: num(q.orcamento.valor, 0, 1e7), moeda: ['divine', 'exalted', 'chaos'].includes(q.orcamento.moeda) ? q.orcamento.moeda : 'divine' } : null;
  const min = {}; for (const k of ['fogo', 'frio', 'raio', 'caos']) { const v = num((q.minimos || {})[k], -60, 90); if (v !== null) min[k] = v; }
  const pos = l => [...new Set(lista(l).filter(s => typeof s === 'string' && POSICAO.test(s)))].slice(0, 12);
  return { orcamento: o && o.valor !== null ? o : null, pct: num(q.pct, 1, 100) ?? O.PADRAO.pct, tetoMedio: num(q.tetoMedio, 0, 1e6), ganhoMinimo: num(q.ganhoMinimo, 0, 50) ?? O.PADRAO.ganhoMinimo, extraMinimo: num(q.extraMinimo, 0, 100) ?? O.PADRAO.extraMinimo, perdaVida: num(q.perdaVida, 0, 90) ?? O.PADRAO.perdaVida,
    objetivo: Object.hasOwn(O.OBJETIVOS, q.objetivo) ? q.objetivo : 'dano', minimos: min, travados: pos(q.travados), posicoes: pos(q.posicoes), soUnicos: q.soUnicos === true };
}
export function criar({ PERS, rodarLua, precos }) {
  const processos = () => Math.max(1, Math.min(3, Math.floor(cpus().length / 3), Math.floor(freemem() / 1.2e9)));
  async function lua(p, pedido, nome) {
    const arq = join(PERS, `${p.id}-of${nome}-${Math.random().toString(36).slice(2, 7)}`);
    try {
      await writeFile(arq + '.pedido', JSON.stringify({ ...pedido, principal: (p.habilidades.find(h => h.principal) || {}).gema }));
      if (!await rodarLua(['grilo-otimizar.lua', 'anuncios', join(PERS, p.id + '.xml'), arq + '.pedido', arq + '.tmp'], 240e3) || !existsSync(arq + '.tmp')) return null;
      return JSON.parse(await readFile(arq + '.tmp', 'utf8'));
    } finally { await Promise.all(['.pedido', '.tmp'].map(x => rm(arq + x, { force: true }))); }
  }
  const fichaDe = p => { const x = join(PERS, p.id + '.xml'); return [p.id, existsSync(x) ? statSync(x).mtimeMs : 0, (p.habilidades.find(h => h.principal) || {}).gema]; };
  async function acharCandidatos(p, o, tabela) {
    const k = hash([fichaDe(p), o.objetivo, tabela.liga, Math.floor((tabela.em || 0) / 6 / 3600e3)]); if (candidatos.has(k)) return candidatos.get(k);
    const todas = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Ring 3', 'Belt', 'Joia'], n = processos();
    const grupos = Array.from({ length: n }, (_, i) => todas.filter((_, j) => j % n === i));
    const l = await Promise.all(grupos.map((g, i) => lua(p, { ofertas: 'candidatos', objetivo: o.objetivo, precos: tabela.itens, posicoes: g }, 'c' + i)));
    if (l.every(x => !x)) return null;
    const bons = l.filter(Boolean), r = { ...bons[0], posicoes: bons.flatMap(x => lista(x.posicoes)), unicos: bons.flatMap(x => lista(x.unicos)).sort((a, b) => b.valor - a.valor), incompleto: bons.length < l.length };
    if (!r.incompleto) { candidatos.set(k, r); limitar(candidatos, 6); }
    return r;
  }
  // Mede só o que ainda não foi medido nesta ficha.
  async function medir(t, anuncios) {
    const base = fichaDe(t.p), chave = a => hash([base, a.topo, a.marcadas, a.corrompido, a.slot]), falta = anuncios.filter(a => !medidas.has(chave(a)));
    if (falta.length) {
      const n = Math.min(processos(), Math.ceil(falta.length / 12)), grupos = Array.from({ length: n }, (_, i) => falta.filter((_, j) => j % n === i));
      const l = await Promise.all(grupos.map((g, i) => lua(t.p, { ofertas: 'simular', itens: g.map(a => ({ topo: a.topo, linhas: a.marcadas, corrompido: a.corrompido, slot: a.slot })) }, 's' + i)));
      l.forEach((r, i) => {
        // A conta tem de voltar ao personagem de antes: se não voltou, nenhum número deste grupo vale.
        if (!r || !r.voltou) { t.falhaConta = true; return; }
        t.hoje = r.hoje; t.falta0 = r.falta0; t.nivel = r.nivel; t.pecas = r.pecas;
        grupos[i].forEach((a, j) => medidas.set(chave(a), { sim: r.itens[j], base: { hoje: r.hoje, falta0: r.falta0, nivel: r.nivel, pecas: r.pecas } }));
      });
      limitar(medidas, 1500);
    }
    for (const a of anuncios) { const m = medidas.get(chave(a)); if (m) { a.sim = m.sim; if (!t.hoje) Object.assign(t, m.base); } }
  }
  // Quem escolheu só um anel quer aquele; quem escolheu os dois (ou nenhum) quer o melhor lugar.
  const slotDe = (s, o) => o.posicoes.filter(x => x.split(' ')[0] === s.split(' ')[0]).length === 1 ? s : /^Ring/.test(s) ? 'Anel' : /^Weapon/.test(s) ? 'Arma' : s;
  function contexto(t, o) { return { nivel: t.nivel, falta0: t.falta0, objetivo: o.objetivo, minimos: o.minimos, perdaVida: o.perdaVida, ganhoMinimo: o.ganhoMinimo, travados: o.travados, build: t.pecas, habilidades: t.p.habilidades.map(h => h.gema), comSuporte: t.p.habilidades.filter(h => (h.suportes || []).length).map(h => h.gema) }; }
  async function pacotes(t) {
    const o = t.o, c = contexto(t, o), av = [...t.anuncios.values()].filter(a => a.sim).map(a => O.avaliarAnuncio(a.sim, a, t.hoje, c)), pares = O.paresPara(av); t.pares = [];
    if (!pares.length) return;
    const usados = [...new Set(pares.flatMap(x => [x.a.id, x.b.id]))], itens = usados.map(id => t.anuncios.get(id));
    const r = await lua(t.p, { ofertas: 'simular', soPares: true, itens: itens.map(a => ({ topo: a.topo, linhas: a.marcadas, corrompido: a.corrompido })), pares: pares.map(x => ({ a: usados.indexOf(x.a.id) + 1, b: usados.indexOf(x.b.id) + 1, slotA: x.a.slot, slotB: x.b.slot })) }, 'p');
    if (r && r.voltou) t.pares = pares.map((x, i) => ({ a: x.a.id, b: x.b.id, slotA: x.a.slot, slotB: x.b.slot, fato: r.pares[i] }));
  }
  async function consultar(t, alvo) {
    for (const q of alvo) {
      const lotes = LOTES(q), pulo = q.pulo || 0, k = hash([t.tabela.mercado, PLATAFORMA, q.consulta, q.ordem || null, lotes, pulo]), g = buscas.get(k);
      let r = g && Date.now() - g.em < VALE_BUSCA ? g.r : null;
      if (!r) try { try { r = await buscarOfertas(t.tabela.mercado, q.consulta, q.ordem, lotes, pulo); } catch (e) { if (e.message !== 'consulta' || !q.ordem) throw e; r = await buscarOfertas(t.tabela.mercado, q.consulta, null, lotes, pulo); q.semOrdem = true; } /* o site recusou a ordem: tenta pela de preço */ buscas.set(k, { em: Date.now(), r }); limitar(buscas, 200); } catch (e) {
        const m = /^pausa:(\d+)/.exec(e.message);
        if (m || e.message === 'verificacao') { t.pausa = m ? { segundos: Number(m[1]), ate: Date.now() + m[1] * 1000 } : { verificacao: true }; break; }
        q.estado = 'falhou'; t.feitas++; continue; // uma consulta recusada não derruba as outras
      }
      // nenhum exemplar com as linhas que a build usa: procura qualquer um, uma vez só
      if (!r.total && q.larga) { q.consulta = q.larga; q.larga = q.ordem = undefined; q.semFiltro = true; alvo.push(q); continue; }
      q.estado = 'feita'; q.total = r.total; q.lidos = (pulo ? q.lidos : 0) + r.lidos; q.uteis = (pulo ? q.uteis : 0) + r.anuncios.length; t.feitas++;
      for (const a of r.anuncios) if (!(q.nome && a.nome !== q.nome) && !t.anuncios.has(a.id)) t.anuncios.set(a.id, { ...a, slot: slotDe(q.slot, t.o), raridade: q.raridade, faixa: q.faixa });
    }
  }
  // Acabaram as buscas: as que ainda têm anúncio não lido vão mais fundo, começando pelas que já acharam peça boa.
  const fundo = t => { const boas = new Set([...t.anuncios.values()].filter(a => a.sim).map(a => O.avaliarAnuncio(a.sim, a, t.hoje, contexto(t, t.o))).filter(a => a.classe === 'equipar').map(a => a.slot + a.raridade)), v = q => [...boas].some(b => b.startsWith(q.slot) && b.endsWith(q.raridade)) ? 0 : 1;
    return t.fila.filter(q => q.estado === 'feita' && Math.min(100, q.total) > q.lidos && (q.pulo || 0) < FUNDO).sort((a, b) => v(a) - v(b)); };
  async function andar(t) {
    try {
      if (!t.manual) {
        t.passo = 'candidatos';
        t.tabela = await precos(t.p.liga);
        t.cand ??= await acharCandidatos(t.p, t.o, t.tabela);
        if (!t.cand) throw new Error('conta');
        t.hoje ??= t.cand.hoje; t.falta0 ??= t.cand.falta0; t.nivel ??= t.cand.nivel;
        t.fila ??= O.consultas(t.cand, { ...t.o, orcamento: t.o.orcamento ? O.emDivine(t.o.orcamento, t.tabela.cambio) ?? (t.o.orcamento.valor === 0 ? 0 : null) : null, cambio: t.tabela.cambio }).map(x => ({ ...x, estado: 'pendente' }));
        t.passo = 'mercado'; t.pausa = null; const falta = t.fila.filter(x => x.estado !== 'feita'), alvo = (falta.length ? falta : fundo(t).map(x => { x.pulo = (x.pulo || 0) + 1; x.estado = 'pendente'; return x; })).slice(0, PASSADA); t.feitas = 0; t.aFazer = alvo.length;
        await consultar(t, alvo);
      } else { try { t.tabela = await precos(t.p.liga); } catch { t.tabela = { cambio: null, em: Date.now(), liga: '' }; } }
      t.passo = 'medindo'; await medir(t, [...t.anuncios.values()].filter(a => !a.sim));
      if (!t.hoje) throw new Error('conta');
      if (!t.anuncios.size && t.fila && !t.pausa && t.fila.some(x => x.estado === 'falhou')) throw new Error('mercado');
      t.passo = 'pacotes';
      if (!t.manual && !t.pausa && !t.ajudou) {
        const c = contexto(t, t.o), av = [...t.anuncios.values()].filter(a => a.sim).map(a => O.avaliarAnuncio(a.sim, a, t.hoje, c)), q = O.ajudaPara(av, { ...t.o, orcamento: t.o.orcamento ? O.emDivine(t.o.orcamento, t.tabela.cambio) : null, cambio: t.tabela.cambio }, t.nivel).map(x => ({ ...x, estado: 'pendente' }));
        if (q.length) { t.ajudou = true; t.fila.push(...q); await consultar(t, q); await medir(t, [...t.anuncios.values()].filter(a => !a.sim)); }
      }
      await pacotes(t);
      t.estado = 'pronto'; t.fim = Date.now();
    } catch (e) { console.error('Ofertas:', e.message); t.estado = 'erro'; t.erro = e.message === 'conta' ? 'O cálculo falhou. Tente de novo.' : e.message === 'mercado' ? 'O mercado não respondeu a nenhuma busca. Tente de novo em um minuto, ou cole a página do mercado.' : 'Não consegui os preços do poe.ninja agora. Tente de novo em um minuto, ou cole a página do mercado.'; }
  }
  const publico = a => { const { sim, marcadas, topo, codigos, marcado, build, ...x } = a; return x; };
  function resposta(t, o) {
    if (t.estado !== 'pronto') return { estado: t.estado, id: t.id, passo: t.passo, feitas: t.feitas || 0, aFazer: t.aFazer || 0, segundos: Math.round((Date.now() - t.inicio) / 1000), erro: t.erro };
    const c = contexto(t, o), av = [...t.anuncios.values()].map(a => a.sim ? O.avaliarAnuncio(a.sim, a, t.hoje, c) : { ...a, erro: 'conta', classe: 'fora', motivos: ['A conta deste anúncio falhou.'] });
    const cambio = t.tabela.cambio, orc = o.orcamento ? O.emDivine(o.orcamento, cambio) ?? (o.orcamento.valor === 0 ? 0 : null) : null;
    const e = O.escolher(av, { orcamento: orc, pct: o.pct, tetoMedio: o.tetoMedio, extraMinimo: o.extraMinimo, cambio, soUnicos: o.soUnicos, media: x => x.item && x.item.raridade === 'UNIQUE' && t.tabela.itens ? t.tabela.itens[`${x.item.nome}|${x.base}`] || t.tabela.itens[x.item.nome] || null : null });
    if (o.orcamento && orc === null) e.avisos.push('Não há cotação para converter o seu dinheiro em Divine: as faixas usam só a referência dos preços encontrados.');
    const de = x => x && av.find(y => y.id === x), porId = new Map(av.map(x => [x.id, x])), comPreco = x => ({ ...publico(x), custo: O.emDivine(x.preco, cambio) });
    const cartoes = Object.fromEntries(Object.entries(e.cartoes).map(([k, x]) => [k, { ...publico(x), substituta: de(x.substituta) ? comPreco(de(x.substituta)) : null }]));
    const pares = lista(t.pares).map(x => { const a = porId.get(x.a), b = porId.get(x.b); if (!a || !b || a.vendida || b.vendida || !x.fato || x.fato.erro) return null; const r = O.avaliarPar(x.fato, { ...a, slot: x.slotA }, { ...b, slot: x.slotB }, t.hoje, c), ca = O.emDivine(a.preco, cambio), cb = O.emDivine(b.preco, cambio); return r && { ...publico(r), pecas: [comPreco(a), comPreco(b)], custo: ca !== null && cb !== null ? ca + cb : null, meio: x.fato.meio ? { dps: x.fato.meio.dps, falta: x.fato.meio.falta } : null }; }).filter(x => x && x.classe === 'equipar').sort((a, b) => b.ganho - a.ganho).slice(0, 3);
    const outras = k => av.filter(x => x.classe === k && !x.vendida).sort((a, b) => b.ganho - a.ganho).slice(0, 8).map(comPreco);
    const porPosicao = {}; for (const x of av.filter(x => x.classe === 'equipar' && !x.vendida).sort((a, b) => b.ganho - a.ganho)) (porPosicao[x.slot] ??= []).length < 4 && porPosicao[x.slot].push(comPreco(x));
    const cob = t.manual ? { achados: t.achados || av.length, lidos: av.length, simulados: av.filter(x => !x.erro).length, validos: av.filter(x => x.classe === 'equipar').length, pendentes: 0, falhas: 0, linhas: [], parcial: true, semUnicos: false } : O.cobertura(t.fila, av);
    const lim = t.cand ? [...lista(t.cand.posicoes)].filter(x => Number.isFinite(x.teto)).sort((a, b) => b.teto - a.teto).slice(0, 4).map(x => ({ slot: x.slot, teto: 100 * (Math.exp(x.teto) - 1), modelo: x.modelo })) : [];
    return { estado: 'pronto', id: t.id, manual: Boolean(t.manual), hoje: t.hoje, ...e, semCambio: e.semCambio.slice(0, 4).map(publico), cartoes, proxima: e.proxima ? comPreco(e.proxima) : null, pacotes: pares, guardar: outras('guardar'), testar: outras('testar'), porPosicao, cobertura: cob, limitam: lim, objetivo: { id: o.objetivo, ...O.OBJETIVOS[o.objetivo], nota: undefined }, opcoes: o, cambio, cotacao: { fonte: 'poe.ninja', em: t.tabela.em, liga: t.tabela.liga }, plataforma: PLATAFORMA,
      restantes: t.manual ? 0 : t.fila.filter(x => x.estado === 'pendente').length, fundo: t.manual ? 0 : fundo(t).length, mantem: t.manual ? [] : [...new Map(t.fila.flatMap(q => lista(q.mantem).map(m => [q.slot + m.recurso, { slot: q.slot, ...m }]))).values()], semLinha: t.manual ? [] : t.fila.filter(q => q.semLinha && q.estado === 'feita').map(q => ({ nome: q.nome, linha: q.semLinha[0] })), semFiltro: t.manual ? [] : t.fila.filter(q => q.semFiltro && q.estado === 'feita').map(q => q.nome), pausa: t.pausa, falhaConta: Boolean(t.falhaConta), em: t.fim, unicosAvaliados: t.cand ? lista(t.cand.unicos).slice(0, 60).map(u => ({ nome: u.nome, slot: u.slot, preco: u.preco, dano: u.dano, vida: u.vida, falta: u.falta, faltaRes: u.faltaRes, semEfeito: u.semEfeito, buscado: t.fila.some(f => f.nome === u.nome && f.estado === 'feita') })) : [] };
  }
  let ocupado = null;
  const comecar = t => { ocupado = t; t.estado = 'calculando'; t.inicio = Date.now(); andar(t).finally(() => { if (ocupado === t) ocupado = null; }); };
  return {
    // q.aceitou: a pessoa ligou a consulta rápida. Sem isso, nada sai do computador.
    pedir(p, q) {
      const o = lerPedido(q), manual = Array.isArray(q.anuncios);
      if (!manual && q.aceitou !== true) return [403, 'Ligue a consulta ao mercado antes, ou cole a página de resultados.'];
      let an = null;
      if (manual) {
        const limpo = x => typeof x === 'string' ? x.replace(/[^\n\x20-\uffff]/g, '').slice(0, 400) : '';
        an = q.anuncios.slice(0, 120).map(a => ({ topo: limpo(a && a.topo), marcadas: lista(a && a.linhas).slice(0, 40).map(l => limpo(l).replace(/\n/g, ' ')), corrompido: Boolean(a && a.corrompido), nome: limpo(a && a.nome).slice(0, 80), base: limpo(a && a.base).slice(0, 80), vendedor: a && a.vendedor ? limpo(a.vendedor).slice(0, 80) : null,
          preco: a && a.preco && num(a.preco.valor, 0, 1e7) !== null ? { valor: a.preco.valor, moeda: ['divine', 'exalted', 'chaos'].includes(a.preco.moeda) ? a.preco.moeda : 'outra', nome: limpo(a.preco.nome).slice(0, 40) } : null, visto: Date.now() })).filter(a => /^Rarity: (?:Rare|Unique)\n/.test(a.topo) && a.marcadas.length);
        if (!an.length) return [400, 'Não achei anúncios neste texto.'];
        for (const a of an) { a.id = 'm' + hash([a.topo, a.marcadas, a.vendedor, a.preco]); a.linhas = a.marcadas; a.raridade = /^Rarity: Unique/.test(a.topo) ? 'unica' : 'rara'; a.faixa = 'maximo'; }
      }
      const chave = hash([fichaDe(p), p.liga, PLATAFORMA, o.orcamento, o.pct, o.tetoMedio, o.objetivo, o.travados, o.posicoes, o.soUnicos, manual ? an.map(a => a.id) : 0]), velho = trabalhos.get(chave);
      if (velho && velho.estado !== 'erro' && (velho.estado !== 'pronto' || Date.now() - velho.fim < VALE_BUSCA) && !q.ampliar) return [200, resposta(velho, o)];
      if (ocupado) return [429, 'Já estou procurando ofertas. Espere terminar.'];
      if (velho && velho.estado === 'pronto' && q.ampliar) { velho.o = o; comecar(velho); return [202, resposta(velho, o)]; }
      const t = { id: chave, p, o, anuncios: new Map(), manual, achados: num(q.total, 0, 1e6) }; if (manual) for (const a of an) t.anuncios.set(a.id, a);
      trabalhos.set(chave, t); limitar(trabalhos, 12); comecar(t); return [202, resposta(t, o)];
    },
    ver(id, q) { const t = trabalhos.get(id); return t ? [200, resposta(t, q ? { ...lerPedido(q), orcamento: q.orcamento === undefined ? t.o.orcamento : lerPedido(q).orcamento } : t.o)] : [404, 'Peça as ofertas de novo.']; },
    // O anúncio que a pessoa comprou, com a posição em que ele foi medido.
    anuncio(id, oferta) { const t = trabalhos.get(id), a = t && t.anuncios.get(oferta); if (!a || !a.sim) return null; const x = O.avaliarAnuncio(a.sim, a, t.hoje, contexto(t, t.o)); return x.slot ? { ...a, slot: x.slot } : null; },
    // Antes de abrir a oferta: ela ainda existe, pelo mesmo preço?
    async conferir(id, oferta) {
      const t = trabalhos.get(id), a = t && t.anuncios.get(oferta); if (!a) return [404, 'Peça as ofertas de novo.'];
      if (t.manual) return [200, { existe: null, ...resposta(t, t.o) }];
      let agora; try { agora = await conferir(oferta); } catch (e) { const m = /^pausa:(\d+)/.exec(e.message); return [503, m ? `O mercado pediu para esperar ${m[1]} segundos. Confira o anúncio na página.` : 'Não consegui conferir agora. Confira o anúncio na página.']; }
      if (!agora) { a.vendida = true; return [200, { existe: false, ...resposta(t, t.o) }]; }
      const mudou = JSON.stringify(agora.preco) !== JSON.stringify(a.preco); a.preco = agora.preco; a.online = agora.online; a.visto = Date.now();
      if (mudou) buscas.clear(); // o preço guardado das outras buscas também pode estar velho
      return [200, { existe: true, mudouPreco: mudou, ...resposta(t, t.o) }];
    }
  };
}
export const _teste = { trabalhos, buscas, medidas, candidatos, O };
