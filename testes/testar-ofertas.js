// Regras das três ofertas, com FATOS SIMULADOS (sem Path of Building e sem internet). Uso: node testes/testar-ofertas.js
const O = require('../motor/ofertas.js');
let ok = 0, falhas = 0; const teste = (n, c, x) => { if (c) ok++; else { falhas++; console.log('FALHA', n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const CAMBIO = { exalted: 300, chaos: 25 }, HOJE = { dps: 1000, ehp: 10000, vida: 3000, es: 0, armadura: 2000, evasao: 0, forca: 200, destreza: 180, inteligencia: 100, fogo: 75, frio: 75, raio: 75, caos: 20, res: { fogo: 80, frio: 75, raio: 90, caos: 20 }, maximas: { fogo: 75, frio: 75, raio: 75, caos: 75 }, imunes: ['sangramento'], det: { movimento: 1.3 }, custoMana: 10, voltaMana: 30, manaLivre: 100, vidaLivre: 3000 };
const nums = x => ({ ...HOJE, ...x, res: { ...HOJE.res, ...x.res }, det: { ...HOJE.det, ...x.det } });
const fato = (slot, x = {}, extra = {}) => ({ slot, numeros: nums(x), real: { dps: (x.dps ?? 1000), ehp: (x.ehp ?? 10000) }, conjuntos: { 1: { espirito: 10, falta: {} } }, pede: {}, vestindo: { Str: 200, Dex: 180, Int: 100 }, antes: { nome: 'Velha', raridade: 'RARE', linhas: [], semEfeito: [] }, ...extra });
const item = x => ({ nome: 'Item', raridade: 'RARE', nivel: 60, linhas: [], semEfeito: [], ...x });
const C = { nivel: 90, falta0: { 1: { espirito: 10, falta: {} } }, objetivo: 'dano', minimos: {}, travados: [], build: [], habilidades: ['Parry'] };
const av = (f, i = {}, c = {}) => O.avaliar(HOJE, f, item(i), { ...C, ...c });
const oferta = (id, ganhoPct, preco, x = {}) => O.avaliarAnuncio({ item: item({ nome: id, raridade: x.unico ? 'UNIQUE' : 'RARE' }), espacos: [fato(x.slot || 'Ring 1', { dps: 1000 * (1 + ganhoPct / 100), ehp: x.ehp ?? 10000 })] }, { id, preco: typeof preco === 'number' ? { valor: preco, moeda: 'divine' } : preco }, HOJE, C);
const escolher = (l, o) => O.escolher(l, { cambio: CAMBIO, orcamento: 10, ...o });

const venceu = (r, f) => Object.values(r.cartoes).find(x => x.faixas.includes(f)); // a mesma oferta pode ganhar mais de uma faixa
// ---------- faixas ----------
{
  const l = [oferta('barato', 8, 2), oferta('medio', 15, 9), oferta('caro', 40, 80), oferta('lixo', 3, 1)], r = escolher(l);
  teste('três cartões', r.cartoes.economica.id === 'barato' && r.cartoes.intermediaria.id === 'medio' && r.cartoes.maximo.id === 'caro', r.cartoes);
  teste('máximo sem teto diz quanto falta', r.cartoes.maximo.foraDoOrcamento && Math.abs(r.cartoes.maximo.falta - 70) < 1e-9);
  teste('ganho por Divine na econômica', Math.abs(r.cartoes.economica.porDivine - 4) < 0.05); teste('Chaos convertido', r.cartoes.economica.chaos === 50);
  for (const [f, id] of [['economica', 'barato'], ['intermediaria', 'medio'], ['maximo', 'caro']]) { // um único vence sozinho em cada faixa, e um raro também
    const u = escolher(l.map(x => x.id === id ? { ...x, item: { ...x.item, raridade: 'UNIQUE' } } : x)); teste(`único vence na faixa ${f}`, u.cartoes[f].item.raridade === 'UNIQUE' && u.unicos.find(x => x.id === id).venceu.includes(f)); teste(`raro vence na faixa ${f}`, r.cartoes[f].item.raridade === 'RARE');
  }
  teste('único de 80 Div não é cortado por preço', escolher([oferta('raro', 5, 1), oferta('u', 60, 80, { unico: true })], { orcamento: 3 }).cartoes.maximo.id === 'u');
  teste('empate vai para o mais barato', venceu(escolher([oferta('a', 8, 2.4), oferta('b', 8, 1)]), 'economica').id === 'b');
  teste('teto do meio editável', escolher(l, { tetoMedio: 5 }).cartoes.intermediaria?.id !== 'medio'); teste('porcentagem editável', venceu(escolher(l, { pct: 95 }), 'economica').id === 'medio');
  const eco = escolher([oferta('a', 10, 1), oferta('b', 11, 9), oferta('c', 30, 50)]); teste('diferença pequena manda economizar', eco.cartoes.intermediaria.id === 'b' && eco.cartoes.intermediaria.valeADiferenca === false && /guarde a moeda/.test(eco.cartoes.intermediaria.conselho), eco.cartoes.intermediaria?.conselho);
}
{ // a mesma oferta ganha duas faixas
  const r = escolher([oferta('top', 50, 1), oferta('outra', 20, 0.5), oferta('ruim', 10, 3)]);
  teste('mesma oferta marca as faixas que ganhou', r.cartoes.maximo.faixas.includes('economica') && r.cartoes.maximo.faixas.includes('intermediaria'), r.cartoes.maximo.faixas);
  teste('alternativa útil no lugar, nunca pior em tudo', r.cartoes.economica.id === 'outra' && !Object.values(r.cartoes).some(x => x.id === 'ruim') && /mesma do cartão/.test(r.lacunas.intermediaria), r.lacunas);
  const s = escolher([oferta('so', 50, 1)]); teste('um só: diz por que faltam os outros', Object.keys(s.cartoes).length === 1 && s.lacunas.economica && s.lacunas.intermediaria);
  const v = escolher([{ ...oferta('v', 50, 1), vendida: true }, oferta('w', 9, 1)]); teste('vendida não aparece', v.cartoes.maximo.id === 'w'); teste('substituta indicada', escolher([oferta('a', 9, 1), oferta('b', 8, 1.5), oferta('c', 7, 0.2), oferta('d', 6, 0.1)]).cartoes.maximo.substituta !== undefined);
}
{ // uma só leva tudo: diz a próxima, noutra posição
  const r = escolher([oferta('joia', 30, 1), oferta('luva', 10, 5, { slot: 'Gloves' }), oferta('mesma', 9, 2)]); teste('próxima compra em outra posição, dentro do que sobra', r.proxima && r.proxima.id === 'luva' && Object.keys(r.cartoes).length === 1, [r.proxima?.id, Object.keys(r.cartoes)]);
  teste('próxima não passa do que sobra', escolher([oferta('joia', 30, 1), oferta('luva', 10, 50, { slot: 'Gloves' })]).proxima === null);
}
{ // orçamento ausente, zero, sem cotação, nada
  const l = [1, 2, 3, 4, 5].map(i => oferta('o' + i, i * 5, i)), n = escolher(l, { orcamento: null });
  teste('sem orçamento: P25 e P60 dos preços', n.origem === 'amostra' && n.tetos.economica === 2 && Math.abs(n.tetos.intermediaria - 3.4) < 1e-9 && n.avisos.some(t => /não informou/.test(t)), n.tetos);
  const z = escolher(l, { orcamento: 0 }); teste('zero: metas futuras', z.origem === 'zero' && Object.values(z.cartoes).every(x => x.foraDoOrcamento) && z.avisos.some(t => /metas/.test(t)));
  const s = escolher([oferta('e', 9, { valor: 30, moeda: 'exalted' }), oferta('d', 5, 1)], { cambio: null }); teste('sem câmbio não compara moedas diferentes', s.semCambio.length === 1 && s.cartoes.maximo.id === 'd' && s.avisos.some(t => /cotação/.test(t)));
  teste('Exalted converte', Math.abs(escolher([oferta('e', 9, { valor: 30, moeda: 'exalted' })]).cartoes.maximo.custo - 0.1) < 1e-9);
  const nada = escolher([oferta('x', 0.2, 1), oferta('y', -5, 1)]); teste('nada melhora: manter', nada.manter && !Object.keys(nada.cartoes).length && nada.lacunas.maximo);
}
{ // preço fora do comum e linha essencial na busca
  const r = escolher([oferta('normal', 40, 20), oferta('absurdo', 42, 15000), oferta('outro', 38, 25), oferta('eco', 9, 1)]);
  teste('preço absurdo é avisado, sem sumir', r.cartoes.maximo.id === 'absurdo' && r.cartoes.maximo.precoEstranho?.tipo === 'caro', r.cartoes.maximo.precoEstranho);
  const s = escolher([oferta('bom', 45, 30), oferta('absurdo', 42, 15000), oferta('outro', 38, 25)], { orcamento: 26 }); teste('substituta não é a de preço absurdo', s.cartoes.maximo.id === 'bom' && s.cartoes.maximo.substituta !== 'absurdo', s.cartoes.maximo.substituta);
  teste('preço normal não leva aviso', !r.cartoes.economica.precoEstranho && !s.cartoes.maximo.precoEstranho);
  teste('único muito abaixo da média é avisado', escolher([oferta('u', 30, 2, { unico: true })], { media: () => 100 }).cartoes.maximo.precoEstranho?.tipo === 'barato'); teste('único muito acima da média é avisado', escolher([oferta('u', 30, 100, { unico: true })], { media: () => 5 }).cartoes.maximo.precoEstranho?.tipo === 'caro');
  const leech = 'Leeches 8.19% of Physical Damage as Life', pos = (slot, l) => ({ slot, arma: true, teto: 0.3, dpsArma: { total: 300, fisico: 300 }, hoje: { tipo: 'One Hand Sword', linhas: l }, codigos: l.map(x => ({ linha: x, id: 'explicit.stat_leech' })), pesos: [{ id: 'explicit.stat_n', linha: '+5 to Level of all Melee Skills', topo: 5, rende: 0.2 }, { id: 'explicit.stat_f', linha: '170% increased Physical Damage', topo: 170, rende: 0.3 }] });
  const cand = vida => ({ nivel: 90, hoje: { custoVida: vida }, pecas: [], posicoes: [pos('Weapon 1', []), pos('Weapon 2', [leech])], unicos: [] }), tem = q => JSON.stringify(q.consulta).includes('stat_leech'), q1 = O.consultas(cand(50), { orcamento: 40, cambio: CAMBIO }), q2 = O.consultas(cand(0), { orcamento: 40, cambio: CAMBIO });
  teste('a busca da mão secundária pede o roubo de vida que sustenta a build', q1.filter(q => q.slot === 'Weapon 2').length >= 3 && q1.filter(q => q.slot === 'Weapon 2').every(tem) && !q1.filter(q => q.slot === 'Weapon 1').some(tem), q1.map(q => [q.slot, q.faixa, tem(q)]));
  teste('quem não paga com vida não tem a busca estreitada', !q2.some(tem));
  const un = { ...cand(0), unicos: [{ slot: 'Joia', nome: 'Prism of Belief', base: 'Diamond', preco: 0.003, valor: 0.1, pede: [{ linha: '+2 to Level of all Eviscerate Skills', id: 'explicit.stat_evis', versao: true, min: 2 }] }] }, qu = O.consultas(un, { orcamento: 40, cambio: CAMBIO }).find(q => q.nome);
  teste('único de linhas sorteadas: a busca pede a linha que serve, com saída larga', JSON.stringify(qu.consulta).includes('stat_evis') && !JSON.stringify(qu.larga).includes('stat_evis'), qu);
}
// ---------- personagem inteiro ----------
{
  const a = av(fato('Amulet', { dps: 1300 }, { conjuntos: { 1: { espirito: 10, falta: { Str: 51, Dex: 81 } } }, desligam: ['Arma 1', 'Arma 2'] })); teste('Astramentis fora: requisito perdido vira "guardar"', a.classe === 'guardar' && /Destreza/.test(a.depende[0].texto) && /desligam/.test(a.depende[0].texto), a.depende);
  teste('já faltava antes: não culpa a peça', av(fato('Ring 1', { dps: 1100 }, { conjuntos: { 1: { espirito: 10, falta: { Str: 3 } } } }), {}, { falta0: { 1: { espirito: 10, falta: { Str: 3 } } } }).classe === 'equipar');
  teste('falta em conjunto auxiliar também conta', av(fato('Ring 1', { dps: 1100 }, { conjuntos: { 1: { espirito: 10, falta: {} }, 3: { espirito: 10, falta: { Dex: 5 } } } })).classe === 'guardar');
  teste('não pode usar o próprio bônus para se vestir', av(fato('Weapon 1', { dps: 1300 }, { pede: { Str: 230 }, vestindo: { Str: 200, Dex: 180, Int: 100 } })).classe === 'guardar');
  teste('dependência circular', av(fato('Amulet', { dps: 1300 }, { presas: ['Arma 1'] })).depende.some(d => d.tipo === 'ordem'));
  teste('nível', av(fato('Ring 1', { dps: 1300 }), { nivel: 95 }).depende[0].tipo === 'nivel'); teste('Espírito', av(fato('Ring 1', { dps: 1300 }, { conjuntos: { 1: { espirito: -20, falta: {} } } })).depende.some(d => d.tipo === 'espirito'));
  teste('resistência no teto pode perder só a sobra', av(fato('Ring 1', { dps: 1100, raio: 75, res: { raio: 76 } })).classe === 'equipar');
  teste('resistência abaixo do teto de hoje', av(fato('Ring 1', { dps: 1100, fogo: 70, res: { fogo: 70 } })).depende.some(d => d.falta.fogo === 5));
  teste('já abaixo do limite: não pode piorar', av(fato('Ring 1', { dps: 1100, caos: 10, res: { caos: 10 } })).classe === 'guardar'); teste('mínimo escolhido pela pessoa vale', av(fato('Ring 1', { dps: 1100, caos: 10, res: { caos: 10 } }), {}, { minimos: { caos: 5 } }).classe === 'equipar');
  teste('teto máximo caindo aparece', av(fato('Ring 1', { dps: 1100, maximas: { ...HOJE.maximas, fogo: 74 } })).riscos.some(t => /teto/.test(t)));
  teste('perda grande de vida efetiva reprova', av(fato('Belt', { dps: 1500, ehp: 8000 })).classe === 'fora'); teste('perda pequena aparece', av(fato('Belt', { dps: 1500, ehp: 9500 })).riscos.some(t => /vida efetiva/.test(t)));
  teste('imunidade perdida aparece', av(fato('Belt', { dps: 1500, imunes: [] })).riscos.some(t => /imune/.test(t)));
  teste('mana que para de se pagar aparece', av(fato('Belt', { dps: 1500, custoMana: 50 })).riscos.some(t => /mana/.test(t)));
  teste('joia que liga pontos distantes', av(fato('Jewel 1', { dps: 1500 }, { arvoreCai: ['Ponto X'] })).classe === 'guardar');
  teste('único repetido acima do limite', av(fato('Jewel 1', { dps: 1500 }, { limite: { maximo: 1, copias: 2 } })).classe === 'fora');
  const gt = { nome: 'Greentusk', raridade: 'UNIQUE', linhas: ['Hits Consume Parried Debuff to gain a Frenzy Charge'], semEfeito: [] }, usa = [{ nome: 'Eviscerate', linhas: ['Consumes Frenzy Charges to deal more damage'] }];
  const g = av(fato('Weapon 2', { dps: 1900 }, { antes: gt }), {}, { build: usa }); teste('Greentusk: muito dano que corta a rotação vai para "testar"', g.classe === 'testar' && /cargas de frenesi/.test(g.duvidas[0]) && /Eviscerate/.test(g.duvidas[0]), g.duvidas);
  teste('troca que também dá o recurso passa', av(fato('Weapon 2', { dps: 1900 }, { antes: gt }), { linhas: ['50% chance to gain a Frenzy Charge on Hit'] }, { build: usa }).classe === 'equipar');
  { // primeira busca real (25/12): "8.19%" tem ponto, e a regra do roubo de vida parava nele
    const VIDA = { ...HOJE, custoVida: 200, voltaVida: 50 }, sai = (l, r = 'RARE') => ({ antes: { nome: 'Golem Hunger', raridade: r, linhas: l, semEfeito: [] } }), roubo = 'Leeches 8.19% of Physical Damage as Life';
    const av2 = (velha, nova, x = {}, hoje = VIDA) => O.avaliar(hoje, fato('Weapon 2', { dps: 2000, custoVida: hoje.custoVida, voltaVida: hoje.voltaVida }, { ...sai(velha), ...x }), item({ linhas: nova }), { ...C, ...x.c });
    const perdeu = av2([roubo], ['291% increased Physical Damage']); teste('perder o roubo de vida de quem paga com vida não é "Equipar agora"', perdeu.classe === 'testar' && perdeu.duvidas.some(t => /roubo de vida/.test(t) && /Nenhuma outra peça/.test(t)), perdeu.duvidas);
    teste('sem ponto decimal também', av2(['Leeches 8% of Physical Damage as Life'], []).classe === 'testar'); teste('a peça nova tem roubo de vida: pode equipar', av2([roubo], ['Leeches 7.5% of Physical Damage as Life']).classe === 'equipar');
    teste('"aumenta o roubo" não é fonte de roubo', av2([roubo], ['30% increased amount of Life Leeched']).classe === 'testar' && av2(['30% increased amount of Life Leeched'], []).classe === 'equipar'); teste('roubo de mana não conta como de vida', av2([roubo], ['Leeches 5.5% of Physical Damage as Mana']).classe === 'testar');
    teste('outra fonte de roubo aparece no aviso', av2([roubo], [], { c: { build: [{ nome: 'Anel X', slot: 'Ring 1', linhas: [roubo] }] } }).duvidas.some(t => /Ainda sobra Anel X/.test(t)));
    const semCusto = av2([roubo], [], {}, { ...HOJE, custoVida: 0 }); teste('quem não paga com vida só recebe o aviso', semCusto.classe === 'equipar' && semCusto.riscos.some(t => /roubo de vida/.test(t)), semCusto.riscos);
    teste('ponto decimal nos outros recursos', O.elosPerdidos(['Gain 1.5 Rage on Melee Hit'], [], [{ nome: 'Berserk', linhas: ['Consumes 2.5 Rage per second'] }], false).length === 1);
    const brinde = c => av2([], [], { perdeDoPar: ['Parry'], c }); teste('Parry de brinde sem uso: aviso', brinde({}).classe === 'equipar' && brinde({}).riscos.some(t => /Parry/.test(t)));
    teste('Parry com suporte ou com quem use o estado: "A testar"', brinde({ comSuporte: ['Parry'] }).classe === 'testar' && brinde({ build: [{ nome: 'Riposte', linhas: ['40% increased Damage against Parried enemies'] }] }).classe === 'testar');
  }
  teste('peça que concede habilidade usada', av(fato('Weapon 2', { dps: 1900 }, { perdeHabilidades: ['Parry'] })).classe === 'testar');
  teste('habilidade principal para', av(fato('Weapon 1', { dps: 0 })).classe === 'fora'); teste('posição travada', av(fato('Ring 1', { dps: 1500 }), {}, { travados: ['Ring 1'] }).classe === 'fora'); teste('travar "Joia" trava qualquer encaixe de joia', av(fato('Jewel 63132', { dps: 1500 }), {}, { travados: ['Joia'] }).classe === 'fora'); teste('travar outra posição não trava a joia', av(fato('Jewel 63132', { dps: 1500 }), {}, { travados: ['Belt'] }).classe !== 'fora');
{ const f = O.semProcurar, B = { posicoes: [], travados: [], soUnicos: false };
  teste('destravar avisa o que não foi procurado', String(f({ ...B, travados: ['Joia'] }, B)) === 'Joia'); teste('travar mais não pede busca nova', !f(B, { ...B, travados: ['Joia'] }).length);
  teste('abrir para todas as posições avisa', String(f({ ...B, posicoes: ['Belt'] }, B)) === 'outras'); teste('estreitar para uma posição não avisa', !f(B, { ...B, posicoes: ['Belt'] }).length);
  teste('desligar Somente únicos avisa que faltam os raros', String(f({ ...B, soUnicos: true }, B)) === 'raros'); teste('oferta colada não avisa', !f(null, B).length); }
  teste('efeito ruim que a conta não mede', av(fato('Ring 1', { dps: 1500 }), { semEfeito: ['You cannot use Life Flasks'] }).classe === 'testar');
  const z = O.avaliar({ ...HOJE, dps: 0 }, fato('Weapon 1', { dps: 500 }), item({}), C); teste('dano zero hoje: sem percentual inventado', z.dano === null && z.classe === 'equipar');
  const s = O.avaliarAnuncio({ item: item({}), espacos: [fato('Ring 1', { dps: 1050 }), fato('Ring 2', { dps: 1100 }), fato('Ring 3', { dps: 1200 })] }, { id: 'r' }, HOJE, C); teste('terceiro anel também disputa', s.slot === 'Ring 3' && s.outrasPosicoes.length === 2);
}
{ // objetivos
  const f = fato('Boots', { dps: 1000, ehp: 11500 }), g = o => av(f, {}, { objetivo: o }).ganho; teste('defesa premia vida efetiva', g('defesa') > 14 && g('dano') < 1); teste('mapas premia velocidade', av(fato('Boots', { det: { movimento: 1.4 } }), {}, { objetivo: 'mapas' }).ganho > 3);
  teste('defesa não aceita perder vida efetiva', av(fato('Boots', { dps: 1500, ehp: 9900 }), {}, { objetivo: 'defesa' }).classe === 'fora');
}
{ // pacote
  const a = O.avaliarAnuncio({ item: item({ nome: 'forte', linhas: ['+3 to Level of all Melee Skills'] }), espacos: [fato('Amulet', { dps: 1300 }, { conjuntos: { 1: { espirito: 10, falta: { Dex: 9 } } } })] }, { id: 'a' }, HOJE, C), b = O.avaliarAnuncio({ item: item({ nome: 'repoe', linhas: ['+33 to Dexterity'] }), espacos: [fato('Ring 2', { dps: 1010 })] }, { id: 'b' }, HOJE, C);
  teste('pacote junta quem falta com quem repõe', O.paresPara([a, b]).some(p => p.a.id === 'a' && p.b.id === 'b')); teste('anel do mesmo espaço não ajuda', !O.paresPara([a, { ...b, slot: 'Amulet' }]).length);
  const p = { numeros: nums({ dps: 1310 }), conjuntos: { 1: { espirito: 10, falta: {} } }, ordem: ['Ring 2', 'Amulet'], arvoreCai: [] }; teste('par que serve', O.avaliarPar(p, a, b, HOJE, C).classe === 'equipar'); teste('par sem ordem possível não serve', O.avaliarPar({ ...p, ordem: undefined }, a, b, HOJE, C).classe !== 'equipar'); teste('par que fica preso não serve', O.avaliarPar({ ...p, presas: ['Arma 1'] }, a, b, HOJE, C).classe !== 'equipar');
  const q = O.ajudaPara([a], { orcamento: 10, cambio: CAMBIO, posicoes: [], travados: [] }, 90); teste('procura quem repõe o que falta', q.length === 2 && q[0].consulta.stats[0].filters[0].value.min === 9 && q.every(x => x.slot !== 'Amulet'));
}
console.log(`${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
