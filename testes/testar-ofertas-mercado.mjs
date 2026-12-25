// Do pedido até as três ofertas, com o Path of Building de verdade e MERCADO SIMULADO (testes/mercado-falso.mjs). Não acessa a internet.
// Uso: node testes/testar-ofertas-mercado.mjs   (uns 2 minutos)
import { mkdtemp, copyFile, writeFile, readFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarMercado, itensPadrao } from './mercado-falso.mjs';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), L = createRequire(import.meta.url)('../otimizador/lista.js');
const DPS_ESPADA = 29448.144371441; // medido à parte, com a espada vestida de verdade
const PARTE = process.argv[2] || ''; // 'a' ou 'b': as duas partes podem rodar ao mesmo tempo
let ok = 0, falhas = 0; const teste = (n, c, x) => { if (c) ok++; else { falhas++; console.log('FALHA', n, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
const m = await criarMercado(); process.env.PQP_MERCADO_TESTE = m.url;
const { criar, _teste } = await import('../scripts/ofertas.mjs');
const PERS = await mkdtemp(join(tmpdir(), 'pqp-of-')), id = 'aaaabbbbccccdddd'; let contas = 0;
const rodarLua = (args, limite) => new Promise(r => { contas++; const p = spawn(L.LUAJIT, args, { cwd: L.POB, stdio: 'ignore', windowsHide: true }), t = setTimeout(() => p.kill(), limite); p.on('error', () => r(false)); p.on('close', c => { clearTimeout(t); r(c === 0); }); });
await copyFile(join(RAIZ, 'testes/ficha/duelist-ma.xml'), join(PERS, id + '.xml'));
await rodarLua(['grilo-otimizar.lua', 'personagem', join(PERS, id + '.xml'), join(PERS, 'p.json')], 90e3);
const p = { ...JSON.parse(await readFile(join(PERS, 'p.json'), 'utf8')), id, nome: 'Teste', liga: '' };
const tabela = { ...JSON.parse(await readFile(join(RAIZ, 'testes/ficha/precos.json'), 'utf8')), em: Date.now() }; let semPrecos = false;
const S = criar({ PERS, rodarLua, precos: async () => { if (semPrecos) throw new Error('fora'); return tabela; } });
const pedir = async q => { let [c, r] = S.pedir(p, { aceitou: true, ...q }); if (c >= 400) return { cod: c, erro: r }; const i = r.id; while (r.estado !== 'pronto' && r.estado !== 'erro') { await new Promise(x => setTimeout(x, 150)); [c, r] = S.ver(i); } return r; };
const D = v => ({ orcamento: { valor: v, moeda: 'divine' } });
try {
  teste('sem ligar a consulta, nada sai do computador', S.pedir(p, {})[0] === 403 && m.pedidos.length === 0);
  let r; if (PARTE !== 'b') {
  const t0 = Date.now(); r = await pedir(D(10)); const seg = Math.round((Date.now() - t0) / 1000);
  teste('terminou', r.estado === 'pronto', r); teste('base certa', Math.abs(r.hoje.dps - 21357) < 1 && Math.abs(r.hoje.ehp - 19358) < 1, [r.hoje.dps, r.hoje.ehp]);
  const c = r.cartoes; if (!c.intermediaria || !c.economica || !c.maximo) { teste('três cartões', false, [c.maximo?.id, c.intermediaria?.id, c.economica?.id, r.lacunas]); process.exit(1); } console.log(`  ${seg} s · ` + Object.entries(c).map(([k, x]) => `${k}: ${x.id} (${x.slot}) +${x.dano.toFixed(1)}% por ${x.custo.toFixed(2)} Div`).join(' · '));
  teste('três ofertas diferentes, com número de anúncio', new Set(Object.values(c).map(x => x.id)).size === 3, Object.keys(c));
  teste('todas servem hoje e melhoram', Object.values(c).every(x => x.classe === 'equipar' && x.ganho >= 1 && x.ehp >= 0.9 * r.hoje.ehp));
  teste('econômica cabe em 25% do dinheiro', c.economica && c.economica.custo <= 2.5); teste('intermediária cabe no dinheiro', c.intermediaria && c.intermediaria.custo <= 10);
  teste('a ordem do ganho acompanha a faixa', c.maximo.ganho >= c.intermediaria.ganho && c.maximo.ganho >= c.economica.ganho);
  teste('o máximo passa do dinheiro e diz quanto falta', c.maximo.foraDoOrcamento && c.maximo.falta > 0, c.maximo.custo);
  teste('a espada do meio dá o dano conferido à mão no Path of Building', Math.abs((c.intermediaria.id === 'espada-meio' ? c.intermediaria.dps : 0) - DPS_ESPADA) < 1, c.intermediaria.dps);
  const todos = [...Object.values(r.porPosicao).flat(), ...r.guardar, ...r.testar, ...Object.values(c)], de = i => todos.find(x => x.id === i) || r.unicos.find(x => x.id === i);
  teste('único disputa com raro', Object.values(c).some(x => x.item.raridade === 'UNIQUE') && Object.values(c).some(x => x.item.raridade === 'RARE'), Object.values(c).map(x => x.id));
  teste('a boa do meio da lista foi achada', Boolean(de('espada-meio') && de('anel-bom')), Object.keys(r.porPosicao));
  teste('único de linhas sorteadas: a busca acha o exemplar que serve e nem lê o que não serve', r.unicos.find(x => x.id === 'coracao-bom')?.classe === 'equipar' && !r.unicos.some(x => x.id === 'coracao-ruim'), r.unicos.map(x => [x.id, x.classe]));
  teste('o prisma que o mercado não filtra fica para o fim da fila, e o da outra habilidade nunca serve', !['equipar', 'guardar'].includes(r.unicos.find(x => x.id === 'prisma-outro')?.classe) && _teste.trabalhos.get(r.id).fila.at(-1).nome === 'Prism of Belief', _teste.trabalhos.get(r.id).fila.slice(-3).map(q => q.nome || q.slot));
  teste('a mão que sustenta a build é buscada com o que ela dá', Array.isArray(r.mantem), r.mantem); console.log('  mantém:', JSON.stringify(r.mantem), 'sem filtro:', r.semFiltro);
  teste('único que não venceu diz o motivo', r.unicos.every(x => x.venceu || x.motivo));
  teste('peça sem cotação fica fora das faixas, e o app avisa', r.semCambio.some(x => x.id === 'sem-cotacao') && r.avisos.some(x => /cotação/.test(x)), [r.semCambio.length, r.avisos]);
  teste('pacote de duas trocas: só aparece se as duas juntas servem, com ordem', r.pacotes.every(x => x.classe === 'equipar' && x.ordem && x.pecas.length === 2));
  teste('único que troca uma regra da build vai para "A testar"', r.testar.some(x => x.id === 'muda-regra'), r.testar.map(x => x.id));
  teste('cobertura soma', r.cobertura.simulados > 20 && r.cobertura.lidos >= r.cobertura.simulados && r.cobertura.validos > 0 && r.cobertura.linhas.some(x => x.raridade === 'unica') && r.cobertura.linhas.some(x => x.raridade === 'rara'), r.cobertura);
  teste('nada pessoal foi ao mercado', m.pedidos.every(x => !/aaaabbbb|Teste"|Soul Stinger|Astramentis/.test(x.corpo)));
  { const cola = i => { const x = itensPadrao().find(y => y.id === i); return { topo: `Rarity: Unique\n${x.nome}\n${x.base}\n--------\nItem Level: 82`, linhas: x.explicit, corrompido: false, nome: x.nome, base: x.base, vendedor: i, preco: { valor: x.preco, moeda: x.moeda } }; };
    const d = await pedir({ aceitou: false, ...D(10), anuncios: [cola('coracao-bom'), cola('coracao-ruim')] }), c2 = i => d.unicos.find(x => x.nome === 'Heart of the Well' && Math.abs(x.custo - i) < 1e-6)?.classe; teste('dois exemplares do mesmo único têm decisões diferentes', c2(0.8) === 'equipar' && c2(0.5) === 'fora', d.unicos.map(x => [x.nome, x.custo, x.classe])); }
  // só muda um limite: não consulta de novo
  let antes = m.pedidos.length; const contasAntes = contas; const [, r2] = S.ver(r.id, { ...D(1), ganhoMinimo: 3 });
  teste('mudar o limite refaz a escolha sem consultar', m.pedidos.length === antes && contas === contasAntes && r2.tetos.intermediaria === 1 && r2.cartoes.maximo.id === c.maximo.id);
  teste('dinheiro menor, econômica mais barata', !r2.cartoes.economica || r2.cartoes.economica.custo <= 0.25 + 1e-6, r2.cartoes.economica?.custo);
  const [, r0] = S.ver(r.id, D(0)); teste('zero: vira meta, sem inventar que dá para pagar', r0.origem === 'zero' && Object.values(r0.cartoes).every(x => x.foraDoOrcamento) && r0.avisos.some(x => /metas/.test(x)));
  const [, rn] = S.ver(r.id, { orcamento: null }); teste('sem dinheiro informado: tetos vêm da amostra', rn.origem === 'amostra' && rn.tetos.economica < rn.tetos.intermediaria && rn.avisos.some(x => /não informou/.test(x)));
  const [, ru] = S.ver(r.id, { ...D(10), soUnicos: true }); teste('"somente únicos" só mostra únicos', Object.values(ru.cartoes).length > 0 && Object.values(ru.cartoes).every(x => x.item.raridade === 'UNIQUE'));
  const [, rt] = S.ver(r.id, { ...D(10), travados: ['Weapon 1', 'Weapon 2', 'Joia', c.maximo.slot] }); teste('posição travada fica fora', Object.values(rt.cartoes).every(x => !/^(?:Weapon|Jewel)/.test(x.slot) && x.slot !== c.maximo.slot), Object.values(rt.cartoes).map(x => x.slot));
  const [, rd] = S.ver(r.id, { ...D(10), objetivo: 'defesa' }); teste('objetivo defesa não aceita perder vida efetiva', Object.values(rd.cartoes).every(x => x.ehp >= r.hoje.ehp - 0.01));
  // vendida e preço novo
  m.estado.itens = m.estado.itens.filter(x => x.id !== c.maximo.id); const [, v] = await S.conferir(r.id, c.maximo.id);
  teste('anúncio vendido sai e entra outro', v.existe === false && v.cartoes.maximo && v.cartoes.maximo.id !== c.maximo.id, v.cartoes?.maximo?.id);
  const alvo = v.cartoes.economica; m.estado.itens = m.estado.itens.map(x => x.id === alvo.id ? { ...x, preco: 900, moeda: 'divine' } : x); const [, w] = await S.conferir(r.id, alvo.id);
  teste('preço novo muda de faixa', w.mudouPreco && w.cartoes.economica?.id !== alvo.id && _teste.buscas.size === 0, w.cartoes.economica?.id);
  }
  if (PARTE !== 'a') {
  // Tirar a Astramentis: o amuleto forte derruba o requisito das duas armas e das armaduras. Com um anel de atributo junto, o quase dá.
  m.estado.itens = itensPadrao(); r = await pedir({ ...D(11), posicoes: ['Amulet', 'Ring 1', 'Ring 2'] });
  const am = r.guardar.find(x => x.id === 'amuleto-dano') || r.testar.find(x => x.id === 'amuleto-dano');
  teste('tirar a Astramentis e perder o requisito das armas nunca vira "equipar agora"', am && am.classe !== 'equipar' && am.depende.some(d => d.tipo === 'atributo') && !Object.values(r.cartoes).some(x => /^amuleto/.test(x.id)), am);
  const pq = r.pacotes.find(x => [x.a, x.b].includes('amuleto-quase')); console.log('  guardar:', r.guardar.map(x => x.id + ' ' + x.depende.map(d => d.texto).join(' ')).join(' | ') || 'nenhum'); console.log('  pacotes:', r.pacotes.map(x => `${x.a}+${x.b} +${x.dano.toFixed(1)}% ordem ${x.ordem.join(' > ')}`).join(', ') || 'nenhum');
  teste('pacote de duas trocas resolve o atributo que falta, com ordem e custo dos dois', pq && pq.ordem[0].startsWith('Ring') && Math.abs(pq.custo - 3) < 1e-6 && !pq.pecas.some(x => x.id === 'amuleto-dano'), r.pacotes);
  // cache por objetivo: outro objetivo é outro trabalho
  m.estado.itens = itensPadrao(); m.estado.recusar = b => Boolean(b.name); r = await pedir({ ...D(12), posicoes: ['Ring 1', 'Joia'] });
  teste('fonte de únicos fora: busca parcial avisada', r.cobertura.semUnicos && r.cobertura.falhas > 0 && r.cobertura.parcial, r.cobertura);
  teste('só procura na posição escolhida', Object.values(r.cartoes).every(x => ['Ring 1', 'Joia'].includes(x.slot)), Object.values(r.cartoes).map(x => x.slot));
  m.estado.recusar = null; m.estado.itens = itensPadrao().filter(x => /^(?:anel\d|joia)/.test(x.id)); _teste.buscas.clear(); r = await pedir({ ...D(9), posicoes: ['Ring 1'] });
  teste('só anúncio fraco: manda manter, sem inventar', r.nenhuma && r.manter && !Object.keys(r.cartoes).length && r.lacunas.maximo, r.cartoes);
  m.estado.pausar = 60; _teste.buscas.clear(); r = await pedir({ ...D(8), posicoes: ['Ring 1'] }); teste('mercado pediu pausa: para e avisa', r.pausa && r.pausa.segundos > 0 && r.restantes > 0, r.pausa); m.estado.pausar = 0;
  // manual: mesma conta, nenhum pedido ao mercado, funciona sem cotação
  const antes = m.pedidos.length; semPrecos = true; const x = itensPadrao().find(y => y.id === 'espada-meio');
  r = await pedir({ aceitou: false, ...D(10), anuncios: [{ topo: `Rarity: Rare\n${x.nome}\n${x.base}\n--------\nQuality: +20%\n--------\nItem Level: 82`, linhas: x.explicit, corrompido: false, nome: x.nome, base: x.base, vendedor: 'v', preco: { valor: 4, moeda: 'divine' } }] });
  teste('colado usa a mesma conta da busca, sem consultar o mercado', r.cartoes.maximo && Math.abs(r.cartoes.maximo.dps - DPS_ESPADA) < 1 && m.pedidos.length === antes, r.cartoes.maximo?.dps);
  }
} finally { await m.fechar(); await rm(PERS, { recursive: true, force: true }); }
console.log(`${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
