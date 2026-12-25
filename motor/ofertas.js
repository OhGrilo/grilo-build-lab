// PQP: escolhe as três ofertas. Recebe FATOS medidos no personagem inteiro (pob/grilo-ofertas.lua) e devolve o que mostrar e por quê.
// Não busca, não calcula build e não inventa preço: tudo aqui é regra que se testa sem internet (testes/testar-ofertas.js).
(function (raiz) {
  'use strict';
  const ATR = { Str: 'Força', Dex: 'Destreza', Int: 'Inteligência' }, RES = { fogo: 'fogo', frio: 'frio', raio: 'raio', caos: 'caos' };
  const lista = x => Array.isArray(x) ? x : [], fmt = n => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const juntar = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
  const PADRAO = { pct: 25, ganhoMinimo: 1, extraMinimo: 3, perdaVida: 10 };
  const OBJETIVOS = {
    dano: { nome: 'dano sustentado contra chefe', criterio: 'Ordem pelo dano por segundo contra um chefe, parado e levando golpes. Vida efetiva desempata.', nota: (d, v) => d * Math.pow(v, 0.02) },
    mapas: { nome: 'limpar mapas', criterio: 'Dano por segundo, com peso para velocidade de movimento e área do golpe. É uma estimativa: o cálculo é contra um alvo.', nota: (d, v, m, a) => d * Math.sqrt(m) * Math.pow(a, 0.3) * Math.pow(v, 0.1) },
    defesa: { nome: 'sobreviver mais', criterio: 'Ordem pela vida efetiva. O dano pode cair no máximo 5%.', nota: (d, v) => v * Math.pow(d, 0.02) },
    equilibrio: { nome: 'equilíbrio', criterio: 'Dano e vida efetiva com o mesmo peso.', nota: (d, v) => Math.sqrt(d * v) }
  };
  const razao = (a, b) => b > 0 ? a / b : a > 0 ? null : 1; // null: hoje é zero, percentual não existe

  // ---------- preço ----------
  // cambio = quantos Exalted e quantos Chaos valem 1 Divine
  function emDivine(p, cambio) {
    if (!p || !(p.valor > 0)) return null;
    if (p.moeda === 'divine') return p.valor;
    return cambio && cambio[p.moeda] > 0 ? p.valor / cambio[p.moeda] : null;
  }
  const emChaos = (d, cambio) => d !== null && cambio && cambio.chaos > 0 ? d * cambio.chaos : null;
  const percentil = (l, p) => { if (!l.length) return null; const s = [...l].sort((a, b) => a - b), i = (s.length - 1) * p, a = Math.floor(i); return s[a] + (s[Math.min(a + 1, s.length - 1)] - s[a]) * (i - a); };

  // ---------- o que liga a build ----------
  // Recurso que uma peça cria e outra gasta. A calculadora supõe o recurso cheio: sem a fonte, o número continua igual e a build para.
  const RECURSOS = [
    ['cargas de frenesi', 'Frenzy Charges?'], ['cargas de poder', 'Power Charges?'], ['cargas de resistência', 'Endurance Charges?'], ['Rage', 'Rage'], ['Glory', 'Glory'],
    ['Parried', 'Parried'], ['Combo', 'Combo'], ['Darkness', 'Darkness'], ['Druidic Prowess', 'Druidic Prowess'], ['Impale', 'Impal(?:e|es|ed|ing)'], ['Wither', 'Wither(?:ed)?']
  ].map(([nome, t]) => ({ nome, da: new RegExp(`(?:\\bgains?\\b|generat|\\bgrants?\\b|\\bappl(?:y|ies)\\b|\\binflict|\\bbuilds?\\b|chance to|\\+\\d+ to maximum)[^.]*\\b${t}\\b|^Hits[^.]*\\b${t}\\b`, 'i'), usa: new RegExp(`(?:consum|spend|spent|expend|remov|extract|\\bper\\b|for each|for every|\\bwhile\\b|requires?|against|\\bagainst\\b)[^.]*\\b${t}\\b|\\b${t}\\b[^.]*(?:consumed|spent)|All Hits count as Consuming[^.]*\\b${t}\\b`, 'i') }));
  const RUIM = /\b(?:cannot|can't|no longer|lose|loses|less|reduced|sacrifice|disabled|instead|you take|taken|cannot be)\b/i;
  // Só a linha que CRIA o roubo de vida: "Leeches 8.19% of Physical Damage as Life". "30% increased amount of Life Leeched" aumenta um roubo que já existe.
  const ROUBO = /\bLeech\w* \d+% of [^.]*\bas\b[^.]*\bLife\b|\d+% of [^.]*\bLeeched as\b[^.]*\bLife\b|\bLeech Life\b(?! \d)/i;
  const semDecimal = l => String(l).replace(/(\d)[.,](?=\d)/g, '$1'); // o ponto de "8.19%" não é fim de frase
  // fora: linhas do resto da build { nome, linhas } (árvore, gemas, outras peças); recursos que a peça que sai cria e alguém usa
  function elosPerdidos(sai, entra, build, custaVida) {
    const out = [], tem = (l, re) => lista(l).some(x => re.test(semDecimal(x))), resto = lista(build);
    for (const r of RECURSOS) if (tem(sai, r.da) && !tem(entra, r.da)) {
      const quem = resto.filter(p => tem(p.linhas, r.usa)).map(p => p.nome);
      if (quem.length) out.push({ recurso: r.nome, quem: [...new Set(quem)].slice(0, 3), sobra: resto.filter(p => tem(p.linhas, r.da)).map(p => p.nome).slice(0, 3) });
    }
    if (custaVida && tem(sai, ROUBO) && !tem(entra, ROUBO)) out.push({ recurso: 'roubo de vida', vida: true, quem: [], sobra: resto.filter(p => tem(p.linhas, ROUBO)).map(p => p.nome).slice(0, 3) });
    return out;
  }

  // As linhas da peça de hoje que mantêm a build de pé e que o mercado sabe filtrar. A busca desta posição pede uma peça que também tenha.
  function essenciais(p, build, custaVida) {
    const h = p.hoje || {}, fora = lista(build).filter(x => x.slot !== p.slot), out = [], cod = l => (lista(p.codigos).find(c => c.linha === l) || {}).id;
    const por = (nome, re) => { const l = lista(h.linhas).filter(x => re.test(semDecimal(x))), id = l.map(cod).find(Boolean); if (l.length) out.push({ recurso: nome, id: id || null, linha: l[0] }); };
    for (const x of elosPerdidos(h.linhas, [], fora, custaVida)) if (!x.sobra.length) por(x.recurso, x.vida ? ROUBO : RECURSOS.find(r => r.nome === x.recurso).da);
    return out;
  }

  // A tela fala "Joia"; o personagem tem "Jewel 63132". Os dois são o mesmo lugar, para travar e para procurar.
  const incluiLugar = (l, s) => lista(l).some(p => p === s || p === 'Joia' && /^Jewel/.test(s) || s === 'Joia' && /^Jewel/.test(p));

  // A escolha é refeita na hora com o que já foi medido. Quando o pedido novo abre uma porta que a busca não olhou, devolve o que ficou sem procurar.
  function semProcurar(busca, agora) {
    if (!busca) return []; const b = lista(busca.posicoes), n = lista(agora.posicoes), t = [];
    if (b.length && !n.length) t.push('outras'); else if (b.length) t.push(...n.filter(s => !incluiLugar(b, s)));
    t.push(...lista(busca.travados).filter(s => !incluiLugar(agora.travados, s) && (!n.length || incluiLugar(n, s))));
    if (busca.soUnicos && !agora.soUnicos) t.push('raros');
    return [...new Set(t)];
  }

  // ---------- uma peça numa posição ----------
  // hoje: números de hoje; e: fatos da troca; item: ficha; c: { nivel, falta0, objetivo, minimos, perdaVida, ganhoMinimo, build, travados }
  // Classes: equipar (entra hoje, sozinha), guardar (falta algo antes), testar (há efeito que a conta não prova), fora (não serve ou não melhora).
  function avaliar(hoje, e, item, c) {
    const n = e.numeros, motivos = [], depende = [], duvidas = [], riscos = [], obj = OBJETIVOS[c.objetivo] || OBJETIVOS.dano;
    // vale o pior entre a conta com a peça trocada e a troca de verdade no personagem
    const dps = e.real ? Math.min(n.dps, e.real.dps) : n.dps, ehp = e.real ? Math.min(n.ehp, e.real.ehp) : n.ehp;
    const rd = razao(dps, hoje.dps), rv = razao(ehp, hoje.ehp), pct = r => r === null ? null : 100 * (r - 1);
    const mov = razao((n.det || {}).movimento || 1, (hoje.det || {}).movimento || 1) || 1, area = hoje.area > 0 && n.area > 0 ? n.area / hoje.area : 1;
    const ganho = 100 * (obj.nota(rd === null ? 1 : rd, rv === null ? 1 : rv, mov, area) - 1);
    const r = { slot: e.slot, dps, ehp, dano: pct(rd), vida: pct(rv), ganho, difDano: dps - hoje.dps, difVida: ehp - hoje.ehp, motivos, depende, duvidas, riscos, res: {}, atributos: {}, numeros: n, antes: e.antes };
    if (incluiLugar(c.travados, e.slot)) motivos.push('Você travou esta posição.');
    // o que falta para vestir
    if (item.nivel > c.nivel) depende.push({ tipo: 'nivel', texto: `Pede nível ${item.nivel}, e você está no ${c.nivel}.` });
    const semAtr = {};
    for (const [set, x] of Object.entries(e.conjuntos || {})) for (const [k, v] of Object.entries(x.falta || {})) { const antes = (((c.falta0 || {})[set] || {}).falta || {})[k] || 0; if (v > antes + 0.01) semAtr[k] = Math.max(semAtr[k] || 0, v); }
    for (const k of Object.keys(ATR)) if ((e.pede || {})[k] > ((e.vestindo || {})[k] ?? Infinity) + 0.01) semAtr[k] = Math.max(semAtr[k] || 0, Math.ceil(e.pede[k] - e.vestindo[k]));
    if (Object.keys(semAtr).length) { const quem = lista(e.desligam); depende.push({ tipo: 'atributo', falta: semAtr, texto: `Faltam ${juntar(Object.entries(semAtr).map(([k, v]) => `${fmt(v)} de ${ATR[k]}`))}.${quem.length ? ` Sem a peça que sai, desligam: ${juntar(quem)}.` : ''}` }); }
    else if (lista(e.presas).length) depende.push({ tipo: 'ordem', texto: `Ao tirar a peça antiga, ${juntar(e.presas)} ${e.presas.length > 1 ? 'desligam' : 'desliga'} e não ${e.presas.length > 1 ? 'voltam' : 'volta'} sozinha${e.presas.length > 1 ? 's' : ''}: use antes outra peça com atributo.` });
    for (const [set, x] of Object.entries(e.conjuntos || {})) { const antes = Math.min(0, (((c.falta0 || {})[set] || {}).espirito) || 0); if ((x.espirito ?? 0) < antes - 0.01) { depende.push({ tipo: 'espirito', texto: `Faltam ${fmt(antes - x.espirito)} de Espírito para manter o que você deixa ligado.` }); break; } }
    if (e.limite) motivos.push(`Este item só pode ser usado ${e.limite.maximo === 1 ? 'uma vez' : e.limite.maximo + ' vezes'}, e você já usa ${e.limite.copias - 1}.`);
    // resistências: até o teto de hoje, ou o mínimo que a pessoa pediu. Quem já está abaixo não pode piorar.
    const faltaRes = {};
    for (const k of Object.keys(RES)) {
      const a = hoje[k] || 0, d = n[k] || 0, min = (c.minimos || {})[k], piso = Number.isFinite(min) ? Math.min(min, a) : a;
      r.res[k] = { antes: a, depois: d, totalAntes: (hoje.res || {})[k], totalDepois: (n.res || {})[k], maximoAntes: (hoje.maximas || {})[k], maximoDepois: (n.maximas || {})[k] };
      if (d < piso - 0.01) faltaRes[k] = Math.ceil(piso - d);
      else if (((n.res || {})[k] ?? 0) < ((hoje.res || {})[k] ?? 0) - 0.5) riscos.push(`Sobra menos resistência a ${RES[k]}: ${fmt(hoje.res[k])}% → ${fmt(n.res[k])}% antes do teto.`);
      if ((n.maximas || {})[k] < (hoje.maximas || {})[k]) riscos.push(`O teto de resistência a ${RES[k]} cai de ${fmt(hoje.maximas[k])}% para ${fmt(n.maximas[k])}%.`);
    }
    if (Object.keys(faltaRes).length) depende.push({ tipo: 'resistencia', falta: faltaRes, texto: `Reponha antes ${juntar(Object.entries(faltaRes).map(([k, v]) => `${fmt(v)} pontos de resistência a ${RES[k]}`))}.` });
    for (const [k, id] of [['Str', 'forca'], ['Dex', 'destreza'], ['Int', 'inteligencia']]) r.atributos[k] = { antes: hoje[id] || 0, depois: n[id] || 0 };
    // defesa: nada some calado
    const perda = c.objetivo === 'defesa' ? 0 : Number.isFinite(c.perdaVida) ? c.perdaVida : PADRAO.perdaVida;
    if (r.vida !== null && r.vida < -perda - 0.01) motivos.push(`Perde ${fmt(-r.vida)}% de vida efetiva, mais que o limite de ${fmt(perda)}%.`);
    else if (r.vida !== null && r.vida < -0.5) riscos.push(`Perde ${fmt(-r.vida)}% de vida efetiva.`);
    if (c.objetivo === 'defesa' && r.dano !== null && r.dano < -5) motivos.push(`Perde ${fmt(-r.dano)}% de dano.`);
    if (hoje.dps > 0 && !(dps > 0)) motivos.push('A habilidade principal para de funcionar com esta peça.');
    for (const [k, nome] of [['vida', 'Vida'], ['es', 'Escudo de energia'], ['armadura', 'Armadura'], ['evasao', 'Evasão']]) if (hoje[k] > 50 && (n[k] || 0) < 0.9 * hoje[k]) riscos.push(`${nome} cai de ${fmt(Math.round(hoje[k]))} para ${fmt(Math.round(n[k] || 0))}.`);
    for (const [k, nome] of [['bloqueio', 'Bloqueio'], ['golpeFisico', 'Maior golpe físico que você aguenta'], ['golpeFogo', 'Maior golpe de fogo que você aguenta'], ['golpeFrio', 'Maior golpe de frio que você aguenta'], ['golpeRaio', 'Maior golpe de raio que você aguenta'], ['golpeCaos', 'Maior golpe de caos que você aguenta']]) { const a = (hoje.det || {})[k], d = (n.det || {})[k]; if (a > 0 && (d || 0) < 0.9 * a) riscos.push(`${nome} cai de ${fmt(Math.round(a))} para ${fmt(Math.round(d || 0))}.`); }
    const imunes = lista(hoje.imunes).filter(x => !lista(n.imunes).includes(x)); if (imunes.length) riscos.push(`Deixa de ser imune a ${juntar(imunes)}.`);
    if ((n.efeitoMaldicao ?? 100) > (hoje.efeitoMaldicao ?? 100) + 0.5) riscos.push('As maldições passam a pesar mais em você.');
    // custo: se hoje se paga e com a peça não, a build para no meio da luta
    for (const [c1, v1, nome] of [['custoMana', 'voltaMana', 'mana'], ['custoVida', 'voltaVida', 'vida']]) {
      const saldo = (hoje[v1] || 0) - (hoje[c1] || 0), novo = (n[v1] || 0) - (n[c1] || 0);
      if (saldo >= 0 && novo < -0.5) riscos.push(`O gasto de ${nome} passa a ser maior que a recuperação: ${fmt(-novo)} por segundo a menos.`);
      else if (saldo < 0 && novo < 1.15 * saldo - 1) riscos.push(`O gasto de ${nome} aumenta: hoje faltam ${fmt(-saldo)} por segundo, e passam a faltar ${fmt(-novo)}.`);
    }
    if ((n.manaLivre ?? 1) < 0 && (hoje.manaLivre ?? 1) >= 0 || (n.vidaLivre ?? 1) <= 0) depende.push({ tipo: 'reserva', texto: 'As reservas passam do que você tem de vida ou mana.' });
    // mecanismo
    const fora = lista(c.build).filter(p => !p.slot || !(e.slot === p.slot || lista(c.saem).includes(p.slot)));
    if (lista(e.arvoreCai).length) depende.push({ tipo: 'arvore', texto: `A joia que sai liga pontos distantes da árvore. Sem ela, caem: ${juntar(e.arvoreCai.slice(0, 4))}.` });
    if (lista(e.perdePontos).length) duvidas.push(`A peça que sai dá pontos da árvore: ${juntar(e.perdePontos)}.`);
    if (lista(e.perdeHabilidades).length) { const usa = e.perdeHabilidades.filter(h => lista(c.habilidades).includes(h)); if (usa.length) duvidas.push(`A peça que sai concede ${juntar(usa)}, que a sua build usa.`); }
    // Habilidade que vem de brinde com a arma: só é da build se tem suporte nela ou se outra peça usa o estado que ela cria.
    for (const h of lista(e.perdeDoPar)) {
      const estado = h === 'Parry' ? RECURSOS.find(x => x.nome === 'Parried') : null, quem = estado ? fora.filter(p => p.nome !== h && lista(p.linhas).some(l => estado.usa.test(semDecimal(l)))).map(p => p.nome) : [];
      if (quem.length || lista(c.comSuporte).includes(h)) duvidas.push(`A arma que sai dá ${h}, que a sua build usa${quem.length ? ` em ${juntar([...new Set(quem)].slice(0, 3))}` : ''}.`);
      else riscos.push(`Você perde ${h}, que a arma de hoje dá.`);
    }
    if (e.perdeKeystone) duvidas.push(`Sai a regra "${e.perdeKeystone}", que muda como a build inteira funciona.`);
    if (e.ganhaKeystone) duvidas.push(`Entra a regra "${e.ganhaKeystone}", que muda como a build inteira funciona.`);
    if (e.outroTipo) duvidas.push('É outro tipo de arma: confira se todas as suas habilidades funcionam com ela.');
    for (const x of elosPerdidos((e.antes || {}).linhas, item.linhas, fora, hoje.custoVida > 0)) duvidas.push(`${x.vida ? 'A peça que sai dá o roubo de vida que ajuda a pagar as suas habilidades, que gastam vida.' : `A peça que sai alimenta ${x.recurso}, usado por ${juntar(x.quem)}.`}${x.sobra.length ? ` Ainda sobra ${juntar(x.sobra)}, mas o ritmo não foi medido.` : ' Nenhuma outra peça sua faz isso.'}`);
    if (!(hoje.custoVida > 0) && lista((e.antes || {}).linhas).some(l => ROUBO.test(semDecimal(l))) && !lista(item.linhas).some(l => ROUBO.test(semDecimal(l)))) riscos.push('Você perde o roubo de vida da peça de hoje.');
    const cegas = lista(item.semEfeito), cegasRuins = cegas.filter(l => RUIM.test(l));
    if ((e.antes || {}).raridade === 'UNIQUE' && lista(e.antes.semEfeito).length) duvidas.push(`A peça de hoje tem efeito que a conta não mede: ${lista(e.antes.semEfeito).join(' · ')}.`);
    else if (lista((e.antes || {}).semEfeito).length) riscos.push(`A peça de hoje tem efeito que a conta não mede: ${e.antes.semEfeito.join(' · ')}.`);
    if (cegasRuins.length) duvidas.push(`Esta peça tem um efeito que pode atrapalhar, e a conta não mede: ${cegasRuins.join(' · ')}.`);
    const minimo = Number.isFinite(c.ganhoMinimo) ? c.ganhoMinimo : PADRAO.ganhoMinimo, melhora = ganho >= minimo || rd === null;
    if (!melhora) { if (cegas.length && item.raridade === 'UNIQUE' && !cegasRuins.length) duvidas.push(`O ganho medido é só ${fmt(ganho)}%, mas este único tem efeito que a conta não mede: ${cegas.join(' · ')}. Para saber, só testando no jogo.`); else motivos.push(ganho < 0 ? 'Piora a sua build.' : `Melhora só ${fmt(ganho)}%, abaixo do mínimo de ${fmt(minimo)}%.`); }
    if (cegas.length && !cegasRuins.length && melhora) r.extra = cegas; // ganho certificado sem contar com elas
    r.classe = motivos.length ? 'fora' : duvidas.length ? 'testar' : depende.length ? 'guardar' : 'equipar';
    return r;
  }
  const ORDEM = { equipar: 0, guardar: 1, testar: 2, fora: 3 };
  // Um anúncio em todas as posições onde cabe: fica a melhor posição (cada anel é testado nas duas).
  function avaliarAnuncio(sim, a, hoje, c) {
    if (!sim || sim.erro || !lista(sim.espacos).length) return { ...a, erro: (sim && sim.erro) || 'conta', classe: 'fora', motivos: [sim && sim.erro === 'espaco' ? 'Não cabe em nenhuma posição sua.' : 'Não consegui ler este item.'] };
    const l = sim.espacos.map(e => avaliar(hoje, e, sim.item, c)).sort((x, y) => ORDEM[x.classe] - ORDEM[y.classe] || y.ganho - x.ganho);
    // Falta só atributo, e a árvore tem ponto de atributo sobrando noutro lado: mede a peça e a troca desses pontos juntas. É um pacote, nunca "equipar agora".
    for (const x of l) { const e = sim.espacos.find(y => y.slot === x.slot), p = e && e.comArvore; if (x.classe !== 'guardar' || !p || !x.depende.every(d => d.tipo === 'atributo' || d.tipo === 'ordem')) continue;
      const r = avaliar(hoje, p.fato, sim.item, c); if (r.classe === 'equipar') x.resolve = { quantos: p.quantos, de: ATR[p.de], para: ATR[p.para], dano: r.dano, vida: r.vida, dps: r.dps, ehp: r.ehp }; }
    return { ...a, item: sim.item, ...l[0], outrasPosicoes: l.slice(1).map(x => ({ slot: x.slot, classe: x.classe, dano: x.dano, vida: x.vida })) };
  }

  // ---------- as três faixas ----------
  const melhorPrimeiro = (a, b) => b.ganho - a.ganho || a.custo - b.custo || String(a.id).localeCompare(String(b.id));
  const domina = (a, b) => a.custo <= b.custo + 1e-9 && a.dps >= b.dps - 1e-6 && a.ehp >= b.ehp - 1e-6 && a.ganho >= b.ganho - 1e-9; // a é melhor ou igual em tudo
  // ofertas: saída de avaliarAnuncio com { id, preco }. o: { orcamento: Divine ou null, pct, tetoMedio, cambio, extraMinimo, soUnicos }
  function escolher(ofertas, o) {
    const pct = o.pct > 0 ? o.pct : PADRAO.pct, B = Number.isFinite(o.orcamento) && o.orcamento >= 0 ? o.orcamento : null, extraMinimo = Number.isFinite(o.extraMinimo) ? o.extraMinimo : PADRAO.extraMinimo;
    const avisos = [], usa = ofertas.filter(x => !o.soUnicos || (x.item || {}).raridade === 'UNIQUE');
    const boas = usa.filter(x => x.classe === 'equipar' && !x.vendida).map(x => ({ ...x, custo: emDivine(x.preco, o.cambio) }));
    const comPreco = boas.filter(x => x.custo !== null), semCambio = boas.filter(x => x.custo === null && x.preco && x.preco.valor > 0), semPreco = boas.length - comPreco.length - semCambio.length;
    let tetos, origem;
    if (B > 0) { tetos = { economica: Number.isFinite(o.tetoBaixo) ? o.tetoBaixo : B * pct / 100, intermediaria: Number.isFinite(o.tetoMedio) ? o.tetoMedio : B }; origem = 'orcamento'; }
    else { const p = comPreco.map(x => x.custo); tetos = { economica: o.tetoBaixo ?? percentil(p, 0.25), intermediaria: o.tetoMedio ?? percentil(p, 0.6) }; origem = B === 0 ? 'zero' : 'amostra'; }
    if (origem === 'amostra' && comPreco.length) avisos.push('Você não informou quanto tem. Os tetos são só referência dos preços encontrados: não quer dizer que você possa pagar.');
    if (origem === 'zero') avisos.push('Sem nada para gastar hoje, estas ofertas são metas para juntar moeda. Veja antes a aba "Passivas e suportes": ali há ganhos que não dependem de comprar item.');
    if (semCambio.length) avisos.push(`${semCambio.length} ${semCambio.length === 1 ? 'oferta boa está' : 'ofertas boas estão'} em moeda sem cotação confiável e ${semCambio.length === 1 ? 'ficou' : 'ficaram'} fora das faixas.`);
    const ate = t => comPreco.filter(x => t !== null && x.custo <= t * 1.0001).sort(melhorPrimeiro);
    const lMax = [...comPreco].sort(melhorPrimeiro), lMed = ate(tetos.intermediaria), lEco = ate(tetos.economica);
    const cartoes = {}, usados = new Map(), lacunas = {};
    const por = (faixa, x, alt) => { cartoes[faixa] = { ...x, faixas: [faixa], alternativa: alt || undefined }; usados.set(x.id, faixa); };
    // O máximo vem primeiro e sem teto; depois a econômica (a melhor que cabe no bolso não se perde); a do meio por último.
    if (lMax[0]) por('maximo', lMax[0]);
    for (const [faixa, l] of [['economica', lEco], ['intermediaria', lMed]]) {
      const m = l[0]; if (!m) { lacunas[faixa] = comPreco.length ? `Nenhuma oferta que melhore a sua build custa até ${fmt(tetos[faixa])} Divine.` : 'Nenhuma oferta avaliada melhora a sua build sem quebrar nada.'; continue; }
      const ja = usados.get(m.id);
      if (!ja) { por(faixa, m); continue; }
      cartoes[ja].faixas.push(faixa);
      // a mesma oferta ganhou de novo: procura outra que valha a pena em algum critério
      const alt = l.find(x => !usados.has(x.id) && !Object.values(cartoes).some(y => domina(y, x)));
      if (alt) por(faixa, alt, `A melhor desta faixa é a mesma do cartão "${NOMES[ja]}". Esta é a melhor opção diferente.`);
      else lacunas[faixa] = `A melhor desta faixa é a mesma do cartão "${NOMES[ja]}", e nenhuma outra oferta avaliada compensa.`;
    }
    if (!lMax[0]) lacunas.maximo = 'Nenhuma oferta avaliada melhora a sua build sem quebrar nada.';
    // por que venceu, se vale a diferença, e a substituta
    const eco = comPreco.length ? lEco[0] : null;
    for (const [faixa, x] of Object.entries(cartoes)) {
      x.porque = faixa === 'maximo' ? `É a maior melhoria entre as ${comPreco.length} ofertas que servem na sua build, sem olhar o preço.` : x.alternativa || `É a que mais ajuda entre as ${(faixa === 'economica' ? lEco : lMed).length} que servem e custam até ${fmt(tetos[faixa])} Divine.`;
      x.porDivine = x.custo > 0 ? x.ganho / x.custo : null; x.chaos = emChaos(x.custo, o.cambio);
      if (B !== null) { x.saldo = B - x.custo; x.falta = x.saldo < 0 ? -x.saldo : 0; x.foraDoOrcamento = x.saldo < -1e-9; }
      if (faixa !== 'economica' && eco && eco.id !== x.id) {
        const extra = x.ganho - eco.ganho, mais = x.custo - eco.custo;
        x.comparada = { extra, mais }; x.valeADiferenca = extra >= extraMinimo;
        x.conselho = extra <= 0 ? 'A opção mais barata já é igual ou melhor: guarde a moeda.' : extra < extraMinimo ? `Rende só ${fmt(extra)} ponto${extra >= 2 ? 's' : ''} a mais que a econômica: guarde a moeda.` : mais > 0 ? `Rende ${fmt(extra)} pontos a mais que a econômica, por ${fmt(mais)} Divine a mais.` : null;
      }
      const media = y => typeof o.media === 'function' ? o.media(y) : null; x.precoEstranho = precoEstranho(x, comPreco, media(x));
      const reserva = (faixa === 'economica' ? lEco : faixa === 'intermediaria' ? lMed : lMax).filter(y => !usados.has(y.id)), sub = reserva.find(y => (precoEstranho(y, comPreco, media(y)) || {}).tipo !== 'caro'); /* reserva de preço absurdo não ajuda ninguém */ x.substituta = sub ? sub.id : null;
    }
    // Uma oferta levou quase tudo: qual é a compra seguinte, noutra posição? Medida sozinha: a soma das duas não é prometida.
    const ocupa = new Set(Object.values(cartoes).map(x => x.slot)), resto = B > 0 && lEco[0] ? B - Math.min(...Object.values(cartoes).map(x => x.custo)) : Infinity;
    const proxima = Object.keys(cartoes).length && Object.keys(cartoes).length < 3 ? lMax.find(x => !usados.has(x.id) && !ocupa.has(x.slot) && x.custo <= resto) || null : null;
    const unicos = ofertas.filter(x => (x.item || {}).raridade === 'UNIQUE').map(x => { const c = emDivine(x.preco, o.cambio), g = Object.values(cartoes).find(y => y.id === x.id); return { id: x.id, nome: (x.item || {}).nome, slot: x.slot, custo: c, preco: x.preco, dano: x.dano, vida: x.vida, ganho: x.ganho, classe: x.classe, venceu: g ? g.faixas : null, motivo: g ? null : porqueNao(x, c, tetos, cartoes) }; }).sort((a, b) => (b.ganho ?? -1e9) - (a.ganho ?? -1e9));
    return { cartoes, proxima, lacunas, avisos, tetos, origem, orcamento: B, unicos, validas: comPreco.length, semCambio, semPreco, nenhuma: !comPreco.length, manter: !comPreco.length };
  }
  // Preço fora do comum: outra oferta rende quase o mesmo por um décimo do preço, ou o único custa muito mais (ou muito menos) que o preço médio dele.
  function precoEstranho(x, l, media) {
    const perto = l.filter(y => y.id !== x.id && y.custo > 0 && y.ganho >= 0.9 * x.ganho).sort((a, b) => a.custo - b.custo)[0];
    if (perto && x.custo >= 10 * perto.custo && x.custo - perto.custo > 1) return { tipo: 'caro', texto: `Custa ${fmt(x.custo / perto.custo)} vezes o preço de outra oferta que rende quase o mesmo (${(perto.item || {}).nome || perto.nome}, ${fmt(perto.custo)} Divine).` };
    if (media > 0 && x.custo > 5 * media && x.custo - media > 1) return { tipo: 'caro', texto: `O preço médio deste único é ${fmt(media)} Divine. Este exemplar custa ${fmt(x.custo / media)} vezes isso.` };
    if (media > 1 && x.custo < media / 5) return { tipo: 'barato', texto: `O preço médio deste único é ${fmt(media)} Divine. Barato assim, confira o anúncio e o vendedor antes de contar com ele.` };
    return null;
  }
  const NOMES = { economica: 'Econômica', intermediaria: 'Intermediária', maximo: 'Máximo desempenho' };
  function porqueNao(x, custo, tetos, cartoes) {
    if (x.classe === 'fora') return lista(x.motivos)[0] || 'Não serve na sua build.';
    if (x.classe === 'testar') return lista(x.duvidas)[0];
    if (x.classe === 'guardar') return lista(x.depende).map(d => d.texto).join(' ');
    if (custo === null) return 'Sem preço que dê para comparar.';
    const m = cartoes.maximo; return m && x.ganho < m.ganho ? `Melhora ${fmt(x.ganho)}%, e há oferta melhor em cada faixa de preço onde ele cabe.` : 'Perdeu no desempate por preço.';
  }

  // ---------- pacote de duas trocas ----------
  // Uma peça que só falta atributo ou resistência pode entrar junto com outra que repõe. O ganho é do par, nunca de uma delas.
  const ATR_LINHA = { Str: /to (?:Strength|all Attributes)/, Dex: /to (?:Dexterity|all Attributes)/, Int: /to (?:Intelligence|all Attributes)/ }, RES_LINHA = { fogo: /Fire(?: and \w+)? Resistance|all Elemental Resist|and Fire Resist/, frio: /Cold(?: and \w+)? Resistance|all Elemental Resist|and Cold Resist/, raio: /Lightning(?: and \w+)? Resistance|all Elemental Resist|and Lightning Resist/, caos: /Chaos Resistance/ };
  const soma = (linhas, re) => lista(linhas).filter(l => re.test(l)).reduce((s, l) => s + (parseFloat((/\+?(\d+(?:\.\d+)?)/.exec(l) || [])[1]) || 0), 0);
  function paresPara(ofertas, maximo = 8) {
    const quer = ofertas.filter(x => x.classe === 'guardar' && x.ganho > 3 && x.depende.every(d => ['atributo', 'resistencia'].includes(d.tipo))).sort((a, b) => b.ganho - a.ganho).slice(0, 6), out = [];
    for (const q of quer) {
      const falta = Object.assign({}, ...q.depende.map(d => d.falta));
      const ajuda = ofertas.filter(x => x !== q && !x.erro && x.slot && x.slot !== q.slot && ['equipar', 'guardar', 'fora'].includes(x.classe) && !(x.classe === 'fora' && (x.vida ?? 0) < -15)).map(x => {
        const v = Object.entries(falta).reduce((s, [k, f]) => { const re = ATR_LINHA[k] || RES_LINHA[k], d = soma((x.item || {}).linhas, re) - soma((x.antes || {}).linhas, re); return s + Math.min(1, Math.max(0, d) / f); }, 0) / Object.keys(falta).length;
        return { x, v };
      }).filter(y => y.v >= 0.5).sort((a, b) => b.v - a.v || b.x.ganho - a.x.ganho).slice(0, 2);
      for (const y of ajuda) out.push({ a: q, b: y.x });
    }
    return out.slice(0, maximo);
  }
  // Peça muito boa que só não entra por falta de atributo ou resistência: procura quem reponha, em duas posições que não sejam a dela.
  const COD = { Str: 'explicit.stat_4080418644', Dex: 'explicit.stat_3261801346', Int: 'explicit.stat_328541901', caos: 'explicit.stat_2923486259', fogo: 'explicit.stat_3372524247', frio: 'explicit.stat_4220027924', raio: 'explicit.stat_1671376347' };
  function ajudaPara(ofertas, o, nivel) {
    const q = ofertas.filter(x => x.classe === 'guardar' && x.ganho > 3 && x.depende.every(d => ['atributo', 'resistencia'].includes(d.tipo))).sort((a, b) => b.ganho - a.ganho)
      .map(x => ({ x, falta: Object.assign({}, ...x.depende.map(d => d.falta)) })).filter(y => Object.entries(y.falta).every(([k, v]) => v <= (ATR[k] ? 36 : 45)))[0]; // mais que isso não cabe numa peça só
    if (!q) return [];
    const pode = [['Ring 1', 'accessory.ring'], ['Boots', 'armour.boots'], ['Gloves', 'armour.gloves'], ['Belt', 'accessory.belt']].filter(([s]) => s.replace(/ \d$/, '') !== q.x.slot.replace(/ \d$/, '') && !lista(o.travados).includes(s) && (!lista(o.posicoes).length || o.posicoes.some(p => p.replace(/ \d$/, '') === s.replace(/ \d$/, '')))).slice(0, 2);
    const teto = o.orcamento > 0 ? o.orcamento : null, k = Object.entries(q.falta).sort((a, b) => b[1] - a[1]);
    return pode.map(([slot, cat]) => ({ slot, raridade: 'rara', faixa: teto ? 'intermediaria' : 'maximo', ajuda: q.x.id, atributo: 'o que falta para a peça mais forte', ordem: { ['stat.' + COD[k[0][0]]]: 'desc' },
      consulta: { status: { option: 'securable' }, stats: [{ type: 'and', filters: k.map(([c, v]) => ({ id: COD[c], value: { min: v } })) }], filters: { ...(teto ? { trade_filters: { filters: { price: tetoFiltro(teto, o.cambio) } } } : {}), type_filters: { filters: { category: { option: cat }, rarity: { option: 'rare' } } }, req_filters: { filters: { lvl: { max: nivel } } }, misc_filters: { filters: { identified: { option: 'true' } } } } } }));
  }
  function avaliarPar(par, a, b, hoje, c) {
    if (!par || par.erro) return null;
    const falso = { linhas: [...a.item.linhas, ...b.item.linhas], semEfeito: [...lista(a.item.semEfeito), ...lista(b.item.semEfeito)], raridade: 'RARE', nivel: Math.max(a.item.nivel || 0, b.item.nivel || 0) };
    const antes = { linhas: [...lista((a.antes || {}).linhas), ...lista((b.antes || {}).linhas)], semEfeito: [], raridade: 'RARE' };
    const r = avaliar(hoje, { slot: a.slot, numeros: par.numeros, conjuntos: par.conjuntos, arvoreCai: par.arvoreCai, presas: par.presas, antes }, falso, { ...c, saem: [a.slot, b.slot] });
    if (!par.ordem) r.depende.push({ tipo: 'ordem', texto: 'Nenhuma ordem de troca deixa as duas vestirem.' });
    r.classe = r.motivos.length ? 'fora' : r.duvidas.length || a.classe === 'testar' || b.classe === 'testar' ? 'testar' : r.depende.length ? 'guardar' : 'equipar';
    return { ...r, a: a.id, b: b.id, ordem: par.ordem, slotA: a.slot, slotB: b.slot };
  }

  // ---------- o que perguntar ao mercado ----------
  const CATEGORIA = { Helmet: 'armour.helmet', 'Body Armour': 'armour.chest', Gloves: 'armour.gloves', Boots: 'armour.boots', Amulet: 'accessory.amulet', 'Ring 1': 'accessory.ring', 'Ring 2': 'accessory.ring', 'Ring 3': 'accessory.ring', Belt: 'accessory.belt', Joia: 'jewel' };
  const CAT_TIPO = { Bow: 'weapon.bow', Crossbow: 'weapon.crossbow', Wand: 'weapon.wand', Staff: 'weapon.staff', Sceptre: 'weapon.sceptre', Spear: 'weapon.spear', Dagger: 'weapon.dagger', Talisman: 'weapon.talisman', 'One Hand Sword': 'weapon.onesword', 'Two Hand Sword': 'weapon.twosword', 'One Hand Axe': 'weapon.oneaxe', 'Two Hand Axe': 'weapon.twoaxe', 'One Hand Mace': 'weapon.onemace', 'Two Hand Mace': 'weapon.twomace', Claw: 'weapon.claw', Flail: 'weapon.flail', Shield: 'armour.shield', Buckler: 'armour.buckler', Focus: 'armour.focus', Quiver: 'armour.quiver' };
  const LOCAL_ARMA = /increased Physical Damage$|^Adds \d+ to \d+ \w+ Damage$|increased Attack Speed$/, LOCAL_DEF = /increased [\w ,]*(?:Armour|Evasion|Energy Shield)|^\+\d+ to (?:Armour|Evasion Rating|maximum Energy Shield)$/, RES_EL = /to (?:Fire|Cold|Lightning|all Elemental) Resist/;
  const tetoFiltro = (div, cambio) => cambio && cambio.exalted > 0 ? { max: Math.max(1, Math.round(div * cambio.exalted)) } : { max: Math.max(1, Math.round(div)), option: 'divine' }; // sem moeda: o site compara tudo em Exalted
  // Resistência elemental que a peça de hoje segura: a nova precisa trazer parte disso.
  const hojeRes = h => lista(h.linhas).reduce((s, l) => { const m = /\+?(\d+)% to ((?:Fire|Cold|Lightning)(?: and (?:Fire|Cold|Lightning))?|all Elemental) Resist/.exec(l); return m ? s + m[1] * (/all/.test(m[2]) ? 3 : / and /.test(m[2]) ? 2 : 1) : s; }, 0);
  // cand: saída de "candidatos". Devolve as consultas em ordem de importância: { slot, raridade, faixa, nome, consulta, ordem }
  function consultas(cand, o) {
    const B = o.orcamento > 0 ? o.orcamento : null, pct = o.pct > 0 ? o.pct : PADRAO.pct, trav = lista(o.travados), nivel = cand.nivel;
    const quer = s => !incluiLugar(trav, s) && (!lista(o.posicoes).length || incluiLugar(o.posicoes, s));
    const base = teto => ({ status: { option: 'securable' }, stats: [{ type: 'and', filters: [] }], filters: { ...(teto ? { trade_filters: { filters: { price: tetoFiltro(teto, o.cambio) } } } : {}), req_filters: { filters: { lvl: { max: nivel } } }, misc_filters: { filters: { identified: { option: 'true' } } } } });
    const vistos = new Set(), raras = [];
    if (!o.soUnicos) for (const p of cand.posicoes) {
      const s = /^Jewel/.test(p.slot) ? 'Joia' : p.slot; if (vistos.has(s) || !quer(p.slot) || !lista(p.pesos).length) continue; vistos.add(s);
      const h = p.hoje || {}, warstaff = h.tipo === 'Staff' && h.sub === 'Warstaff', cat = CATEGORIA[s] || (warstaff ? 'weapon.warstaff' : CAT_TIPO[h.tipo]); if (!cat) continue;
      const elos = essenciais(p, cand.pecas, ((cand.hoje || {}).custoVida || 0) > 0), pedeElo = elos.filter(x => x.id), igual = pedeElo.map(x => x.id).join();
      const dona = raras.find(x => x.cat === cat && x.igual === igual); // duas armas iguais numa busca só, menos quando uma delas sustenta a build
       if (dona && (!lista(o.posicoes).length || o.posicoes.includes(p.slot) && o.posicoes.includes(dona.slot))) { dona.teto = Math.max(dona.teto, Number.isFinite(p.teto) ? p.teto : 0); continue; }
      const pesos = p.pesos.filter(x => !(p.arma && LOCAL_ARMA.test(x.linha)) && !LOCAL_DEF.test(x.linha)), res = pesos.filter(x => RES_EL.test(x.linha)), outros = pesos.filter(x => !RES_EL.test(x.linha)).slice(0, 6);
      // Arma de ataque: vale o dano por segundo dela e os níveis em habilidades. O site filtra os dois direto.
      const da = p.dpsArma, ataque = Boolean(p.arma && da && p.pesos.some(x => LOCAL_ARMA.test(x.linha) && x.rende > 0.02)), medida = ataque ? (da.fisico * 1.5 >= da.total ? 'pdps' : 'dps') : null, hojeDps = ataque ? (medida === 'pdps' ? da.fisico : da.total) : 0;
      const seguraBuild = l => /to (?:Strength|Dexterity|Intelligence|all Attributes|maximum Life)|Resist/.test(l);
      const chave = outros.find(x => /to Level of all/.test(x.linha)) && ataque ? outros.find(x => /to Level of all/.test(x.linha)) : outros[0] || res[0];
      // Barata: outra porta de entrada, pelo atributo de dano seguinte. Acha a peça forte que a exigência principal esconde.
      const outra = outros.find(x => x !== chave && !seguraBuild(x.linha)) || outros.find(x => x !== chave) || chave;
      const montar = (teto, faixa) => { const r = pedir(teto, faixa); r.consulta.stats[0].filters.push(...pedeElo.map(x => ({ id: x.id }))); if (elos.length) r.mantem = elos.map(x => ({ recurso: x.recurso, filtrado: Boolean(x.id) })); return r; };
      const pedir = (teto, faixa) => {
        const exige = { maximo: 0.75, intermediaria: 0.6, economica: 0.4 }[faixa], q = base(teto), k = faixa === 'economica' || faixa === 'maximo' && chave && seguraBuild(chave.linha) ? outra : chave; // sem teto: busca o dano; o atributo que faltar vira pacote
        q.filters.type_filters = { filters: { category: { option: cat }, rarity: { option: 'rare' } } };
        if (p.reqMax) q.filters.req_filters.filters = { ...q.filters.req_filters.filters, str: { max: p.reqMax.str }, dex: { max: p.reqMax.dex }, int: { max: p.reqMax.int } }; // arma que você não segura só ocupa lugar na amostra
        const min = (x, e) => ({ id: x.id, value: { min: Math.max(1, Math.floor(x.topo * (/to Level of all/.test(x.linha) ? 0.5 : e))) } });
        if (ataque) {
          q.filters.equipment_filters = { filters: { [medida]: { min: Math.floor(hojeDps * { maximo: 1.15, intermediaria: 1, economica: 0.85 }[faixa]) } } };
          if (chave && faixa !== 'economica') q.stats[0].filters.push(min(chave, exige));
          return { consulta: q, ordem: faixa === 'intermediaria' && chave ? { ['stat.' + chave.id]: 'desc' } : { [medida]: 'desc' }, atributo: faixa === 'intermediaria' && chave ? chave.linha : 'dano por segundo da arma' };
        }
        if (k) q.stats[0].filters.push(min(k, exige * 0.7));
        const f = outros.filter(x => x !== k).map(x => min(x, exige)); if (faixa !== 'economica' && f.length > 1) q.stats.push({ type: 'count', value: { min: 1 }, filters: f });
        if (res.length && !p.arma && (hojeRes(h) > 0)) q.stats[0].filters.push({ id: 'pseudo.pseudo_total_elemental_resistance', value: { min: Math.max(1, Math.round(hojeRes(h) * exige * 0.8)) } });
        return { consulta: q, ordem: k ? { ['stat.' + k.id]: 'desc' } : { price: 'desc' }, atributo: k && k.linha };
      };
      raras.push({ slot: s, cat, igual, teto: Number.isFinite(p.teto) ? p.teto : 0.05, montar });
    }
    raras.sort((a, b) => b.teto - a.teto);
    const tetoB = B, tetoE = B ? B * pct / 100 : null, R = (x, faixa, teto) => ({ slot: x.slot, raridade: 'rara', faixa, ...x.montar(teto, faixa) });
    // Únicos: pelo que rendem nesta build, sem corte de preço. Cada faixa tem os seus: o melhor barato não some atrás do melhor caro.
    const un = lista(cand.unicos).filter(u => quer(u.slot) && !u.meu), util = u => u.valor > 0.008 || u.semEfeito && u.valor > -0.12;
    // linha sorteada que decide tudo e o mercado não filtra (Prism of Belief de habilidade fora da lista do site): quase todo anúncio lido seria de outra versão
    const cego = u => lista(u.pede).some(x => x.versao && !x.id) && !lista(u.pede).some(x => x.versao && x.id), bons = un.filter(util).sort((a, b) => cego(a) - cego(b)), pega = new Map(), U = (l, faixa, n) => { let k = 0; for (const u of l) { if (k >= n) break; const id = u.nome + '|' + u.base; if (pega.has(id)) { pega.get(id).faixas.push(faixa); continue; } k++; pega.set(id, { u, faixas: [faixa] }); } };
    U(bons.filter(u => u.valor > 0.008), 'maximo', o.soUnicos ? 8 : 4);
    U(bons.filter(u => u.valor > 0.008 && u.preco <= (tetoE ?? 1)), 'economica', o.soUnicos ? 6 : 3); U(bons.filter(u => u.valor > 0.008 && u.preco <= (tetoB ?? 10)), 'intermediaria', o.soUnicos ? 6 : 3);
    U(bons.filter(u => u.semEfeito), 'testar', 2); // pelo mecanismo, mesmo com pouco número
    const unicas = [...pega.values()].map(({ u, faixas }) => { const q = base(null); q.name = u.nome; q.type = u.base; delete q.filters.req_filters;
      // Só o exemplar que serve: metade das linhas de versão que a build usa e metade dos valores que ela aproveita. Se não houver nenhum, busca sem o filtro.
      const f = x => ({ id: x.id, ...(typeof x.min === 'number' ? { value: { min: x.min } } : typeof x.max === 'number' ? { value: { max: x.max } } : {}) }), larga = JSON.parse(JSON.stringify(q)); let filtrou = false;
      for (const g of [lista(u.pede).filter(x => x.versao && x.id), lista(u.pede).filter(x => !x.versao && x.id)]) if (g.length) { filtrou = true; q.stats.push({ type: 'count', value: { min: Math.ceil(g.length / 2) }, filters: g.map(f) }); }
      const forte = lista(u.pede).find(x => !x.versao && x.id && typeof x.min === 'number');
      return { slot: u.slot, raridade: 'unica', faixa: faixas[0], faixas, nome: u.nome, consulta: q, larga: filtrou ? larga : undefined, ordem: faixas[0] === 'maximo' && forte ? { ['stat.' + forte.id]: 'desc' } : undefined, estimado: u.valor, semLinha: cego(u) ? lista(u.pede).filter(x => x.versao && !x.id).map(x => x.linha) : undefined }; });
    // Primeiro compara as posições entre si (uma busca até o seu dinheiro em cada), e dá às que mais limitam a build também a sem teto e a barata.
    const M = x => R(x, 'intermediaria', tetoB ?? 10), X = x => R(x, 'maximo', null), E = x => R(x, 'economica', tetoE ?? 1), [p1, p2, ...outras] = raras;
    const mistas = [p1 && X(p1), p1 && M(p1), p2 && M(p2), p1 && E(p1), p2 && X(p2), ...outras.slice(0, 5).map(M), p2 && E(p2), ...outras.slice(5).map(M), ...outras.map(X), ...outras.map(E)].filter(Boolean);
    // Rodízio: o melhor único de cada faixa vem antes do segundo melhor de qualquer uma. O que rende mais e ainda é barato entra logo.
    const cabe = { maximo: () => true, economica: u => u.preco <= (tetoE ?? 1), intermediaria: u => u.preco <= (tetoB ?? 10), testar: u => u.testar }, resta = [...pega.values()].map(({ u }, i) => ({ preco: u.preco, valor: u.valor, testar: Boolean(u.semEfeito), q: unicas[i], cego: cego(u) })).sort((a, b) => a.cego - b.cego || b.valor - a.valor), rodizio = [];
    while (resta.length) for (const f of ['maximo', 'economica', 'intermediaria', 'testar']) { const k = resta.findIndex(cabe[f]); if (k >= 0) rodizio.push(resta.splice(k, 1)[0].q); }
    const fila = []; let iu = 0;
    mistas.forEach((r, i) => { fila.push(r); if (i % 5 !== 4 && i % 5 !== 2 && rodizio[iu]) fila.push(rodizio[iu++]); }); fila.push(...rodizio.slice(iu));
    return [...fila.filter(q => !q.semLinha), ...fila.filter(q => q.semLinha)];
  }
  // Cobertura: o que foi lido de verdade, por raridade e faixa.
  function cobertura(feitas, ofertas) {
    const t = {}, de = (r, f) => t[`${r}|${f}`] ??= { raridade: r, faixa: f, consultas: 0, pendentes: 0, falhas: 0, achados: 0, lidos: 0, simulados: 0, validos: 0, excluidos: 0 };
    for (const q of feitas) { const x = de(q.raridade, q.faixa); x.consultas++; if (q.estado === 'pendente') x.pendentes++; else if (q.estado === 'falhou') x.falhas++; x.achados += q.total || 0; x.lidos += q.lidos || 0; }
    for (const a of ofertas) { const x = de(a.raridade || 'rara', a.faixa || 'maximo'); if (!a.erro) x.simulados++; if (a.classe === 'equipar') x.validos++; else x.excluidos++; }
    const l = Object.values(t), s = k => l.reduce((n, x) => n + x[k], 0);
    return { linhas: l, achados: s('achados'), lidos: s('lidos'), simulados: s('simulados'), validos: s('validos'), pendentes: s('pendentes'), falhas: s('falhas'), parcial: s('pendentes') + s('falhas') > 0 || s('achados') > s('lidos'), semUnicos: feitas.some(q => q.raridade === 'unica') && feitas.filter(q => q.raridade === 'unica').every(q => q.estado === 'falhou') };
  }
  const api = { PADRAO, OBJETIVOS, NOMES, emDivine, emChaos, percentil, elosPerdidos, essenciais, precoEstranho, avaliar, avaliarAnuncio, escolher, paresPara, ajudaPara, avaliarPar, consultas, cobertura, semProcurar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Ofertas = api;
})(typeof window !== 'undefined' ? window : globalThis);
