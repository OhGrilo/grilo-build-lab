// Confere as builds por arma e habilidade (otimizador/escolhas). Uso: node testes/testar-escolhas.js
const fs = require('fs'), path = require('path');
const R = p => path.join(__dirname, '..', p);
const L = require(R('otimizador/lista.js')), { montar, gemasDoApp } = require(R('otimizador/montar-guias.js'));
const Rota = require(R('motor/rota.js')), C = require(R('motor/conflitos.js')), A = window.ARVORE, G = gemasDoApp();
let ok = 0, falhas = 0;
const teste = (n, c, x) => { if (c) ok++; else { falhas++; if (falhas <= 80) console.log('FALHOU:', n, x || ''); } };
let builds = 0;
const notaDe = L.notaDe;
require(R('dados/icones.js')); const ICONES = window.ICONES;
for (const f of fs.readdirSync(L.DIR).filter(x => x.endsWith('.json') && !x.includes('_endgame'))) {
  const res = JSON.parse(fs.readFileSync(path.join(L.DIR, f), 'utf8'));
  teste(f + ': tem resultado', res.vencedor, res.erro); if (!res.vencedor) continue;
  builds++;
  const g = montar(res, G), v = res.vencedor;
  { // linha de nível que nenhuma habilidade da build aproveita não pode aparecer na arma
    const tg = [v.tags, ...(Array.isArray(v.buffs) ? v.buffs : []).map(b => b.tags), v.ciclo && v.ciclo.enquanto && v.ciclo.enquanto.tags].join(' '), raws = (Array.isArray(v.itens) ? v.itens : []).map(i => i.raw || '').join('\n');
    teste(f + ': arma sem linha de nível inútil', !(/all Melee Skills/.test(raws) && !/Melee/.test(tg)) && !(/all Projectile Skills/.test(raws) && !/Projectile/.test(tg)) && !(/all Minion Skills/.test(raws) && !/Minion|Companion|Undead/.test(tg)));
  }
  teste(f + ': arma pedida', v.arma === res.escolha.arma);
  teste(f + ': habilidade pedida', res.escolha.gema === '*' || v.gema === res.escolha.gema);
  for (const x of [v, ...(res.finais || []).filter(x => x.dps > 100)]) if (!x.ciclo) teste(f + ': ' + x.gema + ' tem suportes', (x.suportes || []).length >= 3, x.suportes); // habilidade da ascensão já saiu sem nenhum
  if (res.escolha.gema === '*') { // a melhor é mesmo a melhor, e as que gastam recurso não tomam a vaga das comuns
    const m = res.finais.filter(x => !x.vida1 && !L.falta(x)).sort((a, b) => b.nota - a.nota)[0], comuns = new Set(res.finais.filter(x => !x.ciclo && !x.vida1).map(x => x.gema));
    teste(f + ': fica com a melhor nota', !m || L.comNota(v) >= m.nota - 0.03, m && [L.comNota(v), m.nota].join()); // 0,03: os efeitos são escolhidos de novo no fim, com pequena diferença
    teste(f + ': duas habilidades comuns até o fim', comuns.size >= 2 || res.triagem.length < 3, [...comuns].join());
  }
  for (const x of res.finais || []) if (x.ciclo && !x.ciclo.semFonte) teste(f + ': ' + x.gema + ' disputou com os mesmos buffs das rivais', x.ciclo.ganho >= 1, x.ciclo.ganho);
  { // regra do jogo: a Trarthan Cannon "Cannot load or fire Ammunition"; só vale para granada
    const canhao = its => (its || []).some(i => /Trarthan Cannon/.test(i.raw || i.base || '')), granada = x => /Grenade/.test(x.tags || (G[x.gema] || {}).tags || x.gema || '');
    for (const x of [v, ...(res.finais || []), ...[res.conjunto2, res.conjunto3].map(c => c && c.melhor && { ...c.melhor, itens: c.itens || c.melhor.itens })]) if (x && canhao(x.itens)) teste(f + ': arma que dispara ' + x.gema, granada(x), 'Trarthan Cannon');
    for (const x of [v, ...(res.finais || [])]) if (x.arma === 'spear' && !x.vida1) { const a = (x.itens || []).find(i => i.slot === 'Weapon 1'), m = a && /Level of all (Melee|Projectile) Skills/.exec(a.raw || ''), tg = x.tags || '';
      if (m && tg) teste(f + ': níveis da lança para ' + x.gema, m[1] === (/Projectile/.test(tg) && !/Melee/.test(tg) ? 'Projectile' : 'Melee'), m[1]); }
  }
  teste(f + ': dano e vida efetiva positivos', v.dps > 0 && v.ehp > 1000, [v.dps, v.ehp].join());
  teste(f + ': pontos dentro do limite', v.principal.length <= 113 + 1, v.principal.length);
  const pl = Rota.planejar(A, g.classe, g.fases.flatMap((x, i) => x.passivas.map(p => ({ ...p, fase: i }))));
  for (const p of pl.passos) teste(f + ': passiva com caminho ' + p.nome, !p.erro, p.erro);
  teste(f + ': rota até 115', pl.total <= (v.principal.includes(37084) ? 116 : 115), pl.total);
  teste(f + ': árvore do app igual à calculada', v.principal.every(id => !A.nos[id] || pl.alocados.has(String(id))) && pl.alocados.size - 1 <= v.principal.length + (v.principal.includes(37084) ? 3 : 0), [v.principal.length, pl.alocados.size - 1, v.principal.filter(id => A.nos[id] && !pl.alocados.has(String(id))).join(' ')].join());
  { // ponto que começa em outra classe só depois do Path Seeker
    const fPS = g.fases.findIndex(x => x.ascensao.some(p => (A.nos[p.id] || {}).n === 'Path Seeker')), tem = new Set([String(pl.inicio)]);
    const solto = pl.passos.find(p => { const r = new Set((p.nos || []).map(n => String(n.id))); for (let m = true; m;) { m = false; for (const x of r) if (A.nos[x].l.some(o => tem.has(o))) { tem.add(x); r.delete(x); m = true; } } return r.size && (fPS < 0 || p.fase < fPS); });
    teste(f + ': nada solto antes do Path Seeker', !solto, solto && solto.nome + ' fase ' + solto.fase);
  }
  const pa = Rota.planejarAscensao(A, g.classe, g.ascensaoId, g.fases.flatMap((x, i) => x.ascensao.map(p => ({ ...p, fase: i }))));
  teste(f + ': ascensão até 8', pa.total <= 8 && pa.passos.every(p => !p.erro), pa.total);
  teste(f + ': o guia mostra todos os pontos de ascensão', v.ascensao.every(id => pa.alocados.has(String(id))), v.ascensao.filter(id => !pa.alocados.has(String(id))).map(id => (A.nos[id] || {}).n).join());
  teste(f + ': não oferece caminho com atributo faltando', !g.calculo.semVida1 || !L.falta((res.finais || []).find(x => x.vida1 && res.outroCaminho && Math.abs(x.dps - res.outroCaminho.dps) < 1) || {}));
  teste(f + ': última fase usa a habilidade', g.fases.at(-1).habilidades[0].gema === v.gema);
  teste(f + ': tem habilidade usável no nível 1', g.fases[0].habilidades.some(h => !['Buff de Espírito', 'Maldição'].includes(h.papel) && (G[h.gema].nivelLiberado || 1) === 1), g.fases[0].habilidades.map(h => h.gema).join());
  for (const fz of g.fases) {
    teste(f + ': fase com habilidade ' + fz.id, fz.habilidades.length > 0);
    for (const h of fz.habilidades) for (const s of h.suportes || []) { teste(f + ': suporte conhecido ' + s, G[s] && G[s].suporte); teste(`${f}: ${s} já existe na fase ${fz.id}`, (G[s].nivelLiberado || G[s].nivelItem || 1) <= fz.niveis[1]); }
    const erros = C.verificarFase(g, fz, G, {}).filter(a => a.nivel === 'erro');
    teste(`${f}: fase ${fz.id} sem conflito`, !erros.length, JSON.stringify(erros.map(e => e.titulo + ': ' + e.texto)).slice(0, 260));
  }
  { // as ligações só citam pontos que a build pega, e todo estado tem quem cria
    const l = g.calculo.ligacoes, lst = x => Array.isArray(x) ? x : [], pega = new Set([...v.principal, ...v.ascensao].map(String));
    teste(f + ': ligações medidas', !!l);
    const pts = lst(l && l.estados).flatMap(e => [...lst(e.cria), ...lst(e.usa)]).concat(lst(l && l.pares).flatMap(p => [p.a, p.b])).filter(x => x.id);
    teste(f + ': ligações com pontos da build', pts.every(x => pega.has(String(x.id))), pts.filter(x => !pega.has(String(x.id))).map(x => x.nome).join());
    teste(f + ': estado tem quem cria', lst(l && l.estados).every(e => lst(e.cria).length && Number.isFinite(e.recurso ? e.forca : e.ganho) && (e.recurso || e.ganho >= 0)), JSON.stringify(lst(l && l.estados).map(e => [e.id, e.ganho])));
    teste(f + ': segundo conjunto testado', lst(res.conjunto2 && res.conjunto2.testadas).length > 0);
  }
  teste(f + ': maldição não aparece como efeito de Espírito', g.fases.every(z => z.habilidades.every(h => !(L.MALDICOES.has(h.gema) && h.papel === 'Buff de Espírito'))));
  const c2 = g.conjunto2;
  if (v.vida1) teste(f + ': vida 1 só com folga', !L.outroCaminho(res) || (L.comEfeitos(v).dps >= res.outroCaminho.dps && L.comEfeitos(v).ehp >= res.outroCaminho.ehp));
  teste(f + ': set secundário avaliado', (c2 && typeof c2.vale === 'boolean') || (f.startsWith('Witch-BloodMage') && v.vida1));
  if (c2 && c2.vale) {
    teste(f + ': set secundário usa outra arma', c2.arma !== g.arma);
    teste(f + ': set secundário rende 10% a mais', c2.dps >= 1.09 * c2.referencia, [c2.dps, c2.referencia].join());
    teste(f + ': suportes não repetem', !c2.suportes.some(s => v.suportes.includes(s)));
    teste(f + ': pontos de conjunto até 24', c2.pontos <= 24, c2.pontos);
    if (c2.pontos) { // todo ponto do set II chega na árvore comum
      teste(f + ': set I e II não repetem', !c2.soI.some(id => c2.soII.includes(id)));
      const soI = new Set(c2.soI), vivos = new Set([String(pl.inicio)]), todos = new Set([...v.principal.map(String).filter(id => !soI.has(id)), ...c2.soII]);
      if (c2.escolhaCaminho) for (const id of c2.soII) if (A.nos[id].l.some(o => A.nos[o].n === c2.escolhaCaminho)) vivos.add(id); // começo liberado pelo Path Seeker
      for (const fila = [...vivos]; fila.length;) for (const o of A.nos[fila.pop()].l) if (todos.has(o) && !vivos.has(o)) { vivos.add(o); fila.push(o); }
      teste(f + ': set II todo ligado', c2.soII.every(id => vivos.has(id)), c2.soII.filter(id => !vivos.has(id)).join());
    }
  }
  teste(f + ': itens únicos testados', g.itensUnicos && g.itensUnicos.testados > 200, g.itensUnicos && g.itensUnicos.testados);
  teste(f + ': prioridade de itens', g.prioridades.length > 0);
  const x = g.explica, pecas = x ? x.grupos.flatMap(y => y.pecas) : [];
  teste(f + ': explicação completa e medida', x && x.provado && x.passos.length >= 3 && pecas.length > 20 && pecas.every(q => q.faz.length && q.faz.every(Boolean)));
  teste(f + ': cada ligação diz quem cria', x && x.correntes.every(c => c.titulo && c.quem && (c.usa || c.vale)), x && JSON.stringify(x.correntes.find(c => !c.quem || !(c.usa || c.vale))));
  for (const n of [v.gema, ...v.suportes, ...((v.ciclo && v.ciclo.enquanto && v.ciclo.enquanto.suportes) || [])]) teste(f + ': gema com imagem', Object.hasOwn(ICONES, n) && fs.existsSync(R('app/icones/' + ICONES[n])), n);
  { // nenhum ponto fica sem motivo, e o app nunca manda a pessoa descobrir sozinha
    const mudos = x ? x.grupos.filter(y => /^Ascensão|importantes/.test(y.titulo)).flatMap(y => y.pecas).filter(q => /não entra no número/.test(q.sem || '') && !q.porque) : [];
    teste(f + ': todo ponto sem número tem motivo', x && !mudos.length, mudos.map(q => q.id + ' ' + q.nome).join());
    const falso = x ? x.grupos.flatMap(y => y.pecas).filter(q => /serve de caminho/.test(q.porque || '') && !((v.prova.pontos || []).find(y => String(y.id) === String(q.id)) || {}).abre) : [];
    teste(f + ': só chama de caminho o que abre outro ponto', !falso.length, falso.map(q => q.nome).join());
    teste(f + ': não manda ler antes de decidir', x && !/Leia o que ela faz|não consegue medir/.test(JSON.stringify(x)));
    const mae = v.ascensao.filter(id => /^Weapon Mastery/.test((A.nos[id] || {}).n || '')), cult = v.ascensao.filter(id => [37, 1718, 49874].includes(+id));
    teste(f + ': uma maestria por conjunto de armas', mae.length === (v.ascensao.map(Number).includes(50042) ? 1 : 0), mae.join());
    teste(f + ': uma cultura só', cult.length <= 1, cult.join());
    for (const id of [...mae, ...cult]) teste(f + ': maestria e cultura no passo a passo', v.ordemAsc.some(p => p.caminho.map(Number).includes(+id)), id);
    for (const g of (v.prova && v.prova.escolhas) || []) { const n = o => Math.log(1 + o.dano / 100) + Math.log(1 + o.defesa / 100), eu = g.opcoes.find(o => o.id === g.fica); teste(f + ': escolha comparada com as outras', eu && g.opcoes.every(o => !(o.dano > eu.dano + 0.1 && o.defesa > eu.defesa + 0.1)), JSON.stringify(g)); }
  }
  teste(f + ': explicação sem texto quebrado', x && !/undefined|NaN|\[object|Infinity/.test(JSON.stringify(x)));
  teste(f + ': nenhum efeito ligado que só funciona com outra gema encaixada', !(Array.isArray(v.buffs) ? v.buffs : []).some(b => /Meta/.test(b.tags)));
  teste(f + ': toda gema com explicação em português', !pecas.some(q => q.faz.some(l => /^Texto do jogo|^Muda como|^Efeito permanente que/.test(l))), pecas.filter(q => /^Texto do jogo|^Muda como|^Efeito permanente que/.test(q.faz[0])).map(q => q.nome).join());
}
console.log(`${builds} builds, ${ok} ok, ${falhas} falhas`);
process.exit(falhas ? 1 : 0);
