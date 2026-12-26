// "Quero exatamente isto": bota com 35% de velocidade e imunidade permanente a congelamento num personagem de verdade, sem perder defesa nem requisito.
// Path of Building de verdade e MERCADO SIMULADO. Não acessa a internet. Uso: node testes/testar-pedidos.mjs   (2 a 3 minutos)
import { mkdtemp, copyFile, writeFile, readFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarMercado, itensPadrao, botasDoPedido } from './mercado-falso.mjs';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), L = createRequire(import.meta.url)('../otimizador/lista.js');
let ok = 0, falhas = 0; const teste = (n, c, x) => { if (c) ok++; else { falhas++; console.log('FALHA', n, x === undefined ? '' : JSON.stringify(x).slice(0, 900)); } };
const m = await criarMercado([...itensPadrao(), ...botasDoPedido()]); process.env.PQP_MERCADO_TESTE = m.url;
const { criarPedidos, lerPedido, unir } = await import('../scripts/pedidos.mjs'), { buscar } = await import('../scripts/mercado.mjs');
const PERS = await mkdtemp(join(tmpdir(), 'pqp-pd-')), id = 'aaaabbbbccccdddd';
const rodarLua = (args, limite) => new Promise(r => { const p = spawn(L.LUAJIT, args, { cwd: L.POB, stdio: 'ignore', windowsHide: true }), t = setTimeout(() => p.kill(), limite); p.on('error', () => r(false)); p.on('close', c => { clearTimeout(t); r(c === 0); }); });
await copyFile(join(RAIZ, 'testes/ficha/duelist-ma.xml'), join(PERS, id + '.xml'));
await rodarLua(['grilo-otimizar.lua', 'personagem', join(PERS, id + '.xml'), join(PERS, 'p.json')], 90e3);
const p = { ...JSON.parse(await readFile(join(PERS, 'p.json'), 'utf8')), id, nome: 'Teste', liga: '' };
const tabela = { ...JSON.parse(await readFile(join(RAIZ, 'testes/ficha/precos.json'), 'utf8')), em: Date.now() }; Object.assign(tabela.itens, { 'Dream Fragments': 3, Loreweave: 2, 'Shackles of the Wretched': 0.5, "Farrul's Rune of the Chase": 0.4, 'Legacy of Shiversting': 1.5 }); // preços simulados
let novo = null; const salvarNovo = async (q, xml, trocas, r) => { novo = { xml, trocas, r }; return [200, { id: 'novo' }]; };
const S = criarPedidos({ PERS, rodarLua, precos: async () => tabela, buscarMercado: buscar, salvarNovo });
const pedir = async q => { let [c, r] = S.pedir(p, q); if (c >= 400) return { cod: c, erro: r }; while (r.estado === 'calculando') { await new Promise(x => setTimeout(x, 200)); [c, r] = S.ver(r.id); } return r; };
const nome = s => s.trocas.map(t => t.nome).join(' + '), certa = s => s.atende && !s.perdas.length;
try {
  // o que entra no pedido
  teste('pedido vazio é recusado', lerPedido({}) === null && lerPedido({ exigencias: [{ id: 'inventado', min: 3 }] }) === null && S.pedir(p, {})[0] === 400);
  teste('linha do jogo entra; código não entra', lerPedido({ exigencias: [{ linha: '# to Level of all Melee Skills', min: 2 }] }).exigencias.length === 1 && lerPedido({ exigencias: [{ linha: '<img src=x>"', min: 2 }] }) === null);
  teste('unir não repete e põe na frente quem atende sem perder', (() => { const s = (n, a, pe, nota) => ({ trocas: [{ slot: 'Boots', tipo: 'rara', nome: n }], atende: a, perdas: pe, nota, dano: nota, vida: 0 }); const u = unir([{ voltou: true, solucoes: [s('a', false, [], 9), s('b', true, [{}], 8)] }, { voltou: true, solucoes: [s('c', true, [], 1), s('a', false, [], 9)] }]); return u.solucoes.map(x => x.trocas[0].nome).join() === 'c,b,a'; })());

  // o caso de referência
  const r = await pedir({ exigencias: [{ id: 'movimento', onde: 'Boots', min: 35 }, { id: 'imune_congelamento' }] });
  teste('terminou e o personagem voltou ao que era', r.estado === 'pronto' && r.voltou && Math.abs(r.hoje.dps - 21357) < 1 && Math.abs(r.hoje.ehp - 19358) < 1, [r.estado, r.erro, r.hoje && r.hoje.dps]);
  const [mov, gelo] = r.exigencias, boas = r.solucoes.filter(certa);
  teste('sabe o que a bota de hoje tem e que a imunidade falta', mov.antes === 30 && gelo.antes === 0, [mov.antes, gelo.antes]);
  teste('achou fonte fora da bota', gelo.fontes.some(f => f.tipo === 'runa' && f.resolve) && gelo.fontes.some(f => f.tipo === 'unico' && f.resolve), gelo.fontes.map(f => f.nome));
  teste('há caminho que atende tudo sem perder defesa', boas.length > 0, r.solucoes.map(s => [nome(s), s.perdas]));
  teste('em toda solução certa: 35% na bota, imune, resistências no teto, requisito em dia', boas.every(s => s.exigencias.every(e => e.ok) && ['fogo', 'frio', 'raio'].every(k => s.numeros[k] >= 75) && s.numeros.imunes.includes('congelamento') && s.numeros.ehp >= 0.97 * r.hoje.ehp && s.numeros.falta <= r.hoje.falta + 0.01));
  teste('imune a congelamento não vira imune à lentidão do frio', boas.some(s => s.numeros.imunes.includes('congelamento') && !s.numeros.imunes.includes('lentidão do frio')) && r.solucoes.filter(s => s.trocas.some(t => t.nome === 'Dream Fragments')).every(s => s.numeros.imunes.includes('lentidão do frio')));
  teste('peça rara avisa que a conta usa as runas de hoje', r.solucoes.flatMap(s => s.trocas).filter(t => t.tipo === 'rara' && /\{enchant\}(?!Bonded)/.test(t.cru || '')).every(t => (t.runas || []).length > 0));
  const semPeca = r.solucoes.find(s => (s.marcas || []).includes('sem trocar nenhuma peça'));
  teste('achou o caminho sem trocar peça: runa na bota e na espada', semPeca && certa(semPeca) && semPeca.trocas.every(t => t.tipo === 'runa') && semPeca.dano > -4 && semPeca.dano < 0, semPeca && [nome(semPeca), semPeca.dano]);
  teste('reconhece melhoria mesmo sem ganho de dano nem de vida', boas.some(s => s.dano <= 0 && Math.abs(s.vida) < 0.1));
  teste('fonte que só vale às vezes é recusada, com o motivo', r.descartadas.some(d => d.nome === 'Shackles of the Wretched' && /às vezes/.test(d.motivo)));
  teste('único que existe mas está sem preço aparece com o motivo, e não some calado', r.descartadas.some(d => /não tem preço/.test(d.motivo)), r.descartadas.map(d => d.nome + ': ' + d.motivo));
  teste('a resposta não leva o texto interno das peças', !JSON.stringify(r).includes('"cru"'));
  console.log(`  ${boas.length} caminhos certos de ${r.solucoes.length}; menor perda ${boas[0] && boas[0].dano}% (${boas[0] && nome(boas[0])}); sem trocar peça ${semPeca && semPeca.dano}%`);

  // o mercado simulado contra o pedido inteiro
  const i = r.solucoes.findIndex(s => certa(s) && s.trocas.some(t => t.slot === 'Boots' && t.tipo === 'rara')), bota = i >= 0 && r.solucoes[i].trocas.find(t => t.slot === 'Boots');
  teste('há caminho com bota rara, e a velocidade é linha fixa da busca', bota && bota.linhas.some(l => l.fica && /Movement Speed/.test(l.linha) && l.min === 35), bota);
  if (bota) {
    const consulta = { status: { option: 'securable' }, stats: [{ type: 'and', filters: bota.linhas.filter(l => l.fica).map(l => ({ id: l.id, value: { min: l.min } })) }], filters: { type_filters: { filters: { rarity: { option: 'rare' }, category: { option: 'armour.boots' } } } } };
    const [c, a] = await S.mercado(r.id, i, 'Boots', 'Teste', consulta), de = x => (a.itens || []).find(y => y.anuncio.nome === x);
    teste('anúncios medidos', c === 200 && a.itens.length >= 2, a);
    teste('a bota boa serve; a de 35% que perde resistência não', de('Bota Certa') && certa(de('Bota Certa')) && de('Bota Fraca') && de('Bota Fraca').perdas.length > 0, (a.itens || []).map(x => [x.anuncio.nome, x.atende, x.perdas, x.erro]));
    teste('a de 30% nem veio', !de('Bota Lenta')); teste('nada pessoal foi ao mercado', m.pedidos.every(x => !/aaaabbbb|Soul Stinger|Astramentis/.test(x.corpo)));
    // comprei: o personagem muda e é lido de novo do zero
    const [ce] = await S.equipar(p, { pedido: r.id, solucao: i, anuncios: { Boots: de('Bota Certa') && de('Bota Certa').cod } });
    teste('equipar aceita', ce === 200 && novo && novo.xml.length > 5000);
    if (novo) { await writeFile(join(PERS, 'n.xml'), novo.xml); await rodarLua(['grilo-otimizar.lua', 'personagem', join(PERS, 'n.xml'), join(PERS, 'n.json')], 90e3); const n = JSON.parse(await readFile(join(PERS, 'n.json'), 'utf8')), b = n.itens.find(x => x.slot === 'Boots');
      teste('o personagem relido tem a bota comprada e o número medido', b.nome === 'Bota Certa' && Math.abs(n.atual.dps - novo.r.depois.dps) < 1 && Math.abs(n.atual.ehp - novo.r.depois.ehp) < 1, [b.nome, n.atual.dps, novo.r.depois.dps]);
      teste('nada mais mudou', n.nos.length === p.nos.length && n.habilidades.length >= p.habilidades.length && n.itens.length === p.itens.length, [n.nos.length, p.nos.length]); }
  }
  // travar as armas fecha o caminho da runa; quem já tem não compra
  const t = await pedir({ exigencias: [{ id: 'imune_queimadura' }] }); teste('o que já tem não vira compra', t.jaAtende && !t.solucoes.length, t.solucoes);
} finally { m.fechar && m.fechar(); await rm(PERS, { recursive: true, force: true }); }
console.log(`${ok} ok, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
