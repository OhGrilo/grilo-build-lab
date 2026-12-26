// MERCADO SIMULADO para os testes: responde no mesmo formato da API do mercado, só neste computador. Nenhum anúncio daqui existe de verdade.
// Uso direto (tela de teste): node testes/mercado-falso.mjs 5391
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
// O site filtra e ordena pelo código do atributo: o simulado faz o mesmo, com o dicionário do próprio app.
const DIC = (() => { globalThis.window = {}; for (const f of ['mercado-tudo.js']) (0, eval)(readFileSync(new URL('../dados/' + f, import.meta.url), 'utf8')); const d = window.MERCADO_TUDO; delete globalThis.window; return d; })();
const chave = l => l.toLowerCase().replace(/^\+/, '').replace(/[+-]?\d+(?:\.\d+)?/g, '#').replace(/\+#/g, '#'), valor = l => { const n = (l.match(/\d+(?:\.\d+)?/g) || []).map(Number); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0; };
const linhasDe = x => [...(x.implicit || []), ...(x.runas || []), ...x.explicit];
function atributo(x, id) {
  if (id === 'pseudo.pseudo_total_elemental_resistance') return linhasDe(x).reduce((s, l) => s + (/Resistance/.test(l) && !/Chaos/.test(l) ? valor(l) * (/all Elemental/.test(l) ? 3 : 1) : 0), 0);
  const c = id.replace(/^\w+\./, ''); return linhasDe(x).reduce((s, l) => { const d = DIC[chave(l)]; return d && [].concat(d.g || [], d.l || []).includes(c) ? s + valor(l) : s; }, 0);
}
const CAMBIO = { divine: 1, exalted: 314, chaos: 24.7 };
const raro = (id, cat, base, preco, moeda, explicit, x = {}) => ({ id, cat, raridade: 'Rare', nome: x.nome || 'Teste ' + id, base, preco, moeda, explicit, ...x });
const unico = (id, nome, base, preco, moeda, explicit, x = {}) => ({ id, cat: 'unico', raridade: 'Unique', nome, base, preco, moeda, explicit, ...x });
// Anúncios fracos em volta dos bons: o bom fica no meio da lista, nem o mais barato, nem o mais caro.
const cheio = (cat, base, linhas, n, prefixo) => Array.from({ length: n }, (_, i) => raro(`${prefixo}${String(i).padStart(3, '0')}`, cat, base, 1 + i * 6, 'exalted', linhas(i)));
const meio = (l, ...x) => { const o = [...l]; o.splice(Math.floor(o.length * 0.62), 0, ...x); return o; };
// Dano por segundo aproximado de uma Greatsword, só para o filtro de arma.
const dps = (x, so) => { let f = 71, e = 0, inc = 0, vel = 0; for (const l of linhasDe(x)) { const v = valor(l); if (/increased Physical Damage$/.test(l)) inc += v; else if (/^Adds .* Physical Damage$/.test(l)) f += v; else if (/^Adds .* (?:Fire|Cold|Lightning) Damage$/.test(l)) e += v; else if (/increased Attack Speed$/.test(l)) vel += v; } return (f * (1 + inc / 100) * (1 + (x.q || 0) / 100) + (so ? 0 : e)) * 1.3 * (1 + vel / 100); };
export function itensPadrao() {
  const anel = i => [`+${70 + i % 40} to maximum Life`, `+${26 + i % 14}% to Fire Resistance`, `+${20 + i % 20}% to Cold Resistance`, `Adds ${4 + i % 8} to ${8 + i % 9} Physical Damage to Attacks`], arma = i => [`${30 + i % 40}% increased Physical Damage`, `+${2 + i % 4} to Level of all Melee Skills`, `+${10 + i % 20} to Dexterity`, `Adds ${20 + i % 9} to ${40 + i % 9} Fire Damage`];
  return [
    ...meio(cheio('accessory.ring', 'Ruby Ring', anel, 70, 'anel'), raro('anel-bom', 'accessory.ring', 'Ruby Ring', 40, 'exalted', ['Adds 15 to 26 Physical Damage to Attacks', 'Adds 2 to 60 Lightning damage to Attacks', '+130 to maximum Life', '+38% to Cold Resistance', '+42% to Lightning Resistance', '+40% to Fire Resistance'], { implicit: ['+30% to Fire Resistance'] })),
    ...meio(cheio('weapon.twosword', 'Greatsword', arma, 60, 'espada'),
      raro('espada-meio', 'weapon.twosword', 'Greatsword', 4, 'divine', ['165% increased Physical Damage', 'Adds 40 to 66 Physical Damage', 'Adds 80 to 120 Fire Damage', '+5 to Level of all Melee Skills', '+31 to Dexterity'], { q: 20 }),
      raro('espada-topo', 'weapon.twosword', 'Greatsword', 60, 'divine', ['179% increased Physical Damage', 'Adds 55 to 92 Physical Damage', 'Adds 110 to 190 Fire Damage', '+5 to Level of all Melee Skills', '+33 to Dexterity', '26% increased Attack Speed'], { q: 20 })),
    // muito dano e atributo de menos: só entra se outra coisa segurar os requisitos
    raro('amuleto-dano', 'accessory.amulet', 'Gold Amulet', 3, 'divine', ['+3 to Level of all Melee Skills', '45% increased Critical Damage Bonus', '+120 to maximum Life']),
    raro('amuleto-quase', 'accessory.amulet', 'Stellar Amulet', 2, 'divine', ['+3 to Level of all Melee Skills', '+33 to Strength', '+33 to Dexterity', '+19 to all Attributes'], { implicit: ['+16 to all Attributes'] }),
    raro('anel-destreza', 'accessory.ring', 'Amethyst Ring', 1, 'divine', ['+33 to Dexterity', '+33 to Strength', '+110 to maximum Life', '+36% to Cold Resistance', '+18% to Chaos Resistance'], { implicit: ['+10% to Chaos Resistance'] }),
    raro('bota-nivel', 'armour.boots', 'Blacksteel Sabatons', 1, 'divine', ['35% increased Movement Speed', '+150 to maximum Life'], { exige: 99 }),
    ...cheio('jewel', 'Ruby', i => [`${1 + i % 4}% increased Life Regeneration rate`], 20, 'joia'),
    // dois exemplares do mesmo único, com linhas diferentes: um serve à build, o outro não
    unico('coracao-bom', 'Heart of the Well', 'Diamond', 0.8, 'divine', ['6% increased Skill Speed', 'Gain 10% of Damage as Extra Chaos Damage', '8% chance to inflict Bleeding', '8% chance to Poison on Hit']),
    unico('coracao-ruim', 'Heart of the Well', 'Diamond', 0.5, 'divine', ['6% increased Cast Speed', '10% increased Mana Regeneration Rate', '5% increased Block chance', '8% increased Thorns damage']),
    unico('prisma-bom', 'Prism of Belief', 'Diamond', 60, 'exalted', ['+2 to Level of all Eviscerate Skills']),
    unico('prisma-outro', 'Prism of Belief', 'Diamond', 20, 'exalted', ['+2 to Level of all Fireball Skills']),
    unico('mageblood', 'Mageblood', 'Utility Belt', 439, 'divine', ['Has 2 Charm Slot', '20% of Flask Recovery applied Instantly', "All Mage's Legacies have 38% increased effect per duplicate Mage's Legacy you have", 'Legacy of Jade', 'Legacy of Silver', 'Legacy of Sulphur']),
    unico('muda-regra', 'Flesh Crucible', 'Diamond', 2, 'divine', ['Dance with Death', 'Oasis']),
    unico('sem-cotacao', 'Heart of the Well', 'Diamond', 3, 'mirror', ['6% increased Skill Speed', 'Gain 10% of Damage as Extra Chaos Damage', '8% chance to inflict Bleeding', '8% chance to Poison on Hit'])
  ];
}
// Botas para o teste de "Quero exatamente isto": uma serve, uma tem a velocidade mas perde defesa, uma é lenta.
export function botasDoPedido() {
  return [
    raro('bota-certa', 'armour.boots', 'Blacksteel Sabatons', 2, 'divine', ['35% increased Movement Speed', '80% increased Armour and Evasion', '+120 to maximum Life', '+40% to Cold Resistance', '+30% to Lightning Resistance', '+33 to Strength'], { nome: 'Bota Certa' }),
    raro('bota-fraca', 'armour.boots', 'Blacksteel Sabatons', 40, 'exalted', ['35% increased Movement Speed', '+60 to maximum Life'], { nome: 'Bota Fraca' }),
    raro('bota-lenta', 'armour.boots', 'Blacksteel Sabatons', 1, 'divine', ['30% increased Movement Speed', '80% increased Armour and Evasion', '+150 to maximum Life', '+40% to Cold Resistance', '+40% to Lightning Resistance', '+33 to Strength'], { nome: 'Bota Lenta' })
  ];
}
export async function criarMercado(itens = itensPadrao(), porta = 0) {
  const buscas = new Map(), pedidos = [], estado = { itens, recusar: null, pausar: 0 }; let n = 0;
  const div = x => x.preco / (CAMBIO[x.moeda] || Infinity), mod = d => ({ description: d });
  const anuncio = x => ({ id: x.id, listing: { price: { type: '~price', amount: x.preco, currency: x.moeda }, account: { name: 'vendedor-simulado#0000', online: {} }, whisper: '@simulado Oi, isto é um teste', indexed: '2026-12-25T00:00:00Z' },
    item: { identified: true, rarity: x.raridade, name: x.nome, typeLine: x.base, baseType: x.base, ilvl: 82, corrupted: Boolean(x.corrompido), properties: x.q ? [{ name: '[Quality]', values: [[`+${x.q}%`, 1]] }] : [], implicitMods: (x.implicit || []).map(mod), runeMods: (x.runas || []).map(mod), explicitMods: x.explicit.map(mod) } });
  const srv = createServer((q, r) => {
    let c = ''; q.on('data', x => { c += x; }); q.on('end', () => {
      const u = new URL(q.url, 'http://x'), diz = (s, o, h = {}) => r.writeHead(s, { 'Content-Type': 'application/json', ...h }).end(JSON.stringify(o)); pedidos.push({ rota: u.pathname, corpo: c });
      if (estado.pausar > 0) return diz(429, { error: { code: 3 } }, { 'retry-after': String(estado.pausar) });
      if (u.pathname.startsWith('/search/poe2/')) {
        const { query: b, sort } = JSON.parse(c), f = b.filters || {}, tf = (f.type_filters || {}).filters || {}, pr = ((f.trade_filters || {}).filters || {}).price;
        if (estado.recusar && estado.recusar(b)) return diz(400, { error: { code: 2, message: 'Invalid query' } });
        let l = estado.itens.filter(x => b.name ? x.nome === b.name && x.base === b.type : x.raridade === 'Rare' && x.cat === (tf.category || {}).option);
        if (pr && pr.max) l = l.filter(x => (pr.option === 'divine' ? div(x) : div(x) * CAMBIO.exalted) <= pr.max + 1e-6);
        for (const g of b.stats || []) { const tem = (x, y) => atributo(x, y.id) >= Math.max(1e-9, (y.value || {}).min || 0); l = l.filter(x => g.type === 'count' ? g.filters.filter(y => tem(x, y)).length >= g.value.min : g.filters.every(y => tem(x, y))); }
        for (const [k, y] of Object.entries((f.equipment_filters || {}).filters || {})) if (/dps$/.test(k)) l = l.filter(x => dps(x, k === 'pdps') >= y.min);
        for (const k of ['dps', 'pdps']) if (sort && sort[k]) l.sort((a, z) => dps(z, k === 'pdps') - dps(a, k === 'pdps'));
        const st = Object.keys(sort || {}).find(k => k.startsWith('stat.')); if (st) l.sort((a, z) => atributo(z, st.slice(5)) - atributo(a, st.slice(5)));
        if (sort && sort.price) l.sort((a, z) => div(a) - div(z));
        const id = 'b' + ++n; buscas.set(id, l); return diz(200, { id, total: l.length, result: l.slice(0, 100).map(x => x.id) });
      }
      if (u.pathname.startsWith('/fetch/')) return diz(200, { result: decodeURIComponent(u.pathname.slice(7)).split(',').map(id => { const x = estado.itens.find(y => y.id === id); return x ? anuncio(x) : null; }) });
      if (u.pathname === '/controle') { const o = JSON.parse(c); if (o.vender) estado.itens = estado.itens.filter(x => x.id !== o.vender); if (o.preco) estado.itens = estado.itens.map(x => x.id === o.preco.id ? { ...x, preco: o.preco.valor } : x); if ('pausar' in o) estado.pausar = o.pausar; if ('semUnicos' in o) estado.recusar = o.semUnicos ? b => Boolean(b.name) : null; return diz(200, {}); }
      diz(404, {});
    });
  });
  await new Promise(ok => srv.listen(porta, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${srv.address().port}`, estado, pedidos, fechar: () => new Promise(ok => srv.close(ok)) };
}
if (process.argv[1] && /mercado-falso\.mjs$/.test(process.argv[1])) { const m = await criarMercado(process.argv[3] ? JSON.parse(readFileSync(process.argv[3], 'utf8')) : itensPadrao(), Number(process.argv[2]) || 5391); console.log('MERCADO SIMULADO em ' + m.url); }
