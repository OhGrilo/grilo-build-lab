// Testes do motor. Uso: node testes/testar.js
const path = require('path');
const R = p => path.join(__dirname, '..', p);
global.window = {};
require(R('dados/arvore.js'));
require(R('dados/gemas.js'));
require(R('guias/shadow-infiltrator-besta.js'));
const Rota = require(R('motor/rota.js'));
const C = require(R('motor/conflitos.js'));
const A = window.ARVORE, G = window.GEMAS.gemas, guia = window.GUIAS[0];

let falhas = 0, ok = 0;
const teste = (nome, cond, extra) => { if (cond) ok++; else { falhas++; console.log('FALHOU:', nome, extra || ''); } };

// 1. Rota: todos os alvos existem e têm caminho; nenhuma rota passa por início de outra classe ou ascensão.
const alvos = guia.fases.flatMap(f => (f.passivas || []).map(p => ({ ...p, fase: f.id })));
const plano = Rota.planejar(A, guia.classe, alvos);
for (const p of plano.passos) teste('alvo com caminho: ' + p.nome, !p.erro, p.erro);
const shadow = A.classes.find(c => c.nome === 'Shadow');
for (const id of plano.alocados) {
  const n = A.nos[id];
  teste('nó permitido ' + id, !n.a && (!n.c || n.c.includes(shadow.i)), n.n);
}
// Caminho contíguo: cada nó alocado (menos o início) liga a outro alocado.
for (const id of plano.alocados) if (id !== plano.inicio) teste('contíguo ' + id, A.nos[id].l.some(o => plano.alocados.has(o)));

// 2. Troca de nó por classe: para o Shadow "Essence of the Storm" vira "Weak Points".
teste('troca de classe aplicada', !Rota.acharPorNome(A, 'Essence of the Storm', shadow) && !!Rota.acharPorNome(A, 'Weak Points', shadow));

// 3. Ascensão: 8 pontos no máximo e caminho válido.
const asc = guia.fases.flatMap(f => f.ascensao || []);
const pa = Rota.planejarAscensao(A, guia.classe, guia.ascensaoId, asc);
teste('ascensão sem erro', pa.passos.every(p => !p.erro), JSON.stringify(pa.passos.filter(p => p.erro)));
teste('ascensão cabe em 8 pontos', pa.total <= 8, pa.total);

// 4. O guia não tem erros de conflito.
for (const f of guia.fases) {
  const erros = C.verificarFase(guia, f, G, {}).filter(a => a.nivel === 'erro');
  teste('fase sem erros: ' + f.nome, erros.length === 0, JSON.stringify(erros));
}

// 5. O verificador pega erros conhecidos (regressão).
const falso = (habs) => C.verificarFase({ ...guia, fases: [] }, { nome: 'teste', niveis: [1, 100], habilidades: habs }, G, {});
const tem = (lista, txt) => lista.some(a => a.nivel === 'erro' && a.titulo.includes(txt));
teste('pega Lightning Attunement em Explosive Shot', tem(falso([{ gema: 'Explosive Shot', suportes: ['Lightning Attunement'] }]), 'corta o dano'));
// Precision I saiu do guia; texto real do PoE2DB (1.0.0C) para manter o teste.
G['Precision I'] = G['Precision I'] || { nome: 'Precision I', suporte: true, suporta: 'Supports Persistent Buff Skills, causing you to gain increased Accuracy while the Skill is active.', espirito: 10, efeitos: [] };
teste('pega Precision I em Fragmentation Rounds', tem(falso([{ gema: 'Fragmentation Rounds', suportes: ['Precision I'] }]), 'não funciona'));
teste('pega Short Fuse em munição', tem(falso([{ gema: 'Galvanic Rounds', suportes: ['Short Fuse I'] }]), 'não funciona'));
teste('pega categoria repetida', tem(falso([{ gema: 'Galvanic Rounds', suportes: ['Multishot I', 'Multishot II'] }]), 'mesma categoria'));
teste('pega Herald sem choque', tem(falso([{ gema: 'Herald of Thunder', suportes: [] }, { gema: 'Permafrost Bolts', papel: 'Congelar', suportes: [] }]), 'sem fonte de choque'));
teste('pega gema cedo demais', tem(C.verificarFase(guia, { nome: 't', niveis: [1, 20], habilidades: [{ gema: 'Stormblast Bolts', suportes: [] }] }, G, {}), 'ainda não existe'));
teste('pega Espírito insuficiente', C.verificarFase(guia, guia.fases[2], G, { espirito: 30 }).some(a => a.nivel === 'erro' && a.titulo.startsWith('Espírito')));
G['Teste Foco'] = { nome: 'Teste Foco', suporte: true, suporta: 'Supports any Skill that Hits.', efeitos: ['Supported Skills cannot inflict Elemental Ailments'] };
teste('pega suporte que impede choque', tem(falso([{ gema: 'Galvanic Rounds', papel: 'choque', suportes: ['Teste Foco'] }]), 'impede o choque'));

// 6. Atributos: Herald of Thunder no nível 90 pede 157 de Destreza (PoE2DB).
teste('requisito no nível máximo', C.requisitoNoNivel(G['Herald of Thunder'], 90).Dex === 157);

// 7. Conjuntos de armas.
require(R('dados/missoes.js'));
const Q = require(R('motor/missoes.js'));
const M = window.MISSOES;
const K = require(R('motor/conjuntos.js'));
// Missões (PoE2DB): 12 missões de +2 nos Atos 1-6 = 24; Olroth's Boon +1 na Expedição.
teste('missões dão 24 pontos até o Ato 6', Q.recompensas(M, 6).passivas === 24);
teste('Expedição dá +1', Q.recompensas(M, 7).passivas === 25);
teste('2 missões de pontos por ato', [1, 2, 3, 4, 5, 6].every(a => M.lista.filter(q => q.ato === a && q.passivas === 2).length === 2));
teste('nível 100 com tudo = 124 pontos (igual ao planejador do Mobalytics)', Q.pontosTotais(M, 100, 7).total === 124);
teste('Espírito das missões: 30 no Ato 1, 60 no Ato 3, 100 no Ato 5', Q.recompensas(M, 1).espirito === 30 && Q.recompensas(M, 3).espirito === 60 && Q.recompensas(M, 5).espirito === 100);
teste('ato informado prevalece', Q.atoConcluido(M, 90, 2).ato === 2 && !Q.atoConcluido(M, 90, 2).estimado);
// Pontos de conjunto saem dos pontos de missão que a árvore principal não usa.
teste('conjunto: só o que sobra da árvore principal', K.pontosDeConjunto({ missao: 24, total: 118, custoPrincipal: 115 }).pontos === 3);
teste('conjunto: limite dos pontos de missão', K.pontosDeConjunto({ missao: 24, total: 200, custoPrincipal: 115 }).pontos === 24);
teste('conjunto: sem sobra, zero', K.pontosDeConjunto({ missao: 24, total: 100, custoPrincipal: 115 }).pontos === 0);
teste('conjunto: número informado prevalece', K.pontosDeConjunto({ missao: 24, total: 100, custoPrincipal: 115, informado: 10 }).pontos === 10);
// Fase 2: com 30 de Espírito (Ato 1), o guia não pode pedir mais que 30.
const f2 = guia.fases[1];
teste('fase 2 cabe no Espírito das missões', !C.verificarFase(guia, f2, G, { espiritoMissoes: 30 }).some(a => a.titulo.startsWith('Espírito') && a.nivel !== 'info'));
teste('aviso quando missões não dão Espírito suficiente', C.verificarFase(guia, guia.fases[3], G, { espiritoMissoes: 30 }).some(a => a.titulo.startsWith('Espírito') && a.nivel === 'aviso'));
const base = new Set([plano.inicio]);
for (const s of plano.passos) if (!s.erro && !s.opcional) s.nos.forEach(n => base.add(n.id));
const av = K.avaliar(A, guia, G, base, plano.classe, { pontos: 24, foco: 'equilibrado' });
for (const v of av.resultados) for (const c of v.conjuntos) {
  teste(`conjunto ${v.id}/${c.nome} dentro do orçamento`, c.rota.gasto <= 24, c.rota.gasto);
  for (const s of c.rota.passos) teste(`alvo de conjunto existe: ${s.nome}`, !s.erro, s.erro);
  // Caminho do conjunto contíguo: cada nó liga à árvore principal ou a outro nó do mesmo conjunto.
  const meus = new Set(c.rota.nos);
  for (const id of meus) teste(`conjunto contíguo ${v.id}/${c.nome} ${id}`, A.nos[id].l.some(o => base.has(o) || meus.has(o)));
  for (const id of meus) teste(`nó de conjunto permitido ${id}`, !A.nos[id].a && (!A.nos[id].c || A.nos[id].c.includes(shadow.i)));
  for (const s of c.rota.passos) if (s.nome && !guia.conjuntosArmas.valor[s.nome]) teste('alvo com peso: ' + s.nome, false);
}
teste('variações do guia são válidas', av.resultados.every(v => v.valida));
// Arma que a habilidade não aceita: a variação é rejeitada.
const guiaArco = { ...guia, conjuntosArmas: { ...guia.conjuntosArmas, variantes: [{ id: 'arco', nome: 'teste', conjuntos: [
  { nome: 'I', arma: 'besta', armaTipos: ['Crossbows', 'Any Martial Weapon'], habilidades: ['Galvanic Rounds', 'Explosive Shot', 'Voltaic Grenade', 'Flash Grenade', 'Emergency Reload'], alvos: [] },
  { nome: 'II', arma: 'arco', armaTipos: ['Bows', 'Any Martial Weapon'], habilidades: ['Stormblast Bolts'], alvos: [] }] }] } };
teste('arma errada no conjunto é rejeitada', K.avaliar(A, guiaArco, G, base, plano.classe, { pontos: 5, foco: 'equilibrado' }).resultados[0].valida === false);
// Se sobrassem 24 pontos, duas bestas ganhariam mais de 10%: aí o app sugere.
teste('com 24 pontos livres, a alternativa é sugerida', av.alternativaVence === true);
// Sem pontos sobrando, nenhuma alternativa de armas é sugerida.
teste('sem pontos, alternativa não vence', !K.avaliar(A, guia, G, base, plano.classe, { pontos: 0, foco: 'chefes' }).alternativaVence);
// Com 9 pontos (nível 100), a segunda besta não compensa nesta build.
teste('nível 100: Infiltrator fica com uma besta', !K.avaliar(A, guia, G, base, plano.classe, { pontos: 9, foco: 'equilibrado' }).alternativaVence);
teste('há uma recomendação', !!av.melhor && av.veredito.length > 10);
// Com 0 pontos de conjunto não há o que especializar: fica o padrão.
const av0 = K.avaliar(A, guia, G, base, plano.classe, { pontos: 0, foco: 'chefes' });
teste('sem pontos de conjunto, fica o padrão', av0.melhor === av0.padrao || av0.melhor.pontuacao === av0.padrao.pontuacao);

// Troca automática: só a variação com habilidades presas troca de arma no combo.
teste('troca automática conta trocas no combo', av.resultados.find(v => v.id === 'auto').trocas > 0);
teste('troca na mão não troca no meio do combo', av.resultados.find(v => v.id === 'manual').trocas === 0);
teste('uma besta nunca troca', av.resultados.filter(v => v.id.startsWith('um')).every(v => v.trocas === 0));
// Sem segunda besta: a recomendação não pode exigir uma.
const avNao = K.avaliar(A, guia, G, base, plano.classe, { pontos: 24, foco: 'equilibrado', segundaArma: 'nao' });
teste('sem segunda besta, recomenda opção de uma besta', avNao.melhor && !avNao.melhor.precisaSegunda, avNao.melhor && avNao.melhor.id);
// Ganho pequeno não justifica a segunda besta.
const guiaExigente = { ...guia, conjuntosArmas: { ...guia.conjuntosArmas, ganhoMinimoSegundaArma: 500 } };
const avEx = K.avaliar(A, guiaExigente, G, base, plano.classe, { pontos: 24, foco: 'equilibrado' });
teste('ganho abaixo do mínimo fica com uma besta', !avEx.melhor.precisaSegunda && avEx.veredito.includes('pouco para pagar'));

// Habilidade principal num conjunto de utilidade = erro (o caso do Eviscerate no conjunto da Greentusk).
const guiaUtil = { ...guia, conjuntosArmas: { ...guia.conjuntosArmas, variantes: [{ id: 'util', nome: 'teste', conjuntos: [
  { nome: 'I', arma: 'besta', armaTipos: ['Crossbows', 'Any Martial Weapon'], habilidades: ['Galvanic Rounds', 'Explosive Shot', 'Voltaic Grenade', 'Flash Grenade', 'Emergency Reload'], alvos: [] },
  { nome: 'II', arma: 'besta de utilidade', utilidade: true, armaTipos: ['Crossbows', 'Any Martial Weapon'], habilidades: ['Stormblast Bolts'], alvos: [] }] }] } };
const avU = K.avaliar(A, guiaUtil, G, base, plano.classe, { pontos: 5, foco: 'equilibrado' });
teste('pega habilidade principal no conjunto de utilidade', avU.resultados[0].achados.some(a => a.nivel === 'erro' && a.texto.includes('Stormblast Bolts é habilidade principal')));
// Guias calculados pelo otimizador (Path of Building): rota válida, fases contínuas, gemas conhecidas, pontos dentro do limite.
const fs = require('fs');
if (fs.existsSync(R('guias/gerados.js'))) {
  const antes = window.GUIAS.length;
  if (fs.existsSync(R('dados/gemas-pob.js'))) require(R('dados/gemas-pob.js'));
  require(R('guias/gerados.js'));
  const gerados = window.GUIAS.slice(antes);
  const M2 = (require(R('dados/missoes.js')), window.MISSOES), Q2 = require(R('motor/missoes.js'));
  for (const g of gerados) {
    teste('gerado tem classe e ascensão da árvore: ' + g.id, A.classes.some(c => c.nome === g.classe && c.ascensoes.some(x => x.id === g.ascensaoId)));
    const alv = g.fases.flatMap((f, i) => (f.passivas || []).map(p => ({ ...p, fase: i })));
    const pl = Rota.planejar(A, g.classe, alv);
    for (const p of pl.passos) teste(`${g.id}: passiva com caminho ${p.nome}`, !p.erro, p.erro);
    const pas = Rota.planejarAscensao(A, g.classe, g.ascensaoId, g.fases.flatMap((f, i) => (f.ascensao || []).map(p => ({ ...p, fase: i }))));
    for (const p of pas.passos) teste(`${g.id}: ascensão com caminho ${p.nome}`, !p.erro, p.erro);
    teste(`${g.id}: ascensão até 8 pontos`, pas.total <= 8, pas.total);
    g.fases.forEach((f, i) => {
      if (i) teste(`${g.id}: fases contínuas ${f.id}`, f.niveis[0] === g.fases[i - 1].niveis[1] + 1);
      teste(`${g.id}: fase ${f.id} tem habilidade principal`, f.habilidades.some(h => h.papel === 'Dano principal'));
      for (const h of f.habilidades) { teste(`${g.id}: gema conhecida ${h.gema}`, !!G[h.gema]); for (const s of h.suportes || []) teste(`${g.id}: suporte conhecido ${s}`, !!G[s] && G[s].suporte); }
      const gasto = pl.passos.filter(p => p.fase <= i && !p.erro).reduce((t, p) => Math.max(t, p.acumulado), 0);
      const limite = Q2.pontosTotais(M2, f.niveis[1], Q2.atoConcluido(M2, f.niveis[1], 7).ato).total + 2;
      teste(`${g.id}: pontos da fase ${f.id} cabem (${gasto} de ${limite})`, gasto <= limite);
    });
  }
  console.log(`Guias calculados testados: ${gerados.length}`);
}
// Mecânicas: o dicionário que explica o que muda na build.
require(R('motor/mecanicas.js'));
const Mec = globalThis.Mecanicas || window.Mecanicas, idsMec = (...l) => Mec.ler(l).map(x => x.id).join();
teste('mecânica: Impale em raio', idsMec('Impales inflicted with this Weapon are Electrified') === 'impale-raio');
teste('mecânica: defesa não conta como veneno', idsMec('53% reduced Poison Duration on you') === '');
teste('mecânica: o que a gema não aceita não conta', idsMec('Supports any Skill that Hits. Cannot Support Skills that Consume Freeze.') === '');
{ const c = Mec.comparar([{ nome: 'A', linhas: ['10% chance to Blind'] }], [{ nome: 'B', linhas: ['Hits Break 10% Armour'] }]); teste('mecânica: entra e sai', c.novas[0].id === 'quebra-armadura' && c.perdidas[0].id === 'cega'); }
{ const l = Mec.ligadas([{ slot: 'Helmet', linhas: ['+2 to Level of all Minion Skills', '+50 to maximum Life'] }, { slot: 'Gloves', linhas: ['+50 to maximum Life'] }, { slot: 'Body Armour', linhas: [] }], [{ nome: 'Minion Damage', linhas: ['Minions deal 10% increased Damage'] }, { nome: 'Sturdy Metal', linhas: ['80% increased Armour from Equipped Body Armour'] }]);
  teste('ligação: linha do item que a árvore usa', l.Helmet.linhas.length === 1 && l.Helmet.linhas[0].nos[0] === 'Minion Damage' && !l.Gloves);
  teste('ligação: ponto que fala da peça', l['Body Armour'].usam[0].nome === 'Sturdy Metal' && !l.Helmet.usam.length); }
console.log(`\nConjuntos (24 pontos, equilibrado): ${av.veredito}`);
// Leitura de links: só os sites conhecidos, só https.
import('../scripts/ninja.mjs').then(({ lerEntrada }) => {
  const t = x => (lerEntrada(x) || {}).tipo || null;
  teste('link do poe.ninja', t('https://poe.ninja/poe2/profile/Conta-1234/character/Nome') === 'ninja' || t('https://poe.ninja/poe2/builds/liga/character/Conta-1234/Nome') === 'ninja');
  teste('link do pobb.in', t('https://pobb.in/AbC123_-') === 'pob');
  for (const x of ['http://pobb.in/AbC123', 'https://pobb.in.exemplo.com/AbC123', 'https://exemplo.com/pob/AbC123', 'http://127.0.0.1:5173/pob/a', 'file:///C:/a', '', 'zzz']) teste('link recusado: ' + x, t(x) === null);
  // Quanto vale meu item: leitura do texto copiado do jogo e busca de parecidos.
  require(R('dados/mercado-tudo.js'));
  const Valor = require(R('motor/valor.js')), TM = window.MERCADO_TUDO, lerItem = t => Valor.ler(t, TM), achaMod = (it, re) => it.mods.find(m => re.test(m.linha));
  {
    const anel = lerItem('Item Class: Rings\nRarity: Rare\nDread Loop\nSapphire Ring\n--------\nItem Level: 79\n--------\n+28% to Cold Resistance (implicit)\n--------\nAdds 10 to 18 Physical Damage to Attacks\n+95 to maximum Life\n+31% to Fire Resistance\n+22% to all Elemental Resistances');
    teste('anel: resistências somadas', anel.res === 28 + 31 + 66, anel.res);
    teste('anel: dano usa a média', achaMod(anel, /^Adds/).valor === 14);
    const q = Valor.busca(anel, 'perto');
    teste('anel: busca com vida e resistência', q.stats[0].filters.some(f => f.id === 'explicit.stat_3299347043' && f.value.min === 85) && q.stats[0].filters.some(f => /total_elemental/.test(f.id)));
    const arma = lerItem('Item Class: Two Hand Swords\r\nRarity: Rare\r\nDoom Edge\r\nGreatsword\r\n--------\r\nPhysical Damage: 150-250 (augmented)\r\nAttacks per Second: 1.50\r\n--------\r\nItem Level: 81\r\n--------\r\n{ Prefix Modifier "Merciless" (Tier: 1) }\r\n175(170-179)% increased Physical Damage\r\n20% reduced Attribute Requirements\r\n--------\r\nCorrupted');
    teste('arma: dano por segundo', arma.totais[0].id === 'pdps' && arma.totais[0].valor === 300);
    teste('arma: linha coberta pelo total', achaMod(arma, /Physical/).coberta && achaMod(arma, /Physical/).valor === 175);
    teste('arma: reduced vira negativo', achaMod(arma, /Attribute/).valor === -20 && arma.corrompido);
    const arco = lerItem('Item Class: Bows\nRarity: Rare\nA\nB\n--------\nItem Level: 81\n--------\nBow Attacks fire an additional Arrow\n');
    teste('arco: flecha adicional', arco.mods.length === 1 && arco.mods[0].valor === 1);
    const besta = lerItem('Item Class: Crossbows\nRarity: Rare\nA\nB\n--------\nItem Level: 81\n--------\nLoads 2 additional bolts\n');
    teste('besta: virotes', besta.mods.length === 1 && besta.mods[0].valor === 2);
    const tab = { 'Exalted Orb': 0.01, 'Uncut Skill Gem (Level 14)': 0.002, 'Astramentis|Stellar Amulet': 5 };
    const orbe = lerItem('Item Class: Stackable Currency\nRarity: Currency\nExalted Orb\n--------\nStack Size: 1,037/20');
    teste('moeda: preço e pilha', Valor.precoPronto(orbe, tab) === 0.01 && orbe.quantidade === 1037, orbe.quantidade);
    teste('gema: preço pelo nível', Valor.precoPronto(lerItem('Item Class: Uncut Skill Gems\nRarity: Currency\nUncut Skill Gem\n--------\nLevel: 14'), tab) === 0.002);
    teste('único: preço', Valor.precoPronto(lerItem('Item Class: Amulets\nRarity: Unique\nAstramentis\nStellar Amulet'), tab) === 5);
    teste('raro: sem preço inventado', Valor.precoPronto(anel, tab) === null);
    teste('não identificado', lerItem('Item Class: Rings\nRarity: Rare\nSapphire Ring\n--------\nUnidentified').fechado);
    teste('português e lixo', lerItem('Classe do Item: Anéis\nRaridade: Raro\nX').erro === 'portugues' && lerItem('ola').erro === 'texto');
  }
  console.log(`\n${ok} ok, ${falhas} falhas. Rota total: ${plano.total} pontos; ascensão: ${pa.total} pontos.`);
  for (const p of plano.passos) console.log(`  [${p.fase}] ${p.nome}: +${p.custo} (total ${p.acumulado})`);
  process.exit(falhas ? 1 : 0);
});
