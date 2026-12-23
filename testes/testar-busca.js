// Confere a busca que usa o catálogo: fontes obrigatórias, dano com o tempo de juntar o recurso, prova peça por peça e a explicação simples.
// Uso: node testes/testar-busca.js            (calcula as builds de prova, em paralelo)
//      node testes/testar-busca.js --rapido   (só usa o que já está calculado em otimizador/prova)
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const R = p => path.join(__dirname, '..', p);
const L = require(R('otimizador/lista.js')), { montar, gemasDoApp } = require(R('otimizador/montar-guias.js')), { noDaClasse } = require(R('motor/rota.js'));
const no = (id, classe) => window.ARVORE.nos[id] ? noDaClasse(window.ARVORE, id, window.ARVORE.classes.find(c => c.nome === classe)) : {};
const DIR = R('otimizador/prova'), ARV = fs.readFileSync(R('pob/TreeData/1_0/tree.lua'), 'utf8');
// Uma de cada tipo de exigência: carga, Glory, Combo; e uma comum, que não pode mudar de número.
const CASOS = [
  ['Duelist', 'Master at Arms', 'sword2', 'Eviscerate', 'frenesi'],
  ['Huntress', 'Amazon', 'spear', "Wind Serpent's Fury", 'frenesi'],
  ['Warrior', 'Titan', 'mace2', 'Hammer of the Gods', 'glory'],
  ['Monk', 'Invoker', 'quarterstaff', 'Tempest Bell', 'combo'],
];
// Corrente de verdade: uma peça só funciona porque outra criou o efeito antes.
const CORRENTES = [['Druid', 'Shaman', 'talisman', 'Oil Barrage', null, { condicao: 'Ignite', efeito: 'rage' }]];
let ok = 0, falhas = 0;
const teste = (n, c, x) => { if (c) ok++; else { falhas++; console.log('FALHOU:', n, x === undefined ? '' : x); } };
const k0 = v => v.ciclo.semParar;
const lst = x => Array.isArray(x) ? x : [];
const arq = c => path.join(DIR, c[0] + '-' + c[3].replace(/[^A-Za-z]/g, '') + '.json');
const rodar = c => new Promise(fim => {
  if (process.argv.includes('--rapido') && fs.existsSync(arq(c))) return fim();
  fs.rmSync(arq(c), { force: true }); // sem isto, um cálculo que falhou passaria com o resultado velho
  const p = spawn(L.LUAJIT, L.argumentos(c[0], c[1], c[2], c[3], arq(c)), { cwd: L.POB, stdio: 'ignore', windowsHide: true }); p.on('close', () => fim());
});
(async () => {
  fs.mkdirSync(DIR, { recursive: true });
  await Promise.all([...CASOS, ...CORRENTES].map(rodar));
  for (const c of CORRENTES) {
    const [, , , gema] = c, res = fs.existsSync(arq(c)) ? JSON.parse(fs.readFileSync(arq(c), 'utf8')) : null, v = res && res.vencedor;
    teste(gema + ': calculou', v, res && res.erro); if (!v) continue;
    teste(gema + ': testou pares de suporte e árvore', lst(v.pares).length > 0 && lst(v.pares).every(p => p.suporte && lst(p.efeitos).length), JSON.stringify(v.pares));
  }
  { // a corrente mais forte muda quando a conta muda (a Oil Barrage perdeu a de Ignite -> Rage quando a Rage passou a exigir fonte de verdade): vale para todas as builds prontas
    let achou = 0; const mudas = [];
    for (const f of fs.readdirSync(L.DIR).filter(x => x.endsWith('_melhor.json'))) {
      const res = JSON.parse(fs.readFileSync(path.join(L.DIR, f), 'utf8')), es = lst(res.vencedor.ligacoes && res.vencedor.ligacoes.estados).filter(e => lst(e.cria).some(q => lst(q.precisa).length));
      if (!es.length) continue;
      const g = montar(res, gemasDoApp());
      for (const e of es) { achou++; const x = g.explica && g.explica.correntes.find(q => q.id === e.id); if (!(x && /só porque/.test(x.quem) && x.titulo)) mudas.push(f + ' ' + e.id); }
    }
    teste('as builds usam correntes em que uma peça depende de outra', achou > 0, achou);
    teste('toda corrente aparece na explicação', !mudas.length, mudas.slice(0, 8).join('; '));
  }
  for (const c of CASOS) {
    const [classe, asc, , gema, tipo] = c, res = fs.existsSync(arq(c)) ? JSON.parse(fs.readFileSync(arq(c), 'utf8')) : null;
    teste(gema + ': calculou', res && res.vencedor, res && res.erro); if (!res || !res.vencedor) continue;
    const v = res.vencedor, k = v.ciclo;
    teste(gema + ': tem ciclo', !!k); if (!k) continue;
    teste(gema + ': exigência certa', k.recurso === tipo, k.recurso);
    teste(gema + ': tem fonte que funciona contra chefe', lst(k.fontes).some(f => f.porSegundo > 0), JSON.stringify(k.fontes));
    teste(gema + ': as fontes de verdade estão na build', lst(k.fontes).filter(f => f.id).every(f => [...v.principal, ...v.ascensao].includes(f.id)));
    // ponto com opções: a carga só vale se a opção escolhida for a que dá a carga (conferido direto na árvore do jogo)
    for (const f of lst(k.fontes)) if (f.id && f.porSegundo > 0) {
      const op = (v.variantes || {})[f.id], i = op ? ARV.indexOf(`effectId=${op},`) : -1, bloco = i < 0 ? no(f.id, classe).s.join(' ') : ARV.slice(i, ARV.indexOf('effectId=', i + 12) > 0 ? Math.min(ARV.indexOf('effectId=', i + 12), i + 900) : i + 900);
      teste(`${gema}: ${f.nome} está com a opção que dá o recurso`, bloco.includes(f.texto.split('\n')[0]), `opção ${op}: ${bloco.slice(0, 260).replace(/\s+/g, ' ')}`);
    }
    teste(gema + ': a parte dela fica abaixo do "sem parar"', k.dela > 0 && (k.dura >= k.segundos ? Math.abs(k.dela - k.semParar) < 1 : k.dela < k.semParar), [k.dela, k.semParar, k.dura, k.segundos]);
    teste(gema + ': as contas fecham', Math.abs(k.dps - v.dps) < 1 && k.segundos > 0 && k.junta > 0, JSON.stringify([k.dps, v.dps, k.segundos]));
    teste(gema + ': outra habilidade junta o recurso', k.enquanto && k.enquanto.gema && k.enquanto.gema !== gema);
    teste(gema + ': suporte não repete nas duas habilidades', !lst(k.enquanto && k.enquanto.suportes).some(s => v.suportes.includes(s)));
    const p = v.prova;
    teste(gema + ': prova peça por peça', p && lst(p.pontos).length > 5 && lst(p.suportes).length === v.suportes.length && lst(p.itens).length >= 8, p && [lst(p.pontos).length, lst(p.suportes).length, lst(p.itens).length].join());
    teste(gema + ': tirar a arma derruba o dano', p && lst(p.itens).some(i => i.slot === 'Weapon 1' && i.dano < -30), p && JSON.stringify(lst(p.itens).find(i => i.slot === 'Weapon 1')));
    const g = montar(res, gemasDoApp()), x = g.explica;
    teste(gema + ': explicação', x && x.frase && x.passos.length >= 3 && x.grupos.length >= 4); if (!x) continue;
    teste(gema + ': conta quem junta e quem gasta', x.passos.some(s => s.texto.includes(k.enquanto.gema)) && x.passos.some(s => s.texto.includes(gema)));
    teste(gema + ': o aviso do dano não se contradiz', k.dela < k.semParar - 1 || !JSON.stringify(x.avisos).includes('sem parar'), x.avisos.join(' '));
    const pecas = x.grupos.flatMap(y => y.pecas);
    teste(gema + ': toda peça diz o que faz', pecas.every(q => q.faz.length && q.faz.every(t => t.length > 8)), pecas.filter(q => !q.faz.length).map(q => q.nome).join());
    teste(gema + ': todo suporte explicado', v.suportes.every(s => pecas.some(q => q.nome === s)));
    teste(gema + ': todo notável e keystone explicado', [...v.principal, ...v.ascensao].filter(id => (window.ARVORE.nos[id] || {}).f & 3).every(id => pecas.some(q => String(q.id) === String(id))));
    teste(gema + ': todo item explicado', lst(p && p.itens).every(i => pecas.some(q => q.slot === i.slot)), lst(p && p.itens).map(i => i.slot).join());
    teste(gema + ': palavras do jogo com significado', x.palavras.length >= 3 && x.palavras.every(w => w.quer.length > 15));
  }
  { // Eviscerate no Master at Arms: o caso que mostrou o erro
    const r = fs.existsSync(arq(CASOS[0])) ? JSON.parse(fs.readFileSync(arq(CASOS[0]), 'utf8')) : null, v = r && r.vencedor;
    if (v && v.ciclo) { // o "sem parar" é o número cru do Path of Building; no jogo os golpes dela são 480% mais rápidos e cada um bate 5% mais que o anterior, e a conta soma isso
      const golpes = 3 * v.ciclo.precisa, teto = k0(v) * 5.8 * (1 + 0.05 * (golpes - 1) / 2);
      teste('Eviscerate: o dano todo fica bem abaixo do teto sem gastar cargas', v.dps < 0.5 * teto, [v.dps, teto]);
      teste('Eviscerate: a volta é a soma das duas partes', Math.abs(v.ciclo.dela + v.ciclo.enquanto.dps * v.ciclo.junta / v.ciclo.segundos - v.dps) < 0.25 * v.dps, [v.ciclo.dela, v.dps]);
    }
    if (v && v.ciclo) teste('Eviscerate: Frenzied Slicing só conta ao matar', !lst(v.ciclo.fontes).some(f => f.nome === 'Frenzied Slicing' && f.porSegundo > 0));
  }
  { // cada ponto aparece com o nome e o efeito da classe: os mesmos que o Path of Building usou
    let certos = 0; const errados = new Set();
    for (const f of fs.readdirSync(L.DIR).filter(x => x.endsWith('.json'))) {
      const r = JSON.parse(fs.readFileSync(path.join(L.DIR, f), 'utf8')), v = r.vencedor; if (!v || !v.prova) continue;
      for (const p of lst(v.prova.pontos)) if (!(v.variantes || {})[p.id]) { if (no(p.id, r.classe).n === p.nome) certos++; else errados.add(`${r.classe} ${p.id}: app "${no(p.id, r.classe).n}", cálculo "${p.nome}"`); }
    }
    teste('nome dos pontos igual ao do cálculo', certos > 0 && !errados.size, [...errados].slice(0, 12).join('\n  '));
  }
  { // o tradutor: quase tudo o que aparece nas builds já calculadas sai em português
    const E = require(R('motor/explicar.js')), linhas = new Map();
    for (const f of fs.readdirSync(L.DIR).filter(x => x.endsWith('.json'))) { const r = JSON.parse(fs.readFileSync(path.join(L.DIR, f), 'utf8')), v = r.vencedor; if (v) for (const id of [...v.principal, ...v.ascensao]) for (const s of no(id, r.classe).s || []) linhas.set(s, (linhas.get(s) || 0) + 1); }
    let t = 0, bom = 0; const ruins = [];
    for (const [s, n] of linhas) { t += n; if (E.linha(s).certo) bom += n; else ruins.push(s); }
    teste('traduz 97% das linhas usadas nas builds', bom / t >= 0.97, `${(100 * bom / t).toFixed(1)}% · faltam ${ruins.length} de ${linhas.size}`);
    console.log(`tradução: ${(100 * bom / t).toFixed(1)}% das linhas usadas, ${linhas.size - ruins.length} de ${linhas.size} textos diferentes`);
    const diz = (en, re) => teste('traduz: ' + en, re.test(E.linha(en).texto), E.linha(en).texto);
    diz('15% increased Attack Speed', /^Você ataca 15% mais rápido/); diz('10% reduced Movement Speed', /10% mais devagar|10% menos/);
    diz('Gain 20% of Damage as Extra Cold Damage', /20%.*frio/); diz('+30% to Fire Resistance', /fogo.*\+30%/);
    diz('25% increased Damage with Hits against Enemies affected by Elemental Ailments', /25%.*(quando|contra)/); diz('Cannot be Blinded', /não.*ceg|imune.*ceg/i);
    teste('não inventa o que não conhece', E.linha('Flurble the Wobble by 12%').certo === false && E.linha('Flurble the Wobble by 12%').texto.includes('Flurble'));
  }
  console.log(`${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
})();
