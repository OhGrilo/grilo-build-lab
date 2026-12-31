// PQP 0.3 — interface.
// Regras: nenhum dado entra no HTML como texto cru (só textContent); estado salvo é validado antes de usar.
(function () {
  'use strict';
  const A = window.ARVORE, G = (window.GEMAS || { gemas: {} }).gemas, GUIAS = window.GUIAS || [];
  const Rota = window.Rota, C = window.Conflitos, K = window.Conjuntos, M = window.MISSOES, Q = window.Missoes;
  const OPC = window.OPCOES || { armas: {}, melhores: {} };
  const $ = id => document.getElementById(id);
  const CHAVE = 'griloV2', VERSAO = 4, CHAVE_V1 = 'griloV1';
  // As mesmas cores do jogo: amarelo para a árvore principal; vermelho, verde e azul para os conjuntos de armas I, II e III.
  const COR_ARVORE = '#f2c14e';
  const CORES_CONJ = { I: '#ff5a4a', II: '#5fd36a', III: '#4f9dff' };
  const FOCOS = [['mapas', 'Mais mapas'], ['equilibrado', 'Equilibrado'], ['chefes', 'Mais chefes']];
  const ABAS = [['agora', 'Agora'], ['explica', 'Como funciona'], ['escudeiro', 'Escudeiro'], ['passos', 'Passo a passo'], ['arvore', 'Árvore'], ['conjuntos', 'Alternativa de armas'], ['equip', 'Itens'], ['endgame', 'Endgame'], ['set2', 'Set secundário'], ['conflitos', 'Conflitos'], ['calculo', 'Como foi calculado']];

  // Os três caminhos do app. "zero" monta uma build; os outros dois partem de um personagem lido.
  const MODOS = {
    zero: { nome: 'Começar do zero', texto: 'Escolha a classe, a arma e a habilidade. Receba a árvore, os itens e o passo a passo desde o nível 1.' },
    mudar: { nome: 'Mudar minha build', texto: 'Você já está no endgame e quer trocar de ascensão, de arma ou de habilidade.', rotulo: 'Cole o link do seu personagem no poe.ninja', exemplo: 'https://poe.ninja/poe2/profile/…/character/…' },
    melhorar: { nome: 'Melhorar a build atual', texto: 'Você gosta da sua build e quer saber que itens trocar para ela render mais.', rotulo: 'Cole o link ou o código do Path of Building (PoB)', exemplo: 'https://pobb.in/… ou o código que o PoB exporta' },
    valor: { nome: 'Quanto vale meu item', texto: 'Filtro com os preços do dia, janelinha de preço dentro do jogo e a busca de itens parecidos no mercado.' },
  };
  const ABAS_LIDO = { mudar: [['resumo', 'Resumo'], ['fazer', 'O que fazer'], ['itens', 'Itens e joias'], ['numeros', 'Números']], melhorar: [['resumo', 'Resumo'], ['itens', 'Itens e joias'], ['fazer', 'Passivas e suportes'], ['numeros', 'Números']] };
  const ESTILOS = ['troca', 'mapas', 'chefe'];

  // ---------- utilitários de DOM seguros ----------
  function h(tag, props, ...filhos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : String(v));
    }
    for (const f of filhos.flat(Infinity)) if (f !== null && f !== undefined && f !== false) e.append(f instanceof Node ? f : document.createTextNode(String(f)));
    return e;
  }
  const fmt = n => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  const linkExterno = (url, texto) => {
    const ok = /^https:\/\/(poe2db\.tw|poe\.ninja|pathofexile2\.com|www\.pathofexile\.com)\//.test(url);
    return ok ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, texto || 'PoE2DB ↗') : h('span', { text: texto || '' });
  };
  // imagem da gema (dados/icones.js); o nome escrito ao lado já diz o que é, por isso alt vazio
  const ICONES = window.ICONES || {};
  const icone = (nome, grande) => Object.hasOwn(ICONES, nome) ? h('img', { class: 'icone' + (grande ? ' grande-icone' : ''), src: 'app/icones/' + ICONES[nome], alt: '', loading: 'lazy' }) : null;
  const linkGema = nome => G[nome] ? linkExterno(G[nome].url, '↗') : null;
  // Imagem da peça: o item único pelo nome, senão a base. O servidor baixa do PoE2DB na primeira vez; com o app aberto como arquivo, não aparece.
  const imagemPeca = (x, pequena) => {
    if (!x || location.protocol === 'file:') return null;
    const b = x.base || x.exemplo || '', u = x.raro || /^(RARE|MAGIC|NORMAL)$/i.test(x.raridade || '') ? '' : x.nome || '';
    if (!b && !u) return null;
    return h('img', { class: pequena ? 'peca-img pequena' : 'peca-img', src: '/api/imagem?' + new URLSearchParams({ ...(u ? { u } : {}), ...(b ? { b } : {}) }), alt: '', loading: 'lazy', onerror: e => e.target.remove() });
  };
  // A peça nova de uma troca: rara pela base, única pelo item.
  const imagemNova = i => i.tipo === 'raro' ? imagemPeca({ base: i.depois ? i.depois.base : i.base || i.exemplo || (i.item && i.item.base), raro: true }) : imagemPeca(i.depois || i.item);

  // ---------- estado salvo, validado ----------
  const numero = (v, min, max, padrao) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max) ? v : padrao;
  const ESPACO_PT = { 'Weapon 1': 'Arma', 'Weapon 2': 'Mão secundária', Helmet: 'Capacete', 'Body Armour': 'Peitoral', Gloves: 'Luvas', Boots: 'Botas', Amulet: 'Amuleto', 'Ring 1': 'Anel 1', 'Ring 2': 'Anel 2', 'Ring 3': 'Anel 3', Belt: 'Cinto' };
  const PERFIL_PADRAO = () => ({ nivel: 1, saldo: 0, pontos: null, espirito: null, ato: null, pontosConjunto: null, foco: 'equilibrado', segundaArma: 'talvez', variante: null, arma: null, gema: '*', estilo: null, tenho: {}, precos: {} });
  function validarPerfil(p) {
    const out = PERFIL_PADRAO();
    if (!p || typeof p !== 'object') return out;
    out.nivel = Math.round(numero(p.nivel, 1, 100, 1));
    out.saldo = Math.round(numero(p.saldo, 0, 1e6, 0) * 100) / 100;
    out.pontos = p.pontos === null ? null : (Number.isInteger(p.pontos) && p.pontos >= 0 && p.pontos <= 200 ? p.pontos : null);
    out.espirito = p.espirito === null ? null : (Number.isInteger(p.espirito) && p.espirito >= 0 && p.espirito <= 500 ? p.espirito : null);
    out.ato = Number.isInteger(p.ato) && p.ato >= 0 && p.ato <= 7 ? p.ato : null;
    out.pontosConjunto = Number.isInteger(p.pontosConjunto) && p.pontosConjunto >= 0 && p.pontosConjunto <= 100 ? p.pontosConjunto : null;
    if (FOCOS.some(f => f[0] === p.foco)) out.foco = p.foco;
    if (['talvez', 'sim', 'nao'].includes(p.segundaArma)) out.segundaArma = p.segundaArma;
    if (typeof p.variante === 'string' && /^[a-z0-9-]{1,30}$/.test(p.variante)) out.variante = p.variante;
    if (typeof p.arma === 'string' && Object.hasOwn(OPC.armas, p.arma)) { out.arma = p.arma; if (typeof p.gema === 'string' && /^[A-Za-z' ,:-]{1,50}$/.test(p.gema)) out.gema = p.gema; }
    if (ESTILOS.includes(p.estilo)) out.estilo = p.estilo;
    for (const [k, v] of Object.entries(p.tenho || {})) if (typeof k === 'string' && k.length < 60 && v === true) out.tenho[k] = true;
    for (const [k, v] of Object.entries(p.precos || {})) if (typeof k === 'string' && k.length < 60) { const n = numero(v, 0, 1e6, null); if (n !== null) out.precos[k] = n; }
    return out;
  }
  const classesValidas = () => A.classes.filter(c => c.ascensoes.some(a => a.nome));
  function validarEstado(s) {
    const e = { versao: VERSAO, classe: 'Shadow', asc: 'Infiltrator', modo: null, sel: {}, aba: 'agora', abaLido: 'resumo', perfis: {}, personagem: null, invest: {} };
    if (!s || typeof s !== 'object') return e;
    const cls = classesValidas().find(c => c.nome === s.classe);
    if (cls) { e.classe = cls.nome; e.asc = cls.ascensoes.some(a => a.nome === s.asc) ? s.asc : cls.ascensoes.find(a => a.nome).nome; }
    if (ABAS.some(a => a[0] === s.aba)) e.aba = s.aba;
    if (Object.hasOwn(MODOS, s.modo)) e.modo = s.modo;
    for (const m of Object.keys(MODOS)) { const x = s.sel && s.sel[m], c = x && classesValidas().find(k => k.nome === x.classe); if (c && c.ascensoes.some(a => a.nome && a.nome === x.asc)) e.sel[m] = { classe: c.nome, asc: x.asc, id: typeof x.id === 'string' && /^[0-9a-f]{16}$/.test(x.id) ? x.id : null }; }
    if (['resumo', 'fazer', 'itens', 'numeros'].includes(s.abaLido)) e.abaLido = s.abaLido;
    if (s.invest && typeof s.invest === 'object') for (const k of [...Object.keys(ESPACO_PT).flatMap(x => [x, x + '-custo', x + '-alto']), 'Joia', 'Secundaria']) { const x = s.invest[k]; if (x && Number.isInteger(x.v) && x.v >= 1 && x.v <= 1e6 && ['divine', 'exalted', 'chaos'].includes(x.m)) e.invest[k] = { v: x.v, m: x.m }; }
    if (typeof s.personagem === 'string' && /^[0-9a-f]{16}$/.test(s.personagem)) e.personagem = s.personagem;
    for (const [k, v] of Object.entries(s.perfis || {})) if (/^(?:(?:mudar|melhorar)\/)?[A-Za-z' ]{1,30}\/[A-Za-z' ]{1,40}$/.test(k)) e.perfis[k] = validarPerfil(v);
    // Até a versão 2 o Infiltrator abria no nível 80 com 50 Divines, como exemplo: quem não mexeu volta ao nível 1.
    const inf = e.perfis['Shadow/Infiltrator'];
    if (s.versao !== 3 && s.versao !== VERSAO && inf && inf.nivel === 80 && inf.saldo === 50) { inf.nivel = 1; inf.saldo = 0; }
    // Até a versão 3 o personagem lido ocupava o mesmo lugar da build do zero: essa volta ao começo.
    if (s.versao === 3 && e.personagem) delete e.perfis[e.classe + '/' + e.asc];
    return e;
  }
  // Migra o formato da versão 0.1 (griloV1) sem apagar o original.
  function migrarV1(v1) {
    const e = validarEstado(null);
    const SLOTS_V1 = ['Arma', 'Amuleto', 'Peitoral', 'Luvas', 'Botas', 'Capacete', 'Anel I', 'Anel II', 'Cinto', 'Gemas e espaços', 'Joias e ajustes'];
    const DB_V1 = { Infiltrator: 'Shadow', Assassin: 'Shadow' };
    for (const [asc, p] of Object.entries((v1 && v1.profiles) || {})) {
      const cls = A.classes.find(c => c.ascensoes.some(a => a.nome === asc)) || (DB_V1[asc] && A.classes.find(c => c.nome === DB_V1[asc]));
      if (!cls || !p) continue;
      const novo = { nivel: p.lvl, saldo: p.money, pontos: null, espirito: null, tenho: {}, precos: {} };
      for (const [i, v] of Object.entries(p.done || {})) if (v && SLOTS_V1[i]) novo.tenho[SLOTS_V1[i]] = true;
      for (const [i, v] of Object.entries(p.cost || {})) if (SLOTS_V1[i]) novo.precos[SLOTS_V1[i]] = typeof v === 'number' ? v : Number(v);
      e.perfis[cls.nome + '/' + asc] = validarPerfil(novo);
    }
    if (v1 && v1.a) { const cls = A.classes.find(c => c.ascensoes.some(a => a.nome === v1.a)); if (cls) { e.classe = cls.nome; e.asc = v1.a; } }
    return e;
  }
  let salvamentoOk = true, avisoMigracao = '';
  function carregar() {
    try {
      const bruto = localStorage.getItem(CHAVE);
      if (bruto) return validarEstado(JSON.parse(bruto));
      const v1 = localStorage.getItem(CHAVE_V1);
      if (v1) { avisoMigracao = 'Seus dados da versão 0.1 foram trazidos para esta versão.'; return migrarV1(JSON.parse(v1)); }
    } catch (err) { avisoMigracao = 'Os dados salvos estavam danificados e foram ignorados. Comece de novo ou use "Restaurar padrão".'; }
    return validarEstado(null);
  }
  function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(estado)); salvamentoOk = true; } catch { salvamentoOk = false; } }
  let estado = carregar();
  const chavePerfil = () => (estado.modo && Object.hasOwn(ABAS_LIDO, estado.modo) ? estado.modo + '/' : '') + estado.classe + '/' + estado.asc;
  const perfil = () => (estado.perfis[chavePerfil()] ??= PERFIL_PADRAO());
  let lido = null; // personagem lido do poe.ninja ou do Path of Building
  let meu = null; // o mesmo, só nos caminhos que partem dele

  // ---------- cálculos ----------
  // O guia calculado pelo otimizador (Path of Building) tem preferência; o escrito à mão fica de reserva.
  const guiaDe = (classe, asc) => GUIAS.find(g => g.gerado && g.classe === classe && g.ascensao === asc) || GUIAS.find(g => g.classe === classe && g.ascensao === asc);
  const guiaAtual = () => { const p = perfil(); if (!p.arma) return guiaDe(estado.classe, estado.asc); const d = pedidos.get(chavePedido()); return d && d.estado === 'pronto' ? d.guia : null; };

  // ---------- builds por arma e habilidade (servidor local) ----------
  const pedidos = new Map(); // combinação -> { estado, guia, segundos, erro }
  const chavePedido = () => { const p = perfil(); return [estado.classe, estado.asc, p.arma, p.gema].join('|'); };
  const combinacao = () => { const p = perfil(); return { classe: estado.classe, asc: estado.asc, arma: p.arma, gema: p.gema }; };
  async function consultar(chave, c, calcular) {
    const guarda = r => { pedidos.set(chave, r); if (perfil().arma && chavePedido() === chave) desenhar(); };
    try {
      const r = calcular
        ? await fetch('/api/calcular', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) })
        : await fetch('/api/guia?' + new URLSearchParams(c));
      const j = await r.json();
      if (!['pronto', 'nao', 'fila', 'calculando', 'erro'].includes(j.estado) || (j.estado === 'pronto' && !(j.guia && Array.isArray(j.guia.fases)))) throw new Error('resposta');
      // O cálculo terminou entre o pedido e a resposta: busca o guia.
      if (calcular && j.estado === 'nao') return consultar(chave, c, false);
      guarda(j);
      if (j.estado === 'fila' || j.estado === 'calculando') setTimeout(() => consultar(chave, c, false), 2500);
    } catch { guarda({ estado: 'erro', erro: 'Não consegui falar com o programa de cálculo. Abra o app pelo arquivo "Abrir PQP" e tente de novo.' }); }
  }
  const gemaDoApp = () => { const p = perfil(); return !p.arma || p.gema === '*' || OPC.armas[p.arma].gemas.some(g => g.n === p.gema); };
  function garantirBuild() {
    if (estado.modo !== 'zero' || !perfil().arma || !gemaDoApp()) return;
    const k = chavePedido();
    if (!pedidos.has(k)) { pedidos.set(k, { estado: 'carregando' }); consultar(k, combinacao(), false); }
  }
  const cacheRota = new Map();
  function rotaDoGuia(guia) {
    if (cacheRota.has(guia.id)) return cacheRota.get(guia.id);
    const alvos = guia.fases.flatMap((f, i) => (f.passivas || []).map(p => ({ ...p, fase: i })));
    const opc = guia.fases.flatMap((f, i) => (f.opcionais || []).map(p => ({ ...p, fase: i, opcional: true })));
    const plano = Rota.planejar(A, guia.classe, alvos.concat(opc));
    const asc = Rota.planejarAscensao(A, guia.classe, guia.ascensaoId, guia.fases.flatMap((f, i) => (f.ascensao || []).map(p => ({ ...p, fase: i }))));
    const r = { plano, asc };
    cacheRota.set(guia.id, r);
    return r;
  }
  // Conjuntos de armas: base = árvore principal do plano (sem opcionais).
  function analiseConjuntos(guia, p) {
    if (!guia.conjuntosArmas || !K || !M) return null;
    const { plano } = rotaDoGuia(guia);
    const base = new Set([plano.inicio]);
    for (const s of plano.passos) if (!s.erro && !s.opcional) s.nos.forEach(n => base.add(n.id));
    const custoPrincipal = plano.passos.filter(s => !s.erro && !s.opcional).reduce((t, s) => t + s.custo, 0);
    const pc = K.pontosDeConjunto({ missao: recompensasDoPerfil(p).passivas, total: pontosDisponiveis(p), custoPrincipal, informado: p.pontosConjunto });
    const r = K.avaliar(A, guia, G, base, plano.classe, { pontos: pc.pontos, foco: p.foco, segundaArma: p.segundaArma });
    const vista = r.resultados.find(v => v.id === p.variante) || r.melhor || r.padrao;
    return { ...r, pc, vista };
  }
  const faseDoNivel = (guia, nivel) => { const i = guia.fases.findIndex(f => nivel <= f.niveis[1]); return i < 0 ? guia.fases.length - 1 : i; }; // acima da última fase, fica nela
  // Pontos e Espírito pelas missões (último ato concluído: informado ou estimado pelo nível).
  const atoDoPerfil = p => Q.atoConcluido(M, p.nivel, p.ato);
  const recompensasDoPerfil = p => Q.recompensas(M, atoDoPerfil(p).ato);
  const pontosDisponiveis = p => p.pontos !== null ? p.pontos : Q.pontosTotais(M, p.nivel, atoDoPerfil(p).ato).total;
  const textoPontos = p => { if (p.pontos !== null) return 'o número que você informou'; const a = atoDoPerfil(p), r = recompensasDoPerfil(p); return `${Math.max(0, p.nivel - 1)} pelo nível + ${r.passivas} das missões até ${M.nomesAto[a.ato]}${a.estimado ? ', ato estimado pelo nível' : ''}`; };

  function achadosDoGuia(guia, p) {
    const todos = [];
    const atual = faseDoNivel(guia, p.nivel);
    guia.fases.forEach((f, i) => {
      const ato = i === atual ? atoDoPerfil(p).ato : Q.atoConcluido(M, f.niveis[1], null).ato;
      const ctx = { espirito: i === atual && p.espirito !== null ? p.espirito : null, espiritoMissoes: Q.recompensas(M, ato).espirito };
      C.verificarFase(guia, f, G, ctx).forEach(a => todos.push({ ...a, faseIdx: i }));
    });
    const { plano, asc } = rotaDoGuia(guia);
    for (const s of plano.passos) if (s.erro) todos.push({ nivel: 'erro', titulo: 'Passiva: ' + s.nome, texto: s.erro, faseIdx: s.fase });
    for (const s of asc.passos) if (s.erro) todos.push({ nivel: 'erro', titulo: 'Ascensão: ' + s.nome, texto: s.erro, faseIdx: s.fase });
    if (asc.total > 8) todos.push({ nivel: 'erro', titulo: 'Ascensão passa de 8 pontos', texto: `O plano usa ${asc.total}.`, faseIdx: guia.fases.length - 1 });
    return todos;
  }

  function equipamentoAtributos(guia, p) {
    const eq = { Str: 0, Dex: 0, Int: 0 };
    for (const it of guia.conjunto || []) if (p.tenho[it.slot] && it.for) eq.Str += it.for;
    return eq;
  }

  function planoAtributosDaFase(guia, p, idx) {
    const f = guia.fases[idx];
    const nivel = Math.min(p.nivel, f.niveis[1]);
    const nec = C.necessidadeAtributos(guia, f, G, nivel);
    const { plano } = rotaDoGuia(guia);
    const pts = pontosDisponiveis(p);
    const nos = [];
    for (const s of plano.passos) if (!s.erro && !s.opcional) for (const n of s.nos) { if (nos.length >= pts) break; nos.push(n); }
    // No endgame vale a divisão que o cálculo usou (conta também os requisitos da arma).
    if (guia.atributos && idx === guia.fases.length - 1 && pts >= plano.total) {
      const d = guia.atributos;
      return { nec, plan: { livres: d.Str + d.Dex + d.Int, dist: d, falta: { Str: 0, Dex: 0, Int: 0 } }, nivel };
    }
    return { nec, plan: C.planoAtributos(plano.classe, nos, nec, equipamentoAtributos(guia, p)), nivel };
  }

  // Compras: peças essenciais primeiro. Se uma essencial não cabe, guarda o dinheiro para ela.
  function planoCompras(guia, p) {
    let caixa = p.saldo, pendenteEssencial = null;
    const itens = (guia.conjunto || []).map(it => ({ ...it, preco: p.precos[it.slot] ?? it.preco }));
    const ordem = [...itens.filter(i => i.essencial), ...itens.filter(i => !i.essencial)];
    const res = new Map();
    for (const it of ordem) {
      let st;
      if (p.tenho[it.slot]) st = 'tenho';
      else if (it.nivel > p.nivel) st = 'nivel';
      else if (it.essencial) {
        if (!pendenteEssencial && caixa + 1e-9 >= it.preco) { caixa -= it.preco; st = 'comprar'; }
        else { st = 'guardar'; pendenteEssencial = pendenteEssencial || it; }
      } else if (!pendenteEssencial && caixa + 1e-9 >= it.preco) { caixa -= it.preco; st = 'comprar'; }
      else st = pendenteEssencial ? 'depois' : 'falta';
      res.set(it.slot, st);
    }
    const lista = itens.map(it => ({ ...it, st: res.get(it.slot) }));
    const total = lista.reduce((s, i) => s + i.preco, 0);
    const falta = lista.filter(i => i.st !== 'tenho').reduce((s, i) => s + i.preco, 0);
    return { lista, sobra: caixa, total, falta, pendenteEssencial, proxima: ordem.map(o => lista.find(l => l.slot === o.slot)).find(i => i.st === 'comprar') };
  }

  // ---------- topo: escolhas ----------
  function montarEscolha() {
    const sc = $('classe'), sa = $('asc');
    sc.replaceChildren(...A.classes.map(c => {
      const tem = c.ascensoes.some(a => a.nome);
      return h('option', { value: c.nome, disabled: !tem }, c.nome + (tem ? '' : ' (sem ascensão neste patch)'));
    }));
    sc.value = estado.classe; sc.disabled = !!meu;
    const cls = A.classes.find(c => c.nome === estado.classe);
    sa.replaceChildren(...cls.ascensoes.filter(a => a.nome).map(a => {
      const g = guiaDe(cls.nome, a.nome);
      return h('option', { value: a.nome }, a.nome + (g ? '' : ' (sem guia)'));
    }));
    sa.value = estado.asc;
    const p = perfil();
    const melhores = OPC.melhores[estado.classe + '/' + estado.asc] || [];
    const melhorDe = arma => melhores.find(m => m.arma === arma);
    $('arma').replaceChildren(estado.modo === 'melhorar' ? (p.arma ? '' : h('option', { value: '' }, 'Escolha a arma')) : h('option', { value: '' }, '★ A melhor para esta ascensão' + (guiaDe(estado.classe, estado.asc) ? ' (' + guiaDe(estado.classe, estado.asc).arma.toLowerCase() + ')' : '')),
      ...Object.entries(OPC.armas).map(([id, a]) => h('option', { value: id }, a.nome + (meu && meu.arma === id ? ' · a sua' : ''))));
    $('arma').value = p.arma || '';
    const gemas = p.arma ? OPC.armas[p.arma].gemas.filter(g => !g.asc || g.asc === estado.asc) : [];
    // Habilidades do personagem lido que o app não usa em builds do zero também podem ser escolhidas.
    const minhas = meu && meu.classe === estado.classe && p.arma === meu.arma ? meu.habilidades.filter(x => x.dps > 0 && ['Attack', 'Spell', 'Minion', 'Channelling', 'Totem', 'Trap', 'Warcry', 'Shapeshift'].includes(x.tipo) && !gemas.some(g => g.n === x.gema)).map(x => x.gema) : [];
    for (const n of new Set(minhas)) gemas.push({ n, nv: 1, minha: true });
    const esperando = !meu && !!estado.personagem && estado.modo !== 'zero'; // logo depois de abrir, o personagem ainda está chegando: não apaga a escolha
    if (p.gema !== '*' && !esperando && !gemas.some(g => g.n === p.gema)) p.gema = '*';
    const daAtual = meu && habPrincipal(meu), secundaria = querSecundaria();
    $('rotulo-gema').textContent = secundaria ? 'Habilidade da arma secundária' : 'Habilidade principal';
    const m = p.arma && melhorDe(p.arma);
    $('gema').replaceChildren(h('option', { value: '*' }, p.arma ? secundaria ? '★ O app escolhe' : '★ A melhor com esta arma' + (m ? ' (' + m.gema + ')' : '') : 'Escolha a arma primeiro'), ...gemas.map(g => h('option', { value: g.n }, g.n + (g.minha || daAtual && p.arma === meu.arma && g.n === daAtual.gema ? ' · a sua' : g.nv > 1 ? ' · nível ' + g.nv : '') + (g.cond ? ' · só com cargas ou condição' : ''))));
    $('gema').value = p.gema; $('gema').disabled = !p.arma;
    $('nivel').value = p.nivel;
    $('pontos').value = p.pontos === null ? '' : p.pontos;
    $('espirito').value = p.espirito === null ? '' : p.espirito;
    const est = Q.atoConcluido(M, p.nivel, null).ato;
    $('ato').replaceChildren(h('option', { value: 'auto' }, 'Automático pelo nível (' + M.nomesAto[est] + ')'), ...M.nomesAto.map((n, i) => h('option', { value: String(i) }, n)));
    $('ato').value = p.ato === null ? 'auto' : String(p.ato);
  }
  // O investimento é um só para o app todo; com um personagem lido, nível, arma e habilidade também acompanham a troca de ascensão.
  function mudarPara(classe, asc) {
    const a = perfil(), leva = meu && estado.classe === meu.classe && classe === meu.classe;
    estado.classe = classe; estado.asc = asc;
    const p = perfil(); p.saldo = a.saldo;
    if (leva) Object.assign(p, { nivel: a.nivel, pontos: a.pontos, ato: a.ato, espirito: a.espirito, arma: a.arma, gema: a.gema, estilo: a.estilo });
  }
  $('classe').addEventListener('change', e => {
    const cls = A.classes.find(c => c.nome === e.target.value);
    const primeira = cls && cls.ascensoes.find(a => a.nome);
    if (!primeira) { montarEscolha(); return; }
    mudarPara(cls.nome, primeira.nome);
    montarEscolha(); desenhar();
  });
  $('asc').addEventListener('change', e => { mudarPara(estado.classe, e.target.value); montarEscolha(); desenhar(); });
  $('arma').addEventListener('change', e => { const p = perfil(); p.arma = Object.hasOwn(OPC.armas, e.target.value) ? e.target.value : null; p.estilo = null; p.gema = meu && p.arma === meu.arma ? habPrincipal(meu).gema : '*'; montarEscolha(); desenhar(); });
  $('gema').addEventListener('change', e => { perfil().gema = e.target.value; montarEscolha(); desenhar(); });
  for (const [id, n] of [['ir-comeco', 1], ['ir-fim', 90]]) $(id).addEventListener('click', () => { const p = perfil(); p.nivel = n; p.pontos = null; p.ato = null; montarEscolha(); desenhar(); });
  // Campos numéricos: só gravam valores válidos; campo vazio volta ao valor salvo ao sair.
  function ligarNumero(id, ler) {
    const el = $(id);
    el.addEventListener('input', () => { const v = ler(el.value); if (v !== undefined) { v.aplicar(); desenhar(); } });
    el.addEventListener('blur', () => montarEscolha());
  }
  ligarNumero('nivel', t => { const n = Number(t); if (t === '' || !Number.isFinite(n)) return; const v = Math.min(100, Math.max(1, Math.round(n))); return { aplicar: () => { perfil().nivel = v; } }; });
  ligarNumero('pontos', t => { if (t === '') return { aplicar: () => { perfil().pontos = null; } }; const n = Math.round(Number(t)); if (!Number.isFinite(n)) return; return { aplicar: () => { perfil().pontos = Math.min(200, Math.max(0, n)); } }; });
  $('ato').addEventListener('change', e => { const v = e.target.value; const n = Number(v); perfil().ato = v === 'auto' || !Number.isInteger(n) || n < 0 || n > 7 ? null : n; desenhar(); });
  ligarNumero('espirito', t => { if (t === '') return { aplicar: () => { perfil().espirito = null; } }; const n = Math.round(Number(t)); if (!Number.isFinite(n)) return; return { aplicar: () => { perfil().espirito = Math.min(500, Math.max(0, n)); } }; });

  // ---------- peças de interface ----------
  function etiqueta(nivel, texto) { return h('span', { class: 'etiqueta e-' + nivel }, texto); }
  const NOME_NIVEL = { erro: 'Erro', aviso: 'Atenção', info: 'Info', testar: 'Testar no jogo', sinergia: 'Sinergia', atencao: 'Atenção' };

  function blocoGema(hab, nivelJogador, mostrarSuportes = true) {
    const g = G[hab.gema] || {};
    const inicio = Math.max((g.nivel && g.nivel.min) || 1, hab.a_partir || 1);
    const bloqueada = nivelJogador < inicio;
    return h('div', { class: 'gema' },
      h('div', {}, icone(hab.gema, true), h('b', {}, hab.gema), ' ', linkGema(hab.gema), ' ', etiqueta(bloqueada ? 'aviso' : 'ok', bloqueada ? 'a partir do nível ' + inicio : hab.papel)),
      h('p', {}, hab.como),
      mostrarSuportes && (hab.suportes || []).length ? h('div', { class: 'sup' }, (hab.suportes || []).map((s, i) => {
        const sg = G[s] || {};
        const libera = sg.nivelItem || sg.nivelLiberado || 1, depois = libera > nivelJogador;
        return h('span', { class: depois ? 'depois' : '', title: (sg.efeitos || []).join(' · ') || sg.suporta || '' }, icone(s), (i + 1) + '. ' + s + (depois ? ' (cai em áreas de nível ' + libera + '+)' : ''));
      })) : null);
  }

  function descreverCaminho(passo, distribuir) {
    // Agrupa nós repetidos: "Attribute ×5 → Lightning Damage ×2 → General Electric".
    const grupos = [];
    for (const n of passo.nos) {
      const ult = grupos[grupos.length - 1];
      if (ult && ult.n === n.n) ult.q++; else grupos.push({ n: n.n, q: 1, atributo: !!(n.f & 8) });
    }
    return h('div', { class: 'caminho' }, grupos.map((g, i) => [i ? ' → ' : '', h('span', { class: i === grupos.length - 1 ? 'alvo' : '' }, (g.atributo ? 'Atributo' + (distribuir ? ' (' + distribuir + ')' : '') : g.n) + (g.q > 1 ? ' ×' + g.q : ''))]));
  }

  function textoDistribuicao(plan) {
    const d = plan.dist, partes = [];
    if (d.Str) partes.push(d.Str + ' em Força');
    if (d.Dex) partes.push(d.Dex + ' em Destreza');
    if (d.Int) partes.push(d.Int + ' em Inteligência');
    return partes.join(', ');
  }

  const sinal = n => (n > 0 ? '+' : '') + fmt(n) + '%';
  const efeito = i => [i.dano ? h('span', { class: 'etiqueta ' + (i.dano > 0 ? 'e-ok' : 'e-aviso') }, sinal(i.dano) + ' dano') : null, i.defesa ? h('span', { class: 'etiqueta ' + (i.defesa > 0 ? 'e-info' : 'e-aviso') }, sinal(i.defesa) + ' vida efetiva') : null];

  // ---------- abas ----------
  // Resumo da build inteira: o que joga, quanto rende, set secundário e o melhor item único.
  function resumoBuild(guia) {
    const c = guia.calculo; if (!c) return null;
    const c2 = guia.conjunto2, x = guia.itensUnicos, n = v => Math.round(v).toLocaleString('pt-BR');
    const topo = (OPC.melhores[guia.classe + '/' + guia.ascensao] || [])[0];
    const fraca = topo && c.dps < 0.6 * topo.dps;
    return h('section', { class: 'painel resumo' },
      h('small', { class: 'ouro' }, `${guia.classe} · ${guia.ascensao}`.toUpperCase()), h('h1', {}, guia.nome),
      h('div', { class: 'numeros' }, h('div', {}, h('b', {}, n(c.dps)), 'dano por segundo no nível 90'), h('div', {}, h('b', {}, n(c.ehp)), 'vida efetiva no nível 90'),
        c2 ? h('div', {}, h('b', {}, c2.vale ? 'Vale a pena' : 'Não precisa'), c2.vale ? `set secundário: ${c2.arma}` : 'set secundário') : null,
        x && x.combo.length ? h('div', {}, h('b', {}, x.combo[0].nome), 'item único que mais ajuda') : null),
      fraca ? h('p', {}, etiqueta('aviso', 'Para você saber'), ` Esta escolha funciona, mas rende ${Math.round(100 * c.dps / topo.dps)}% do dano da melhor opção desta ascensão (${topo.gema}, ${OPC.armas[topo.arma].nome.toLowerCase()}).`) : null);
  }

  // Nomes dos pontos, com os notáveis primeiro e os repetidos agrupados.
  function listaNos(ids, guia) {
    const cls = A.classes.find(c => c.nome === guia.classe), q = new Map();
    for (const id of ids) if (A.nos[id]) { const n = Rota.noDaClasse(A, id, cls), k = n.f & 8 ? 'Atributo' : n.n; const g = q.get(k) || { n: 0, forte: !!(n.f & 3) }; g.n++; q.set(k, g); }
    return h('ul', {}, [...q].sort((a, b) => b[1].forte - a[1].forte).map(([nome, g]) => h('li', {}, g.forte ? h('b', {}, nome) : nome, g.n > 1 ? ' ×' + g.n : '')));
  }

  // Terceiro conjunto de armas: só existe com o Manifold Master, da Master at Arms.
  function painelSet3(guia) {
    const c = guia.conjunto3, n = v => Math.round(v).toLocaleString('pt-BR');
    if (!c) return null;
    const regra = 'O Manifold Master dá um terceiro conjunto de armas e uma maestria grátis em cada conjunto.';
    if (!c.vale) return h('section', { class: 'painel' }, h('h2', {}, 'Terceiro conjunto de armas'), h('p', {}, `${regra} ${c.testadas.length ? `O app testou ${c.testadas.length} opções que ficam batendo sozinhas (totem, efígie, orbe) e nenhuma somou 10% ao dano da ${guia.gema}. Deixe o terceiro conjunto livre para o que você preferir.` : 'Nenhuma opção que fica batendo sozinha serve nesta build.'}`));
    return h('section', { class: 'painel' }, h('h2', {}, `Terceiro conjunto: ${c.arma} com ${c.gema}`), h('p', {}, `${regra} Coloque ${c.gema}, volte para ${guia.gema} e coloque de novo a cada ${c.dura} segundos: soma ${n(c.dps)} de dano por segundo, ${c.ganho}% a mais contra chefes, já descontado o tempo de colocar.`),
      blocoGema({ gema: c.gema, papel: 'Bate sozinha', suportes: c.suportes, como: c.como }, 90), h('ul', {}, c.itens.map(i => h('li', {}, h('b', {}, i.slot + ': '), i.o_que))));
  }
  // Set secundário: se compensa, com o quê e que pontos mudam.
  function abaSet2(guia) { return [...set2(guia), painelSet3(guia)]; }
  function set2(guia) {
    const c = guia.conjunto2, n = v => Math.round(v).toLocaleString('pt-BR');
    const tabela = c.testadas.length ? h('section', { class: 'painel' }, h('h2', {}, 'O que foi testado'), h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['Arma', 'Habilidade de área', 'Dano/s'].map(t => h('th', {}, t)))),
      h('tbody', {}, c.testadas.map(t => h('tr', {}, h('td', {}, t.arma), h('td', {}, t.gema), h('td', {}, n(t.dps) + (t.atributosOk ? '' : ' (faltam atributos)'))))))) : null;
    if (!c.vale) return [h('section', { class: 'painel destaque' }, h('h1', {}, 'Use uma arma só'),
      h('p', {}, `O app testou um segundo conjunto de armas para limpar mapas nesta mesma árvore. ${c.referencia ? `Com a arma principal você já faz ${n(c.referencia)} de dano em área, e nenhuma outra arma rendeu 10% a mais.` : 'Nenhuma outra arma compensou.'}`)), tabela];
    return [h('section', { class: 'painel destaque' }, h('h1', {}, `${c.arma} com ${c.gema}`),
      h('p', {}, `Use nos grupos de monstros: ${n(c.dps)} de dano por segundo${c.referencia ? `, contra ${n(c.referencia)} da melhor opção de área com a arma principal` : '; a arma principal não tem uma boa opção de área'}. Contra chefes, continue com ${guia.gema}.`),
      h('ol', { class: 'combo' }, h('li', {}, `Equipe ${c.arma.toLowerCase()} no conjunto de armas II.`), h('li', {}, `Na janela de habilidades, ligue ${c.gema} ao conjunto II e ${guia.gema} ao conjunto I. O jogo troca de arma sozinho quando você usa cada uma.`), c.pontos ? h('li', {}, 'Distribua os pontos de conjunto como mostrado abaixo.') : null)),
    h('section', { class: 'painel' }, h('h2', {}, 'Habilidade e itens do set II'), blocoGema({ gema: c.gema, papel: 'Limpar mapas', suportes: c.suportes, como: c.como }, 90), h('ul', {}, c.itens.map(i => h('li', {}, h('b', {}, i.slot + ': '), i.o_que)))),
    c.pontos ? h('section', { class: 'painel' }, h('h2', {}, `Pontos de conjunto: ${c.pontos}`), h('p', {}, 'Os pontos que vêm das missões podem ser diferentes em cada conjunto. O resto da árvore é igual para os dois.'),
      c.escolhaCaminho ? h('p', {}, `Em Path Seeker, escolha a opção "${c.escolhaCaminho}": parte dos pontos do set II começa no início dessa classe.`) : null,
      h('div', { class: 'grade meio' }, h('div', {}, h('h3', {}, `Só no set I · ${guia.gema}`), listaNos(c.soI, guia)), h('div', {}, h('h3', {}, `Só no set II · ${c.gema}`), listaNos(c.soII, guia))),
      h('button', { onclick: () => irPara('arvore') }, 'Ver desenhado na árvore')) : null, tabela];
  }

  // ---------- preços e investimento ----------
  let precos = null, pedindoPrecos = false;
  function buscarPrecos() {
    if (precos || pedindoPrecos || location.protocol === 'file:') return;
    pedindoPrecos = true;
    fetch('/api/precos' + (meu ? '?id=' + meu.id : '')).then(r => r.ok ? r.json() : null).then(j => { if (j && j.itens && typeof j.itens === 'object') { precos = j; desenhar(); } }).catch(() => { /* sem preços */ });
  }
  const precoDe = i => { if (!precos) return null; const v = precos.itens[i.nome + '|' + i.base] ?? precos.itens[i.nome]; return typeof v === 'number' ? v : null; };
  const div = v => v < 0.01 ? 'menos de 0,01 Div' : fmt(v) + ' Div';
  // ---------- procurar no mercado oficial ----------
  // O app não lê o mercado: monta o link com a busca preenchida (o mesmo formato do Path of Building) e quem abre é a pessoa.
  const CATEGORIA = { Helmet: 'armour.helmet', 'Body Armour': 'armour.chest', Gloves: 'armour.gloves', Boots: 'armour.boots', Amulet: 'accessory.amulet', 'Ring 1': 'accessory.ring', 'Ring 2': 'accessory.ring', Belt: 'accessory.belt', Joia: 'jewel' };
  const CATEGORIA_TIPO = { Shield: 'armour.shield', Focus: 'armour.focus', Buckler: 'armour.buckler', Quiver: 'armour.quiver', Bow: 'weapon.bow', Crossbow: 'weapon.crossbow', Talisman: 'weapon.talisman', Staff: 'weapon.staff', 'Two Hand Sword': 'weapon.twosword', 'Two Hand Mace': 'weapon.twomace', 'One Hand Sword': 'weapon.onesword', Spear: 'weapon.spear', 'One Hand Mace': 'weapon.onemace', Sceptre: 'weapon.sceptre', Wand: 'weapon.wand', Dagger: 'weapon.dagger' };
  // O ganho mostrado vale para os valores sugeridos: a busca normal aceita só 10% a menos; a ampla, 30%.
  function atributosDaBusca(i, slot, minimo) {
    const local = /^Weapon|Helmet|Body Armour|Gloves|Boots/.test(slot) && i.tipo !== 'Quiver', out = [];
    for (const linha of lista(i.linhas)) {
      const nums = linha.match(/\d+(\.\d+)?/g), m = window.MERCADO && MERCADO[linha.replace(/\d+(\.\d+)?/g, '#').replace(/[+-](?=#)/g, '').toLowerCase().trim()];
      if (!m || !nums) continue;
      const v = nums.length > 1 ? (Number(nums[0]) + Number(nums[1])) / 2 : Number(nums[0]);
      out.push({ linha, id: 'explicit.' + (local && m.l || m.g || m.l), min: v < 10 ? Math.max(1, Math.round(v) - (minimo < 0.9 ? 1 : 0)) : Math.floor(v * minimo) });
    }
    return out;
  }
  // A busca normal traz só anúncios na moeda escolhida. A outra ("Veio vazio?") aceita qualquer moeda até o mesmo valor, convertido em Exalted.
  function tetoPreco(n, moeda, qualquer) {
    if (!qualquer) return { max: n, option: moeda };
    const c = precos && precos.cambio;
    if (!c) return { max: n, option: moeda };
    return { max: Math.max(1, Math.round(moeda === 'divine' ? n * c.exalted : moeda === 'chaos' ? n * c.exalted / c.chaos : n)) };
  }
  // Exigir todas as linhas com o valor exato é pedir um clone, e a busca vem vazia. O que a build usa é obrigatório; as resistências elementais valem somadas;
  // das outras linhas, parte pode faltar; atributos (+N de Destreza...) só entram quando a build desliga sem eles. Quem confirma se a peça achada é melhor é o "Achou uma peça?".
  function pedidoDaBusca(i, pede, ampla) {
    const ele = l => /Resistance/.test(l) && /^\+\d+%/.test(l) && !/maximum/i.test(l) ? (/all Elemental/.test(l) ? 3 : (l.match(/Fire|Cold|Lightning/g) || []).length) * Number(l.match(/\d+/)[0]) : 0;
    const k = ampla ? 0.65 : 0.8, l = lista(pede.linhas), baixa = (x, q) => Number.isInteger(x.min) && x.min < 10 && !/[Ll]eech/.test(x.linha) ? x.min : x.min < 10 ? Math.floor(x.min * q * 10) / 10 : Math.floor(x.min * q);
    const txt = (x, q) => x.linha.replace(/\d+(\.\d+)?/g, n => fmt(baixa({ min: Number(n), linha: x.linha }, q)));
    const fica = l.filter(x => x.fica).map(x => { const q = /Movement Speed/.test(x.linha) ? 1 : k; return { id: x.id, min: baixa(x, q), txt: txt(x, q) }; });
    for (const x of l) if (!x.fica && x.precisa) fica.push({ id: x.id, min: x.precisa, txt: `${x.linha.replace(/\d+/, x.precisa)} (sem isso a build desliga)` });
    const daBase = /^(Topaz|Sapphire|Ruby|Prismatic) Ring$/.test(i.base || '') ? ele(lista(i.linhas)[0] || '') : 0; // a soma do mercado conta também a linha da base
    const doPedido = l.filter(x => !x.fica).reduce((s, x) => s + ele(x.linha), 0), res = doPedido ? Math.floor((doPedido + daBase) * k) : 0;
    if (res) fica.push({ id: 'pseudo.pseudo_total_elemental_resistance', min: res, txt: `${res}% de resistência somando fogo, frio e raio` });
    const outras = l.filter(x => !x.fica && !ele(x.linha) && !/^\+\d+ to (Strength|Dexterity|Intelligence|all Attributes)$/.test(x.linha)).map(x => ({ id: x.id, min: baixa(x, k), txt: txt(x, k) }));
    const total = lista(pede.total).map(x => ({ id: x.id, min: Math.floor(x.min * (ampla ? 0.8 : 0.9)) })), n = outras.length;
    return { fica, outras, total, quantas: Math.max(1, n - (n > 3 ? 2 : 1) - (ampla ? 1 : 0)) };
  }
  function textoPedido(i, pede) {
    const x = pedidoDaBusca(i, pede, false), n = x.outras.length, certas = [...x.total.map(t => `${fmt(t.min)} ${TOTAL_PT[t.id]}`), ...x.fica.map(f => f.txt), ...(n && n === x.quantas ? x.outras.map(o => o.txt) : [])];
    return [h('small', {}, 'A busca aceita um pouco menos que isso, para achar anúncios:'), h('ul', { class: 'linhas' }, pede.base ? h('li', {}, `Base ${pede.base}`) : null, certas.map(c => h('li', {}, c)), pede.reqMax ? h('li', {}, `arma que peça no máximo ${pede.reqMax.Str} de Força e ${pede.reqMax.Dex} de Destreza no anúncio (a sua árvore triplica)`) : null, n > x.quantas ? h('li', {}, `pelo menos ${x.quantas} destas: ${x.outras.map(o => o.txt).join(' · ')}`) : null),
      h('p', {}, h('small', {}, 'Gostou de um anúncio? Copie o item e cole em "Achou uma peça?", no começo desta aba, para ver o ganho exato antes de comprar.'))];
  }
  // Único: o nome não basta. A versão que serve à build (quando o item tem mais de uma) é sempre pedida; os valores que mais pesam nela, só na busca normal.
  const doUnico = (i, ampla) => lista(i.busca).filter(b => b.id && (b.versao || !ampla && (typeof b.min === 'number' || typeof b.max === 'number')));
  function filtrosDoUnico(i, ampla) {
    return doUnico(i, ampla).map(b => ({ id: b.id, ...(!ampla && (typeof b.min === 'number' || typeof b.max === 'number') ? { value: typeof b.min === 'number' ? { min: b.min } : { max: b.max } } : {}) }));
  }
  function textoUnico(i) {
    const l = doUnico(i, false), sem = lista(i.busca).filter(b => !b.id);
    if (!l.length && !sem.length) return null;
    const diz = b => b.linha + (b.vezes > 1 ? ` (${b.vezes} vezes no mesmo item; o mercado não filtra a repetição, confira no anúncio)` : '') + (typeof b.min === 'number' ? ' ou mais' : typeof b.max === 'number' ? ' ou menos' : '');
    return h('div', {}, h('small', {}, l.some(b => b.versao) ? 'Este item muda de um para outro. A busca pede o que ajuda esta build:' : 'Os valores deste item variam. A busca pede o que mais ajuda esta build:'), h('ul', { class: 'linhas' }, l.map(b => h('li', {}, diz(b)))),
      sem.length ? h('small', {}, `Confira no anúncio, porque o mercado não filtra: ${sem.map(diz).join('; ')}.`) : null);
  }
  function buscaMercado(i, slot, raro, maximo, moeda, ampla, arma) {
    const filtros = { trade_filters: { filters: { price: tetoPreco(maximo, moeda, ampla) } }, req_filters: { filters: { lvl: { max: i.nivelBusca || (meu && meu.classe === estado.classe ? meu.nivel : perfil().nivel) } } } };
    const q = { status: { option: 'securable' }, stats: [{ type: 'and', filters: [] }], filters: filtros };
    const pede = i.procura; // "quero trocar esta peça": o mínimo que supera a de hoje, já medido na build
    if (pede && !raro) { filtros.misc_filters = { filters: { identified: { option: 'true' } } }; return { ...q, name: i.nome, type: i.base, stats: [{ type: 'and', filters: ampla ? [] : lista(pede.linhas).map(l => ({ id: l.id, value: { min: l.min } })) }] }; }
    if (pede) {
      const x = pedidoDaBusca(i, pede, ampla), f = l => ({ id: l.id, value: { min: l.min } });
      const tipo = i.tipo === 'Staff' && i.sub === 'Warstaff' ? 'weapon.warstaff' : CATEGORIA[slot] || CATEGORIA_TIPO[i.tipo];
      filtros.type_filters = { filters: { rarity: { option: 'rare' }, ...(tipo ? { category: { option: tipo } } : {}) } };
      if (pede.reqMax) Object.assign(filtros.req_filters.filters, { str: { max: pede.reqMax.Str }, dex: { max: pede.reqMax.Dex } });
      if (x.total.length) filtros.equipment_filters = { filters: Object.fromEntries(x.total.map(t => [t.id, { min: t.min }])) };
      if (pede.base) q.type = pede.base;
      q.stats = [{ type: 'and', filters: x.fica.map(f) }];
      if (x.outras.length) q.stats.push({ type: 'count', value: { min: x.quantas }, filters: x.outras.map(f) });
      return q;
    }
    if (!raro) { filtros.misc_filters = { filters: { identified: { option: 'true' } } }; return { ...q, name: i.nome, type: i.base, stats: [{ type: 'and', filters: filtrosDoUnico(i, ampla) }] }; }
    const cat = i.tipo === 'Staff' && i.sub === 'Warstaff' ? 'weapon.warstaff' : CATEGORIA[slot] || CATEGORIA_TIPO[i.tipo], todos = atributosDaBusca(i, slot, ampla ? 0.7 : 0.9);
    filtros.type_filters = { filters: { rarity: { option: 'rare' }, ...(cat ? { category: { option: cat } } : {}) } };
    if (arma) { // arma de ataque: o que vale é o dano por segundo dela e os níveis em habilidades, não cada linha
      const a = ampla ? arma.ampla : arma.normal, cod = window.MERCADO && MERCADO[String(arma.linha).replace(/\d+/g, '#').replace(/[+]/g, '').toLowerCase().trim()];
      filtros.equipment_filters = { filters: { [arma.fisica ? 'pdps' : 'dps']: { min: a.dps }, ...(arma.critico ? { crit: { min: arma.critico } } : {}) } };
      if (arma.base) q.type = arma.base; // a base faz parte da build (ex.: a que eletrifica o Impale)
      if (a.niveis > 0 && cod) q.stats = [{ type: 'and', filters: [{ id: 'explicit.' + cod.g, value: { min: a.niveis } }] }];
      return q;
    }
    // Normal: todos os atributos. Ampla: velocidade de movimento e a defesa certa são obrigatórias; dos outros, um pode faltar.
    const ehDefesa = a => /increased (Armour|Evasion|Energy Shield)/.test(a.linha), temDefesa = todos.some(ehDefesa);
    const at = todos.filter(a => !(temDefesa && /^\+\d+ to (Armour|Evasion Rating|maximum Energy Shield)$/.test(a.linha)));
    const fixos = at.filter(a => !ampla || ehDefesa(a) || /Movement Speed/.test(a.linha)), resto = at.filter(a => !fixos.includes(a)), f = a => ({ id: a.id, value: { min: a.min } });
    q.stats = [{ type: 'and', filters: fixos.map(f) }];
    if (resto.length) q.stats.push({ type: 'count', value: { min: Math.max(1, resto.length - 1) }, filters: resto.map(f) });
    return q;
  }
  async function linkMercado(q, ligaMercado) {
    const fluxo = new Blob([JSON.stringify(q)]).stream().pipeThrough(new CompressionStream('gzip')), b = new Uint8Array(await new Response(fluxo).arrayBuffer());
    const liga = encodeURIComponent(ligaMercado || (precos && precos.mercado) || 'Conquerors of Wraeclast').replace(/%20/g, '+');
    return `https://www.pathofexile.com/trade2/search/poe2/${liga}/${btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_')}`;
  }
  async function abrirNoNavegador(e, aviso) {
    const alvo = e.currentTarget.href; if (location.protocol === 'file:' || !alvo) return;
    e.preventDefault(); aviso.textContent = 'Abrindo no seu navegador…';
    try { const r = await fetch('/api/abrir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ link: alvo }) }); aviso.textContent = r.ok ? 'Aberto no seu navegador.' : 'Não consegui abrir o navegador.'; }
    catch { aviso.textContent = 'Não consegui abrir o navegador. Confira se o app está ligado.'; }
  }
  // Linha de busca dentro da própria sugestão: valor, moeda e Buscar. O resto da busca já vai preenchido.
  const MOEDAS = { divine: 'Divine', exalted: 'Exalted', chaos: 'Chaos' };
  function buscarItem(slot, item, raro, preco, arma, guardar = slot) {
    const g = estado.invest[guardar], barato = !g && preco > 0 && preco < 1 && precos && precos.cambio; // menos de 1 Divine é anunciado em Chaos
    const valor = h('input', { type: 'number', min: 1, step: 1, inputmode: 'numeric', value: g ? g.v : item.valorInicial ? item.valorInicial : barato ? Math.max(1, Math.ceil(preco * precos.cambio.chaos * 1.2)) : Math.max(arma && !preco && arma.hoje && item.raridade && item.nome !== 'Grilo Arma' ? 50 : raro ? 10 : 1, Math.ceil((preco || 0) * 1.2)), 'aria-label': 'Valor máximo' });
    const moeda = h('select', { 'aria-label': 'Moeda' }, Object.entries(MOEDAS).map(([id, n]) => h('option', { value: id, selected: (g ? g.m : barato ? 'chaos' : 'divine') === id }, n)));
    const ir = h('a', { class: 'botao', target: '_blank', rel: 'noopener noreferrer' }, 'Buscar ↗'), aviso = h('small', {});
    const mais = h('a', { target: '_blank', rel: 'noopener noreferrer' }, !raro && (item.procura || doUnico(item, false).some(b => typeof b.min === 'number' || typeof b.max === 'number')) ? 'Veio vazio? Buscar com qualquer valor e em qualquer moeda ↗' : !raro || arma && arma.ampla.dps === arma.normal.dps && arma.ampla.niveis === arma.normal.niveis ? 'Veio vazio? Buscar em qualquer moeda ↗' : arma ? `Veio vazio? Buscar com ${arma.ampla.dps} de dano ${arma.ampla.niveis ? `e +${arma.ampla.niveis} de nível` : 'e sem exigir nível'}, em qualquer moeda ↗` : 'Veio vazio? Buscar com menos exigência e em qualquer moeda ↗');
    const abrir = e => abrirNoNavegador(e, aviso);
    ir.addEventListener('click', abrir); if (mais) mais.addEventListener('click', abrir);
    let vez = 0;
    const montar = async () => {
      const n = Math.round(Number(valor.value)), eu = ++vez;
      if (!Number.isFinite(n) || n < 1 || n > 1e6) { for (const a of [ir, mais]) if (a) a.removeAttribute('href'); aviso.textContent = 'Digite um valor a partir de 1.'; return; }
      aviso.textContent = !raro && moeda.value === 'divine' && preco > n ? `Ele custa cerca de ${div(preco)}: com este valor, a busca pode vir vazia.` : '';
      const link = await linkMercado(buscaMercado(item, slot, raro, n, moeda.value, false, arma));
      const amplo = mais && await linkMercado(buscaMercado(item, slot, raro, n, moeda.value, true, arma));
      if (eu === vez) { ir.setAttribute('href', link); if (mais) mais.setAttribute('href', amplo); }
    };
    const mudou = () => { const n = Math.round(Number(valor.value)); if (n >= 1 && n <= 1e6) { estado.invest[guardar] = { v: n, m: moeda.value }; salvar(); } montar(); if (qual) qual.mostrar(); };
    const qual = estado.modo === 'melhorar' && meu && location.protocol !== 'file:' ? qualComprar(slot, item, raro, guardar, () => ({ valor: Math.round(Number(valor.value)), moeda: moeda.value }), () => { const n = Math.round(Number(valor.value)); return { consulta: buscaMercado(item, slot, raro, n, moeda.value, false, arma), ampla: buscaMercado(item, slot, raro, n, moeda.value, true, arma) }; }) : null;
    valor.addEventListener('input', mudou); moeda.addEventListener('change', mudou); montar();
    const pedeUnico = !raro && !item.procura ? textoUnico(item) : null;
    const linha = h('div', { class: 'buscar' }, h('span', {}, 'Até'), valor, moeda, ir, mais ? h('small', {}, mais) : null, aviso, qual ? qual.el : null);
    return pedeUnico ? h('div', {}, pedeUnico, linha) : linha;
  }
  // Qual anúncio comprar: a pessoa cola a página de resultados e o app mede todos na build dela. O resultado fica guardado enquanto a sugestão for a mesma.
  const caixasQual = new Map();
  // Blood Magic e parecidos: as habilidades gastam vida, então mana não serve.
  // Tudo o que a build tem hoje, lido pela camada de mecânicas: itens, árvore, ascensão e habilidades.
  // Paga com vida, vida em 1 e parecidos vêm de item e árvore: uma gema que gasta vida só muda a dela. Das gemas, só conta se há lacaios.
  const mecanicasMinhas = () => {
    const m = Mecanicas.mapa([...lista(meu.itens), ...nosMeus()]), g = Mecanicas.mapa(lista(meu.habilidades).flatMap(x => [x.gema, ...lista(x.suportes)]).filter(n => G[n]).map(n => ({ nome: n, linhas: [G[n].descricao || ''] })));
    if (g.has('lacaio') && !m.has('lacaio')) m.set('lacaio', g.get('lacaio'));
    return m;
  };
  let listaBases = null;
  const carregarBases = () => listaBases ??= window.BASES ? Promise.resolve() : new Promise((ok, falha) => { const s = h('script', { src: 'dados/bases.js' }); s.onload = ok; s.onerror = () => { s.remove(); listaBases = null; falha(new Error('bases')); }; document.head.append(s); });
  function qualComprar(slot, item, raro, guardar, limite, consulta) {
    const chave = JSON.stringify([meu.id, slot, guardar, item.nome, item.base, item.procura || item.linhas]), velho = caixasQual.get(chave);
    if (velho) { velho.limite = limite; velho.consulta = consulta; velho.mostrar(); return velho; }
    const campo = h('textarea', { rows: 2, spellcheck: 'false', 'aria-label': 'Página de resultados do mercado', placeholder: 'Clique aqui e aperte Ctrl+V' }), saida = h('div', { 'aria-live': 'polite' }), eu = { limite, consulta, medidos: null, total: 0 }, id = meu.id;
    const diz = (...x) => saida.replaceChildren(h('p', {}, ...x)), naoDeu = t => diz(etiqueta('erro', 'Não deu certo'), ' ', t);
    const preco = x => x.preco ? `${fmt(x.preco.valor)} ${x.preco.moeda ? MOEDAS[x.preco.moeda] || x.preco.nome : MOEDAS[eu.limite().moeda]}` : 'preço não lido';
    // Abre no mercado só os anúncios deste vendedor com esta base.
    const abrirAnuncio = x => {
      if (!x.vendedor) return null;
      const aviso = h('small', {}), a = h('a', { class: 'botao', target: '_blank', rel: 'noopener noreferrer' }, 'Abrir este anúncio ↗');
      a.addEventListener('click', e => abrirNoNavegador(e, aviso));
      linkMercado({ status: { option: 'securable' }, ...(raro ? {} : { name: x.nome }), type: x.base, stats: [{ type: 'and', filters: [] }], filters: { trade_filters: { filters: { account: { input: x.vendedor } } } } }).then(l => a.setAttribute('href', l));
      return h('p', {}, a, ' ', aviso);
    };
    // A mensagem que o próprio mercado monta para falar com o vendedor no jogo.
    const mensagem = x => {
      if (!x.mensagem) return null;
      const b = h('button', { type: 'button' }, 'Copiar mensagem para o vendedor'), ok = h('small', {});
      b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(x.mensagem); ok.textContent = ' Copiada. No jogo, aperte Enter e Ctrl+V.'; } catch { ok.textContent = ' Não consegui copiar.'; } });
      return h('p', {}, b, ok);
    };
    const ficha = (x, melhor) => h('div', { class: 'gema' }, melhor ? h('p', {}, etiqueta('ok', 'Compre esta')) : null, h('p', {}, imagemPeca({ nome: x.nome, base: x.base }), h('b', {}, x.nome), ` (${x.base})`),
      h('p', {}, 'Vendedor: ', h('b', {}, x.vendedor || 'não apareceu no texto'), x.online ? h('small', {}, ' · online agora') : null, h('br'), 'Preço: ', h('b', {}, preco(x)), h('br'), eu.daApi ? null : `É o ${x.posicao}º anúncio da página.`), abrirAnuncio(x), mensagem(x),
      h('p', {}, efeito(x.e.igualada || x.e), x.e.igualada ? h('small', {}, x.e.igualada.runas ? ' com as suas runas de hoje nela' : ' com a qualidade da sua peça de hoje') : null),
      h('ul', { class: 'linhas' }, x.linhas.map(l => { const m = Mecanicas.semUso(l, mecanicasMinhas()); return m ? h('li', { class: 'sai' }, l, h('small', {}, ` · não serve: ${m}${/^Bonded:/.test(l) ? '. Vem da runa no encaixe: dá para trocar a runa' : ''}`)) : h('li', {}, l); })),
      x.linhas.some(l => Mecanicas.semUso(l, mecanicasMinhas())) ? h('p', {}, h('small', {}, 'Ela ganhou mesmo com essa linha, porque o resto rende mais que as outras até o seu valor.')) : null, x.p.length ? h('ul', { class: 'linhas' }, x.p.map(t => h('li', { class: 'sai' }, t))) : null,
      x.ignora.length ? h('p', {}, h('small', {}, `A conta não mede: ${x.ignora.join(' · ')}`)) : null);
    eu.mostrar = () => {
      if (!eu.medidos) return;
      const lim = eu.limite(); if (!(lim.valor >= 1)) return;
      const r = Anuncios.escolher(eu.medidos, lim, precos && precos.cambio), n = (l, um, varios) => l.length ? `${l.length} ${l.length === 1 ? um : varios}` : null;
      const fora = [n(r.piores, 'não melhora a sua', 'não melhoram a sua'), n(r.graves, 'faz faltar algo na build', 'fazem faltar algo na build'), n(r.caros, 'passa do seu limite', 'passam do seu limite'), n(r.semPreco, 'sem preço que dê para comparar', 'sem preço que dê para comparar')].filter(Boolean);
      saida.replaceChildren(...[h('p', {}, h('small', {}, eu.daApi ? `Medi ${eu.medidos.length} de ${eu.total} anúncios${eu.total > eu.medidos.length ? (eu.porAtributo ? ` (os mais baratos e os com mais "${eu.porAtributo}", o atributo que mais rende para a sua build, até o seu valor)` : ' (os mais baratos e os mais caros até o seu valor)') : ''}${eu.ampla ? ', na busca com menos exigência (a normal veio vazia)' : ''}. Seu limite: ${fmt(lim.valor)} ${MOEDAS[lim.moeda]}.` : `Medi ${eu.medidos.length} de ${eu.total} anúncios da página. Seu limite: ${fmt(lim.valor)} ${MOEDAS[lim.moeda]}.`)),
        r.melhor ? [ficha(r.melhor, true), r.melhor !== r.topo ? h('p', {}, h('small', {}, `Existe uma um pouco mais forte, por ${preco(r.topo)}, mas esta entrega quase o mesmo por menos.`)) : null]
          : h('p', {}, etiqueta('aviso', 'Não compre nenhuma destas'), ' Dentro do seu limite, nenhuma melhora a sua build. Aumente o valor, ou role a página do mercado para carregar mais anúncios e cole de novo.'),
        r.outras.length ? h('details', {}, h('summary', {}, r.outras.length === 1 ? 'Outra opção dentro do seu limite' : `Outras ${Math.min(8, r.outras.length)} opções dentro do seu limite`), r.outras.slice(0, 8).map(x => ficha(x))) : null,
        fora.length ? h('p', {}, h('small', {}, `Deixei de fora: ${juntar(fora)}.`)) : null, h('p', {}, h('small', {}, 'Medido na build como está hoje. Confira os atributos no anúncio antes de comprar.'))].flat(Infinity).filter(Boolean));
    };
    const juntarMedidas = (an, itens) => an.map((a, i) => {
      const r = lista(itens)[i]; if (!r || r.erro || !lista(r.espacos).length) return null;
      const e = lista(r.espacos).map(k => ({ k, v: pesoPeca(k.igualada || k) })).sort((x, y) => y.v - x.v)[0], p = problemasDaPeca(r, e.k);
      return { ...a, e: e.k, v: e.v, p, graves: p.graves, ignora: lista(r.ignora) };
    }).filter(Boolean);
    let vez = 0;
    // O app busca sozinho na API do mercado, sem login, e mede os anúncios mais baratos.
    const procurar = async () => {
      const lim = eu.limite(); if (!(lim.valor >= 1)) return naoDeu('Digite um valor a partir de 1.');
      const v = ++vez; eu.medidos = null; botao.disabled = true;
      diz('Buscando no mercado e medindo na sua build… leva uns 10 a 30 segundos.');
      try {
        const c = eu.consulta(), resp = await fetch('/api/mercado', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, slot, liga: (precos && precos.mercado) || 'Conquerors of Wraeclast', consulta: c.consulta, ampla: c.ampla, nome: raro ? null : item.nome, raro, base: raro && item.procura ? item.procura.base || item.procura.exemplo || null : null }) }), j = await resp.json();
        if (v !== vez || !meu || meu.id !== id) return;
        if (!resp.ok) return naoDeu(j.erro || 'Tente de novo.');
        if (!lista(j.anuncios).length) return diz(etiqueta('aviso', 'Nada à venda'), ' Nenhum anúncio até este valor, nem na busca com menos exigência. Aumente o valor e tente de novo.');
        eu.total = j.total; eu.daApi = true; eu.ampla = j.ampla; eu.porAtributo = j.porAtributo;
        eu.medidos = juntarMedidas(j.anuncios, j.itens);
        if (!eu.medidos.length) return naoDeu('Nenhum dos anúncios coube neste espaço da build.');
        eu.mostrar();
      } catch { if (v === vez) naoDeu('Não consegui falar com o programa de cálculo.'); }
      finally { if (v === vez) botao.disabled = false; }
    };
    const botao = h('button', { type: 'button', class: 'principal' }, 'Achar a melhor para mim');
    // Na primeira vez, o app explica o que a busca faz e o risco, e só busca se a pessoa aceitar. A resposta fica guardada neste navegador.
    const aceitou = () => { try { return localStorage.getItem('griloMercadoOk') === '1'; } catch { return false; } };
    botao.addEventListener('click', () => {
      if (aceitou()) return procurar();
      saida.replaceChildren(h('div', { class: 'aviso-mercado' },
        h('p', {}, h('b', {}, 'Antes de buscar: '), 'este botão consulta o mercado oficial (pathofexile.com) direto do seu computador, sem login, como o site faz quando você busca. A Grinding Gear Games diz que programas de fora não devem usar essa parte do site. O app respeita o limite de buscas do site (umas 5 a cada 5 minutos) e para se o site pedir verificação, mas o risco de a sua internet ficar bloqueada no mercado por um tempo é seu.'),
        h('p', {}, 'O app não compra nada, não entra na sua conta e não manda dados seus para ninguém. Se preferir não arriscar, use "Ou cole a página do mercado", logo abaixo: faz a mesma conta.'),
        h('button', { type: 'button', class: 'principal', onclick: () => { try { localStorage.setItem('griloMercadoOk', '1'); } catch { /* sem armazenamento */ } procurar(); } }, 'Entendi, pode buscar'), ' ',
        h('button', { type: 'button', onclick: () => saida.replaceChildren() }, 'Agora não')));
    });
    const analisar = async texto => {
      const v = ++vez; eu.medidos = null;
      if (/^\s*https?:\/\/\S+\s*$/.test(texto)) return naoDeu('O link leva só à busca, sem os anúncios dentro. Abra ele, aperte Ctrl+A e Ctrl+C na página e cole aqui.');
      diz('Lendo os anúncios…');
      try {
        await Promise.all([carregarValor(), carregarBases()]);
        const l = Anuncios.ler(texto, window.BASES, window.MERCADO_TUDO, Valor.achar, !raro), an = l.anuncios.filter(a => raro || a.nome === item.nome).slice(0, 100);
        if (v !== vez) return;
        if (!an.length) return naoDeu(l.anuncios.length ? `Não achei ${item.nome} nesta página. Confira se é a busca desta sugestão.` : 'Não achei anúncios neste texto. Espere os itens aparecerem na página do mercado, em inglês, clique num espaço vazio, aperte Ctrl+A, depois Ctrl+C, e cole aqui.');
        diz(`Medindo ${an.length} ${an.length === 1 ? 'anúncio' : 'anúncios'} na sua build… leva uns ${5 + 5 * Math.ceil(an.length / 60)} segundos.`);
        const resp = await fetch('/api/anuncios', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, slot, itens: an.map(a => ({ topo: a.topo, linhas: a.linhas, corrompido: a.corrompido })) }) }), j = await resp.json();
        if (v !== vez || !meu || meu.id !== id) return;
        if (!resp.ok) return naoDeu(j.erro || 'Tente de novo.');
        eu.total = l.total; eu.daApi = false;
        eu.medidos = juntarMedidas(an, j.itens);
        if (!eu.medidos.length) return naoDeu('Nenhum destes itens cabe neste espaço da build. Confira se é a busca desta sugestão.');
        eu.mostrar();
      } catch { if (v === vez) naoDeu('Não consegui falar com o programa de cálculo.'); }
    };
    campo.addEventListener('paste', e => { const t = e.clipboardData && e.clipboardData.getData('text/plain'); if (!t) return; e.preventDefault(); campo.value = ''; analisar(t); });
    eu.el = h('div', { class: 'qual' }, h('b', {}, 'Qual comprar?'), h('small', {}, 'O app busca os anúncios até o seu valor, mede cada um na sua build e diz a peça, o vendedor e o preço. Leva uns 10 a 30 segundos.'), botao,
      h('details', {}, h('summary', {}, 'Ou cole a página do mercado'), h('small', {}, 'Na página que o Buscar abriu, aperte Ctrl+A e Ctrl+C e cole aqui.'), campo), saida);
    caixasQual.set(chave, eu);
    return eu;
  }

  // Build do zero: o único que mais ajuda em cada espaço, até 10 Div, e as opções mais caras.
  function planoInvestimento(guia) {
    const x = guia.itensUnicos; if (!x || !precos) return null;
    const nota = i => (i.dano || 0) + 0.8 * (i.defesa || 0);
    const todos = [...x.combo, ...x.porEspaco].map(i => ({ ...i, preco: precoDe(i) })).filter(i => i.preco !== null && nota(i) > 2).sort((a, b) => nota(b) - nota(a));
    const pega = [], espacos = new Set(), nomes = new Set(), depois = [];
    for (const i of todos) { if (nomes.has(i.nome)) continue; nomes.add(i.nome); if (i.preco > 10) depois.push(i); else if (!espacos.has(i.espaco)) { espacos.add(i.espaco); pega.push(i); } }
    return { pega, depois: depois.slice(0, 4) };
  }
  function blocoInvestimento(guia, p) {
    buscarPrecos();
    const pl = planoInvestimento(guia);
    if (!guia.itensUnicos) return null;
    const slotDe = e => e === 'Anel' ? 'Ring 1' : Object.keys(ESPACO_PT).find(k => ESPACO_PT[k] === e) || e;
    const linha = i => h('li', {}, h('b', {}, i.nome), ` (${i.espaco.toLowerCase()}) · ${div(i.preco)} `, efeito(i), i.nivel > p.nivel ? ` · só a partir do nível ${i.nivel}` : '', buscarItem(slotDe(i.espaco), i, false, i.preco));
    return h('section', { class: 'painel destaque' }, h('h2', {}, 'O que comprar para esta build'),
      !pl ? h('p', {}, location.protocol === 'file:' ? 'Os preços só aparecem abrindo pelo "Abrir PQP".' : 'Buscando os preços no poe.ninja…') : [
        pl.pega.length ? h('ol', {}, pl.pega.map(linha)) : h('p', {}, 'Nenhum item único de até 10 Div ajuda esta build. Use peças raras: veja abaixo que atributos procurar.'),
        pl.depois.length ? [h('h3', {}, 'Opções mais caras'), h('ul', {}, pl.depois.map(linha))] : null,
        h('p', {}, h('small', {}, `Preços do poe.ninja, liga ${precos.liga}. Mudam a toda hora: confira antes de comprar. O ganho de cada peça foi medido sozinho.`))]);
  }

  // Itens: no que focar, únicos que combinam, notável do amuleto e joias.
  function blocosItens(guia) {
    const x = guia.itensUnicos, pr = guia.prioridades || [], n = v => Math.round(v).toLocaleString('pt-BR');
    // Joia das Affinities: o que cada linha solta com as peças desta build, da que mais ajuda para a que menos ajuda.
    const affinitiesDe = i => h('div', {}, h('p', {}, 'Cada linha solta bônus conforme quantas peças suas têm aquele tipo de atributo. É raro achar um exemplar com as três: a primeira é a que mais importa.'),
      h('ul', { class: 'linhas' }, i.affinities.map(a => h('li', {}, h('b', {}, `Grants ${a.nome}`), ` · ${a.pecas === 1 ? '1 peça' : a.pecas + ' peças'} · `, efeito(a), h('br'), h('small', {}, lista(a.linhas).filter(l => l.conta).map(l => l.texto).join(' · ')),
        lista(a.linhas).some(l => !l.conta) ? h('small', {}, h('br'), 'Também dá, mas fica fora da conta: ', lista(a.linhas).filter(l => !l.conta).map(l => l.texto).join(' · ')) : null))),
      h('p', {}, h('small', {}, 'Trocar uma peça por outra sem esse atributo tira bônus.')));
    const cartao = (i, k) => h('div', { class: 'gema' }, h('div', {}, h('b', {}, (k !== undefined ? (k + 1) + '. ' : '') + i.nome), i.base ? ` · ${i.base}` : '', i.espaco ? ` · ${i.espaco}` : '', i.nivel > 1 ? ` · nível ${i.nivel}` : '', precoDe(i) !== null ? ` · ${div(precoDe(i))}` : '', ' ', efeito(i)),
      lista(i.affinities).length ? affinitiesDe(i) : i.linhas.length ? h('ul', { class: 'linhas' }, i.linhas.map(l => h('li', {}, l))) : null, i.dpsTotal ? h('p', {}, `Com ele a build chega a ${n(i.dpsTotal)} de dano e ${n(i.ehpTotal)} de vida efetiva.`) : null);
    return [
      guia.arvoreSoma ? arvoreLida(guia.arvoreSoma, [], 'O que a árvore desta build acumula') : null,
      pr.length ? h('section', { class: 'painel' }, h('h2', {}, 'No que focar nos itens raros'), h('p', {}, 'Quanto uma linha boa de cada tipo aumenta esta build no nível 90, da que mais ajuda para a que menos ajuda.'),
        h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['Atributo', 'Onde procurar', 'Dano', 'Vida efetiva'].map(t => h('th', {}, t)))), h('tbody', {}, pr.slice(0, 10).map(i => h('tr', {}, h('td', {}, h('b', {}, i.nome), h('br'), h('small', {}, i.linha)), h('td', {}, i.onde), h('td', {}, i.dano ? sinal(i.dano) : '–'), h('td', {}, i.defesa ? sinal(i.defesa) : '–')))))) : null,
      x && x.combo.length ? h('section', { class: 'painel' }, h('h2', {}, 'Itens únicos que combinam'), h('p', {}, `O app testou ${x.testados} itens únicos nesta build, um por um, e depois juntos, porque um muda o valor do outro. Esta é a melhor ordem para conseguir. São opcionais e podem ser caros.`), x.combo.map(cartao),
        x.porEspaco.length ? h('details', {}, h('summary', {}, 'Outras opções por espaço'), x.porEspaco.filter(i => !x.combo.some(c => c.nome === i.nome)).map(i => cartao(i))) : null,
        h('p', {}, 'Leia o texto do item antes de comprar: efeitos que dependem de situação de luta podem não aparecer no número.')) : null,
      x && x.ungidos.length ? h('section', { class: 'painel' }, h('h2', {}, 'Passiva grátis no amuleto'), h('p', {}, 'Ungir o amuleto com emoções destiladas libera uma passiva de qualquer lugar da árvore sem gastar ponto. As que mais ajudam esta build:'), x.ungidos.map(cartao),
        h('p', {}, 'Confira no jogo se a passiva aceita unção e qual é a receita: os dados do patch 1.0 ainda não trazem isso.')) : null,
      x && x.joias.length ? h('section', { class: 'painel' }, h('h2', {}, 'Joias únicas'), h('p', {}, `Medidas no encaixe mais perto da sua árvore${x.encaixe ? ` (${x.encaixe.pontos === 1 ? '1 ponto' : x.encaixe.pontos + ' pontos'} a mais)` : ''}.`), x.joias.map(i => cartao(i))) : null,
      blocoAlcance(guia.alcance, i => precoDe(i))
    ];
  }

  function abaAgora(guia, p) {
    const idx = faseDoNivel(guia, p.nivel), f = guia.fases[idx];
    const { plano, asc } = rotaDoGuia(guia);
    const pts = pontosDisponiveis(p);
    const passos = plano.passos.filter(s => !s.erro && !s.opcional);
    const proxima = passos.find(s => s.acumulado > pts);
    const atrib = planoAtributosDaFase(guia, p, idx);
    const compras = planoCompras(guia, p);
    const achados = achadosDoGuia(guia, p).filter(a => a.faseIdx === idx && (a.nivel === 'erro' || a.nivel === 'aviso'));
    const habs = C.habilidadesDaFase(guia, f);
    const ascFase = asc.passos.filter(s => s.fase === idx);
    const ascPendente = asc.passos.find(s => s.fase <= idx && !s.erro) && ascFase.length ? ascFase : null;

    const faca = [];
    const seg = n => n === 1 ? '1 ponto' : n + ' pontos';
    const feitos = passos.filter(s => s.acumulado <= pts);
    faca.push(['Árvore de passivas: onde gastar os pontos', proxima
      ? h('div', {},
        pts === 0 ? h('p', {}, 'Você ainda não tem pontos. O primeiro chega no nível 2, e cada nível dá mais um. Vá juntando e siga este caminho:')
          : h('p', {}, p.pontos !== null ? `Você informou ${seg(pts)} no total.` : `Quem está no nível ${p.nivel} já ganhou ${seg(pts)} no total, desde o começo do jogo (${textoPontos(p)}).`, ` Com eles, até aqui você já deve ter: ${feitos.length ? feitos.slice(-3).map(s => s.nome).join(', ') + (feitos.length > 3 ? ` e mais ${feitos.length - 3} antes` : '') : 'só o começo do caminho'}.`),
        h('p', {}, 'Próximo alvo: ', h('b', {}, proxima.nome), `. Falta${proxima.acumulado - pts === 1 ? '' : 'm'} ${seg(proxima.acumulado - pts)} para chegar nele.`), descreverCaminho(proxima), h('p', {}, proxima.motivo),
        h('button', { onclick: () => irPara('arvore') }, 'Ver o caminho desenhado'))
      : h('p', {}, 'Você já tem pontos para todas as passivas do plano. ', h('button', { onclick: () => irPara('arvore') }, 'Ver a árvore'))]);
    faca.push(['Atributos', h('div', {},
      !(atrib.nec.Str || atrib.nec.Dex || atrib.nec.Int) ? h('p', {}, 'As gemas deste nível ainda não exigem atributos.') : h('p', {}, `Para as gemas desta fase (nível ${atrib.nivel}) você precisa de aproximadamente ${[['Str', 'Força'], ['Dex', 'Destreza'], ['Int', 'Inteligência']].filter(([k]) => atrib.nec[k]).map(([k, n]) => atrib.nec[k] + ' de ' + n).join(', ')}.`),
      atrib.plan.livres ? h('p', {}, `Nos ${atrib.plan.livres} nós "Atributo" que você já pegou: ${textoDistribuicao(atrib.plan)}.`) : null,
      (atrib.plan.falta.Str || atrib.plan.falta.Dex || atrib.plan.falta.Int) ? h('p', {}, etiqueta('aviso', 'Falta'), ` ${atrib.plan.falta.Str ? atrib.plan.falta.Str + ' de Força ' : ''}${atrib.plan.falta.Dex ? atrib.plan.falta.Dex + ' de Destreza ' : ''}${atrib.plan.falta.Int ? atrib.plan.falta.Int + ' de Inteligência ' : ''}— procure nos itens.`) : (atrib.nec.Str || atrib.nec.Dex || atrib.nec.Int) ? h('p', {}, etiqueta('ok', 'OK'), ' Seus atributos atendem às gemas.') : null)]);
    faca.push(['Habilidades desta fase', h('div', {}, habs.slice(0, 4).map(hh => blocoGema(hh, p.nivel)), habs.length > 4 ? h('p', {}, `+${habs.length - 4} na aba "Passo a passo".`) : null)]);
    if (ascPendente) faca.push(['Próxima Provação de Ascensão', h('div', {}, ascPendente.map(s => h('p', {}, h('b', {}, s.nome), ' — ', s.motivo)))]);
    faca.push([guia.conjunto ? 'Compras' : 'Itens para procurar', !guia.conjunto && Array.isArray(f.itens) ? h('div', {}, h('ul', {}, f.itens.map(i => h('li', {}, h('b', {}, i.slot + ': '), i.o_que))), h('button', { onclick: () => irPara('equip') }, 'Ver no que focar e os itens únicos')) : compras.pendenteEssencial
      ? h('p', {}, `Guarde: faltam ${fmt(compras.pendenteEssencial.preco - p.saldo)} Div para ${compras.pendenteEssencial.nome} (${compras.pendenteEssencial.slot}). Não gaste com peças menores antes.`)
      : compras.proxima ? h('p', {}, 'Compre: ', h('b', {}, compras.proxima.nome), ` (${compras.proxima.slot}) — ${fmt(compras.proxima.preco)} Div.`)
      : h('p', {}, (f.itens && Array.isArray(f.itens) ? f.itens.map(i => i.slot + ': ' + i.o_que).join(' ') : 'Nada a comprar agora.'))]);
    const atoP = atoDoPerfil(p).ato;
    const proximas = M.lista.filter(q => q.ato === atoP + 1 && atoP < 6 && (q.passivas || q.espirito));
    if (proximas.length) faca.push(['Missões que dão pontos e Espírito (' + M.nomesAto[atoP + 1] + ')', h('ul', {}, proximas.map(q => h('li', {}, h('b', {}, q.zona + ': '), q.acao, ' → ', q.passivas ? `+${q.passivas} pontos de passiva` : `+${q.espirito} de Espírito`)))]);
    const ac = idx === guia.fases.length - 1 ? analiseConjuntos(guia, p) : null;
    if (ac && ac.alternativaVence) faca.push(['Sugestão para o endgame: conjuntos de armas', h('div', {}, h('p', {}, ac.veredito), h('button', { onclick: () => irPara('conjuntos') }, 'Ver a comparação'))]);

    return [
      guia.status !== 'testado' ? h('div', { class: 'aviso-topo' }, `Guia ${guia.status} para o patch ${guia.patch}. Rotas e requisitos vêm dos dados do PoE2DB; as escolhas da build ainda precisam de teste no jogo.`) : null,
      resumoBuild(guia),
      p.nivel > 1 ? h('p', { class: 'nota-nivel' }, `Mostrando o plano de quem já está no nível ${p.nivel}. Vai começar agora? `, h('button', { onclick: () => $('ir-comeco').click() }, 'Começar do nível 1')) : null,
      h('section', { class: 'painel destaque' },
        h('small', { class: 'ouro' }, `FASE ${idx + 1} DE ${guia.fases.length} · NÍVEIS ${f.niveis[0]}–${f.niveis[1]}`),
        h('h1', {}, f.nome),
        h('p', {}, f.objetivo),
        achados.length ? h('p', {}, etiqueta('erro', achados.length + ' alerta(s) nesta fase'), ' ', h('button', { onclick: () => irPara('conflitos') }, 'Ver conflitos')) : h('p', {}, etiqueta('ok', 'Sem conflitos nesta fase'))),
      h('div', { class: 'grade' },
        h('section', { class: 'painel' }, h('h2', {}, `O que fazer ${p.nivel === 1 ? 'para começar' : 'no nível ' + p.nivel}`), faca.map(([t, c], i) => h('div', { class: 'passo' }, h('span', { class: 'num' }, i + 1), h('div', {}, h('h3', {}, t), c)))),
        h('section', { class: 'painel' }, h('h2', {}, 'Como jogar'),
          h('h3', {}, idx >= 3 ? 'Contra chefes' : 'Rotação'), h('ol', { class: 'combo' }, (f.combo || []).map(c => h('li', {}, c))),
          f.comboMapas ? [h('h3', {}, 'Nos mapas'), h('ol', { class: 'combo' }, f.comboMapas.map(c => h('li', {}, c)))] : null,
          (f.dicas || []).length ? [h('h3', {}, 'Dicas'), h('ul', {}, f.dicas.map(d => h('li', {}, d)))] : null))
    ];
  }

  // Fim do Passo a passo: o que o app testou como alternativa e por que ficou (ou não) no guia.
  function blocoAlternativas(guia, p) {
    const ac = analiseConjuntos(guia, p);
    if (!ac) return null;
    const corpo = [];
    if (ac.alternativaVence) {
      corpo.push(h('p', {}, etiqueta('ok', 'Sugestão'), ' ', ac.veredito), h('button', { onclick: () => irPara('conjuntos') }, 'Ver a comparação'));
    } else {
      const motivo = ac.pontos === 0 ? 'a árvore principal usa todos os seus pontos, e não sobra nenhum para os conjuntos'
        : ac.ganhoSegunda !== null ? `o ganho seria de só ${ac.ganhoSegunda}%, pouco para pagar uma segunda arma`
        : 'nenhuma combinação de conjuntos passou na verificação';
      corpo.push(h('p', {}, `O app testou usar mais de um conjunto de armas (habilidades presas a cada conjunto e troca na mão). Nesta build isso não fica melhor no endgame: ${motivo}. O guia segue com uma arma só.`));
      const m = ac.melhor;
      const sobra = m && m.conjuntos.length === 1 ? m.conjuntos[0].rota.passos.filter(s => !s.erro && s.cabe && s.custo) : [];
      if (sobra.length) corpo.push(h('p', {}, `Com os ${ac.pontos} ponto(s) de missão que sobram, pegue: `, sobra.map((s, i) => [i ? ', ' : '', h('b', {}, s.nome)]), '.'));
    }
    return [h('h3', {}, 'Alternativas testadas para o endgame'), corpo];
  }

  function abaPassos(guia, p) {
    const idxAtual = faseDoNivel(guia, p.nivel);
    const { plano, asc } = rotaDoGuia(guia);
    const caminho = guia.gerado ? Caminho.montar(guia) : [];
    return [caminho.length ? h('section', { class: 'painel' }, h('h2', {}, 'Do zero ao endgame'), h('p', {}, 'Para quem começa sem nada. Nenhuma fase até o nível 90 precisa de item único.'),
        h('div', { class: 'rolagem' }, h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['Etapa', 'Habilidade e suportes', 'Arma', 'Ascensão', 'Dano/s', 'Vida efetiva', 'Quanto gastar'].map(t => h('th', {}, t)))), h('tbody', {}, caminho.map(l => h('tr', {}, h('td', {}, h('b', {}, l.etapa), h('br'), h('small', {}, `nível ${l.niveis}`)),
          h('td', {}, l.inicio ? h('small', {}, `Comece com ${l.inicio}. `) : null, h('b', {}, l.habilidade || '–'), l.suportes.length ? [h('br'), h('small', {}, l.suportes.join(', '))] : null, l.porque ? [h('br'), h('small', { class: 'porque' }, l.porque)] : null), h('td', {}, l.arma), h('td', {}, l.ascensao ? l.ascensao + ' de 8' : '–'), h('td', {}, l.dps ? fmt(l.dps) : '–'), h('td', {}, l.ehp ? fmt(l.ehp) : '–'), h('td', {}, l.custo))))))) : null,
      h('p', {}, 'O plano inteiro, do nível 1 ao endgame. A sua fase atual já vem aberta.'),
      guia.fases.map((f, i) => {
        const pass = plano.passos.filter(s => s.fase === i);
        const ascs = asc.passos.filter(s => s.fase === i);
        const habs = C.habilidadesDaFase(guia, f);
        return h('details', { class: 'fase', open: i === idxAtual },
          h('summary', {}, `${i + 1}. ${f.nome} · níveis ${f.niveis[0]}–${f.niveis[1]}`, i === idxAtual ? ' ' : '', i === idxAtual ? etiqueta('ok', 'você está aqui') : null),
          h('div', { class: 'corpo' },
            h('p', {}, f.objetivo),
            h('h3', {}, 'Habilidades e suportes'), Array.isArray(f.habilidades) ? null : h('p', {}, 'Mesmas gemas e suportes da fase anterior:'), habs.map(hh => blocoGema(hh, f.niveis[1])),
            h('h3', {}, 'Combo'), h('ol', { class: 'combo' }, (f.combo || []).map(c => h('li', {}, c))),
            f.comboMapas ? h('ol', { class: 'combo' }, f.comboMapas.map(c => h('li', {}, 'Mapas: ' + c))) : null,
            h('h3', {}, 'Passivas'), pass.map(s => h('div', { class: 'alvo-linha' }, h('b', {}, s.nome), s.erro ? etiqueta('erro', s.erro) : ` · +${s.custo} pontos (total ${s.acumulado})`, s.opcional ? etiqueta('info', 'opcional') : null, h('p', {}, s.motivo), s.nos ? descreverCaminho(s) : null)),
            ascs.length ? [h('h3', {}, 'Ascensão'), ascs.map(s => h('p', {}, h('b', {}, s.nome), ` (ponto ${s.acumulado} de 8) — ${s.motivo}`))] : null,
            i === guia.fases.length - 1 ? blocoAlternativas(guia, p) : null,
            h('h3', {}, 'Itens'), Array.isArray(f.itens) ? h('ul', {}, f.itens.map(it => h('li', {}, h('b', {}, it.slot + ': '), it.o_que))) : h('p', {}, 'Conjunto final: veja a aba Equipamento.'),
            (f.dicas || []).length ? [h('h3', {}, 'Dicas'), h('ul', {}, f.dicas.map(d => h('li', {}, d)))] : null))
      })];
  }

  // Desenho da árvore em canvas: rota colorida por fase, pontos já cobertos em destaque.
  // Como os pontos se ligam: quem cria cada estado, quem aproveita, e os pares que só rendem juntos. ver(de, para) mostra a ligação na árvore.
  function ligacoesDe(l, ver) {
    const es = lista(l && l.estados), ps = lista(l && l.pares);
    if (!es.length && !ps.length) return null;
    const nomeDe = x => x.nome + (x.tipo === 'ascensao' ? ' (ascensão)' : '');
    const conta = xs => { const m = new Map(); for (const x of lista(xs)) m.set(nomeDe(x), (m.get(nomeDe(x)) || 0) + 1); return juntar([...m].map(([n, q]) => q > 1 ? `${n} (${q} pontos)` : n)); };
    const naArvore = xs => lista(xs).filter(x => x.id && A.nos[x.id] && !A.nos[x.id].a).map(x => String(x.id));
    const botao = (de, para) => { const a = naArvore(de), b = naArvore(para); return ver && a.length + b.length > 1 ? h('button', { onclick: () => ver(a, b) }, 'Ver na árvore') : null; };
    return h('section', { class: 'painel' }, h('h2', {}, 'Como a árvore se liga'),
      es.map(e => h('div', { class: 'achado' }, h('b', {}, e.nome), e.recurso || !(e.ganho >= 1) ? '' : e.rajada ? ` · até +${e.ganho}% de dano enquanto dura` : ` · +${e.ganho}% de dano`, e.porque ? `: ${e.porque}.` : '',
        h('p', {}, h('b', {}, 'Vem de: '), conta(e.cria), lista(e.usa).length ? [h('br'), h('b', {}, 'Rende em: '), conta(e.usa)] : null),
        e.outra ? h('p', {}, etiqueta('aviso', 'Precisa'), ` ${e.outra}. Sem isso, esta ligação não funciona.`) : null, botao(e.cria, e.usa))),
      ps.length ? h('div', { class: 'achado' }, h('b', {}, 'Pontos que valem mais juntos'), h('ul', {}, ps.map(x => h('li', {}, `${nomeDe(x.a)} + ${nomeDe(x.b)} `, botao([x.a], [x.b]))))) : null);
  }
  const CORES_FASE = ['#8fc3ea', '#6fdcc6', '#b3e07a', '#e8c27f', '#f29a6b', '#d68cf0', '#f6e2b9'];
  function abaArvore(guia, p) {
    const { plano, asc } = rotaDoGuia(guia);
    const pts = pontosDisponiveis(p);
    const faseDoNo = new Map(); const ordemNo = new Map();
    const passoDoNo = new Map();
    let k = 0;
    for (const s of plano.passos) if (!s.erro) {
      if (s.id != null) passoDoNo.set(String(s.id), s);
      for (const n of s.nos) { faseDoNo.set(n.id, s.fase); ordemNo.set(n.id, ++k); }
    }
    faseDoNo.set(plano.inicio, 0); ordemNo.set(plano.inicio, 0);
    const alvosIds = new Set(plano.passos.filter(s => !s.erro).map(s => String(s.id)));
    // Nós de conjunto de armas da variação escolhida na aba "Conjuntos de armas".
    const ac = analiseConjuntos(guia, p);
    const conjDoNo = new Map();
    if (ac && ac.alternativaVence && ac.vista) for (const c of ac.vista.conjuntos) for (const s of c.rota.passos) if (!s.erro && s.cabe) { for (const n of s.nos) if (!conjDoNo.has(n.id)) conjDoNo.set(n.id, c.nome); if (s.custo) alvosIds.add(String(s.id)); }
    const s2 = guia.conjunto2 && guia.conjunto2.vale && guia.conjunto2.pontos ? guia.conjunto2 : null;
    if (s2) for (const id of s2.soII) if (A.nos[id] && !faseDoNo.has(id)) { conjDoNo.set(id, 'II'); if (A.nos[id].f & 3) alvosIds.add(String(id)); }

    const ids = Object.keys(A.nos).filter(id => !A.nos[id].a);
    const vista = { inteira: false, porFase: false, esc: 1, ox: 0, oy: 0, liga: null, sel: null, expandido: false };
    let buscaLista = []; let buscaIdx = 0; let buscaSet = new Set();

    const canvas = h('canvas', { role: 'img', 'aria-label': 'Árvore passiva com a rota do guia destacada' });
    const dica = h('div', { class: 'dica-no' });
    const mapa = h('div', { class: 'mapa arvore-mapa' }, canvas, dica);

    function enquadrar(listaAlvo) {
      const lista = listaAlvo || (vista.liga ? [...vista.liga.de, ...vista.liga.para] : vista.inteira ? ids : [...faseDoNo.keys(), ...conjDoNo.keys()]);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const id of lista) { const n = A.nos[id]; if (!n) continue; x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x); y1 = Math.max(y1, n.y); }
      if (!isFinite(x0)) return;
      const w = canvas.clientWidth || 800, hh = canvas.clientHeight || 560, pad = vista.liga ? 70 : 48;
      vista.esc = Math.min((w - pad * 2) / Math.max(1, x1 - x0), (hh - pad * 2) / Math.max(1, y1 - y0));
      vista.ox = w / 2 - (x0 + x1) / 2 * vista.esc; vista.oy = hh / 2 - (y0 + y1) / 2 * vista.esc;
      if (vista.liga && vista.esc > .25) { vista.esc = .25; vista.ox = w / 2 - (x0 + x1) / 2 * vista.esc; vista.oy = hh / 2 - (y0 + y1) / 2 * vista.esc; }
    }
    const tela = n => [n.x * vista.esc + vista.ox, n.y * vista.esc + vista.oy];
    const corDoNo = id => vista.porFase ? CORES_FASE[(faseDoNo.get(id) || 0) % CORES_FASE.length] : COR_ARVORE;
    const losango = (c, x, y, r) => { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); };

    function pintar() {
      const dpr = window.devicePixelRatio || 1, w = canvas.clientWidth, hh = canvas.clientHeight;
      if (!w || !hh) return;
      canvas.width = w * dpr; canvas.height = hh * dpr;
      const c = canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, hh);
      const filtrando = buscaSet.size > 0;

      // Arestas base
      c.lineWidth = 1; c.strokeStyle = filtrando ? 'rgba(140,170,200,.06)' : (vista.inteira ? 'rgba(140,170,200,.14)' : 'rgba(140,170,200,.08)');
      c.beginPath();
      for (const id of ids) { const n = A.nos[id]; const [x, y] = tela(n); for (const o of n.l) if (o > id && !A.nos[o].a) { const [x2, y2] = tela(A.nos[o]); c.moveTo(x, y); c.lineTo(x2, y2); } }
      c.stroke();

      // Arestas da rota principal
      for (const id of faseDoNo.keys()) {
        const n = A.nos[id]; if (!n) continue; const [x, y] = tela(n);
        for (const o of n.l) if (faseDoNo.has(o) && o > id) {
          const [x2, y2] = tela(A.nos[o]);
          c.strokeStyle = corDoNo(o);
          const pego = ordemNo.get(id) <= pts && ordemNo.get(o) <= pts;
          c.globalAlpha = filtrando ? .22 : (vista.porFase ? (pego ? .95 : .55) : (pego ? 1 : .38));
          c.lineWidth = pego ? 3.4 : 2.6;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
        }
      }
      c.globalAlpha = 1;

      // Arestas de conjuntos de armas (tracejado)
      c.setLineDash([5, 4]);
      for (const [id, nome] of conjDoNo) {
        const n = A.nos[id]; if (!n) continue; const [x, y] = tela(n);
        for (const o of n.l) if ((conjDoNo.get(o) === nome && o > id) || faseDoNo.has(o)) {
          const [x2, y2] = tela(A.nos[o]);
          c.strokeStyle = CORES_CONJ[nome] || '#fff'; c.lineWidth = 2.5;
          c.globalAlpha = filtrando ? .25 : .95;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
        }
      }
      c.setLineDash([]); c.globalAlpha = 1;

      // Nós
      const zoomF = Math.max(.65, Math.min(2.3, vista.esc * 18));
      for (const id of ids) {
        const n = A.nos[id]; const [x, y] = tela(n);
        if (x < -16 || y < -16 || x > w + 16 || y > hh + 16) continue;
        const naRota = faseDoNo.has(id), noConj = conjDoNo.has(id), naBusca = buscaSet.has(id), sel = vista.sel === id;
        const notavel = n.f & 1, chave = n.f & 2, joia = n.f & 4;
        const r = (chave ? 7.2 : joia ? 5.6 : notavel ? 4.8 : 2.1) * zoomF;
        const corRota = corDoNo(id);

        c.globalAlpha = filtrando && !naBusca && !sel ? (naRota || noConj ? .35 : .18) : 1;
        if (joia) losango(c, x, y, r); else { c.beginPath(); c.arc(x, y, r, 0, 7); }
        c.fillStyle = naRota ? (ordemNo.get(id) <= pts ? corRota : '#0b131c') : (notavel || chave ? '#4a5b6d' : '#2e3c48');
        c.fill();

        if (naRota) { c.lineWidth = chave ? 2.6 : 2; c.strokeStyle = corRota; c.stroke(); }
        else if (noConj) { c.lineWidth = 2.5; c.strokeStyle = CORES_CONJ[conjDoNo.get(id)] || '#fff'; c.stroke(); }
        else if (chave || joia) { c.lineWidth = 1.2; c.strokeStyle = '#6f8499'; c.stroke(); }

        if (chave) {
          c.beginPath(); c.arc(x, y, r + 3, 0, 7);
          c.lineWidth = 1.2; c.strokeStyle = naRota ? corRota : 'rgba(232,194,127,.45)'; c.stroke();
        }
        if (naBusca) {
          c.beginPath(); c.arc(x, y, r + 5.5, 0, 7);
          c.lineWidth = 2.5; c.strokeStyle = '#7fd6ff'; c.stroke();
        }
        if (sel) {
          c.beginPath(); c.arc(x, y, r + 7, 0, 7);
          c.lineWidth = 3; c.strokeStyle = '#ffffff'; c.stroke();
        }
      }
      c.globalAlpha = 1;

      c.font = '600 12px system-ui'; c.textAlign = 'center';
      if (vista.liga) {
        const { de, para } = vista.liga;
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.5; c.setLineDash([3, 5]); c.beginPath();
        const perto = (a, l) => l.reduce((m, b) => { const d = (A.nos[a].x - A.nos[b].x) ** 2 + (A.nos[a].y - A.nos[b].y) ** 2; return !m || d < m.d ? { b, d } : m; }, null);
        for (const [l, outros] of [[de, para], [para, de]]) for (const a of l) { const m = perto(a, outros); if (m) { c.moveTo(...tela(A.nos[a])); c.lineTo(...tela(A.nos[m.b])); } }
        c.stroke(); c.setLineDash([]);
        const escritos = [];
        for (const [l, cor] of [[de, '#ffffff'], [para, '#7fd6ff']]) for (const id of l) {
          const [x, y] = tela(A.nos[id]), nome = Rota.noDaClasse(A, id, plano.classe).n;
          c.lineWidth = 3; c.strokeStyle = cor; c.beginPath(); c.arc(x, y, 12, 0, 7); c.stroke();
          const larg = c.measureText(nome).width / 2;
          if (escritos.some(t => Math.abs(t.y - y) < 14 && Math.abs(t.x - x) < t.larg + larg)) continue;
          escritos.push({ x, y, larg });
          c.lineWidth = 4; c.strokeStyle = '#0a121b'; c.strokeText(nome, x, y - 18); c.fillStyle = cor; c.fillText(nome, x, y - 18);
        }
        return;
      }

      // Rótulos sem sobreposição: prioridade para selecionado, próximo alvo, keystones e notáveis da rota.
      const prox = plano.passos.find(s => !s.erro && !s.opcional && s.acumulado > pts);
      const rotular = new Set();
      if (vista.sel && A.nos[vista.sel]) rotular.add(vista.sel);
      if (prox && prox.id != null && A.nos[prox.id]) rotular.add(String(prox.id));
      for (const id of buscaLista.slice(0, 12)) rotular.add(id);
      for (const id of alvosIds) if (A.nos[id] && (A.nos[id].f & 3)) rotular.add(id);
      const escritos = [];
      for (const id of rotular) {
        const n = A.nos[id]; if (!n) continue;
        const [x, y] = tela(n);
        if (x < 20 || y < 24 || x > w - 20 || y > hh - 10) continue;
        const nome = Rota.noDaClasse(A, id, plano.classe).n;
        const larg = c.measureText(nome).width / 2;
        if (id !== vista.sel && (!prox || String(prox.id) !== id) && escritos.some(t => Math.abs(t.y - y) < 15 && Math.abs(t.x - x) < t.larg + larg + 8)) continue;
        escritos.push({ x, y, larg });
        c.lineWidth = 4; c.strokeStyle = '#0a121b'; c.strokeText(nome, x, y - 12);
        c.fillStyle = id === vista.sel ? '#ffffff' : buscaSet.has(id) ? '#7fd6ff' : '#f6e2b9';
        c.fillText(nome, x, y - 12);
      }
    }

    // Painel lateral de detalhes do nó selecionado
    const cardSel = h('div', { class: 'arvore-sel', hidden: true });
    function atualizarCardSel() {
      if (!vista.sel || !A.nos[vista.sel]) { cardSel.hidden = true; return; }
      const id = vista.sel, raw = A.nos[id], n = Rota.noDaClasse(A, id, plano.classe);
      const tipo = (raw.f & 2) ? 'Keystone' : (raw.f & 4) ? 'Socket de Joia' : (raw.f & 1) ? 'Notável' : (raw.f & 8) ? 'Atributo' : 'Passiva';
      const passo = passoDoNo.get(id);
      cardSel.hidden = false;
      cardSel.replaceChildren(
        h('div', { class: 'arvore-sel-topo' },
          h('div', {}, h('b', {}, n.n), ' ', etiqueta('info', tipo),
            faseDoNo.has(id) ? [' ', etiqueta(ordemNo.get(id) <= pts ? 'ok' : 'aviso', `ponto ${ordemNo.get(id)} · fase ${faseDoNo.get(id) + 1}`)] : null,
            conjDoNo.has(id) ? [' ', etiqueta('e-info', `Set ${conjDoNo.get(id)}`)] : null),
          h('button', { type: 'button', class: 'btn-mini', 'aria-label': 'Fechar seleção', onclick: () => { vista.sel = null; atualizarCardSel(); pintar(); } }, '×')),
        (n.s || []).length ? h('ul', { class: 'linhas' }, n.s.map(s => h('li', {}, s))) : h('p', {}, 'Sem atributos adicionais.'),
        passo && passo.motivo ? h('p', { class: 'porque' }, passo.motivo) : null
      );
    }

    function focarNo(id, selecionar = true) {
      const n = A.nos[id]; if (!n) return;
      if (selecionar) { vista.sel = String(id); atualizarCardSel(); }
      const w = canvas.clientWidth || 800, hh = canvas.clientHeight || 560;
      vista.esc = Math.max(vista.esc, 0.085);
      vista.ox = w / 2 - n.x * vista.esc; vista.oy = hh / 2 - n.y * vista.esc;
      pintar();
    }

    // Eventos do canvas (arraste, clique, hover, zoom)
    let arrasto = null, moveu = false;
    canvas.addEventListener('pointerdown', e => { arrasto = { x: e.clientX, y: e.clientY, ox: vista.ox, oy: vista.oy }; moveu = false; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointerup', e => {
      if (!arrasto) return;
      const foiClique = !moveu && Math.hypot(e.clientX - arrasto.x, e.clientY - arrasto.y) < 5;
      arrasto = null;
      if (!foiClique) return;
      const b = canvas.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top;
      let melhor = null, dist = 196;
      for (const id of ids) { const [x, y] = tela(A.nos[id]); const d = (x - mx) ** 2 + (y - my) ** 2; if (d < dist) { dist = d; melhor = id; } }
      vista.sel = melhor; atualizarCardSel(); pintar();
    });
    canvas.addEventListener('pointermove', e => {
      const b = canvas.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top;
      if (arrasto) {
        if (Math.hypot(e.clientX - arrasto.x, e.clientY - arrasto.y) >= 5) moveu = true;
        vista.ox = arrasto.ox + e.clientX - arrasto.x; vista.oy = arrasto.oy + e.clientY - arrasto.y; pintar(); return;
      }
      let melhor = null, dist = 144;
      for (const id of ids) { const [x, y] = tela(A.nos[id]); const d = (x - mx) ** 2 + (y - my) ** 2; if (d < dist) { dist = d; melhor = id; } }
      if (!melhor) { dica.style.display = 'none'; return; }
      const n = Rota.noDaClasse(A, melhor, plano.classe);
      dica.replaceChildren(h('b', {}, n.n), faseDoNo.has(melhor) ? h('div', { class: 'ouro' }, `Rota: ponto ${ordemNo.get(melhor)} · fase ${faseDoNo.get(melhor) + 1}`) : null, conjDoNo.has(melhor) ? h('div', { class: 'ouro' }, `Conjunto de armas ${conjDoNo.get(melhor)}`) : null, ...(n.s || []).map(s => h('div', {}, s)));
      dica.style.display = 'block'; dica.style.left = Math.min(mx + 14, b.width - 290) + 'px'; dica.style.top = (my + 14) + 'px';
    });
    canvas.addEventListener('pointerleave', () => { dica.style.display = 'none'; });
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const b = canvas.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top, f = e.deltaY < 0 ? 1.2 : 1 / 1.2;
      vista.ox = mx - (mx - vista.ox) * f; vista.oy = my - (my - vista.oy) * f; vista.esc *= f; pintar();
    }, { passive: false });

    // Busca com holofote
    const campoBusca = h('input', { type: 'search', placeholder: 'Buscar nó ou atributo (ex: life, crit, giant)...', 'aria-label': 'Buscar na árvore passiva' });
    const infoBusca = h('span', { class: 'arvore-busca-info' });
    function aplicarBusca(termo) {
      const q = (termo || '').trim().toLowerCase();
      buscaLista = []; buscaSet = new Set(); buscaIdx = 0;
      if (q.length >= 2) {
        const naRota = [], fora = [];
        for (const id of ids) {
          const n = Rota.noDaClasse(A, id, plano.classe);
          const txt = (n.n + ' ' + (n.s || []).join(' ')).toLowerCase();
          if (txt.includes(q)) (faseDoNo.has(id) ? naRota : fora).push(id);
        }
        buscaLista = [...naRota, ...fora];
        buscaSet = new Set(buscaLista);
      }
      infoBusca.textContent = q.length >= 2 ? (buscaLista.length ? `${buscaLista.length} nós` : 'nenhum') : '';
      btnAnt.disabled = btnProx.disabled = buscaLista.length === 0;
      if (buscaLista.length) focarNo(buscaLista[0], false); else pintar();
    }
    const pularBusca = d => { if (!buscaLista.length) return; buscaIdx = (buscaIdx + d + buscaLista.length) % buscaLista.length; infoBusca.textContent = `${buscaIdx + 1}/${buscaLista.length}`; focarNo(buscaLista[buscaIdx], true); };
    const btnAnt = h('button', { type: 'button', class: 'btn-mini', disabled: true, title: 'Resultado anterior', onclick: () => pularBusca(-1) }, '‹');
    const btnProx = h('button', { type: 'button', class: 'btn-mini', disabled: true, title: 'Próximo resultado', onclick: () => pularBusca(1) }, '›');
    campoBusca.addEventListener('input', () => aplicarBusca(campoBusca.value));
    campoBusca.addEventListener('keydown', e => { if (e.key === 'Enter' && buscaLista.length) { e.preventDefault(); pularBusca(e.shiftKey ? -1 : 1); } });

    const botaoVista = h('button', { type: 'button', class: 'btn-mini', onclick: () => { vista.inteira = !vista.inteira; botaoVista.textContent = vista.inteira ? 'Só a rota' : 'Árvore inteira'; enquadrar(); pintar(); } }, 'Árvore inteira');
    const botaoCor = h('button', { type: 'button', class: 'btn-mini', onclick: () => { vista.porFase = !vista.porFase; botaoCor.textContent = vista.porFase ? 'Cor: por fase' : 'Cor: progresso'; pintar(); } }, 'Cor: progresso');
    const zoom = f => { const w = canvas.clientWidth || 800, hh = canvas.clientHeight || 560; vista.ox = w / 2 - (w / 2 - vista.ox) * f; vista.oy = hh / 2 - (hh / 2 - vista.oy) * f; vista.esc *= f; pintar(); };
    const layout = h('div', { class: 'arvore-layout' });
    const botaoExpandir = h('button', { type: 'button', class: 'btn-mini', onclick: () => { vista.expandido = !vista.expandido; layout.classList.toggle('expandido', vista.expandido); botaoExpandir.textContent = vista.expandido ? 'Mostrar painel' : 'Expandir mapa'; requestAnimationFrame(() => { enquadrar(); pintar(); }); } }, 'Expandir mapa');
    const avisoLiga = h('p', { class: 'arvore-aviso-liga', hidden: true }, h('b', {}, 'Branco'), ': de onde vem. ', h('b', { style: 'color:#7fd6ff' }, 'Azul'), ': onde rende. ', h('button', { type: 'button', class: 'btn-mini', onclick: () => { vista.liga = null; avisoLiga.hidden = true; enquadrar(); pintar(); } }, 'Voltar para a rota'));
    const verLiga = (de, para) => { vista.liga = { de, para }; avisoLiga.hidden = false; enquadrar(); pintar(); mapa.scrollIntoView({ block: 'center', behavior: 'smooth' }); };

    // Painel lateral com 3 sub-abas: Roteiro (por fase), Resumo, Ligações
    const idxAtual = faseDoNivel(guia, p.nivel);
    const atrib = planoAtributosDaFase(guia, p, idxAtual);
    const proximoPasso = plano.passos.find(x => !x.erro && x.acumulado > pts);
    const porFase = [];
    for (const s of plano.passos) {
      const f = s.fase || 0;
      if (!porFase[f]) porFase[f] = [];
      porFase[f].push(s);
    }
    const roteiroEl = h('div', { class: 'arvore-lista' },
      h('p', { class: 'arvore-dica-atrib' }, h('b', {}, 'Nós "Atributo": '), atrib.plan.livres ? 'dos que você já tem, ' + textoDistribuicao(atrib.plan) + '.' : 'escolha o que a aba Agora indicar.'),
      porFase.map((passosFase, f) => {
        if (!passosFase || !passosFase.length) return null;
        const custoFase = passosFase.filter(s => !s.erro).reduce((t, s) => t + s.custo, 0);
        const ultimo = passosFase.filter(s => !s.erro).slice(-1)[0];
        const feita = ultimo && ultimo.acumulado <= pts;
        const fInfo = (guia.fases && guia.fases[f]) || {};
        return h('details', { class: 'fase-grupo', open: f === idxAtual || (!feita && passosFase.includes(proximoPasso)) },
          h('summary', {},
            h('i', { class: `cor-fase-${f % 7}` }),
            h('b', {}, `Fase ${f + 1}${fInfo.nome ? ` · ${fInfo.nome}` : ''}`),
            h('span', { class: 'fase-meta' }, `${custoFase} pts`, feita ? ' · ✓' : '')),
          passosFase.map(s => {
            const st = s.erro ? 'erro' : s.acumulado <= pts ? 'feito' : (s === proximoPasso ? 'proximo' : 'futuro');
            const clicavel = s.id != null && A.nos[s.id];
            return h('div', {
              class: 'alvo-linha' + (clicavel ? ' clicavel' : ''),
              onclick: clicavel ? () => focarNo(String(s.id), true) : null
            },
              h('b', { class: st }, (st === 'feito' ? '✓ ' : st === 'proximo' ? '→ ' : '') + s.nome),
              s.erro ? etiqueta('erro', s.erro) : h('small', {}, ` · +${s.custo} (total ${s.acumulado})`),
              s.opcional ? [' ', etiqueta('info', 'opcional')] : null,
              s.nos ? descreverCaminho(s) : null);
          })
        );
      }),
      asc && asc.passos && asc.passos.length ? h('details', { class: 'fase-grupo' },
        h('summary', {}, h('b', {}, `Ascensão (${asc.passos.length} passos)`)),
        asc.passos.map(s => h('div', { class: 'alvo-linha' }, h('b', {}, s.nome), h('small', {}, ` · ponto ${s.acumulado} de 8 · fase ${(s.fase || 0) + 1}`), s.motivo ? h('p', {}, s.motivo) : null))) : null
    );

    const destaques = [...alvosIds].filter(id => A.nos[id] && (A.nos[id].f & 6));
    const resumoEl = h('div', { class: 'arvore-resumo' },
      guia.arvoreSoma ? arvoreLida(guia.arvoreSoma, [], 'O que a árvore acumula') : h('p', {}, 'Resumo indisponível para esta build.'),
      destaques.length ? h('div', { class: 'arvore-chips' },
        h('h3', {}, 'Keystones e Joias na rota'),
        destaques.map(id => h('button', { type: 'button', class: 'btn-mini', onclick: () => focarNo(id, true) }, Rota.noDaClasse(A, id, plano.classe).n))) : null
    );
    const ligEl = h('div', { class: 'arvore-ligacoes' },
      guia.calculo ? (ligacoesDe(guia.calculo.ligacoes, verLiga) || h('p', {}, 'Sem ligações especiais registradas nesta build.')) : h('p', {}, 'Sem dados de ligações.')
    );

    let subAba = 'roteiro';
    const subCorpo = h('div', { class: 'arvore-subcorpo' }, roteiroEl);
    const btnsSub = [
      ['roteiro', 'Roteiro', roteiroEl],
      ['resumo', 'Resumo', resumoEl],
      ['ligacoes', 'Ligações', ligEl]
    ].map(([id, label, el]) => {
      const b = h('button', {
        type: 'button',
        'aria-selected': id === subAba ? 'true' : 'false',
        onclick: () => {
          subAba = id;
          btnsSub.forEach(x => x.setAttribute('aria-selected', x.dataset.id === id ? 'true' : 'false'));
          subCorpo.replaceChildren(el);
        }
      }, label);
      b.dataset.id = id;
      return b;
    });

    const barra = h('div', { class: 'arvore-barra' },
      h('div', { class: 'arvore-busca' }, campoBusca, infoBusca, btnAnt, btnProx),
      h('div', { class: 'arvore-controles' },
        botaoCor, botaoVista,
        h('button', { type: 'button', class: 'btn-mini', title: 'Aproximar', onclick: () => zoom(1.25) }, '+'),
        h('button', { type: 'button', class: 'btn-mini', title: 'Afastar', onclick: () => zoom(0.8) }, '−'),
        h('button', { type: 'button', class: 'btn-mini', title: 'Centralizar na rota', onclick: () => { vista.liga = null; avisoLiga.hidden = true; enquadrar(); pintar(); } }, 'Centralizar'),
        botaoExpandir
      )
    );

    const legenda = h('div', { class: 'legenda' },
      h('span', {}, h('i', { class: 'cor-arvore' }), 'Rota principal'),
      ac && ac.alternativaVence && ac.vista ? ac.vista.conjuntos.map(cj => h('span', {}, h('i', { class: 'conj-' + cj.nome }), `Conjunto ${cj.nome} · ${ac.vista.nome}`)) : null,
      s2 ? h('span', {}, h('i', { class: 'conj-II' }), `Set II · ${s2.arma}`) : null,
      h('span', {}, '◆ Joia · ◎ Keystone · Cheio = já coberto; vazado = falta pegar.')
    );

    const palco = h('div', { class: 'arvore-palco' }, barra, avisoLiga, mapa, legenda);
    const painelLateral = h('aside', { class: 'painel arvore-painel' },
      cardSel,
      h('div', { class: 'arvore-subabas', role: 'tablist' }, btnsSub),
      subCorpo
    );
    layout.replaceChildren(palco, painelLateral);

    requestAnimationFrame(() => { enquadrar(); pintar(); });
    return h('section', { class: 'painel arvore-secao' },
      h('div', { class: 'arvore-cabecalho' },
        h('h2', {}, 'Árvore passiva'),
        h('p', {}, `Patch ${A.patch}: ${plano.passos.filter(s => !s.opcional && !s.erro).reduce((t, s) => t + s.custo, 0)} pontos no plano principal${plano.passos.some(s => s.opcional) ? ' + ' + plano.passos.filter(s => s.opcional && !s.erro).reduce((t, s) => t + s.custo, 0) + ' opcionais' : ''}. Nível ${p.nivel} (${pts} pts). Clique num nó ou passo para inspecionar.`)),
      layout
    );
  }

  // Como sair da build da campanha e chegar na do endgame sem ficar no meio do caminho com uma build que não funciona.
  function painelMigracao(guia, e) {
    const m = e.migracao; if (e.mesma || !m) return null;
    const num = v => Math.round(v || 0).toLocaleString('pt-BR'), par = x => `${num(x.dps)} de dano por segundo e ${num(x.ehp)} de vida efetiva`;
    if (!m.fecha) return h('section', { class: 'painel' }, h('h2', {}, 'Como trocar de build'), h('p', {}, etiqueta('aviso', 'Não resolvido'), ' O app não achou uma sequência em que todos os passos funcionam. Continue com a build da campanha e não gaste na outra ainda.'), h('ul', {}, m.pendente.map(t => h('li', {}, t.charAt(0).toUpperCase() + t.slice(1) + '.'))));
    const K = m.trocarDepois, ate = m.compras.slice(0, K), ja = ate.filter(c => c.usarJa), guarda = ate.filter(c => !c.usarJa), depois = m.compras.slice(K), gema = (guia.habilidades || {}).principal || guia.gema;
    const preco = c => c.unico ? precoDe({ nome: c.unico }) : null, sabe = ate.filter(c => preco(c) > 0), soma = sabe.reduce((s, c) => s + preco(c), 0), semPreco = ate.length - sabe.length;
    const item = c => h('li', {}, h('b', {}, `${c.slot}: ${c.nome}`), c.unico ? ' (único)' : ' (raro)', preco(c) > 0 ? `, cerca de ${div(preco(c))}` : '', c.usarJa ? '.' : `. Guarde: ${c.motivo}.`, c.soCom ? ` Só vista depois da compra ${c.soCom}: antes dela falta atributo.` : '');
    const antes = K > 0 && m.melhorDesde !== null && m.melhorDesde < K ? (m.melhorDesde ? m.compras[m.melhorDesde - 1] : null) : null;
    return h('section', { class: 'painel' }, h('h2', {}, 'Como trocar de build, passo a passo'),
      h('p', {}, `O app montou a troca inteira e fez ${m.conferencias} conferências: pontos ligados, pontos trancados, total de pontos, atributos, Espírito e dano. Todas passaram.`),
      h('ol', {},
        h('li', {}, h('b', {}, 'Farme com a build da campanha. '), `Pronta, ela faz ${par(m.farm)}. A partir daqui, não gaste mais na arma, nas gemas e nas joias dela: isso não vai para a build nova.`),
        K === 0 ? h('li', {}, h('b', {}, 'Já pode trocar. '), `Com peças raras comuns, a build nova faz ${par(m.nova)}.`)
          : h('li', {}, h('b', {}, `Junte ${K === 1 ? 'a compra que libera' : `as ${K} compras que liberam`} a troca:`), ja.length ? [h('p', {}, 'Compre e já use na build da campanha:'), h('ul', {}, ja.map(item))] : null, guarda.length ? [h('p', {}, 'Compre e guarde:'), h('ul', {}, guarda.map(item))] : null,
            h('p', {}, h('small', {}, soma > 0 ? `Reserva para os únicos desta lista: cerca de ${div(soma)}.${semPreco ? ` ${semPreco === 1 ? 'Outra peça não tem' : `Outras ${semPreco} peças não têm`} preço médio: veja no mercado.` : ''}` : 'Estas peças não têm preço médio: use a busca de cada uma, logo abaixo.'))),
        h('li', {}, h('b', {}, 'Separe o ouro. '), `São ${m.pontos.sai} pontos para devolver${m.pontos.voltam ? ` (${m.pontos.voltam} deles você pega de novo, porque o caminho muda)` : ''}. O custo por ponto sobe com o nível e aparece no NPC. O app não tem essa tabela, então não calcula o total.`),
        h('li', {}, h('b', {}, 'Na cidade, devolva os pontos da ponta para dentro '), `e pegue os novos${m.pontos.ordem.length ? ' nesta ordem, com os pequenos do caminho' : ''}: `, m.pontos.ordem.length ? h('small', {}, m.pontos.ordem.join(', ') + '.') : 'os da lista acima.'),
        h('li', {}, h('b', {}, 'Acerte os pontos de atributo, '), `depois vista as peças nesta ordem: ${m.vestir.join(', ')}. As gemas entram por último. Onde você ainda não tem a peça de topo, use uma rara comum.`),
        h('li', {}, h('b', {}, 'Confira antes de sair: '), `${par(m.fim)}. Se der muito menos, alguma peça está desligada por falta de atributo.`)),
      m.antes && m.depois ? h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['', 'Build de hoje', 'Logo depois da troca', 'Diferença'].map(t => h('th', {}, t)))), h('tbody', {}, [['dps', 'Dano por segundo', 1], ['ehp', 'Vida efetiva', 1], ['fogo', 'Resistência a fogo'], ['frio', 'Resistência a frio'], ['raio', 'Resistência a raio'], ['caos', 'Resistência a caos'], ['Str', 'Força'], ['Dex', 'Destreza'], ['Int', 'Inteligência'], ['espirito', 'Espírito livre']].map(([k, nome, pct]) => { const a = m.antes[k], b = m.depois[k], s = pct ? '' : /^[a-z]+$/.test(k) && k !== 'espirito' ? '%' : '';
        return h('tr', {}, h('td', {}, nome), h('td', {}, num(a) + s), h('td', {}, num(b) + s), h('td', {}, a === b ? 'igual' : pct ? sinal(Math.round(1000 * (b / Math.max(1, a) - 1)) / 10) : (b > a ? '+' : '') + num(b - a))); }))) : null,
      m.antes && m.depois && m.depois.caos < m.antes.caos && (e.vida1 || m.pontos.ordem.includes('Chaos Inoculation')) ? h('p', {}, h('small', {}, 'A resistência a caos cai, mas não faz falta: Chaos Inoculation deixa você imune a caos.')) : null,
      e.suportes.length ? h('p', {}, h('b', {}, 'Gemas para ter antes da troca: '), `${e.gema} com ${e.suportes.join(', ')}.`) : null,
      antes ? h('p', {}, etiqueta('info', 'Dá para trocar antes'), ` Já com ${antes.nome}, a build nova rende mais no equilíbrio: ${par(antes.nova)}, contra ${par(antes.farm)}. Mas ainda perde defesa.`) : null,
      depois.length && K > 0 ? h('p', {}, h('small', {}, `Depois da troca, siga com ${depois.length === 1 ? 'a peça que falta' : `as ${depois.length} peças que faltam`} na lista abaixo.`)) : null);
  }
  // Endgame: a campanha segue o caminho fácil; depois a árvore se redistribui pagando ouro. Esta aba mostra a build mais forte
  // da ascensão com itens de topo (sem olhar o preço), o que mudar para chegar nela e a ordem de troca das peças.
  function abaEndgame(guia) {
    buscarPrecos();
    const e = guia.endgame, num = v => Math.round(v || 0).toLocaleString('pt-BR');
    const lista = (t, l) => l.length ? [h('h3', {}, t), h('ul', {}, l.map(x => h('li', {}, x)))] : [];
    return [
      h('section', { class: 'painel' }, h('h2', {}, 'Campanha e endgame'),
        e.mesma
          ? h('p', {}, `Esta já é a build mais forte da ${guia.ascensao} no endgame. Termine a campanha com ela e, depois, troque as peças na ordem abaixo até chegar em ${num(e.dps)} de dano por segundo e ${num(e.ehp)} de vida efetiva.`)
          : h('p', {}, `Termine a campanha com esta build: ela é a mais fácil de levar até o fim. No endgame, a mais forte da ${guia.ascensao} é `, h('b', {}, `${e.gema} com ${e.arma.charAt(0).toLowerCase() + e.arma.slice(1)}`),
            `: ${num(e.dps)} de dano por segundo e ${num(e.ehp)} de vida efetiva com os melhores itens${e.esta ? ` (esta build, com os mesmos itens, chega a ${num(e.esta.dps)} e ${num(e.esta.ehp)})` : ''}. A árvore se redistribui pagando ouro, ponto por ponto: não precisa de personagem novo.`),
        h('p', {}, h('small', {}, 'Os números são do Path of Building com a melhor peça possível em cada espaço, rara ou única, e os atributos no máximo. O preço não conta: a ordem de troca abaixo deixa você subir aos poucos, começando pelo que mais rende.'))),
      e.mesma ? null : h('section', { class: 'painel' }, h('h2', {}, 'O que mudar no endgame'),
        h('p', {}, `Arma: ${e.arma}. Habilidade principal: ${e.gema}${e.suportes.length ? `, com ${e.suportes.join(', ')}` : ''}.`),
        ...lista('Pontos da árvore para tirar', e.tirar), ...lista('Pontos da árvore para pôr', e.por),
        ...lista('Ascensão: tirar', e.ascTirar), ...lista('Ascensão: pôr', e.ascPor),
        h('p', {}, h('small', {}, `Ao todo mudam ${e.pontosMudam} pontos da árvore, contando os pequenos do caminho. Redistribua com o ouro do personagem, num dos NPCs que reembolsam pontos.`))),
      painelMigracao(guia, e),
      e.escada.length ? h('section', { class: 'painel' }, h('h2', {}, 'Do econômico ao máximo'),
        h('p', {}, 'Troque uma peça por vez, nesta ordem: cada uma é a que mais sobe a build naquele momento. Os números são o total ganho até ali.'),
        h('ol', {}, e.escada.map(x => h('li', {}, h('b', {}, x.slot), x.unico ? [': ', h('b', {}, x.unico), ` (item único, ${x.base}): `] : ` (item raro, ${x.base}): `, x.linhas.join('; '), '. ',
          x.naoLidas.length ? h('small', {}, `O cálculo não conta esta parte do item, leia antes de comprar: ${x.naoLidas.join('; ')}. `) : null, h('small', {}, `Até aqui: ${x.dano >= 0 ? '+' : ''}${fmt(x.dano)}% de dano, ${x.defesa >= 0 ? '+' : ''}${fmt(x.defesa)}% de vida efetiva.`),
          // A busca pede as três primeiras linhas (as que mais renderam, na ordem em que a conta as escolheu): a peça inteira no máximo não existe à venda.
          x.unico ? buscarItem(x.slotEn, { nome: x.unico, base: x.base, linhas: x.linhas, busca: x.busca, nivelBusca: 90, valorInicial: precoDe({ nome: x.unico }) === null ? 500 : 0 }, false, precoDe({ nome: x.unico }) || 0, null, 'endgame-' + x.slotEn)
            : buscarItem(x.slotEn, { nome: x.base, base: x.base, tipo: x.tipo, sub: x.sub, linhas: x.linhas.slice(0, 3), nivelBusca: 90 }, true, 0, null, 'endgame-' + x.slotEn))))) : null,
      e.linhagem ? h('section', { class: 'painel' }, h('h2', {}, 'Suportes de linhagem'), h('p', {}, `Por último, troque estes suportes de ${e.gema}. São raros e caros, e só cabe um de cada. Juntos somam ${e.linhagem.dano}% de dano.`), h('ul', {}, e.linhagem.trocas.map(t => h('li', {}, h('b', {}, t.entra), ' no lugar de ', t.sai)))) : null,
      e.aviso ? h('p', {}, etiqueta('info', 'Atenção'), ' ', e.aviso, e.ordemAcertada ? ' A ordem dos pontos foi acertada: a árvore final é a mesma.' : '') : null,
      e.ranking.length ? h('section', { class: 'painel' }, h('h2', {}, 'As mais fortes desta ascensão no endgame'),
        h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['Habilidade', 'Arma', 'Dano/s', 'Vida efetiva'].map(t => h('th', {}, t)))),
          h('tbody', {}, e.ranking.map(r => h('tr', {}, [r.gema, r.arma, num(r.dps), num(r.ehp)].map(t => h('td', {}, t))))))) : null
    ];
  }
  function abaConjuntos(guia, p) {
    const ac = analiseConjuntos(guia, p);
    if (!ac) return [h('section', { class: 'painel' }, h('h2', {}, 'Conjuntos de armas'), h('p', {}, 'Este guia ainda não tem variações de conjunto de armas.'))];
    const maxValor = Math.max(1, ...ac.resultados.flatMap(v => [v.valor.mapas, v.valor.chefes]));
    const ordem = [...ac.resultados].sort((a, b) => ((b === ac.melhor) - (a === ac.melhor)) || (b.disponivel - a.disponivel) || (b.valida - a.valida) || (b.pontuacao - a.pontuacao));
    const campoSegunda = h('select', { 'aria-label': 'Segunda besta', onchange: e => { if (['talvez', 'sim', 'nao'].includes(e.target.value)) p.segundaArma = e.target.value; desenhar(); } },
      [['talvez', 'Ainda não sei'], ['sim', 'Sim, tenho ou vou comprar'], ['nao', 'Não, só uma']].map(([v, t]) => h('option', { value: v, selected: p.segundaArma === v }, t)));
    const campoPontos = h('input', { type: 'number', inputmode: 'numeric', min: 0, max: 100, step: 1, value: p.pontosConjunto === null ? '' : p.pontosConjunto, placeholder: 'automático: ' + ac.pc.pontos, 'aria-label': 'Pontos de conjunto de armas',
      onchange: e => { const t = e.target.value; if (t === '') p.pontosConjunto = null; else { const n = Math.round(Number(t)); if (Number.isFinite(n)) p.pontosConjunto = Math.min(100, Math.max(0, n)); } desenhar(); } });
    const campoFoco = h('select', { 'aria-label': 'Foco no endgame', onchange: e => { if (FOCOS.some(f => f[0] === e.target.value)) p.foco = e.target.value; desenhar(); } },
      FOCOS.map(([v, t]) => h('option', { value: v, selected: p.foco === v }, t)));
    const barra = (rotulo, v, cls) => [h('span', {}, rotulo), h('div', { class: 'barra ' + cls }, h('i', { style: null, 'data-w': v })), h('b', {}, fmt(v))];
    const cartao = v => {
      const melhor = v === ac.melhor;
      const el = h('div', { class: 'variante' + (melhor ? ' melhor' : '') + (v.valida ? '' : ' invalida') },
        h('div', { class: 'linha-item' }, h('div', {},
          h('h3', {}, v.nome, ' ', melhor ? etiqueta('ok', 'Recomendada') : !v.valida ? etiqueta('erro', 'Não funciona') : !v.disponivel ? etiqueta('aviso', 'Precisa de 2ª besta') : etiqueta('info', 'Válida'), v.padrao ? ' ' : '', v.padrao ? etiqueta('info', 'padrão do guia') : null),
          h('p', {}, v.resumo)),
          h('button', { 'aria-pressed': ac.vista === v ? 'true' : 'false', onclick: () => { p.variante = v.id; desenhar(); } }, ac.vista === v ? 'Na árvore ✓' : 'Ver na árvore')),
        h('div', { class: 'barras' }, barra('Mapas', v.valor.mapas, 'mapas'), barra('Chefes', v.valor.chefes, 'chefes')),
        h('p', {}, `Nota com o seu foco: `, h('b', {}, fmt(v.pontuacao)), v.custoExtra ? ` · custo extra: ${v.custoExtra.texto}` : ' · sem custo extra'),
        v.conjuntos.map(c => h('div', { class: 'achado' },
          h('b', {}, `Conjunto ${c.nome} · ${c.arma}`), c.usos ? ` · usado em ${c.usos.join(' e ')}` : '', ` · ${c.rota.gasto} de ${ac.pontos} pontos`,
          h('p', {}, c.habilidades === 'todas' ? 'Habilidades: todas, sem conjunto fixo.' : 'Habilidades presas a este conjunto: ' + c.habs.join(', ') + '.'),
          h('div', { class: 'caminho' }, c.rota.passos.map((s, i) => [i ? ' · ' : '', h('span', { class: s.erro ? '' : s.cabe ? 'alvo' : 'depois' }, s.nome + (s.erro ? ' (erro)' : s.cabe ? ` +${s.custo}` : ' (sem pontos)'))])))),
        v.achados.filter(a => a.nivel !== 'info').map(a => h('p', {}, etiqueta(a.nivel, NOME_NIVEL[a.nivel]), ' ', a.texto)),
        (v.cuidados || []).length ? h('ul', {}, v.cuidados.map(t => h('li', {}, t))) : null);
      el.querySelectorAll('.barra i').forEach(i => { i.style.width = Math.round(Number(i.dataset.w) / maxValor * 100) + '%'; });
      return el;
    };
    return [
      h('section', { class: 'painel destaque' },
        h('small', { class: 'ouro' }, 'ENDGAME · CONJUNTOS DE ARMAS'),
        h('h1', {}, ac.veredito),
        h('p', {}, 'No jogo você tem dois conjuntos de armas (I e II). Os pontos de passiva das missões (2 por missão, 24 nos seis atos) podem ficar na árvore principal ou ser distribuídos de um jeito diferente em cada conjunto. O app testa as maneiras de usar isso nesta build e compara o valor das passivas que ficam ativas nos mapas e nos chefes.'),
        h('div', { class: 'controles-linha' },
          h('label', {}, 'Pontos de conjunto (o número do jogo)', campoPontos),
          h('label', {}, 'Foco no endgame', campoFoco),
          h('label', {}, 'Vai ter uma segunda besta?', campoSegunda)),
        h('p', {}, ac.pc.estimado ? `Você tem ${ac.pc.total} pontos de passiva (${textoPontos(p)}). A árvore principal do guia usa ${ac.pc.custoPrincipal}. Sobram ${ac.pc.livres}, e os conjuntos podem usar até ${ac.pc.missao} (os pontos de missão): ${ac.pc.pontos} pontos de conjunto.` : `Usando os ${ac.pc.pontos} pontos de conjunto que você informou.`),
        ac.pc.estimado && ac.pc.pontos < 6 ? h('p', {}, etiqueta('aviso', 'Poucos pontos'), ' A árvore principal usa quase todos os seus pontos. Com tão poucos pontos de conjunto, especializar conjuntos quase não muda nada: o app recomenda um conjunto só.') : null),
      h('section', { class: 'painel' }, h('h2', {}, 'Comparação'),
        h('p', {}, 'Cada habilidade pode ficar presa a um conjunto: quando você a usa, o jogo troca de arma sozinho e valem as passivas daquele conjunto. A nota soma, para cada habilidade, a parte do dano dela (mapas e chefes) vezes o valor das passivas do conjunto dela, com o peso do seu foco, e desconta um pouco por troca de arma no combo. Não é simulação de dano.'),
        ac.melhorUmaArma && ac.melhor !== ac.melhorUmaArma ? h('p', {}, etiqueta('info', 'Só uma besta?'), ` A melhor opção é "${ac.melhorUmaArma.nome}" (nota ${fmt(ac.melhorUmaArma.pontuacao)}).`) : null,
        ordem.map(cartao)),
      h('details', { class: 'painel' }, h('summary', {}, `De onde vêm os pontos de conjunto (${ac.pc.missao} até agora)`),
        h('p', {}, 'São os pontos de passiva das missões. O jogo deixa usar cada um deles na árvore principal ou nos conjuntos de armas: o que a árvore principal usa não sobra para os conjuntos.'),
        h('ul', {}, M.lista.filter(q => q.passivas).map(q => h('li', {}, `${M.nomesAto[q.ato]}: ${q.zona} — ${q.acao} · +${q.passivas}`))),
        linkExterno(M.fonte, 'PoE2DB ↗'))
    ];
  }

  function abaEquip(guia, p) {
    const idx = faseDoNivel(guia, p.nivel), f = guia.fases[idx];
    const cp = planoCompras(guia, p);
    const ST = { tenho: ['ok', 'Já tenho'], nivel: ['info', 'Nível insuficiente'], comprar: ['ok', 'Cabe no saldo'], guardar: ['aviso', 'Guardar dinheiro'], depois: ['info', 'Depois da peça essencial'], falta: ['aviso', 'Falta dinheiro'] };
    const soma = k => (guia.conjunto || []).filter(i => i[k] !== undefined).reduce((s, i) => s + (i[k] || 0), 0);
    return [
      Array.isArray(f.itens) ? h('section', { class: 'painel' }, h('h2', {}, 'O que procurar agora'), h('ul', {}, f.itens.map(it => h('li', {}, h('b', {}, it.slot + ': '), it.o_que)))) : null,
      blocoInvestimento(guia, p),
      ...blocosItens(guia),
      !guia.conjunto ? null : h('div', { class: 'grade' },
        h('section', { class: 'painel' }, h('h2', {}, 'Conjunto final de referência'),
          h('p', {}, 'Preços de uma cotação histórica (17/12/2026), não ofertas disponíveis. Confira no mercado oficial e edite o preço. Marcar "já tenho" não mexe no seu saldo.'),
          cp.lista.map(it => h('div', { class: 'linha-item' },
            h('input', { type: 'checkbox', checked: !!p.tenho[it.slot], 'aria-label': 'Já tenho ' + it.nome, onchange: e => { if (e.target.checked) p.tenho[it.slot] = true; else delete p.tenho[it.slot]; desenhar(); } }),
            h('div', {}, h('small', { class: 'ouro' }, it.slot + (it.essencial ? ' · essencial' : '') + (it.provisao ? ' · provisão' : '')), h('br'), h('b', {}, it.nome), ' ', etiqueta(ST[it.st][0], it.st === 'nivel' ? 'Nível ' + it.nivel : ST[it.st][1]), h('p', {}, it.desc)),
            h('label', {}, 'Div', h('input', { class: 'preco', type: 'number', min: 0, step: 0.1, value: it.preco, 'aria-label': 'Preço de ' + it.nome,
              onchange: e => { const t = e.target.value; if (t === '') delete p.precos[it.slot]; else { const n = Number(t); if (Number.isFinite(n) && n >= 0) p.precos[it.slot] = Math.round(n * 100) / 100; } desenhar(); } }))))),
        h('aside', { class: 'painel destaque' }, h('h2', {}, 'Seu dinheiro'),
          h('div', { class: 'numeros' }, h('div', {}, h('b', {}, fmt(p.saldo)), 'Div agora'), h('div', {}, h('b', {}, fmt(cp.falta)), 'Div faltam no plano'), h('div', {}, h('b', {}, fmt(cp.sobra)), 'Div sobram após as compras sugeridas')),
          h('p', {}, cp.pendenteEssencial ? `Guarde dinheiro para ${cp.pendenteEssencial.nome}: a peça essencial vem primeiro.` : cp.proxima ? `Próxima compra: ${cp.proxima.nome}.` : 'Nada a comprar com o saldo atual.'),
          h('p', {}, 'Campo de preço vazio volta ao preço de referência.'),
          h('h3', {}, 'Soma do conjunto (nove peças)'),
          h('div', { class: 'numeros' }, h('div', {}, h('b', {}, '+' + fmt(soma('vida'))), 'vida'), h('div', {}, h('b', {}, '+' + fmt(soma('for'))), 'Força'), h('div', {}, h('b', {}, fmt(soma('fogo')) + '/' + fmt(soma('frio')) + '/' + fmt(soma('raio'))), 'res. fogo/frio/raio'), h('div', {}, h('b', {}, fmt(soma('caos'))), 'res. caos')),
          h('p', {}, 'Resistências somadas dos itens, antes das penalidades da campanha. O máximo útil é 75%.'),
          linkExterno('https://pathofexile2.com/trade/search/poe2/Conquerors%20of%20Wraeclast', 'Mercado oficial ↗')))
    ];
  }

  function abaConflitos(guia, p) {
    const idx = faseDoNivel(guia, p.nivel);
    const todos = achadosDoGuia(guia, p);
    const ordem = { erro: 0, aviso: 1, info: 2 };
    const da = todos.filter(a => a.faseIdx === idx).sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
    const outras = todos.filter(a => a.faseIdx !== idx && a.nivel !== 'info');
    const item = a => h('div', { class: 'achado' }, etiqueta(a.nivel, NOME_NIVEL[a.nivel]), ' ', h('b', {}, a.titulo), h('p', {}, a.texto));
    return [
      h('section', { class: 'painel' }, h('h2', {}, 'Verificação automática · fase ' + (idx + 1)),
        h('p', {}, 'O app confere cada suporte contra a habilidade (tipo, tags, elemento), categorias repetidas, nível das gemas, Espírito e a rota da árvore, usando os textos do PoE2DB.'),
        da.length ? da.map(item) : h('p', {}, etiqueta('ok', 'Nada encontrado'), ' Nenhum conflito nesta fase.'),
        outras.length ? [h('h3', {}, 'Outras fases'), outras.map(item)] : null),
      h('section', { class: 'painel' }, h('h2', {}, 'Interações da build'),
        (guia.interacoes || []).map(it => h('div', { class: 'achado' }, etiqueta(it.status === 'testar' ? 'testar' : it.tipo === 'sinergia' ? 'ok' : 'aviso', it.status === 'testar' ? 'Testar no jogo' : NOME_NIVEL[it.tipo]), ' ', h('b', {}, it.titulo), h('p', {}, it.texto), h('div', {}, (it.fontes || []).map(u => [linkExterno(u, 'Fonte ↗'), ' '])))))
    ];
  }

  // Summon Squire, da Knight: outro jeito de jogar. Regras do PoE2DB (texto da habilidade); sem número de dano, porque o Path of Building não simula o escudeiro.
  function abaEscudeiro() {
    const li = (t, x) => h('li', {}, h('b', {}, t + ' '), x), en = t => h('small', { lang: 'en' }, t);
    return [
      h('section', { class: 'painel destaque' }, h('h2', {}, 'Outro jeito de jogar de Knight: o escudeiro luta por você'),
        h('p', { class: 'grande' }, 'Você chama um companheiro com ', h('b', {}, 'Summon Squire'), ', dá armas e habilidades para ele e monta a sua build para deixá-lo mais forte.'),
        h('p', {}, etiqueta('aviso', 'Dano não calculado'), ' O Path of Building ainda não simula o escudeiro. Por isso ele não entra na disputa de melhor build, e aqui não há número de dano.')),
      h('section', { class: 'painel' }, h('h2', {}, 'Como montar'), h('ol', { class: 'combo' },
        li('Pegue o ponto Esteemed Mentor.', 'Fica na ascensão Knight e custa 2 pontos: Companion Damage, que dá 15% de dano aumentado aos companheiros, e depois Esteemed Mentor, que libera o Summon Squire.'),
        li('Equipe o escudeiro.', 'Os itens dele entram no painel de habilidades do jogo. A arma tem de ser de combate corpo a corpo, e talismã não vale. Habilidades que vêm nos itens dele não funcionam.'),
        li('Encaixe habilidades nele.', 'Só valem ataques corpo a corpo, gritos de guerra e marcas. Todas precisam servir na arma que ele segura.'),
        li('Use habilidades diferentes.', 'Ele causa 20% mais dano para cada habilidade diferente que usou nos últimos 8 segundos. Duas ou três que se ajudam valem mais que uma só.'),
        li('Confira os atributos dele.', 'Cada gema encaixada dá 25 do atributo que ela pede, ou o dobro se pedir um só. Subir o nível do Summon Squire dá mais. Ele fica sempre um nível abaixo de você.'))),
      h('section', { class: 'painel' }, h('h2', {}, 'Exemplo de habilidades com adaga'), h('ul', {},
        li('Viper Strike:', 'envenena o alvo.'), li("Viper's Bite:", 'transforma esse veneno em um mais forte. Se o alvo estiver muito envenenado, chama uma serpente que bate duas vezes.'), li('Shroud:', 'cega os inimigos por perto e conta como a terceira habilidade diferente.'))),
      h('section', { class: 'painel' }, h('h2', {}, 'O que procurar nos seus itens'), h('p', {}, 'Os seus bônus de ataque não passam para ele. Procure linhas que falam de aliados, lacaios ou companheiros:'), h('ul', {},
        li('Aliados na sua presença:', ['dano, crítico e velocidade de ataque, comuns em cetro. ', en('Allies in your Presence…')]), li('Lacaios:', ['dano e crítico. ', en('Minions deal… · Minions have…')]), li('Companheiros:', en('Companions deal… · Companions in your Presence…')),
        li('Área de presença:', ['ele precisa estar dentro dela para receber os bônus. ', en('increased Presence Area of Effect')])), h('p', {}, 'Estandartes e maldições também ajudam, porque valem para ele.')),
      h('section', { class: 'painel' }, h('h2', {}, 'Se ele cair'), h('p', {}, 'Ele revive sozinho depois de um tempo. Também sofre 80% menos dano e tem 30% a mais em todas as resistências elementais. Vida máxima aumentada vira resistência a dano para ele.')),
      h('p', {}, h('small', {}, 'Regras do texto da habilidade no PoE2DB. As outras abas deste guia são da build calculada, que não usa o escudeiro.'))];
  }

  // A build explicada para quem nunca jogou: como a luta acontece e o que cada peça faz, por que está ali e o que se perde sem ela.
  function abaExplica(guia) {
    const x = guia.explica;
    const peca = (q, gema) => h('li', { class: 'peca' }, h('div', {}, gema ? icone(q.nome, true) : null, h('b', {}, q.nome), q.papel ? [' ', h('span', { class: 'etiqueta ' + (q.papel === 'Dano' ? 'e-aviso' : q.papel === 'Defesa' ? 'e-info' : 'e-ok') }, q.papel)] : null),
      q.faz.length > 1 ? h('ul', {}, q.faz.map(t => h('li', {}, t))) : h('p', {}, q.faz[0]), q.porque ? h('p', {}, h('b', {}, 'Por que está aqui: '), q.porque) : null, q.sem ? h('p', { class: 'sem' }, q.sem) : null,
      Array.isArray(q.outras) && q.outras.length ? h('details', {}, h('summary', {}, 'Por que não as outras'), h('ul', {}, q.outras.map(t => h('li', {}, t)))) : null);
    return [
      h('section', { class: 'painel destaque' }, h('h2', {}, 'A build em poucas palavras'), h('p', { class: 'grande' }, x.frase), h('p', {}, x.defesa)),
      h('section', { class: 'painel' }, h('h2', {}, 'Como a luta acontece'), h('ol', { class: 'combo' }, x.passos.map(s => h('li', {}, h('b', {}, s.titulo + '. '), s.texto))),
        x.avisos.length ? h('ul', {}, x.avisos.map(a => h('li', {}, a))) : null),
      lista(x.correntes).length ? h('section', { class: 'painel explica' }, h('h2', {}, 'Como as peças se ajudam'), h('p', {}, 'Uma peça causa um efeito e outra aproveita. Se você tirar uma das pontas, a outra perde força.'),
        h('ul', { class: 'pecas' }, x.correntes.map(c => h('li', { class: 'peca' }, h('b', {}, c.titulo), h('p', {}, c.faz), h('p', {}, h('b', {}, 'Vem de: '), c.quem, '.', c.usa ? [h('br'), h('b', {}, 'Quem aproveita: '), c.usa, '.'] : null),
          c.cuida ? h('p', {}, etiqueta('aviso', 'Atenção'), ' ', c.cuida) : null, c.vale ? h('p', { class: 'sem' }, c.vale) : null)))) : null,
      guia.gerado && perfil().arma ? blocoParceiras(combinacao(), guia.gema) : null,
      x.grupos.map((g, i) => h('details', { class: 'painel explica', open: i === 0 ? '' : null }, h('summary', {}, `${g.titulo} (${g.pecas.length})`), h('p', {}, g.intro), h('ul', { class: 'pecas' }, g.pecas.map(q => peca(q, /^(Habilidades|Suportes)$/.test(g.titulo)))))),
      x.provado ? h('p', {}, h('small', {}, 'O app mediu "sem ela" tirando uma peça de cada vez da build pronta. As porcentagens não se somam, porque as peças dependem umas das outras.')) : null,
      h('details', { class: 'painel explica' }, h('summary', {}, `Palavras do jogo (${x.palavras.length})`), h('dl', {}, x.palavras.map(w => [h('dt', {}, w.nome), h('dd', {}, w.quer)])))];
  }

  // Como o otimizador chegou nesta build: o que foi comparado e por quê.
  function abaCalculo(guia) {
    const c = guia.calculo, fmt = n => Math.round(n || 0).toLocaleString('pt-BR');
    const tabela = (linhas, cab) => h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, cab.map(x => h('th', {}, x)))),
      h('tbody', {}, linhas.map(l => h('tr', {}, l.map(x => h('td', {}, x))))));
    return [
      h('section', { class: 'painel destaque' }, h('h2', {}, 'Como o app chegou nesta build'),
        h('p', {}, `Tudo foi calculado pelo Path of Building (o mesmo programa que os jogadores usam), no nível ${c.nivel}, com ${c.pontos} pontos de passiva (nível + missões) e 8 de ascensão.`),
        h('ol', {},
          h('li', {}, 'Cada habilidade de dano do jogo foi testada com cada arma que ela aceita.'),
          h('li', {}, `As habilidades da arma escolhida foram testadas com os nós da ascensão ${guia.ascensao}, para medir a sinergia.`),
          h('li', {}, 'As melhores passaram pela otimização completa: ascensão, árvore inteira e 5 suportes. Cada ponto vai para o maior ganho de dano e defesa.'),
          h('li', {}, 'Com a build pronta, o app testou os itens únicos, as joias únicas, as passivas do amuleto e um segundo conjunto de armas.'),
          h('li', {}, 'Em cada fase, a árvore é o começo da ordem calculada. A sua habilidade entra assim que é liberada; antes disso, vale a melhor da mesma arma.')),
        h('p', {}, `Resultado: ${fmt(c.dps)} de dano por segundo contra chefe e ${fmt(c.ehp)} de vida efetiva.`)),
      c.vida1 ? h('section', { class: 'painel' }, h('h2', {}, 'Esta build joga com 1 de vida'), h('ul', {}, c.vida1.map(t => h('li', {}, t))))
        : c.semVida1 ? h('section', { class: 'painel' }, h('h2', {}, 'E com 1 de vida (Chaos Inoculation)?'), h('p', {}, c.semVida1 === 'custo' ? `Não dá com ${guia.gema}: a ${guia.ascensao} paga as habilidades com vida, e 1 de vida não cobre o custo.` : `O app montou o pacote inteiro${c.semVida1.gema !== guia.gema ? ` com ${c.semVida1.gema}` : ''}: ${fmt(c.semVida1.dps)} de dano e ${fmt(c.semVida1.ehp)} de vida efetiva${c.semVida1.esta ? `, contra ${fmt(c.semVida1.esta.dps)} e ${fmt(c.semVida1.esta.ehp)} desta build, as duas com os efeitos de Espírito e a maldição ligados` : ''}. ${c.semVida1.perto ? porPouco : 'No equilíbrio entre dano e defesa, a versão com vida ficou na frente.'}`)) : null,
      (OPC.melhores[guia.classe + '/' + guia.ascensao] || []).length ? h('section', { class: 'painel' }, h('h2', {}, `Todas as armas de ${guia.ascensao}`), h('p', {}, 'A melhor habilidade de cada arma, da melhor para a pior no equilíbrio entre dano e defesa.'),
        tabela(OPC.melhores[guia.classe + '/' + guia.ascensao].map(m => [OPC.armas[m.arma].nome, m.gema, fmt(m.dps), fmt(m.ehp), h('button', { onclick: () => { const p = perfil(); p.arma = m.arma; p.gema = '*'; estado.aba = 'agora'; montarEscolha(); desenhar(); window.scrollTo({ top: 0 }); } }, 'Ver')]), ['Arma', 'Habilidade', 'Dano/s', 'Vida efetiva', ''])) : null,
      (() => { const o = (OPC.objetivos || {})[guia.classe + '/' + guia.ascensao], R = OPC.objetivosRegra; if (!o) return null; // a melhor para cada objetivo, entre todas as armas
        return h('section', { class: 'painel' }, h('h2', {}, `A melhor de ${guia.ascensao} para cada objetivo`), h('p', {}, 'Só entram builds que passaram pela conta inteira.'),
          tabela(['chefe', 'rajada', 'mapas', 'sobrevivencia', 'equilibrio'].filter(k => o[k]).map(k => [h('b', {}, R[k].nome), o[k].gema + (o[k].vida1 ? ' · vida 1' : ''), o[k].nomeArma, fmt(o[k].dps), fmt(o[k].ehp), R[k].regra]), ['Objetivo', 'Habilidade', 'Arma', 'Dano/s', 'Vida efetiva', 'Como foi escolhida']),
          h('p', {}, h('small', {}, R.mapas.estimado))); })(),
      h('section', { class: 'painel' }, h('h2', {}, 'Finalistas (otimização completa)'), h('p', {}, 'Todas medidas com os efeitos de Espírito e a maldição ligados, por isso o dano pode ser maior que o do resultado acima.'),
        tabela(c.finais.map(f => [f.gema + (f.vida1 ? ' · vida 1' : ''), f.arma, fmt(f.dps), fmt(f.ehp)]), ['Habilidade', 'Arma', 'Dano/s', 'Vida efetiva'])),
      c.decisoes && c.decisoes.length ? h('details', { class: 'painel' }, h('summary', {}, `Por que as outras ficaram de fora (${c.decisoes.length} avaliadas)`),
        tabela(c.decisoes.map(d => [d.gema + (d.vida1 ? ' · vida 1' : ''), { avaliada: 'Conta inteira', impossivel: 'Não funciona', pendente: d.testar ? 'Vale testar' : 'Só a prévia' }[d.estado] || d.estado, d.motivo]), ['Habilidade', 'Até onde foi', 'Motivo'])) : null,
      h('section', { class: 'painel' }, h('h2', {}, 'Triagem com a ascensão'),
        tabela(c.triagem.map(f => [f.gema, f.arma, fmt(f.dps)]), ['Habilidade', 'Arma', 'Dano/s (sem árvore)'])),
      c.alternativas && c.alternativas.length ? h('section', { class: 'painel' }, h('h2', {}, 'Habilidades de área na árvore final'),
        tabela(c.alternativas.map(f => [f.gema, f.arma, fmt(f.dps), f.mesmaArma ? 'mesma arma' : 'outro conjunto de armas']), ['Habilidade', 'Arma', 'Dano/s', 'Como usar']),
        guia.conjunto2 ? null : h('p', {}, c.conjunto ? `Vale um segundo conjunto de armas: ${c.conjunto.arma} com ${c.conjunto.gema}.` : 'Nenhuma arma diferente rendeu 10% a mais: fica uma arma só.')) : null,
      h('section', { class: 'painel' }, h('h2', {}, 'Limites do cálculo'),
        h('ul', {},
          h('li', {}, 'Os itens são modelos (arma rara comum, vida e resistências fechadas). Itens melhores mudam os números, mas raramente a ordem das builds.'),
          h('li', {}, 'O dano é contra um chefe; a limpeza de mapas é estimada pelas habilidades de área.'),
          h('li', {}, 'Buffs que só agem ao matar ou com condições especiais (como os Heralds) não entram no número; o guia os sugere e marca para conferir no jogo.'),
          h('li', {}, 'O nível de liberação dos suportes é estimado pelo tier da gema.')))
    ];
  }

  function telaCalculo() {
    const p = perfil(), d = pedidos.get(chavePedido()) || { estado: 'carregando' };
    const titulo = `${estado.asc} · ${OPC.armas[p.arma].nome}${p.gema === '*' ? '' : ' · ' + p.gema}`;
    const pedir = () => { const k = chavePedido(); pedidos.set(k, { estado: 'fila', segundos: 0 }); desenhar(); consultar(k, combinacao(), true); };
    if (d.estado === 'carregando') return [h('section', { class: 'painel destaque' }, h('h1', {}, titulo), h('p', {}, 'Abrindo a build…'))];
    if (d.estado === 'fila' || d.estado === 'calculando') return [h('section', { class: 'painel destaque' }, h('h1', {}, titulo), h('h3', {}, d.estado === 'fila' ? 'Na fila para calcular…' : `Calculando há ${d.segundos} segundos…`),
      h('progress', { max: 1200, value: Math.min(1180, d.segundos || 0), 'aria-label': 'Progresso estimado' }), h('p', {}, 'Leva de 10 a 20 minutos. O app está testando ascensão, árvore, suportes, itens únicos, joias e set secundário. Pode mexer em outra build enquanto isso; esta fica guardada.'))];
    return [h('section', { class: 'painel destaque' }, h('h1', {}, titulo),
      d.estado === 'erro' ? h('p', {}, etiqueta('erro', 'Não deu certo'), ' ', d.erro) : h('p', {}, 'Esta combinação ainda não foi calculada. O app monta tudo para ela: árvore do nível 1 ao 90, suportes, itens, únicos que combinam e set secundário.'),
      h('button', { class: 'principal', onclick: pedir }, d.estado === 'erro' ? 'Tentar de novo' : 'Montar esta build (10 a 20 minutos)'))];
  }

  function semGuia() {
    const cls = A.classes.find(c => c.nome === estado.classe);
    const asc = cls && cls.ascensoes.find(a => a.nome === estado.asc);
    const nos = asc ? Object.keys(A.nos).filter(id => A.nos[id].a === asc.id && (A.nos[id].f & 1)) : [];
    const disponiveis = GUIAS.map(g => g.classe + ' / ' + g.ascensao).join(', ');
    return [h('section', { class: 'painel destaque' }, h('h1', {}, estado.classe + ' · ' + estado.asc),
      h('p', {}, 'Ainda não há guia para esta ascensão. Guias prontos: ' + disponiveis + '.'),
      h('button', { onclick: () => { estado.classe = GUIAS[0].classe; estado.asc = GUIAS[0].ascensao; montarEscolha(); desenhar(); } }, 'Abrir o guia piloto')),
    h('section', { class: 'painel' }, h('h2', {}, 'Nós da ascensão (dados reais do patch ' + A.patch + ')'),
      nos.map(id => h('div', { class: 'achado' }, h('b', {}, A.nos[id].n), h('p', {}, A.nos[id].s.join(' · ')))))];
  }

  // ---------- minha build: lê o personagem e mostra o que mudar ----------
  const mudancas = new Map(); // pedido -> { estado, mudanca, segundos, erro }
  const milhar = v => Math.round(v || 0).toLocaleString('pt-BR');
  const lista = v => Array.isArray(v) ? v : [];
  const avisoNinja = (...c) => $('ninja-estado').replaceChildren(...c.flat().filter(Boolean));
  function personagemValido(p) {
    return p && typeof p === 'object' && /^[0-9a-f]{16}$/.test(p.id) && classesValidas().some(c => c.nome === p.classe) && Number.isFinite(p.nivel) && Array.isArray(p.habilidades) && Array.isArray(p.itens) && Array.isArray(p.nos);
  }
  const habPrincipal = p => p.habilidades.find(x => x.principal) || [...p.habilidades].sort((a, b) => b.dps - a.dps)[0];
  function mostrarPersonagem() {
    if (!meu) { avisoNinja(); return; }
    avisoNinja(h('p', { class: 'lido' }, etiqueta('ok', 'Build lida'), ' ', h('b', {}, meu.nome), ` · ${meu.classe} ${meu.ascensao || 'sem ascensão'} · nível ${meu.nivel} `,
      h('button', { type: 'button', class: 'miudo', onclick: () => { lido = meu = null; estado.personagem = null; $('link-ninja').value = ''; tudo(); } }, 'Trocar personagem')));
  }
  // Cada caminho guarda as próprias escolhas: classe, ascensão, arma e habilidade.
  function usarModo(modo) {
    if (estado.modo) estado.sel[estado.modo] = { classe: estado.classe, asc: estado.asc, id: meu ? meu.id : null };
    estado.modo = modo; meu = Object.hasOwn(ABAS_LIDO, modo) ? lido : null; precos = null; pedindoPrecos = false;
    const s = estado.sel[modo];
    if (meu && (!s || s.id !== meu.id)) escolhasDoPersonagem();
    else if (s) { estado.classe = s.classe; estado.asc = s.asc; }
  }
  function escolhasDoPersonagem() {
    const cls = A.classes.find(c => c.nome === meu.classe), hp = habPrincipal(meu), tem = Object.hasOwn(OPC.armas, meu.arma);
    estado.classe = meu.classe; estado.asc = cls.ascensoes.some(a => a.nome && a.nome === meu.ascensao) ? meu.ascensao : cls.ascensoes.find(a => a.nome).nome;
    estado.perfis[chavePerfil()] = Object.assign(PERFIL_PADRAO(), { nivel: Math.min(100, Math.max(1, Math.round(meu.nivel))), pontos: Number.isInteger(meu.pontos) ? meu.pontos : null, arma: tem ? meu.arma : null, gema: hp && tem ? hp.gema : '*' });
    estado.sel[estado.modo] = { classe: estado.classe, asc: estado.asc, id: meu.id }; estado.abaLido = 'resumo';
  }
  function tudo() { mostrarPersonagem(); montarEntrada(); montarEscolha(); desenhar(); }
  function receberPersonagem(p) {
    if (!personagemValido(p)) throw new Error('personagem');
    lido = p; estado.personagem = p.id; precos = null; precosTudo = null; pedindoPrecos = false;
    if (Object.hasOwn(ABAS_LIDO, estado.modo)) { meu = p; const s = estado.sel[estado.modo]; if (!s || s.id !== p.id) escolhasDoPersonagem(); }
    tudo();
  }
  // As três opções no topo. Escolhida uma, as outras encolhem e só aparecem os campos dela.
  function montarEntrada() {
    const modo = estado.modo, m = MODOS[modo];
    $('entrada').className = 'entrada' + (modo ? ' escolhida' : '');
    $('entrada').replaceChildren(modo ? '' : h('h1', {}, 'O que você quer fazer?'), h('div', { class: 'opcoes' }, Object.entries(MODOS).map(([id, x]) => h('button', { type: 'button', 'aria-pressed': modo === id ? 'true' : 'false', onclick: () => { if (estado.modo !== id) { usarModo(id); tudo(); } } }, h('b', {}, x.nome), h('span', {}, x.texto)))));
    const le = Object.hasOwn(ABAS_LIDO, modo);
    $('importar').hidden = !le; $('form-ninja').hidden = !!meu;
    if (le) { $('rotulo-link').textContent = m.rotulo; $('link-ninja').placeholder = m.exemplo; }
    $('escolha').hidden = !modo || modo === 'valor' || le && !meu;
    $('escolha').className = 'escolha modo-' + modo;
    for (const id of ['campo-classe', 'campo-asc']) $(id).hidden = modo === 'melhorar';
    for (const id of ['campo-nivel', 'campo-mais']) $(id).hidden = modo !== 'zero';
  }
  $('form-ninja').addEventListener('submit', async e => {
    e.preventDefault();
    const link = $('link-ninja').value.trim(), botao = $('ler-ninja');
    if (!link) { avisoNinja(h('p', {}, estado.modo === 'melhorar' ? 'Cole o link ou o código primeiro. No Path of Building, ele fica em Import/Export Build. O link do seu personagem no poe.ninja também serve.' : 'Cole o link primeiro. Para achar: abra poe.ninja, menu Builds, procure o seu personagem e copie o endereço da página.')); return; }
    if (location.protocol === 'file:') { avisoNinja(h('p', {}, 'Para ler builds, abra o app pelo arquivo "Abrir PQP".')); return; }
    botao.disabled = true; avisoNinja(h('p', {}, 'Lendo a sua build… leva uns 10 segundos.'));
    try {
      const r = await fetch('/api/importar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ link }) }), j = await r.json();
      if (!r.ok) avisoNinja(h('p', {}, etiqueta('erro', 'Não deu certo'), ' ', j.erro || 'Tente de novo.')); else { if (estado.modo) delete estado.sel[estado.modo]; receberPersonagem(j); }
    } catch (err) { console.error(err); avisoNinja(h('p', {}, etiqueta('erro', 'Não deu certo'), ' Não consegui ler esta build. Tente de novo.')); }
    botao.disabled = false;
  });
  function abrirGuardado() {
    if (!estado.personagem || location.protocol === 'file:') return;
    fetch('/api/personagem?id=' + estado.personagem).then(r => r.ok ? r.json() : null).then(p => { if (p) receberPersonagem(p); else { estado.personagem = null; desenhar(); } }).catch(() => { estado.personagem = null; desenhar(); });
  }

  // ---------- arma diferente: o que a pessoa quer fazer com ela ----------
  const armaConhecida = () => !!meu && Object.hasOwn(OPC.armas, meu.arma);
  function outraArma() { const p = perfil(); return armaConhecida() && !!p.arma && p.arma !== meu.arma; }
  function querSecundaria() { return outraArma() && ['mapas', 'chefe'].includes(perfil().estilo); }
  const TIPO_GEMA = { bow: /\bBow/, crossbow: /Crossbow/, spear: /Spear/, quarterstaff: /Quarterstaff/, dagger: /Dagger/, sword1: /One Hand Sword/, sword1d: /One Hand Sword/, mace1d: /One Hand Mace/, sword2: /Two Hand Sword/, mace1: /One Hand Mace/, mace2: /Two Hand Mace/, talisman: /(?:^|, )Talisman/ };
  const TIPO_NO = { bow: /\bBows?\b/, crossbow: /Crossbows?/, spear: /Spears?/, quarterstaff: /Quarterstaves|Quarterstaff/, dagger: /Daggers?/, sword1: /Swords?/, sword1d: /Swords?/, mace1d: /Maces?/, sword2: /Swords?/, mace1: /Maces?/, mace2: /Maces?/, talisman: /Talisman|Shapeshift/ };
  const noDe = id => Rota.noDaClasse(A, id, A.classes.find(c => c.nome === meu.classe));
  const nomesMec = linhas => Mecanicas.ler(linhas).map(x => x.nome.toLowerCase());
  const juntar = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
  // O que a escolha significa para a build da pessoa, tirado das peças que ela usa.
  function devolutiva(estilo) {
    const p = perfil(), hp = habPrincipal(meu), nova = OPC.armas[p.arma].nome.toLowerCase(), atual = meu.itens.find(i => i.slot === 'Weapon 1'), out = [];
    const reNo = TIPO_NO[meu.arma], reGema = TIPO_GEMA[meu.arma], reNova = TIPO_GEMA[p.arma];
    const presos = reNo ? meu.nos.filter(x => A.nos[x.id] && (noDe(x.id).s || []).some(s => reNo.test(s))).length : 0;
    const set2 = lista(meu.itens2);
    if (estilo === 'troca') {
      const param = reGema ? [...new Set(meu.habilidades.filter(x => G[x.gema] && G[x.gema].arma && reGema.test(G[x.gema].arma) && !(reNova && reNova.test(G[x.gema].arma))).map(x => x.gema))] : [];
      if (param.length) out.push(`Param de funcionar, porque pedem a arma atual: ${juntar(param)}.`);
      const mec = atual ? nomesMec(atual.linhas) : [];
      if (mec.length) out.push(`Sai a sua arma atual (${atual.nome}), e com ela: ${juntar(mec)}.`);
      if (presos) out.push(`${presos} ${presos === 1 ? 'ponto' : 'pontos'} da sua árvore só ${presos === 1 ? 'vale' : 'valem'} para a arma atual. O app vai procurar onde gastar melhor.`);
      const ja = set2.find(i => i.arma === p.arma); if (ja) out.push(`Você já tem essa arma no conjunto II (${ja.nome}).`);
      if (!out.length) out.push('Nenhuma habilidade ou passiva sua depende da arma atual.');
    } else {
      out.push(`${hp.gema} continua sendo quem mata, com ${atual ? atual.nome : 'a sua arma'} no conjunto I.`);
      if (!set2.length) out.push('O seu conjunto II está vazio: a arma nova cabe sem tirar nada.');
      else {
        const mec = [...new Set(set2.flatMap(i => nomesMec(i.linhas)))];
        out.push(`O conjunto II hoje tem ${juntar(set2.map(i => i.nome))}${mec.length ? `, que cuida de: ${juntar(mec)}` : ''}. Para pôr ${nova} ali, isso sai.`);
        if (meu.habilidades.some(x => x.papel === 'congela' && lista(x.suportes).length)) out.push('Com isso você perde o congelamento que abre a luta contra o chefe.');
      }
      if (presos) out.push(`${presos} ${presos === 1 ? 'ponto' : 'pontos'} da árvore só ${presos === 1 ? 'ajuda' : 'ajudam'} a arma atual: a secundária não aproveita.`);
      out.push(estilo === 'mapas' ? 'O app vai medir qual habilidade de área dessa arma rende mais na sua árvore.' : 'O app vai mostrar as habilidades dessa arma que congelam, atordoam, quebram armadura ou enfraquecem o chefe.');
    }
    return out;
  }
  function montarEstilo() {
    const p = perfil();
    if (!outraArma()) { $('estilo').replaceChildren(); return; }
    const nova = OPC.armas[p.arma].nome, hp = habPrincipal(meu);
    const ops = [['troca', 'Trocar de vez', 'Ela vira a minha arma principal, com outra habilidade.'], ['mapas', 'Arma secundária para limpar mapas', `${hp.gema} continua matando os chefes.`], ['chefe', 'Arma secundária para preparar o chefe', `Congela, atordoa ou enfraquece antes de ${hp.gema}.`]];
    $('estilo').replaceChildren(h('div', { class: 'painel pergunta' }, h('h2', {}, `O que você quer fazer com ${nova.toLowerCase()}?`),
      h('div', { class: 'opcoes' }, ops.map(([id, t, x]) => h('button', { type: 'button', 'aria-pressed': p.estilo === id ? 'true' : 'false', onclick: () => { p.estilo = id; montarEscolha(); desenhar(); } }, h('b', {}, t), h('span', {}, x)))),
      p.estilo ? [h('h3', {}, 'O que isso muda na sua build'), h('ul', {}, devolutiva(p.estilo).map(t => h('li', {}, t)))] : null));
  }

  // ---------- pedido ao programa de cálculo ----------
  function alvoMudanca() {
    const p = perfil(), hp = habPrincipal(meu), foco = estado.modo === 'melhorar' ? 'itens' : 'tudo';
    if (!meu.ascensao && estado.modo === 'melhorar') return null;
    if (querSecundaria()) return { id: meu.id, asc: estado.asc, arma: meu.arma, gema: hp.gema, foco, sec: p.arma, sgema: p.gema, uso: p.estilo };
    const guia = p.arma ? null : guiaDe(estado.classe, estado.asc), arma = p.arma || (guia && guia.armaId) || null;
    if (!arma) return null;
    const m = { id: meu.id, asc: estado.asc, arma, gema: p.arma ? p.gema : guia.gema || '*', foco };
    // Quem só quer melhorar e tem o conjunto II vazio ganha uma sugestão de arma secundária.
    return foco === 'itens' && !outraArma() && armaConhecida() && !lista(meu.itens2).length ? { ...m, sec: 'auto', sgema: '*', uso: 'mapas' } : m;
  }
  const chaveMudanca = m => JSON.stringify(m);
  async function consultarMudanca(m, calcular) {
    const k = chaveMudanca(m), guarda = r => { mudancas.set(k, r); if (meu) desenhar(); };
    try {
      const r = calcular ? await fetch('/api/mudar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(m) }) : await fetch('/api/mudar?' + new URLSearchParams(m));
      const j = await r.json();
      if (!['pronto', 'nao', 'fila', 'calculando', 'erro'].includes(j.estado)) throw new Error('resposta');
      if (calcular && j.estado === 'nao') return consultarMudanca(m, false);
      guarda(j);
      if (j.estado === 'fila' || j.estado === 'calculando') setTimeout(() => consultarMudanca(m, false), 2500);
    } catch { guarda({ estado: 'erro', erro: 'Não consegui falar com o programa de cálculo.' }); }
  }
  const mesmaBuild = m => { const hp = habPrincipal(meu); return !!hp && m.asc === meu.ascensao && m.gema === hp.gema && m.arma === meu.arma; };
  function calcularMudanca(m, igual) {
    mudancas.set(chaveMudanca(m), { estado: 'fila', segundos: 0 }); consultarMudanca(m, true); if (!igual && m.foco === 'tudo') pedirBase(); desenhar();
  }

  // Desenho da troca: azul fica, verde entra, vermelho tracejado sai.
  function mapaMudanca(antes, depois, classe) {
    const cls = A.classes.find(c => c.nome === classe), tipo = new Map();
    for (const id of antes) if (A.nos[id] && !A.nos[id].a) tipo.set(id, depois.has(id) ? 'fica' : 'sai');
    for (const id of depois) if (A.nos[id] && !A.nos[id].a && !tipo.has(id)) tipo.set(id, 'entra');
    const COR = { fica: '#8fc3ea', entra: '#6fdcc6', sai: '#ff8a7a' };
    const canvas = h('canvas', { role: 'img', 'aria-label': 'Árvore com os pontos que saem, entram e ficam' }), dica = h('div', { class: 'dica-no' }), ids = Object.keys(A.nos).filter(id => !A.nos[id].a), v = { e: 1, x: 0, y: 0 };
    const tela = n => [n.x * v.e + v.x, n.y * v.e + v.y];
    const enquadrar = () => { const xs = [], ys = []; for (const id of tipo.keys()) { xs.push(A.nos[id].x); ys.push(A.nos[id].y); } const w = canvas.clientWidth || 800, a = canvas.clientHeight || 460, x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); v.e = Math.min((w - 80) / Math.max(1, x1 - x0), (a - 80) / Math.max(1, y1 - y0)); v.x = w / 2 - (x0 + x1) / 2 * v.e; v.y = a / 2 - (y0 + y1) / 2 * v.e; };
    const pintar = () => {
      const d = window.devicePixelRatio || 1, w = canvas.clientWidth, a = canvas.clientHeight; canvas.width = w * d; canvas.height = a * d;
      const c = canvas.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.lineWidth = 1; c.strokeStyle = 'rgba(140,170,200,.13)'; c.beginPath();
      for (const id of ids) { const n = A.nos[id], [x, y] = tela(n); for (const o of n.l) if (o > id && !A.nos[o].a) { const [x2, y2] = tela(A.nos[o]); c.moveTo(x, y); c.lineTo(x2, y2); } } c.stroke();
      for (const [id, t] of tipo) { const n = A.nos[id], [x, y] = tela(n); for (const o of n.l) if (o > id && tipo.has(o)) { const q = [t, tipo.get(o)], m = q.includes('sai') ? (q.includes('entra') ? null : 'sai') : q.includes('entra') ? 'entra' : 'fica'; if (!m) continue; const [x2, y2] = tela(A.nos[o]); c.setLineDash(m === 'sai' ? [5, 4] : []); c.lineWidth = m === 'sai' ? 2 : 3; c.strokeStyle = COR[m]; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); } }
      c.setLineDash([]);
      for (const id of ids) { const n = A.nos[id], [x, y] = tela(n), t = tipo.get(id), r = (n.f & 2 ? 6 : n.f & 1 ? 4.5 : 2.2) * Math.max(.6, Math.min(2.2, v.e * 18)); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = t === 'sai' ? '#0b131c' : t ? COR[t] : '#33424f'; c.fill(); if (t === 'sai') { c.lineWidth = 2; c.strokeStyle = COR.sai; c.stroke(); } }
      c.font = '600 12px system-ui'; c.textAlign = 'center';
      for (const [id, t] of tipo) if (t !== 'fica' && A.nos[id].f & 3) { const [x, y] = tela(A.nos[id]), nome = Rota.noDaClasse(A, id, cls).n; c.lineWidth = 4; c.strokeStyle = '#0a121b'; c.strokeText(nome, x, y - 10); c.fillStyle = COR[t]; c.fillText(nome, x, y - 10); }
    };
    let arr = null;
    canvas.addEventListener('pointerdown', e => { arr = { x: e.clientX - v.x, y: e.clientY - v.y }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointerup', () => { arr = null; });
    canvas.addEventListener('pointermove', e => {
      if (arr) { v.x = e.clientX - arr.x; v.y = e.clientY - arr.y; pintar(); return; }
      const b = canvas.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top; let perto = null, dist = 144;
      for (const id of ids) { const [x, y] = tela(A.nos[id]), d = (x - mx) ** 2 + (y - my) ** 2; if (d < dist) { dist = d; perto = id; } }
      if (!perto) { dica.style.display = 'none'; return; }
      const n = Rota.noDaClasse(A, perto, cls), t = tipo.get(perto);
      dica.replaceChildren(h('b', {}, n.n), ...(t ? [h('div', { class: t }, { fica: 'Fica', entra: 'Pegar', sai: 'Tirar' }[t])] : []), ...(n.s || []).map(s => h('div', {}, s)));
      dica.style.display = 'block'; dica.style.left = Math.max(0, Math.min(mx + 14, b.width - 290)) + 'px'; dica.style.top = (my + 14) + 'px';
    });
    canvas.addEventListener('pointerleave', () => { dica.style.display = 'none'; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); const b = canvas.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top, f = e.deltaY < 0 ? 1.2 : 1 / 1.2; v.x = mx - (mx - v.x) * f; v.y = my - (my - v.y) * f; v.e *= f; pintar(); }, { passive: false });
    requestAnimationFrame(() => { enquadrar(); pintar(); });
    return [h('div', { class: 'mapa' }, canvas, dica), h('div', { class: 'legenda' }, h('span', {}, h('i', { class: 'cor-fica' }), 'Fica'), h('span', {}, h('i', { class: 'cor-entra' }), 'Pegar'), h('span', {}, h('i', { class: 'cor-sai' }), 'Tirar'), h('span', {}, 'Arraste para mover e use a roda do mouse para aproximar.'))];
  }

  // Quando a conta não tem quem usa a habilidade, o aviso vem antes de qualquer número, e as compras por dano ficam travadas (motor/cobertura.js).
  // Que outra habilidade rende mais ao lado da sua: sai da conta com cada habilidade do jogo, não de uma lista escrita (pob/grilo-parceiras.lua).
  const parcerias = new Map();
  async function consultarParceiras(k, q, calcular) {
    try {
      const r = calcular ? await fetch('/api/parceiras', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q) }) : await fetch('/api/parceiras?' + new URLSearchParams(q));
      const j = await r.json(); parcerias.set(k, ['pronto', 'nao', 'fila', 'calculando', 'erro'].includes(j.estado) ? j : { estado: 'erro', erro: j.erro || 'Tente de novo.' });
      if (j.estado === 'fila' || j.estado === 'calculando') setTimeout(() => consultarParceiras(k, q, false), 2500);
    } catch { parcerias.set(k, { estado: 'erro', erro: 'Não consegui falar com o programa de cálculo.' }); }
    desenhar();
  }
  function blocoParceiras(q, gema) {
    const k = JSON.stringify(q) + gema; if (!parcerias.has(k)) { parcerias.set(k, { estado: 'carregando' }); consultarParceiras(k, q, false); }
    const d = parcerias.get(k), pedir = () => { parcerias.set(k, { estado: 'fila', segundos: 0 }); desenhar(); consultarParceiras(k, q, true); };
    const caixa = (...c) => h('section', { class: 'painel', id: 'parceiras' }, h('h2', {}, `O que usar junto com ${gema}`), ...c);
    if (d.estado === 'carregando') return null;
    if (d.estado === 'fila' || d.estado === 'calculando') return caixa(h('p', {}, d.estado === 'fila' ? 'Na fila…' : `Testando habilidade por habilidade há ${d.segundos} segundos…`), h('progress', { max: 200, value: Math.min(195, d.segundos || 0), 'aria-label': 'Progresso estimado' }), h('p', {}, h('small', {}, 'Leva de 1 a 4 minutos. Pode continuar mexendo no app.')));
    if (d.estado !== 'pronto') return caixa(d.estado === 'erro' ? h('p', {}, etiqueta('erro', 'Não deu certo'), ' ', d.erro) : h('p', {}, 'O app coloca na sua build, uma por uma, cada habilidade que você consegue usar, e mede quem aproveita o que a sua já faz.'), h('button', { type: 'button', class: 'principal', onclick: pedir }, 'Achar o que potencializa'), h('small', {}, ' De 1 a 4 minutos.'));
    const r = d.parceiras, l = lista(r.lista), maldita = lista(r.usa).filter(x => /Curse/.test(x.tags || '')), nada = maldita.filter(x => Math.abs(x.dano) < 0.5 && Math.abs(x.defesa) < 0.5);
    const QUEM = { totem: 'É um totem: age sozinho enquanto você usa a sua.', lacaio: 'Age sozinho enquanto você usa a sua.', armadilha: 'Você arma e continua usando a sua.' };
    const cartao = x => h('div', { class: 'gema' }, h('h3', {}, icone(x.gema, true), ' ', x.gema, ' ', etiqueta(x.ganho >= 10 ? 'ok' : 'info', `${sinal(x.ganhoComSuportes || x.ganho)} de dano no total`), (G[x.gema] || {}).nivelLiberado > 1 ? h('small', {}, ` libera no nível ${G[x.gema].nivelLiberado}`) : null),
      h('p', {}, x.porque === 'sozinha' && x.propria > 0 ? QUEM[x.ator] || QUEM.lacaio : x.porque === 'continua' ? `Deixa um dano no alvo${x.dura ? ` por ${String(x.dura).replace('.', ',')} s` : ''} que continua enquanto você usa a sua.` : `Aumenta o dano da sua ${gema}.`),
      lista(x.sustenta).length ? h('p', {}, h('b', {}, 'Por que combina: '), `o dano dela vem do que você já aplica. Sem ${juntar(x.sustenta.slice(0, 3).map(s => `${s.gema} ela perde ${Math.round(s.some)}%`))}.`) : null,
      x.espalha ? h('p', {}, 'Em grupos ela vale mais que este número: quando o alvo morre, passa para os inimigos perto.') : null,
      lista(x.suportes).length ? h('p', {}, h('b', {}, 'Suportes nela: '), x.suportes.join(', ') + '.') : null,
      lista(x.condicoes).length ? h('p', {}, etiqueta('aviso', 'Depende'), ' ', juntar(x.condicoes) + '. O número só vale quando isso acontece.') : null,
      lista(x.alimentam).filter(a => !lista(a.condicoes).length && a.ganho >= 5).length ? h('p', {}, h('b', {}, 'Com as duas, também rende: '), x.alimentam.filter(a => !lista(a.condicoes).length && a.ganho >= 5).map(a => `${a.gema} (${sinal(a.ganho)})`).join(', ') + '.') : null);
    const livres = l.filter(x => !lista(x.condicoes).length), presas = l.filter(x => lista(x.condicoes).length);
    return caixa(h('p', {}, `De ${r.jogo} habilidades do jogo, o app mediu na sua build as ${r.testadas} que você consegue usar e que podem ajudar.`),
      livres.length ? livres.slice(0, 4).map(cartao) : h('p', {}, 'Nenhuma habilidade sem condição especial acrescentou 3% ou mais.'),
      presas.length ? h('details', {}, h('summary', {}, `${presas.length} que dependem de alguma condição`), presas.map(cartao)) : null,
      lista(r.usa).some(x => Math.abs(x.dano) >= 0.5 || Math.abs(x.defesa) >= 0.5) ? h('p', {}, h('b', {}, 'O que as suas de hoje já dão: '), r.usa.filter(x => Math.abs(x.dano) >= 0.5).map(x => `${x.gema} ${sinal(x.dano)} de dano`).join(', ') || 'defesa, sem dano', '.') : null,
      lista(r.usa).filter(x => x.espalha).map(x => h('p', {}, h('b', {}, x.gema + ': '), 'fique com ela. Quando o alvo morre, ela espalha o dano para os inimigos perto. A conta é contra um chefe só e não mostra isso.')),
      maldita.length > 1 && nada.length ? h('p', {}, etiqueta('aviso', 'Uma maldição só'), ` ${juntar(nada.map(x => x.gema))} não está fazendo nada: o seu limite é de uma maldição por alvo, e a outra ocupa o lugar.`) : null,
      h('p', {}, h('small', {}, 'Conta do Path of Building, contra um chefe. Um totem por vez, sempre em pé. Ainda não foi medido dentro do jogo.')));
  }
  // Quem mata: o app escolhe pelo dano calculado, mas a palavra da pessoa vale mais.
  function escolherPrincipal() {
    const l = lista(meu.habilidades).filter(x => x.estado === 'calculado' && x.id && !x.desligada), hp = habPrincipal(meu); if (l.length < 2 || !hp) return null;
    const saida = h('span', { 'aria-live': 'polite' }), sel = h('select', { id: 'minha-principal' }, [...l].sort((a, b) => b.dps - a.dps).map(x => h('option', { value: x.id, selected: x.id === hp.id ? '' : null }, `${x.gema} (${milhar(x.dps)})`))), dono = meu.id;
    sel.addEventListener('change', async () => {
      sel.disabled = true; saida.replaceChildren(' Lendo o personagem com ela… uns 15 segundos.');
      try { const r = await fetch('/api/principal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: dono, hab: sel.value }) }), j = await r.json(); if (!r.ok) throw new Error(j.erro); if (meu && meu.id === dono) receberPersonagem(j); }
      catch (e) { sel.disabled = false; saida.replaceChildren(' ', etiqueta('erro', 'Não deu certo'), ' ' + e.message); }
    });
    return h('section', { class: 'painel', id: 'principal' }, h('p', {}, h('label', {}, h('b', {}, 'A habilidade que mata na sua build: '), sel), saida), h('p', {}, h('small', {}, Cobertura.motivo(meu))));
  }
  // O que o cálculo não leu do personagem vem antes de qualquer recomendação.
  function avisoLeitura() {
    const l = Cobertura.leitura(meu, slotPt); if (!l.length) return null; const grave = l.some(x => x.grave), itens = h('ul', {}, l.map(x => h('li', {}, x.texto)));
    return h('section', { class: 'painel' + (grave ? ' destaque' : ''), id: 'leitura' }, grave ? [h('p', {}, etiqueta('erro', 'Falta uma peça na conta')), itens] : h('details', {}, h('summary', {}, l.length === 1 ? 'Uma coisa que o cálculo não leu por inteiro' : `${l.length} coisas que o cálculo não leu por inteiro`), itens));
  }
  function telaLida() {
    const t = telaLidaComAviso(), m = estado.modo === 'melhorar';
    return [avisoLeitura(), escolherPrincipal(), m && habPrincipal(meu) && !Cobertura.ler(meu).bloqueia ? blocoParceiras({ id: meu.id }, habPrincipal(meu).gema) : null, t];
  }
  function telaLidaComAviso() {
    const c = Cobertura.ler(meu), a = Cobertura.aviso(meu); if (!a) return telaLidaBase();
    const topo = h('section', { class: 'painel destaque', id: 'cobertura' }, h('p', {}, etiqueta(a.tipo, a.titulo), ' ', a.texto), fontesDeDano());
    if (!c.bloqueia) return [topo, telaLidaBase()];
    if (estado.modo === 'melhorar') { $('abas').replaceChildren(); return [topo, blocoCompanheiro(c), comoFunciona(), avisoAtributos(), blocoOfertas()]; }
    return [topo, blocoCompanheiro(c), telaLidaBase()];
  }
  function fontesDeDano() {
    const l = Cobertura.fontes(meu); if (!l.length) return null;
    return h('details', {}, h('summary', {}, 'De onde vem o dano'), h('div', { class: 'rola' }, h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['Habilidade', 'Quem usa', 'Dano/s'].map(t => h('th', {}, t)))), h('tbody', {}, l.map(x => h('tr', {}, h('td', {}, x.gema, x.dono ? h('small', {}, ` em ${x.dono}`) : null), h('td', {}, x.ator), h('td', {}, x.dps === null ? x.estado : milhar(x.dps))))))), h('p', {}, h('small', {}, 'Não some estes números: o personagem não usa todas as habilidades ao mesmo tempo.')));
  }
  // Peças do companheiro: o arquivo não traz, então a pessoa cola uma por uma. Ficam guardadas neste computador e ainda não entram na conta.
  function blocoCompanheiro(c) {
    if (!c.companheiro || !c.companheiro.veste) return null;
    const itens = c.companheiro.itens || {}, dono = meu.id, saida = h('p', { 'aria-live': 'polite' }), texto = h('textarea', { rows: 4, 'aria-label': 'Item do companheiro', placeholder: 'No jogo, passe o mouse no item, aperte Ctrl+C e cole aqui' });
    const onde = h('select', {}, ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Belt'].map(s => h('option', { value: s }, slotPt(s) + (itens[s] ? ' ✓' : ''))));
    const mandar = async (slot, t) => { try { const r = await fetch('/api/companheiro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: dono, slot, texto: t }) }), j = await r.json(); if (!r.ok) throw new Error(j.erro); if (meu && meu.id === dono) { meu.cobertura.companheiro.itens = j.itens; desenhar(); } } catch (e) { saida.replaceChildren(etiqueta('erro', 'Não deu certo'), ' ' + e.message); } };
    return h('section', { class: 'painel', id: 'companheiro' }, h('h2', {}, `Equipamento de ${c.companheiro.gema}`), h('p', {}, 'A importação veio incompleta: o link traz só as peças do seu personagem. Você pode guardar aqui as do companheiro. O cálculo ainda não usa estas peças, então o dano dele continua desconhecido.'),
      Object.keys(itens).length ? h('ul', {}, Object.entries(itens).map(([s, x]) => h('li', {}, h('b', {}, slotPt(s) + ': '), x.nome, ' ', h('button', { type: 'button', class: 'miudo', onclick: () => mandar(s, '') }, 'Tirar')))) : null,
      h('label', {}, 'Espaço ', onde), texto, h('button', { type: 'button', onclick: () => mandar(onde.value, texto.value) }, 'Guardar peça'), saida);
  }
  function telaLidaBase() {
    const m = alvoMudanca(), hp = habPrincipal(meu), p = perfil(), melhorar = estado.modo === 'melhorar';
    const abas = ABAS_LIDO[estado.modo];
    if (!hp) return [h('section', { class: 'painel destaque' }, h('h1', {}, 'Não achei uma habilidade de dano nesta build'), h('p', {}, 'Confira no Path of Building se a habilidade principal está ligada e importe de novo.'))];
    if (melhorar && !meu.ascensao) return [h('section', { class: 'painel destaque' }, h('h1', {}, 'Este personagem ainda não tem ascensão'), h('p', {}, 'Em "Mudar minha build" você escolhe uma e vê o resultado.')), comoFunciona()];
    if (!armaConhecida() && !p.arma) return [h('section', { class: 'painel destaque' }, h('h1', {}, 'Escolha a arma acima'), h('p', {}, 'O app ainda não calcula o tipo de arma que você usa hoje. Escolha a arma e a habilidade com que quer jogar.')), comoFunciona()];
    if (outraArma() && !p.estilo) return [comoFunciona()];
    if (!m) return [h('section', { class: 'painel' }, h('p', {}, 'Escolha a arma e a habilidade.'))];
    const igual = mesmaBuild(m);
    if (!melhorar && igual && !m.sec) return [h('section', { class: 'painel destaque' }, h('h1', {}, 'Escolha acima o que você quer mudar'), h('p', {}, `Troque a ascensão, a arma ou a habilidade. Por enquanto está tudo como você joga hoje: ${meu.ascensao || 'sem ascensão'}, ${hp.gema}.`),
      h('button', { onclick: () => { usarModo('melhorar'); tudo(); } }, 'Quero só melhorar a build atual')), comoFunciona()];
    const k = chaveMudanca(m);
    if (!mudancas.has(k)) { mudancas.set(k, { estado: 'carregando' }); consultarMudanca(m, false); }
    const d = mudancas.get(k), nomeGema = m.gema === '*' ? 'a melhor habilidade' : m.gema, sec = m.sec && m.sec !== 'auto' ? OPC.armas[m.sec].nome.toLowerCase() : null;
    const titulo = igual ? (sec ? `${hp.gema}, com ${sec} no conjunto II` : `Melhorar a sua ${nomeGema}`) : `${hp.gema} (${meu.ascensao || 'sem ascensão'}) → ${nomeGema} (${m.asc})${sec ? `, com ${sec} no conjunto II` : ''}`;
    if (d.estado !== 'pronto') return [melhorar ? [blocoTrocado(), blocoOfertas(), blocoPedidos(), avisoRegua(), avisoEco(), blocoParried()] : null, h('section', { class: 'painel destaque' }, h('h1', {}, titulo),
      d.estado === 'carregando' ? h('p', {}, 'Abrindo…')
        : d.estado === 'fila' || d.estado === 'calculando' ? [h('h3', {}, d.estado === 'fila' ? 'Na fila para calcular…' : `Calculando há ${d.segundos} segundos…`), h('progress', { max: melhorar ? 150 : 360, value: Math.min(melhorar ? 145 : 350, d.segundos || 0), 'aria-label': 'Progresso estimado' }), h('p', {}, (melhorar ? 'Costuma levar uns 2 minutos; com pouca memória livre no computador, até 7.' : 'Leva de 3 a 7 minutos.') + ' O app parte dos seus itens, joias e árvore de verdade e mede cada troca.')]
        : [d.estado === 'erro' ? h('p', {}, etiqueta('erro', 'Não deu certo'), ' ', d.erro) : h('p', {}, melhorar ? 'O app lê itens, árvore, ascensão, gemas e as ligações entre eles. Depois traz, para cada espaço, uma peça de custo-benefício e uma de alto investimento, com o dano em primeiro lugar.' : igual ? `O app mede as habilidades de ${sec} na sua árvore e diz o que melhorar no resto da build.` : 'O app parte da sua build real, testa gemas, ascensão, árvore, itens e joias, e compara com só melhorar a atual.'),
          h('button', { class: 'principal', onclick: () => calcularMudanca(m, igual) }, d.estado === 'erro' ? 'Tentar de novo' : melhorar ? 'Analisar minha build e achar os melhores itens' : igual ? 'Calcular (2 a 5 minutos)' : 'Ver se vale a pena (2 a 5 minutos)')]), melhorar ? [blocoPeca(), avisoAtributos(), arvoreLida()] : null, comoFunciona()];
    if (!abas.some(([id]) => id === estado.abaLido)) estado.abaLido = 'resumo';
    const FN = { resumo: lidoResumo, fazer: lidoFazer, itens: lidoItens, numeros: lidoNumeros };
    $('abas').replaceChildren(...abas.map(([id, nome]) => h('button', { role: 'tab', 'aria-selected': estado.abaLido === id ? 'true' : 'false', onclick: () => { estado.abaLido = id; desenhar(); } }, nome)),
      botaoPdf(() => ({ titulo: `${meu.nome} · ${titulo}`, abas: abas.map(([id, nome]) => [nome, () => FN[id](d.mudanca, igual, titulo, true)]) })));
    return { resumo: lidoResumo, fazer: lidoFazer, itens: lidoItens, numeros: lidoNumeros }[estado.abaLido](d.mudanca, igual, titulo);
  }
  // ---------- quero exatamente isto ----------
  // A pessoa diz o que o personagem precisa ter. O servidor procura em peças, únicos, runas, joias, árvore e unção, combina e devolve só o que mediu.
  let caixaPedidos = null;
  const QUERO = {
    'Movimento': [['movimento', 'Velocidade de movimento', '%', 35]],
    'Imunidades (sempre ativas)': [['imune_congelamento', 'Imune a congelamento (Freeze)'], ['imune_lentidao', 'Imune à lentidão do frio (Chill)'], ['imune_choque', 'Imune a choque'], ['imune_queimadura', 'Imune a queimadura'], ['imune_sangramento', 'Imune a sangramento'], ['imune_veneno', 'Imune a veneno'], ['imune_atordoamento', 'Imune a atordoamento leve (Light Stun)'], ['imune_maim', 'Imune a Maim'], ['imune_hinder', 'Imune a Hinder'], ['imune_corrupted_blood', 'Imune a Corrupted Blood']],
    'Resistências': [['res_fogo', 'Resistência a fogo', '%', 75], ['res_frio', 'Resistência a frio', '%', 75], ['res_raio', 'Resistência a raio', '%', 75], ['res_caos', 'Resistência a caos', '%', 75]],
    'Atributos': [['forca', 'Força'], ['destreza', 'Destreza'], ['inteligencia', 'Inteligência']],
    'Defesas': [['vida', 'Vida'], ['escudo', 'Escudo de energia'], ['mana', 'Mana'], ['armadura', 'Armadura'], ['evasao', 'Evasão'], ['desvio', 'Chance de desviar (Deflect)', '%'], ['bloqueio', 'Chance de bloquear', '%'], ['regenVida', 'Vida recuperada por segundo'], ['vidaEfetiva', 'Vida efetiva']],
    'Outros': [['espirito', 'Espírito'], ['dano', 'Dano por segundo'], ['linha', 'Outra linha do jogo (em inglês)…']]
  };
  const QUERO_DE = Object.fromEntries(Object.values(QUERO).flat().map(x => [x[0], x])), GUARDAR = [['vidaEfetiva', 'Vida efetiva'], ['vida', 'Vida'], ['escudo', 'Escudo de energia'], ['armadura', 'Armadura'], ['evasao', 'Evasão'], ['desvio', 'Desvio'], ['res_fogo', 'Res. fogo'], ['res_frio', 'Res. frio'], ['res_raio', 'Res. raio'], ['res_caos', 'Res. caos'], ['espiritoLivre', 'Espírito']];
  const FONTE_PT = { rara: 'peça rara nova', unico: 'item único', runa: 'runa', uncao: 'unção no amuleto', ponto: 'ponto da árvore' };
  const temHoje = id => { const a = (meu && meu.atual) || {}; return { res_fogo: a.fogo, res_frio: a.frio, res_raio: a.raio, res_caos: a.caos, forca: a.forca, destreza: a.destreza, inteligencia: a.inteligencia, vida: a.vida, escudo: a.es, armadura: a.armadura, evasao: a.evasao, espirito: a.espirito, dano: a.dps, vidaEfetiva: a.ehp, movimento: a.det && a.det.movimento ? 100 * (a.det.movimento - 1) : undefined }[id]; };
  // Depois de equipar, o personagem é outro: tudo que estava na tela é calculado de novo em cima dele.
  async function jaEquipei(corpo, saida) {
    saida.replaceChildren(h('p', {}, 'Vestindo a troca e lendo o personagem de novo… uns 15 segundos.'));
    try {
      const r = await fetch('/api/equipar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: meu.id, ...corpo }) }), j = await r.json(); if (!r.ok) throw new Error(j.erro);
      const modo = estado.sel[estado.modo]; if (modo) modo.id = j.id; receberPersonagem(j); window.scrollTo(0, 0);
      const m = alvoMudanca(); if (m) { mudancas.set(chaveMudanca(m), { estado: 'fila', segundos: 0 }); consultarMudanca(m, true); desenhar(); } // árvore, gemas, joias e peças são reavaliadas juntas, sem outro clique
    } catch (e) { saida.replaceChildren(h('p', {}, etiqueta('erro', 'Não deu certo'), ' ', e instanceof TypeError ? 'Não consegui falar com o programa de cálculo.' : e.message)); }
  }
  function blocoTrocado() {
    const v = meu && meu.veioDe; if (!v || !v.antes) return null; const p = (a, b) => a > 0 ? sinal(Math.round(1000 * (b / a - 1)) / 10) : '';
    return h('section', { class: 'painel', id: 'trocado' }, h('p', {}, etiqueta('ok', 'Personagem atualizado'), ` Você marcou como equipado: `, h('b', {}, juntar(lista(v.trocas).map(t => t.nome === 'Rara' ? `peça rara (${slotPt(t.slot)})` : t.nome || slotPt(t.slot)))), `. Dano ${milhar(v.antes.dps)} → ${milhar(meu.atual.dps)} (${p(v.antes.dps, meu.atual.dps)}), vida efetiva ${milhar(v.antes.ehp)} → ${milhar(meu.atual.ehp)} (${p(v.antes.ehp, meu.atual.ehp)}).`),
      h('p', {}, h('small', {}, 'Peças, gemas, joias, árvore e mercado abaixo já são calculados em cima deste personagem. O personagem do jogo não muda por aqui. '), h('button', { type: 'button', class: 'miudo', onclick: () => fetch('/api/personagem?id=' + v.id).then(r => r.json()).then(j => { const m = estado.sel[estado.modo]; if (m) m.id = j.id; receberPersonagem(j); }) }, 'Desfazer e voltar ao de antes')));
  }
  // Parried: o Path of Building não aplica. Sai como estimativa, nos dois casos possíveis, e nunca entra no dano.
  function blocoParried() {
    const p = meu && meu.parried; if (!p || !lista(p.fontes).length) return null; const v = x => sinal(Math.round(x));
    return h('section', { class: 'painel', id: 'parried' }, h('h3', {}, 'Parried: o que o número não mostra'), h('p', {}, etiqueta('info', 'Estimativa'), ` A sua build pode deixar o inimigo aparado: ${juntar(p.fontes.map(f => f.conjunto ? `${f.peca}, no conjunto ${['I', 'II', 'III'][f.conjunto - 1]}` : f.peca))}. Ele recebe 50% mais dano de ataque por ${fmt(Math.round(p.dura * 10) / 10)} segundos.`),
      h('ul', { class: 'linhas' }, h('li', {}, 'Se o efeito continuar depois dos seus golpes: ', h('b', {}, `${v(p.seDura)} de dano`), '.'), h('li', {}, 'Se o primeiro golpe gastar o efeito e você reaplicar sempre: ', h('b', {}, `${v(p.seGasta)}`), '.')),
      h('p', {}, h('small', {}, `${p.gasta && !p.naMao ? `${p.habilidade} gasta o Parried e solta uma explosão que não está nesta conta. ` : ''}Conta com ${fmt(p.aplica)} s para aplicar e ${fmt(Math.round(p.golpes * 100) / 100)} golpes por segundo. Falta confirmar no jogo qual dos dois casos vale. Isto não entra no dano mostrado nem na escolha das peças.`)));
  }
  // O número do app conta partes que o Path of Building mede separado (explosão, infusão). Quando os dois diferem, a pessoa fica sabendo.
  function avisoRegua() {
    const e = meu && meu.estimado; if (!e || estado.modo !== 'melhorar') return null;
    return h('p', { id: 'regua' }, etiqueta('info', 'Dano estimado'), ` O Path of Building mostra ${milhar(e.pob)} para a sua habilidade principal. O app conta ${milhar(e.app)}, porque ${e.app > e.pob ? 'soma as partes que ele mede em separado, como explosão e infusão, na frequência esperada contra um chefe' : 'desconta o que não sai o tempo todo contra um chefe'}. A mesma conta vale para o hoje e para o depois.`);
  }
  // Spell Echo e Zarokh's Refrain: a conta não vê os lançamentos repetidos. Sai como estimativa, e a troca do suporte leva o aviso junto.
  function avisoEco() {
    const e = meu && meu.eco; if (!e || estado.modo !== 'melhorar') return null;
    return h('p', { id: 'eco' }, etiqueta('aviso', 'Repetição fora da conta'), ` ${e.suporte} repete a sua magia ${e.vezes} ${e.vezes === 1 ? 'vez' : 'vezes'}${e.recarga ? `, com ${fmt(e.recarga)} segundos de recarga` : ''}, e o Path of Building não soma as repetições. Se todas acertarem o chefe, o seu dano de hoje fica perto de ${milhar(e.estimado)}, e não ${milhar(e.conta)}. Antes de trocar este suporte, compare com esse número. É estimativa: falta confirmar no jogo.`);
  }
  function blocoPedidos() {
    if (caixaPedidos && caixaPedidos.id === meu.id) return caixaPedidos.el;
    const eu = caixaPedidos = { id: meu.id, r: null, vez: 0 }, CH = 'pqpPedido';
    const o = Object.assign({ linhas: [], guardar: GUARDAR.map(x => x[0]), folga: 3, travados: {}, arvore: true }, (() => { try { return JSON.parse(localStorage.getItem(CH)) || {}; } catch { return {}; } })());
    if (!Array.isArray(o.linhas)) o.linhas = [];
    const guardar = () => { try { localStorage.setItem(CH, JSON.stringify(o)); } catch { /* sem armazenamento */ } }, travados = () => lista(o.travados && o.travados[meu.id]), aceitou = () => { try { return localStorage.getItem('griloMercadoOk') === '1'; } catch { return false; } };
    const saida = h('div', { 'aria-live': 'polite' }), linhas = h('div', { class: 'pedidos-linhas' }), dica = h('datalist', { id: 'linhas-do-jogo' });
    const espacos = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Belt', 'Joia'];
    const falar = async (rota, corpo) => { const r = await fetch(rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }), j = await r.json(); if (!r.ok) throw new Error(j.erro || 'Tente de novo.'); return j; };
    const pedido = () => ({ id: meu.id, exigencias: o.linhas.filter(x => x.id && (x.id !== 'linha' || x.linha)).map(x => ({ ...(x.id === 'linha' ? { linha: x.linha } : { id: x.id }), onde: x.onde || undefined, tipo: x.tipo, ...(/^imune_/.test(x.id) ? {} : { min: Number(x.min) || 0 }) })), preservar: o.guardar, folga: Number(o.folga), travados: travados(), arvore: o.arvore });
    function desenharLinhas() {
      if (!o.linhas.length) o.linhas.push({ id: '', onde: '', min: '', tipo: 'obrigatorio' });
      linhas.replaceChildren(...o.linhas.map((x, i) => { const q = QUERO_DE[x.id], hoje = x.onde ? undefined : temHoje(x.id), muda = (k, v) => { x[k] = v; guardar(); };
        return h('div', { class: 'ajustes-of pedido-linha' },
          h('label', {}, 'O que você quer', h('select', { onchange: e => { x.id = e.currentTarget.value; const n = QUERO_DE[x.id]; x.min = n && n[3] !== undefined ? n[3] : ''; if (x.id === 'linha') carregarValor().then(() => { if (!dica.childElementCount) dica.replaceChildren(...Object.keys(window.MERCADO_TUDO || {}).filter(k => k.length < 110).map(k => h('option', { value: k }))); }).catch(() => {}); guardar(); desenharLinhas(); } }, h('option', { value: '' }, 'Escolha…'), Object.entries(QUERO).map(([g, l]) => h('optgroup', { label: g }, l.map(y => h('option', { value: y[0], selected: x.id === y[0] }, y[1])))))),
          x.id === 'linha' ? h('label', {}, 'Texto da linha', h('input', { type: 'text', list: 'linhas-do-jogo', maxlength: 160, value: x.linha || '', placeholder: '#% increased …', onchange: e => muda('linha', e.currentTarget.value.trim()) })) : null,
          /^imune_/.test(x.id) ? null : h('label', {}, `Pelo menos${q && q[2] ? ` (${q[2]})` : ''}`, h('input', { type: 'number', step: 'any', value: x.min, placeholder: hoje !== undefined ? `hoje: ${milhar(hoje)}` : '', onchange: e => muda('min', e.currentTarget.value) })),
          h('label', {}, 'Onde', h('select', { onchange: e => { muda('onde', e.currentTarget.value); desenharLinhas(); } }, h('option', { value: '' }, 'No personagem, venha de onde vier'), [...espacos.filter(s => !/^Ring/.test(s)), 'Anel'].map(s => h('option', { value: s, selected: x.onde === s }, `Nesta peça: ${slotPt(s)}`)))),
          h('label', {}, 'Importância', h('select', { onchange: e => muda('tipo', e.currentTarget.value) }, h('option', { value: 'obrigatorio', selected: x.tipo !== 'preferencial' }, 'Obrigatório'), h('option', { value: 'preferencial', selected: x.tipo === 'preferencial' }, 'Se der'))),
          o.linhas.length > 1 ? h('button', { type: 'button', class: 'miudo', onclick: () => { o.linhas.splice(i, 1); guardar(); desenharLinhas(); } }, 'Tirar') : null); }));
    }
    const naoDeu = t => saida.replaceChildren(h('p', {}, etiqueta('erro', 'Não deu certo'), ' ', t));
    async function procurar() {
      const q = pedido(), vez = ++eu.vez; if (!q.exigencias.length) return naoDeu('Escolha pelo menos uma coisa que o personagem precisa ter.');
      if (q.exigencias.some((x, i) => x.min !== undefined && !(x.min > 0))) return naoDeu('Diga o valor mínimo de cada coisa pedida.');
      saida.replaceChildren(h('p', {}, 'Começando…'));
      try {
        let r = await falar('/api/melhoria', q);
        while (vez === eu.vez && r.estado === 'calculando') { saida.replaceChildren(h('p', {}, h('b', {}, 'Procurando em peças, únicos, runas, joias e árvore, e vestindo cada combinação no seu personagem'), ` · ${r.segundos} segundos`), h('progress', { max: 120, value: Math.min(115, r.segundos), 'aria-label': 'Andamento' }), h('p', {}, h('small', {}, 'Costuma levar de 1 a 2 minutos. Nada é consultado no mercado.'))); await new Promise(x => setTimeout(x, 1000)); if (vez !== eu.vez) return; r = await falar('/api/melhoria', { id: meu.id, ver: r.id }); }
        if (vez !== eu.vez) return; if (r.estado === 'erro') return naoDeu(r.erro); eu.r = r; mostrar();
      } catch (e) { if (vez === eu.vez) naoDeu(e instanceof TypeError ? 'Não consegui falar com o programa de cálculo.' : e.message); }
    }
    const f1 = v => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    const consulta = t => {
      const filtros = { req_filters: { filters: { lvl: { max: meu.nivel } } } };
      if (t.tipo === 'unico') return { status: { option: 'securable' }, name: t.nome, type: t.base, stats: [{ type: 'and', filters: [] }], filters: { ...filtros, misc_filters: { filters: { identified: { option: 'true' } } } } };
      const joia = /^Jewel/.test(t.slot), cat = CATEGORIA[t.slot] || (joia ? 'jewel' : CATEGORIA_TIPO[t.depois && t.depois.tipo]), f = (l, k) => ({ id: l.id, value: { min: Math.floor(l.min * k * 10) / 10 } }), fixas = lista(t.linhas).filter(l => l.id && l.fica), outras = lista(t.linhas).filter(l => l.id && !l.fica);
      filtros.type_filters = { filters: { rarity: { option: 'rare' }, ...(cat ? { category: { option: cat } } : {}) } }; if (lista(t.total).length) filtros.equipment_filters = { filters: Object.fromEntries(t.total.map(x => [x.id, { min: Math.floor(x.min * 0.85) }])) };
      return { status: { option: 'securable' }, stats: [{ type: 'and', filters: fixas.map(l => f(l, 1)) }, ...(outras.length ? [{ type: 'count', value: { min: Math.max(1, outras.length - 1) }, filters: outras.map(l => f(l, 0.8)) }] : [])], filters: filtros };
    };
    function anuncios(i, t, r) {
      const boas = r.itens.filter(x => !x.erro), serve = boas.filter(x => x.atende && !lista(x.perdas).length);
      return [h('p', {}, serve.length ? etiqueta('ok', `${serve.length} ${serve.length === 1 ? 'serve' : 'servem'}`) : etiqueta('aviso', 'Nenhum serve por completo'), ` ${boas.length} anúncios medidos com o resto desta solução já vestido${r.total ? `, de ${milhar(r.total)} encontrados` : ''}.`),
        boas.slice(0, 8).map(x => { const a = x.anuncio, av = h('small', { 'aria-live': 'polite' }), pr = a.preco ? `${fmt(a.preco.valor)} ${MOEDAS[a.preco.moeda] || a.preco.moeda}` : 'sem preço', link = h('a', { class: 'botao', target: '_blank', rel: 'noopener noreferrer' }, 'Abrir no mercado ↗');
          linkMercado({ status: { option: 'securable' }, ...(t.tipo === 'unico' ? { name: a.nome } : {}), type: x.item.base, stats: [{ type: 'and', filters: [] }], filters: a.vendedor ? { trade_filters: { filters: { account: { input: a.vendedor } } } } : {} }).then(l => link.setAttribute('href', l)); link.addEventListener('click', e => abrirNoNavegador(e, av));
          return h('div', { class: 'gema', 'data-anuncio': x.cod }, h('p', {}, h('b', {}, a.nome || x.item.nome), ` (${x.item.base}) · `, h('b', {}, pr), a.vendedor ? h('small', {}, ` · ${a.vendedor}`) : null, ' ', x.atende && !lista(x.perdas).length ? etiqueta('ok', 'Serve') : etiqueta('aviso', x.atende ? 'Atende, mas perde algo' : 'Não atende')),
            h('p', {}, `Dano ${sinal(x.dano)}, vida efetiva ${sinal(x.vida)}. `, x.exigencias.map(e => `${e.nome}: ${f1(e.depois)}${e.un} ${e.ok ? '✓' : '✗'}`).join(' · ')), lista(x.perdas).length ? h('ul', { class: 'linhas' }, x.perdas.map(p => h('li', { class: 'sai' }, `${p.nome}: ${f1(p.antes)} → ${f1(p.depois)}${p.un}`))) : null,
            h('details', {}, h('summary', {}, 'Ver o item'), h('ul', { class: 'linhas' }, lista(x.item.linhas).map(l => h('li', { lang: 'en' }, l)))), h('p', {}, link, av)); })];
    }
    function troca(i, t) {
      const onde = h('div', { 'aria-live': 'polite' }), av = h('small', { 'aria-live': 'polite' }), aqui = t.slot ? slotPt(t.slot) : 'Árvore', compra = t.tipo === 'rara' || t.tipo === 'unico';
      const link = compra ? h('a', { class: 'botao', target: '_blank', rel: 'noopener noreferrer' }, 'Procurar no site ↗') : null; if (link) { linkMercado(consulta(t)).then(l => link.setAttribute('href', l)); link.addEventListener('click', e => abrirNoNavegador(e, av)); }
      const medir = async corpo => { onde.replaceChildren(h('p', {}, 'Medindo cada anúncio no seu personagem…')); try { const r = await falar('/api/melhoria/anuncios', { pedido: eu.r.id, solucao: i, slot: t.slot, ...corpo }); onde.replaceChildren(...(r.itens.length ? anuncios(i, t, r) : [h('p', {}, 'Nenhum anúncio com isto agora.')]).flat(Infinity).filter(Boolean)); } catch (e) { onde.replaceChildren(h('p', {}, etiqueta('erro', 'Não deu certo'), ' ', e.message)); } };
      const cola = compra ? h('textarea', { rows: 1, spellcheck: 'false', 'aria-label': `Página do mercado para ${aqui}`, placeholder: 'Ou cole aqui a página do mercado (Ctrl+V)' }) : null;
      if (cola) cola.addEventListener('paste', async e => { const x = e.clipboardData && e.clipboardData.getData('text/plain'); if (!x) return; e.preventDefault(); await Promise.all([carregarValor(), carregarBases()]); const an = Anuncios.ler(x, window.BASES, window.MERCADO_TUDO, Valor.achar, t.tipo === 'unico').anuncios; if (!an.length) return onde.replaceChildren(h('p', {}, 'Não achei anúncios neste texto.')); medir({ anuncios: an }); });
      const pronto = () => medir({ aceitou: true, liga: (precosTudo && precosTudo.mercado) || (precos && precos.mercado) || 'Conquerors of Wraeclast', consulta: consulta(t) });
      return h('li', { 'data-troca': t.tipo }, h('p', {}, h('b', {}, `${aqui}: `), t.tipo === 'runa' ? [`ponha a runa `, h('b', { lang: 'en' }, t.nome), ` em ${t.naPeca}`, t.tira ? ` no lugar de ${t.tira}` : ', no encaixe vazio'] : t.tipo === 'uncao' ? [`unja ${t.naPeca} com `, h('b', {}, t.nome)] : t.tipo === 'ponto' ? [`pegue `, h('b', {}, t.nome), ` (${t.pontos} ${t.pontos === 1 ? 'ponto' : 'pontos'})`, lista(t.sai).length ? ` e tire ${juntar(t.sai.map(x => x.nome))}` : ''] : [t.tipo === 'unico' ? h('b', { lang: 'en' }, t.nome) : 'uma peça rara com estas linhas', t.antes ? ` no lugar de ${t.antes.nome}` : '']),
        t.tipo !== 'rara' && t.linha ? h('p', { lang: 'en' }, h('small', {}, t.linha)) : h('ul', { class: 'linhas' }, lista(t.texto).map(l => h('li', { lang: 'en' }, l))),
        lista(t.runas).length ? h('p', {}, etiqueta('info', 'Conte com as runas'), ' A conta põe na peça nova as runas de hoje, e elas não saem da peça antiga. Compre de novo: ', h('span', { lang: 'en' }, lista(t.runasNomes).filter(x => x !== 'None').join(', ') || t.runas.join('; ')), '.') : null,
        t.preco ? h('p', {}, h('small', {}, `Preço médio: ${div(t.preco)}`)) : t.tipo === 'runa' ? h('p', {}, h('small', {}, 'Sem preço no poe.ninja agora.')) : null,
        t.feita ? h('p', {}, h('small', {}, `Esta runa é forjada: um Aldur's Legacy e o item único ${t.feita}, que é destruído.`)) : null,
        t.presa ? h('p', {}, etiqueta('aviso', 'Não tem volta'), ` Depois de posta, esta runa não sai e não pode ser trocada.${t.tira ? ` O encaixe está ocupado por ${t.tira}: antes de gastar, confirme no jogo que ele aceita a troca.` : ''}`) : null,
        t.condicao ? h('p', {}, etiqueta('aviso', 'Tem condição'), h('small', { lang: 'en' }, ` ${t.condicao}`)) : null, t.naoVeste ? h('p', {}, etiqueta('aviso', 'Requisito'), ` Pede ${t.naoVeste.pede} de ${ATR_PT[t.naoVeste.atributo]}, e sem a peça antiga você fica com ${t.naoVeste.tem}. Siga a ordem abaixo.`) : null, lista(t.perdeHabilidades).length ? h('p', {}, etiqueta('aviso', 'Perde'), ` ${juntar(t.perdeHabilidades)}`) : null,
        compra ? h('p', {}, h('button', { type: 'button', class: 'miudo', onclick: () => { if (aceitou()) return pronto(); onde.replaceChildren(h('div', { class: 'aviso-mercado' }, h('p', {}, 'Este botão consulta o mercado oficial direto do seu computador, sem login. A Grinding Gear Games diz que programas de fora não devem usar essa parte do site. O app respeita o limite de buscas. A decisão é sua.'), h('button', { type: 'button', class: 'principal', onclick: () => { try { localStorage.setItem('griloMercadoOk', '1'); } catch { /* sem armazenamento */ } pronto(); } }, 'Entendi, pode buscar'), ' ', h('button', { type: 'button', onclick: () => onde.replaceChildren() }, 'Agora não'))); } }, 'Buscar anúncios e medir aqui'), ' ', link, av) : null, cola, onde);
    }
    function solucao(s, i) {
      const u = h('div', { 'aria-live': 'polite' }), ordem = lista(s.ordem);
      return h('section', { class: 'painel oferta', 'data-solucao': i }, h('h3', {}, `Opção ${i + 1}`, lista(s.marcas).length ? h('small', {}, ` · ${juntar(s.marcas)}`) : null), h('p', {}, s.atende && !lista(s.perdas).length ? etiqueta('ok', 'Atende tudo') : s.atende ? etiqueta('aviso', 'Atende, mas perde algo') : etiqueta('erro', 'Não atende')),
        h('div', { class: 'numeros' }, h('div', {}, h('small', {}, 'Dano'), h('b', {}, sinal(s.dano)), `${milhar(eu.r.hoje.dps)} → ${milhar(s.numeros.dps)}`), h('div', {}, h('small', {}, 'Vida efetiva'), h('b', {}, sinal(s.vida)), `${milhar(eu.r.hoje.ehp)} → ${milhar(s.numeros.ehp)}`)),
        h('ul', { class: 'linhas' }, s.exigencias.map(e => h('li', { class: e.ok ? '' : 'sai' }, `${e.nome}${e.onde ? ` (${slotPt(e.onde)})` : ''}: `, /^imune/.test(e.id) ? h('b', {}, e.ok ? 'sim, sempre' : `não (${f1(e.depois)}%)`) : h('b', {}, `${f1(e.antes)}${e.un} → ${f1(e.depois)}${e.un}`), e.obrigatorio ? '' : ' · se der'))),
        lista(s.perdas).length ? [h('p', {}, h('b', {}, 'O que piora:')), h('ul', { class: 'linhas' }, s.perdas.map(p => h('li', { class: 'sai' }, `${p.nome}: ${f1(p.antes)}${p.un} → ${f1(p.depois)}${p.un}`)))] : h('p', {}, h('small', {}, `Nada do que você mandou preservar caiu mais de ${f1(o.folga)}%.`)),
        h('h4', {}, `O que fazer (${s.trocas.length})`), h('ol', {}, s.trocas.map(t => troca(i, t))), ordem.length > 1 ? h('p', {}, h('small', {}, `Vista nesta ordem, na cidade: ${ordem.map(slotPt).join(', depois ')}.${s.faltaNoMeio > 0.01 ? ' No meio da troca falta atributo por um instante: não entre em luta até terminar.' : ''}`)) : null,
        h('p', {}, h('button', { type: 'button', onclick: () => jaEquipei({ pedido: eu.r.id, solucao: i }, u) }, 'Já fiz esta troca: recalcular tudo')), h('small', {}, 'Use depois de equipar no jogo. Peça rara entra com as linhas do modelo; para medir a sua de verdade, cole o item em "Achou uma peça?".'), u);
    }
    function mostrar() {
      const r = eu.r, ok = r.solucoes.filter(s => s.atende && !lista(s.perdas).length), quase = r.solucoes.filter(s => !ok.includes(s) && s.trocas.length), n = s => r.solucoes.indexOf(s);
      saida.replaceChildren(...[r.jaAtende ? h('p', {}, etiqueta('ok', 'Você já tem'), ' O personagem de hoje já atende a tudo que você pediu. Não compre nada.') : ok.length ? h('p', {}, etiqueta('ok', `${ok.length} ${ok.length === 1 ? 'caminho atende' : 'caminhos atendem'} a tudo`), ' sem piorar o que você mandou preservar. O primeiro é o que perde menos dano.') : h('p', {}, etiqueta('aviso', 'Nada atende a tudo sem perder algo'), quase.length ? ' Abaixo, os que chegam mais perto e o que cada um custa.' : ' Veja abaixo por que cada fonte ficou de fora.'),
        r.exigencias.filter(e => e.semFonte && !e.ja).map(e => h('p', {}, etiqueta('aviso', 'Sem fonte'), ` Não achei nada que dê "${e.nome}" ${e.onde ? `nesta peça (${slotPt(e.onde)}). Em "Onde", escolha "No personagem" para procurar em tudo` : 'para este personagem'}.`)), h('div', { class: 'ofertas3' }, ok.map(s => solucao(s, n(s)))),
        quase.length ? h('details', { open: !ok.length }, h('summary', {}, `Outros caminhos, com perda (${quase.length})`), h('div', { class: 'ofertas3' }, quase.map(s => solucao(s, n(s))))) : null,
        h('details', {}, h('summary', {}, 'De onde cada coisa pode vir'), r.exigencias.map(e => [h('h4', {}, `${e.nome}${e.onde ? ` (${slotPt(e.onde)})` : ''}: hoje ${f1(e.antes)}, pedido ${f1(e.alvo)}`), h('ul', { class: 'linhas' }, lista(e.fontes).map(f => h('li', {}, h('b', { lang: 'en' }, f.nome), ` · ${FONTE_PT[f.tipo]}${f.slot ? ` · ${slotPt(f.slot)}` : ''} · chega a ${f1(f.fica)}${f.resolve ? ' ✓' : ''} · `, h('small', { lang: 'en' }, f.linha))), lista(e.raras).map(f => h('li', {}, `Peça rara · ${slotPt(f.slot)} · `, h('small', { lang: 'en' }, f.linha))))])),
        lista(r.descartadas).length ? h('details', {}, h('summary', {}, `O que parecia servir e não serve (${r.descartadas.length})`), h('ul', { class: 'linhas' }, r.descartadas.map(d => h('li', {}, h('b', { lang: 'en' }, d.nome), `: ${d.motivo}. `, h('small', { lang: 'en' }, d.linha))))) : null,
        h('p', {}, h('small', {}, `Testei ${r.medidas} de ${r.combinacoes} combinações, cada uma vestida no personagem inteiro, parado e levando golpes. Por isso o dano de partida pode ser diferente do que aparece na leitura.${r.semTempo ? ' As outras tinham perda estimada maior e ficaram de fora pelo tempo.' : ''}${r.incompleto ? ' Uma parte da conta falhou: pode haver outros caminhos.' : ''} As linhas de peça rara são metas: talvez não exista à venda uma peça com todas.`))].flat(Infinity).filter(Boolean));
    }
    desenharLinhas();
    eu.el = h('section', { class: 'painel destaque', id: 'pedidos' }, h('h2', {}, 'Quero exatamente isto'), h('p', {}, 'Diga o que o seu personagem precisa ter, mesmo que não aumente o dano. O app procura em peças, únicos, runas, joias, árvore e unção, e mostra o caminho que perde menos.'), linhas, dica,
      h('p', {}, h('button', { type: 'button', class: 'miudo', onclick: () => { if (o.linhas.length < 6) o.linhas.push({ id: '', onde: '', min: '', tipo: 'obrigatorio' }); guardar(); desenharLinhas(); } }, '+ Pedir mais uma coisa')),
      h('details', {}, h('summary', {}, 'O que não pode piorar, e onde não mexer'), h('div', { class: 'travas' }, GUARDAR.map(([k, n]) => h('label', { class: 'linha' }, h('input', { type: 'checkbox', checked: o.guardar.includes(k), onchange: e => { const s = new Set(o.guardar); if (e.currentTarget.checked) s.add(k); else s.delete(k); o.guardar = [...s]; guardar(); } }), n))),
        h('div', { class: 'ajustes-of' }, h('label', {}, 'Folga aceita (%)', h('input', { type: 'number', min: 0, max: 50, value: o.folga, onchange: e => { o.folga = Math.min(50, Math.max(0, Number(e.currentTarget.value) || 0)); guardar(); } }))), h('p', {}, h('small', {}, 'Requisitos das peças e gemas são sempre preservados. Não mexa nestas posições:')),
        h('div', { class: 'travas' }, espacos.map(s => h('label', { class: 'linha' }, h('input', { type: 'checkbox', checked: travados().includes(s), onchange: e => { const t = new Set(travados()); if (e.currentTarget.checked) t.add(s); else t.delete(s); o.travados = { ...o.travados, [meu.id]: [...t] }; guardar(); } }), slotPt(s))), h('label', { class: 'linha' }, h('input', { type: 'checkbox', checked: !o.arvore, onchange: e => { o.arvore = !e.currentTarget.checked; guardar(); } }), 'Árvore'))),
      h('p', {}, h('button', { type: 'button', class: 'principal', onclick: procurar }, 'Achar como conseguir'), h('small', {}, ' De 1 a 2 minutos.')), saida);
    return eu.el;
  }
  // ---------- as três ofertas ----------
  // Uma pergunta só: "o que eu compro agora?". O servidor busca, mede cada anúncio no personagem inteiro e devolve três ofertas reais (motor/ofertas.js escolhe).
  let caixaOfertas = null;
  const FAIXAS = { economica: 'Econômica', intermediaria: 'Intermediária', maximo: 'Máximo desempenho' };
  const PASSOS_OF = { candidatos: 'Vendo quais posições limitam a sua build e quais únicos disputam…', mercado: 'Consultando o mercado…', medindo: 'Medindo cada anúncio no seu personagem inteiro…', pacotes: 'Vendo se duas trocas juntas rendem mais…' };
  const slotPt = s => /^Jewel/.test(s) ? 'Joia' : s === 'Weapon 2' ? 'Mão secundária' : ESPACO_PT[s] || s;
  function blocoOfertas() {
    if (caixaOfertas && caixaOfertas.id === meu.id) return caixaOfertas.el;
    const eu = caixaOfertas = { id: meu.id, r: null, vez: 0 }, CH = 'pqpOfertas';
    const o = Object.assign({ valor: '', moeda: 'divine', pct: 25, tetoMedio: '', objetivo: 'dano', ganhoMinimo: 1, extraMinimo: 3, perdaVida: 10, soUnicos: false, onde: '', travados: {} }, (() => { try { return JSON.parse(localStorage.getItem(CH)) || {}; } catch { return {}; } })());
    const guardar = () => { try { localStorage.setItem(CH, JSON.stringify(o)); } catch { /* sem armazenamento */ } };
    const travados = () => lista(o.travados && o.travados[meu.id]), aceitou = () => { try { return localStorage.getItem('griloMercadoOk') === '1'; } catch { return false; } };
    const numero = v => v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v);
    if (!Cobertura.permite(meu, o.objetivo)) o.objetivo = 'defesa';
    const pedido = () => ({ id: meu.id, orcamento: numero(o.valor) === null ? null : { valor: numero(o.valor), moeda: o.moeda }, pct: numero(o.pct) ?? 25, tetoMedio: numero(o.tetoMedio), objetivo: o.objetivo, ganhoMinimo: numero(o.ganhoMinimo) ?? 1, extraMinimo: numero(o.extraMinimo) ?? 3, perdaVida: numero(o.perdaVida) ?? 10, soUnicos: o.soUnicos, travados: travados(), posicoes: o.onde === 'Anel' ? ['Ring 1', 'Ring 2', 'Ring 3'] : o.onde ? [o.onde] : [] });
    const saida = h('div', { 'aria-live': 'polite' }), pct = v => v === null ? 'era zero, sem percentual' : sinal(Math.round(v * 10) / 10);
    const falar = async (rota, corpo) => { const r = await fetch(rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }), j = await r.json(); if (!r.ok) throw new Error(j.erro || 'Tente de novo.'); return j; };
    const naoDeu = t => saida.replaceChildren(h('p', {}, etiqueta('erro', 'Não deu certo'), ' ', t));
    const esperar = async (r, vez) => {
      while (vez === eu.vez && r.estado === 'calculando') {
        const total = { candidatos: 5, mercado: 15 + 50 * (r.aFazer ? r.feitas / r.aFazer : 0), medindo: 75, pacotes: 90 }[r.passo] || 3;
        saida.replaceChildren(h('p', {}, h('b', {}, PASSOS_OF[r.passo] || 'Começando…'), r.passo === 'mercado' && r.aFazer ? ` busca ${Math.min(r.feitas + 1, r.aFazer)} de ${r.aFazer}` : '', ` · ${r.segundos} segundos`), h('progress', { max: 100, value: total, 'aria-label': 'Andamento' }), h('p', {}, h('small', {}, 'Costuma levar de 1 a 3 minutos. O mercado limita quantas buscas dá para fazer por minuto.')));
        await new Promise(x => setTimeout(x, 1000)); if (vez !== eu.vez) return null; r = await falar('/api/ofertas', { ...pedido(), ver: r.id });
      }
      return r;
    };
    const pedir = async extra => {
      const vez = ++eu.vez, busca = pedido(); guardar(); saida.replaceChildren(h('p', {}, 'Começando…'));
      try {
        const r = await esperar(await falar('/api/ofertas', { ...pedido(), aceitou: aceitou(), ...extra }), vez); if (!r) return;
        if (r.estado === 'erro') { saida.replaceChildren(h('p', {}, etiqueta('erro', 'Não deu certo'), ' ', r.erro), h('button', { onclick: () => pedir(extra) }, 'Tentar de novo')); return; }
        eu.r = r; eu.busca = r.manual ? null : busca; mostrar();
      } catch (e) { if (vez === eu.vez) naoDeu(e instanceof TypeError ? 'Não consegui falar com o programa de cálculo.' : e.message); }
    };
    // Mudou só um limite: refaz a escolha com o que já foi medido, sem consultar o mercado.
    const refazer = async () => { guardar(); if (!eu.r) return; const vez = ++eu.vez; try { const r = await falar('/api/ofertas', { ...pedido(), ver: eu.r.id }); if (vez === eu.vez && r.estado === 'pronto') { eu.r = r; mostrar(); } } catch { /* mantém o que está na tela */ } };
    const comConsulta = f => {
      if (aceitou()) return f();
      saida.replaceChildren(h('div', { class: 'aviso-mercado' }, h('p', {}, h('b', {}, 'Antes de buscar: '), 'este botão consulta o mercado oficial (pathofexile.com) direto do seu computador, sem login. A Grinding Gear Games diz que programas de fora não devem usar essa parte do site. O app respeita o limite de buscas do site e para se ele pedir. O risco de bloqueio temporário existe, e a decisão é sua.'),
        h('p', {}, 'O app não compra, não fala com vendedor, não entra na sua conta e não envia o seu personagem para ninguém. Se preferir não arriscar, use "Ou cole a página do mercado": a conta é a mesma.'),
        h('button', { type: 'button', class: 'principal', onclick: () => { try { localStorage.setItem('griloMercadoOk', '1'); } catch { /* sem armazenamento */ } f(); } }, 'Entendi, pode buscar'), ' ', h('button', { type: 'button', onclick: () => saida.replaceChildren() }, 'Agora não')));
    };
    const precoDaOferta = x => x.preco ? `${fmt(x.preco.valor)} ${x.preco.moeda === 'outra' ? x.preco.nome : MOEDAS[x.preco.moeda]}` : 'sem preço';
    const convertido = x => { const c = eu.r.cambio; return x.custo === null || x.custo === undefined ? 'sem cotação confiável' : [x.preco && x.preco.moeda !== 'divine' ? `${fmt(x.custo)} Div` : null, c && c.chaos && !(x.preco && x.preco.moeda === 'chaos') ? `${fmt(Math.round(x.custo * c.chaos))} Chaos` : null].filter(Boolean).join(' · '); };
    const abrir = x => {
      const aviso = h('small', { 'aria-live': 'polite' }), a = h('a', { class: 'botao', target: '_blank', rel: 'noopener noreferrer' }, 'Conferir e abrir o anúncio ↗');
      const unicoX = x.item && x.item.raridade === 'UNIQUE';
      linkMercado({ status: { option: 'securable' }, ...(unicoX ? { name: x.nome } : {}), type: x.base, stats: [{ type: 'and', filters: [] }], filters: x.vendedor ? { trade_filters: { filters: { account: { input: x.vendedor } } } } : {} }).then(l => a.setAttribute('href', l));
      a.addEventListener('click', async e => {
        e.preventDefault(); const link = a.href; if (!link) return;
        if (!eu.r.manual) {
          aviso.textContent = ' Conferindo se ainda está à venda…';
          try {
            const r = await falar('/api/oferta', { trabalho: eu.r.id, oferta: x.id });
            if (r.existe === false) { eu.r = r; await refazer(); eu.nota = `"${x.nome}" não está mais à venda. Refiz a escolha com as outras ofertas já medidas.`; mostrar(); return; }
            if (r.mudouPreco) { eu.r = r; await refazer(); eu.nota = `O vendedor mudou o preço de "${x.nome}". Refiz a escolha com o preço novo; confira antes de abrir.`; mostrar(); return; }
          } catch (err) { aviso.textContent = ' ' + err.message; }
        }
        try { const r = await fetch('/api/abrir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ link }) }); aviso.textContent = r.ok ? ' Aberto no seu navegador.' : ' Não consegui abrir o navegador.'; } catch { aviso.textContent = ' Não consegui abrir o navegador.'; }
      });
      const comprei = h('div', { 'aria-live': 'polite' }); return h('div', {}, h('p', {}, a, aviso, x.vendedor ? null : h('small', {}, ' O vendedor não apareceu: o link leva à busca por este item.')), h('p', {}, h('button', { type: 'button', class: 'miudo', onclick: () => jaEquipei({ trabalho: eu.r.id, oferta: x.id }, comprei) }, 'Já comprei e equipei: recalcular tudo')), comprei);
    };
    const linhaNum = (nome, a, d, un = '', casas = 0) => { const f = v => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: casas }), dif = (d || 0) - (a || 0); return h('tr', {}, h('td', {}, nome), h('td', {}, f(a) + un), h('td', {}, f(d) + un), h('td', { class: dif < -0.01 ? 'sai' : dif > 0.01 ? 'entra' : '' }, Math.abs(dif) < 0.01 ? 'igual' : `${dif > 0 ? '+' : ''}${f(dif)}${un ? ' pontos' : ''}`)); };
    const numerosDe = x => { const t = eu.r.hoje, n = x.numeros || {}, R = { fogo: 'fogo', frio: 'frio', raio: 'raio', caos: 'caos' }; return h('div', { class: 'rola' }, h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['', 'Hoje', 'Com esta', 'Diferença'].map(c => h('th', {}, c)))), h('tbody', {},
      linhaNum('Dano por segundo', t.dps, x.dps), linhaNum('Vida efetiva', t.ehp, x.ehp), linhaNum('Vida', t.vida, n.vida), t.es > 1 || n.es > 1 ? linhaNum('Escudo de energia', t.es, n.es) : null, linhaNum('Força', t.forca, n.forca), linhaNum('Destreza', t.destreza, n.destreza), linhaNum('Inteligência', t.inteligencia, n.inteligencia),
      Object.keys(R).map(k => linhaNum(`Resistência a ${R[k]} (o que vale)`, x.res[k].antes, x.res[k].depois, '%')), Object.keys(R).map(k => linhaNum(`Resistência a ${R[k]} (antes do teto)`, x.res[k].totalAntes, x.res[k].totalDepois, '%'))))); };
    const pecaDe = x => [h('p', {}, imagemPeca({ nome: x.nome, base: x.base }), h('b', {}, x.nome), ` (${x.base})`, x.item && x.item.raridade === 'UNIQUE' ? [' ', etiqueta('info', 'único')] : null, x.corrompido ? [' ', etiqueta('aviso', 'corrompido')] : null),
      h('p', {}, 'Vai em: ', h('b', {}, slotPt(x.slot)), x.antes ? [' no lugar de ', h('b', {}, x.antes.nome)] : ' (hoje vazio)')];
    const linhasItem = x => h('ul', { class: 'linhas' }, lista(x.linhas).map(l => h('li', { lang: 'en' }, l)));
    const pontos = x => [...lista(x.motivos), ...lista(x.depende).map(d => d.texto), ...lista(x.duvidas)];
    const cartao = (faixa, x) => {
      const B = eu.r.orcamento, sub = x.substituta;
      return h('section', { class: 'painel oferta', 'data-faixa': faixa, 'data-oferta': x.id }, h('h3', {}, FAIXAS[faixa]), x.faixas.length > 1 ? h('p', {}, h('small', {}, `Também é a melhor da faixa ${juntar(x.faixas.slice(1).map(f => FAIXAS[f].toLowerCase()))}.`)) : null, ...pecaDe(x),
        h('div', { class: 'numeros' }, h('div', {}, h('small', {}, 'Dano'), h('b', {}, pct(x.dano)), `${milhar(eu.r.hoje.dps)} → ${milhar(x.dps)}`), h('div', {}, h('small', {}, 'Vida efetiva'), h('b', {}, pct(x.vida)), `${milhar(eu.r.hoje.ehp)} → ${milhar(x.ehp)}`)),
        h('p', {}, h('b', {}, precoDaOferta(x)), ' ', h('small', {}, convertido(x)), h('br'), h('small', {}, `Vendedor: ${x.vendedor || 'não apareceu'}${x.online ? ' · online' : ''} · lido às ${new Date(x.visto).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`)),
        B > 0 || B === 0 ? h('p', {}, x.foraDoOrcamento ? [etiqueta('aviso', 'Passa do seu dinheiro'), ` Faltam ${fmt(x.falta)} Div.`] : h('small', {}, `Sobram ${fmt(x.saldo)} Div.`)) : null,
        x.precoEstranho ? h('p', {}, etiqueta('aviso', x.precoEstranho.tipo === 'caro' ? 'Preço fora do comum' : 'Barato demais'), ' ', x.precoEstranho.texto) : null,
        h('p', {}, x.porque), x.conselho ? h('p', {}, etiqueta(x.valeADiferenca ? 'ok' : 'aviso', x.valeADiferenca ? 'Rende bem mais' : 'Economize'), ' ', x.conselho) : null, faixa === 'economica' && x.porDivine ? h('p', {}, h('small', {}, `Rende ${fmt(x.porDivine)} pontos por Divine.`)) : null,
        lista(x.riscos).length ? h('ul', { class: 'linhas' }, x.riscos.map(t => h('li', { class: 'sai' }, t))) : null, abrir(x),
        h('details', {}, h('summary', {}, 'Atributos, resistências e o item'), numerosDe(x), linhasItem(x), lista(x.extra).length ? h('p', {}, h('small', {}, `Tem ainda, fora da conta: ${x.extra.join(' · ')}`)) : null, x.antes ? h('p', {}, h('small', {}, `Sai: ${x.antes.nome}. ${lista(x.antes.linhas).join(' · ')}`)) : null),
        sub ? h('p', {}, h('small', {}, `Se já tiver sido vendida: ${sub.nome} (${slotPt(sub.slot)}), ${precoDaOferta(sub)}, ${pct(sub.dano)} de dano.`)) : null);
    };
    const curta = x => h('div', { class: 'gema' }, ...pecaDe(x), h('p', {}, efeito({ dano: Math.round(x.dano * 10) / 10, defesa: Math.round(x.vida * 10) / 10 }), h('b', {}, precoDaOferta(x)), ' ', h('small', {}, convertido(x))), pontos(x).length ? h('ul', { class: 'linhas' }, pontos(x).map(t => h('li', { class: 'sai' }, t))) : null,
      x.resolve ? h('p', {}, etiqueta('ok', 'Dá para resolver na árvore'), ` Troque ${x.resolve.quantos} ${x.resolve.quantos === 1 ? 'ponto' : 'pontos'} de ${x.resolve.de} por ${x.resolve.para}, na cidade, e depois vista a peça. Medido junto: ${pct(x.resolve.dano)} de dano, ${pct(x.resolve.vida)} de vida efetiva. A troca de pontos custa ouro.`) : null, h('details', {}, h('summary', {}, 'Ver o item'), linhasItem(x), lista(x.riscos).length ? h('ul', { class: 'linhas' }, x.riscos.map(t => h('li', { class: 'sai' }, t))) : null), abrir(x));
    const pacote = p => h('div', { class: 'gema' }, h('p', {}, h('b', {}, `Duas trocas juntas: ${pct(p.dano)} de dano, ${pct(p.vida)} de vida efetiva`), p.custo !== null ? ` · ${fmt(p.custo)} Div pelas duas` : ''),
      h('ol', {}, p.ordem.map(s => { const x = p.pecas[p.slotA === s ? 0 : 1]; return h('li', {}, 'Vista ', h('b', {}, x.nome), ` em ${slotPt(s)} (${precoDaOferta(x)}).`); })),
      h('p', {}, h('small', {}, `O ganho é do par. Compre as duas antes de trocar e troque na cidade, nesta ordem. ${p.meio && p.meio.falta > 0 ? 'Entre uma e outra, alguma peça fica desligada: não entre em luta. ' : ''}Para desfazer, vista as antigas na ordem contrária: não venda nada antes de testar.`)),
      h('details', {}, h('summary', {}, 'Ver as duas peças'), p.pecas.map(x => [...pecaDe(x), linhasItem(x), abrir(x)])));
    const dobra = (t, l, f, explica) => l.length ? h('details', {}, h('summary', {}, `${t} (${l.length})`), explica ? h('p', {}, h('small', {}, explica)) : null, l.map(f)) : null;
    function mostrar() {
      const r = eu.r; if (!r || r.estado !== 'pronto') return; const c = r.cobertura, tem = ['economica', 'intermediaria', 'maximo'].filter(f => r.cartoes[f]), nota = eu.nota, falta = [...new Set(Ofertas.semProcurar(eu.busca, pedido()).map(s => s === 'outras' ? 'as outras posições' : s === 'raros' ? 'os itens raros' : slotPt(s)))]; eu.nota = null;
      saida.replaceChildren(...[nota ? h('p', {}, etiqueta('aviso', 'Mudou'), ' ', nota) : null, falta.length ? h('p', {}, etiqueta('aviso', 'Falta procurar'), ` Esta escolha usa a busca anterior, que não olhou: ${juntar(falta)}. Clique em "Achar as três melhores compras" para incluir.`) : null, r.falhaConta ? h('p', {}, etiqueta('aviso', 'Parcial'), ' Parte dos anúncios não pôde ser medida e ficou de fora.') : null,
        r.nenhuma ? h('p', {}, etiqueta('ok', 'Fique com o que você tem'), ' Nenhuma oferta avaliada melhora a sua build sem quebrar alguma coisa.') : null,
        r.avisos.map(t => h('p', {}, etiqueta('info', 'Atenção'), ' ', t)), h('div', { class: 'ofertas3' }, tem.map(f => cartao(f, r.cartoes[f]))),
        r.nenhuma ? null : Object.entries(r.lacunas).map(([f, t]) => h('p', {}, h('b', {}, FAIXAS[f] + ': '), t)), r.proxima ? h('div', {}, h('p', {}, h('b', {}, 'Próxima compra, em outra posição: '), h('small', {}, 'medida sozinha, com a build de hoje. Depois de comprar a primeira, calcule de novo.')), curta(r.proxima)) : null,
        r.nenhuma ? null : h('p', {}, h('b', {}, 'Ou não compre nada: '), `hoje você tem ${milhar(r.hoje.dps)} de dano por segundo e ${milhar(r.hoje.ehp)} de vida efetiva.`),
        lista(r.pacotes).length ? h('div', {}, h('h3', {}, 'Comprar e guardar: duas trocas que se completam'), r.pacotes.map(pacote)) : null,
        dobra('Comprar e guardar: boas, mas falta algo antes', r.guardar, curta, 'Não vista ainda: sozinhas elas desligam alguma coisa. Veja o que precisa vir antes.'),
        dobra('A testar: a conta não prova', r.testar, curta, 'O número pode subir, mas a peça mexe no que faz a sua build funcionar. Só teste se puder voltar atrás.'),
        dobra('Únicos à venda: por que venceram ou não', lista(r.unicos), u => h('p', {}, h('b', {}, u.nome), u.slot ? ` · ${slotPt(u.slot)}` : '', ` · ${precoDaOferta(u)} · ${u.dano === undefined ? '' : pct(u.dano) + ' de dano'} · `, u.venceu ? etiqueta('ok', u.venceu.map(f => FAIXAS[f]).join(' e ')) : u.motivo)),
        dobra('Outros únicos que medi, pelo preço médio', lista(r.unicosAvaliados).filter(u => !u.buscado), u => h('p', {}, h('b', {}, u.nome), ` · ${slotPt(u.slot)} · ~${div(u.preco)} · ${pct(Math.round(u.dano))} de dano, ${pct(Math.round(u.vida))} de vida efetiva${u.falta > 0 ? ' · faltaria atributo' : u.faltaRes > 0 ? ' · baixaria resistência' : ''}`), 'Conta feita com um exemplar comum. Não é um anúncio: por isso não entra nas três ofertas.'),
        Object.keys(r.porPosicao).length ? h('details', {}, h('summary', {}, 'Ver por posição'), Object.entries(r.porPosicao).map(([s, l]) => [h('h4', {}, slotPt(s)), l.map(curta)])) : null,
        h('details', {}, h('summary', {}, `Melhor entre ${c.simulados} anúncios medidos${c.parcial ? ' (busca parcial)' : ''}`), c.linhas.length ? h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['', 'Buscas', 'Existem', 'Lidos', 'Medidos', 'Servem', 'Falharam ou faltam'].map(t => h('th', {}, t)))), h('tbody', {}, c.linhas.map(x => h('tr', {}, h('td', {}, `${x.raridade === 'unica' ? 'Únicos' : 'Raros'}, ${(FAIXAS[x.faixa] || 'pelo mecanismo').toLowerCase()}`), [x.consultas, x.achados, x.lidos, x.simulados, x.validos, x.falhas + x.pendentes].map(v => h('td', {}, v)))))) : null,
          h('p', {}, h('small', {}, `Critério: ${r.objetivo.criterio} Mercado de ${r.plataforma}. Cotação do ${r.cotacao.fonte}${r.cambio ? `: 1 Divine = ${fmt(r.cambio.exalted)} Exalted = ${fmt(r.cambio.chaos)} Chaos, lida às ${new Date(r.cotacao.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ' indisponível agora'}. Medido contra um chefe, com a build como está hoje. A taxa em ouro o mercado não informa.`))),
        c.semUnicos ? h('p', {}, etiqueta('aviso', 'Busca parcial'), ' O mercado não respondeu pelos itens únicos. ', h('button', { onclick: () => comConsulta(() => pedir({ ampliar: true })) }, 'Tentar os únicos de novo')) : null,
        r.pausa ? h('p', {}, etiqueta('aviso', 'Parei no meio'), r.pausa.verificacao ? ' O mercado pediu verificação de humano. Isso só você pode fazer, no site. Use a opção de colar a página.' : ` O mercado pediu para esperar ${r.pausa.segundos} segundos. Mostrei o que já tinha.`) : null,
        lista(r.mantem).map(m => h('p', {}, h('small', {}, m.filtrado ? `Em ${slotPt(m.slot)}, a busca só pediu peças que também dão ${m.recurso}: a de hoje sustenta a sua build com isso.` : `Em ${slotPt(m.slot)}, a peça de hoje dá ${m.recurso}, e o mercado não filtra essa linha. As que não têm ficam em "A testar".`))),
        lista(r.semLinha).map(s => h('p', {}, h('small', {}, `${s.nome}: o mercado não filtra "${s.linha}". Os lidos podem ser de outra versão. Procure essa linha direto no site.`))),
        !r.manual && !r.restantes && r.fundo && !r.pausa ? h('p', {}, h('button', { onclick: () => comConsulta(() => pedir({ ampliar: true })) }, 'Ler mais anúncios das mesmas buscas')) : null,
        !r.manual && (r.restantes || r.pausa) ? h('p', {}, h('button', { onclick: () => comConsulta(() => pedir({ ampliar: true })) }, `Procurar mais (${r.restantes} buscas que faltam)`)) : null].flat(Infinity).filter(Boolean));
    }
    const colar = async texto => {
      if (/^\s*https?:\/\/\S+\s*$/.test(texto)) return naoDeu('O link leva só à busca, sem os anúncios dentro. Abra ele, aperte Ctrl+A e Ctrl+C na página e cole aqui.');
      await Promise.all([carregarValor(), carregarBases()]); const ps = [false, true].map(u => Anuncios.ler(texto, window.BASES, window.MERCADO_TUDO, Valor.achar, u)), an = ps.flatMap((l, i) => l.anuncios.map(a => ({ ...a, u: i }))).filter(a => (/^Rarity: Unique/.test(a.topo) ? 1 : 0) === a.u).slice(0, 120);
      if (!an.length) return naoDeu('Não achei anúncios neste texto. Espere os itens aparecerem na página do mercado, em inglês, aperte Ctrl+A, depois Ctrl+C, e cole aqui.');
      return pedir({ anuncios: an.map(a => ({ topo: a.topo, linhas: a.linhas, corrompido: a.corrompido, nome: a.nome, base: a.base, vendedor: a.vendedor, preco: a.preco })), total: Math.max(...ps.map(l => l.total || 0)) });
    };
    const campoCola = h('textarea', { rows: 2, spellcheck: 'false', 'aria-label': 'Página de resultados do mercado para as três ofertas', placeholder: 'Clique aqui e aperte Ctrl+V' });
    campoCola.addEventListener('paste', e => { const t = e.clipboardData && e.clipboardData.getData('text/plain'); if (!t) return; e.preventDefault(); campoCola.value = ''; colar(t).catch(() => naoDeu('Não consegui ler este texto.')); });
    const campoN = (rot, k, x = {}) => h('label', {}, rot, h('input', { type: 'number', min: 0, step: 'any', value: o[k], ...x, onchange: e => { o[k] = e.currentTarget.value; refazer(); } }));
    const troca = (k, v) => { o[k] = v; guardar(); };
    const espacos = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', ...(lista(meu.itens).some(i => i.slot === 'Ring 3') ? ['Ring 3'] : []), 'Belt', 'Joia'];
    eu.el = h('section', { class: 'painel destaque', id: 'ofertas' }, h('h2', {}, 'O que comprar agora'), h('p', {}, 'O app compara todas as posições, com raros e únicos juntos, mede cada anúncio no seu personagem e traz três ofertas de verdade.'),
      h('div', { class: 'ajustes-of' }, campoN('Quanto você tem', 'valor', { placeholder: 'ex.: 10' }), h('label', {}, 'Moeda', h('select', { onchange: e => { troca('moeda', e.currentTarget.value); refazer(); } }, Object.entries(MOEDAS).map(([k, v]) => h('option', { value: k, selected: o.moeda === k }, v)))),
        h('label', {}, 'Objetivo', h('select', { onchange: e => { troca('objetivo', e.currentTarget.value); refazer(); } }, [['dano', 'Dano contra chefe'], ['mapas', 'Limpar mapas'], ['defesa', 'Sobreviver mais'], ['equilibrio', 'Equilíbrio']].filter(([k]) => Cobertura.permite(meu, k)).map(([k, v]) => h('option', { value: k, selected: o.objetivo === k }, v)))),
        h('label', {}, 'Onde procurar', h('select', { onchange: e => troca('onde', e.currentTarget.value) }, h('option', { value: '' }, 'Onde mais limita a build'), [...espacos.filter(s => !/^Ring/.test(s)), 'Anel'].map(s => h('option', { value: s, selected: o.onde === s }, s === 'Anel' ? 'Anéis' : slotPt(s)))))),
      h('details', {}, h('summary', {}, 'Mais ajustes'), h('div', { class: 'ajustes-of' }, campoN('Econômica: até % do que você tem', 'pct', { max: 100 }), campoN('Intermediária: até (Div)', 'tetoMedio', { placeholder: 'tudo o que você tem' }), campoN('Ganho mínimo (%)', 'ganhoMinimo'), campoN('Diferença que compensa pagar mais (pontos)', 'extraMinimo'), campoN('Aceito perder de vida efetiva até (%)', 'perdaVida', { max: 90 })),
        h('label', { class: 'linha' }, h('input', { type: 'checkbox', checked: o.soUnicos, onchange: e => { troca('soUnicos', e.currentTarget.checked); refazer(); } }), 'Somente únicos'), h('p', {}, h('small', {}, 'Não mexa nestas posições:')),
        h('div', { class: 'travas' }, espacos.map(s => h('label', { class: 'linha' }, h('input', { type: 'checkbox', checked: travados().includes(s), onchange: e => { const t = new Set(travados()); if (e.currentTarget.checked) t.add(s); else t.delete(s); o.travados = { ...o.travados, [meu.id]: [...t] }; refazer(); } }), slotPt(s))))),
      h('p', {}, h('button', { type: 'button', class: 'principal', onclick: () => comConsulta(() => pedir({})) }, 'Achar as três melhores compras'), h('small', {}, ' De 1 a 3 minutos.')),
      h('details', {}, h('summary', {}, 'Ou cole a página do mercado'), h('small', {}, 'Na página de resultados, aperte Ctrl+A e Ctrl+C e cole aqui. Nada é consultado: o app mede só o que você colou.'), campoCola), saida);
    return eu.el;
  }
  // Peça copiada do jogo ou do mercado: o programa de cálculo mede na build de hoje. O campo é um só, para não perder o texto quando a tela se redesenha.
  let campoPeca = null;
  // Item copiado do jogo em português: traduz para o inglês, que é o que o cálculo e o mercado entendem. A lista (900 KB) só carrega quando precisa.
  let listaPt = null;
  async function emIngles(texto) {
    if (!Traduzir.ehPortugues(texto)) return { texto, pt: false, faltou: [] };
    listaPt ??= window.TRADUCAO_PT ? Promise.resolve() : new Promise((ok, falha) => { const s = h('script', { src: 'dados/traducao-pt.js' }); s.onload = ok; s.onerror = () => { s.remove(); listaPt = null; falha(new Error('traducao')); }; document.head.append(s); });
    await listaPt;
    return { ...Traduzir.paraIngles(texto, window.TRADUCAO_PT), pt: true };
  }
  const avisoPt = t => t.pt ? h('p', {}, h('small', {}, t.faltou.length ? `Item em português: traduzi para o inglês, menos ${t.faltou.length === 1 ? 'esta linha' : 'estas linhas'}, que fica${t.faltou.length === 1 ? '' : 'm'} de fora da conta: ${t.faltou.join(' · ')}.` : 'Item em português: traduzi para o inglês e medi.')) : null;
  function blocoPeca() {
    if (campoPeca && campoPeca.id === meu.id) return campoPeca.el;
    const texto = h('textarea', { rows: 5, maxlength: 6000, spellcheck: 'false', 'aria-label': 'Texto do item copiado', placeholder: 'Item Class: Rings\nRarity: Rare\n…' }), saida = h('div', { 'aria-live': 'polite' }), botao = h('button', { class: 'principal' }, 'Medir na minha build');
    const eu = { id: meu.id };
    botao.addEventListener('click', async () => {
      if (!texto.value.trim()) { saida.replaceChildren(h('p', {}, 'Cole o texto do item primeiro.')); return; }
      botao.disabled = true; saida.replaceChildren(h('p', {}, 'Medindo… leva alguns segundos.'));
      try {
        const t = await emIngles(texto.value);
        const r = await fetch('/api/peca', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: eu.id, texto: t.texto }) }), j = await r.json();
        if (meu && meu.id === eu.id) saida.replaceChildren(...(r.ok ? [avisoPt(t), resultadoPeca(j)] : [h('p', {}, etiqueta('erro', 'Não deu certo'), ' ', j.erro || 'Tente de novo.')]).flat(Infinity).filter(Boolean));
      } catch { saida.replaceChildren(h('p', {}, etiqueta('erro', 'Não deu certo'), ' Não consegui falar com o programa de cálculo.')); }
      botao.disabled = false;
    });
    eu.el = h('section', { class: 'painel peca' }, h('h2', {}, 'Achou uma peça? Veja antes de comprar'),
      h('p', {}, 'Copie o item e cole aqui. No jogo, em inglês ou português: mouse em cima do item e Ctrl+C. No mercado oficial: botão de copiar do anúncio.'), texto, botao, saida);
    campoPeca = eu;
    return eu.el;
  }
  const nosDe = ids => ids.filter(id => A.nos[id]).map(id => ({ nome: noDe(id).n.trim(), linhas: noDe(id).s || [] }));
  const nosMeus = () => [...meu.nos.map(x => x.id), ...lista(meu.ascensaoNos)].filter(id => A.nos[id]).map(id => ({ nome: noDe(id).n.trim(), linhas: noDe(id).s || [] }));
  // Atributos: a arma ou a gema desliga se faltar um ponto. Sabe quanto sobra hoje e quanto cada peça dá.
  const ATR_PT = { Str: 'Força', Dex: 'Destreza', Int: 'Inteligência' }, ATR_EN = { Str: 'Strength', Dex: 'Dexterity', Int: 'Intelligence' };
  const daAtributo = (l, k) => { const m = /^\+(\d+) to (.+)$/.exec(l); return m && (m[2] === 'all Attributes' || m[2].split(' and ').includes(ATR_EN[k])) ? Number(m[1]) : 0; };
  function faltaSem(slots, parte = 'total') {
    const a = meu && meu.atributos, f = {}; if (!a) return f;
    for (const k of Object.keys(ATR_PT)) if (a.exige[k] > 0) { const n = lista(a.itens).filter(i => slots.includes(i.slot)).reduce((s, i) => s + i[parte][k], 0) - (a.tem[k] - a.exige[k]); if (n > 0) f[k] = Math.ceil(n); }
    return f;
  }
  const textoFalta = f => juntar(Object.entries(f).map(([k, n]) => `${fmt(n)} de ${ATR_PT[k]}`));
  // Marca nas linhas pedidas o mínimo de atributo que mantém a build ligada. Devolve o que só fecha repondo as runas.
  function marcarAtributos(itens) {
    const slots = itens.map(i => i.slot), falta = faltaSem(slots), semRuna = faltaSem(slots, 'linha'), runas = {};
    const linhas = itens.flatMap(i => lista(i.linhas)); linhas.forEach(x => { delete x.precisa; });
    for (const [k, n] of Object.entries(falta)) {
      const com = linhas.filter(x => daAtributo(x.linha, k)), soma = com.reduce((s, x) => s + daAtributo(x.linha, k), 0), fixo = itens.filter(i => !lista(i.linhas).length && i.item).flatMap(i => lista(i.item.linhas)).reduce((s, l) => s + daAtributo(l, k), 0);
      for (const x of com) x.precisa = Math.max(x.precisa || 0, Math.min(daAtributo(x.linha, k), Math.ceil(Math.max(0, n - fixo) * daAtributo(x.linha, k) / soma)));
      if (n > soma + fixo && !((semRuna[k] || 0) > soma + fixo)) runas[k] = n - soma - fixo;
    }
    // Com Giant's Blood, a própria base pode pedir demais: limite de Força, Destreza e Inteligência da arma nova.
    const a = meu && meu.atributos;
    for (const i of itens) {
      delete i.reqMax; if (!a || !(a.multArma > 1) || !/^Weapon/.test(i.slot)) continue;
      i.reqMax = Object.fromEntries(Object.keys(ATR_PT).map(k => {
        const perde = lista(a.itens).filter(x => slots.includes(x.slot)).reduce((s, x) => s + x.total[k], 0), ganha = linhas.reduce((s, x) => s + (x.precisa && daAtributo(x.linha, k) ? x.precisa : 0), 0);
        return [k, Math.ceil((Math.floor(Math.max(a.exige[k], a.tem[k] - perde + ganha)) + 1) / a.multArma - 1e-9) - 1];
      }));
    }
    return runas;
  }
  function avisoAtributos() {
    const a = meu && meu.atributos; if (!a) return null;
    const nome = i => `${i.nome} (${(ESPACO_PT[i.slot] || i.slot).toLowerCase()})`, sobra = k => a.tem[k] - a.exige[k], usados = Object.keys(ATR_PT).filter(k => a.exige[k] > 0 && lista(a.itens).some(i => i.total[k] > 0));
    const triplo = nosMeus().find(n => n.linhas.some(l => /Triple Attribute requirements/.test(l)));
    const criticas = lista(a.itens).map(i => ({ i, f: faltaSem([i.slot]) })).filter(x => Object.keys(x.f).length);
    const juntas = usados.map(k => { const l = lista(a.itens).filter(i => i.total[k] > 0 && !criticas.some(c => c.i === i && c.f[k])), n = l.reduce((s, i) => s + i.total[k], 0) - sobra(k); return l.length > 1 && n > 0 ? { k, l, n: Math.ceil(n) } : null; }).filter(Boolean);
    if (!triplo && !criticas.length && !juntas.length) return null;
    const pede = k => a.de[k] ? (lista(meu.itens).find(i => i.slot === a.de[k]) || {}).nome : 'suas gemas';
    return h('section', { class: 'painel' }, h('h2', {}, triplo ? `Cuidado: ${triplo.nome} pode desligar a build` : 'Cuidado com os atributos ao trocar peças'),
      h('p', {}, triplo ? `Este ponto da árvore deixa segurar uma arma de duas mãos em cada mão, mas triplica os atributos que as armas pedem. Se faltar 1 ponto, a arma desliga.` : 'Os seus atributos estão perto do mínimo. Se faltar 1 ponto, o item ou a gema que pede desliga.'),
      h('ul', {}, usados.map(k => h('li', {}, h('b', {}, `${ATR_PT[k]}: `), `você tem ${fmt(a.tem[k])} e precisa de ${fmt(a.exige[k])}${pede(k) ? ` (${pede(k)})` : ''}. Sobram ${fmt(Math.max(0, sobra(k)))}.`)),
        criticas.map(x => h('li', { class: 'sai' }, h('b', {}, `${nome(x.i)}: `), `trocar por uma peça sem atributos deixa faltando ${textoFalta(x.f)}.`)),
        juntas.map(x => h('li', {}, h('b', {}, `${juntar(x.l.map(nome))}: `), `uma de cada vez pode. Trocar todas sem repor deixa faltando ${textoFalta({ [x.k]: x.n })}.`))),
      h('p', {}, h('small', {}, 'As sugestões abaixo mantêm o mínimo, e a busca no mercado exige o atributo quando a peça precisa dele.')));
  }
  // A leitura da árvore fica à vista: se o app entendeu errado, a pessoa percebe antes de gastar.
  function arvoreLida(a = Mecanicas.acumula(nosMeus()), itens = lista(meu && meu.itens), titulo = 'O que a sua árvore acumula') {
    const tem = a.defesa.filter(d => a.serve[d.id] && d.soma > 0), nao = a.defesa.filter(d => !a.serve[d.id]);
    const fora = itens.map(i => ({ i, l: lista(i.linhas).filter(l => Mecanicas.foraDaArvore(l, a)) })).filter(x => x.l.length);
    return h('section', { class: 'painel' }, h('h2', {}, titulo), h('p', {}, `Somei os ${a.pontos} pontos. É isto que decide que atributos procurar nos itens.`), h('ul', {},
      a.dano.length ? h('li', {}, h('b', {}, 'Dano: '), a.dano.map(d => `${d.soma}% de ${d.nome}`).join(' · ')) : null,
      a.investe ? h('li', {}, h('b', {}, 'Defesa: '), tem.map(d => `${d.soma}% de ${d.nome}`).concat(a.desvio ? `${a.desvio}% da evasão vira desvio` : []).join(' · ') || 'só pontos que transformam uma defesa em outra') : h('li', {}, h('b', {}, 'Defesa: '), 'a árvore não aumenta armadura, evasão nem escudo.'),
      a.investe && nao.length ? h('li', {}, h('b', {}, 'Não aproveita: '), juntar(nao.map(d => d.nome)), '. O app não procura isso para você.') : null,
      fora.map(x => h('li', { class: 'sai' }, h('b', {}, `${ESPACO_PT[x.i.slot] || x.i.slot} fora da árvore: `), `${x.i.nome} tem "${x.l.join('", "')}".`))));
  }
  function problemasDaPeca(r, e) {
    const p = [], d = e.depois, j = r.hoje;
    if (r.nivel > r.meuNivel) p.push(`Pede nível ${r.nivel}, e você está no ${r.meuNivel}.`);
    if (e.outroTipo) p.push('É outro tipo de arma: confira se as suas habilidades funcionam com ela.');
    if (e.faltaRes > 0.5) p.push(`Fogo, frio ou raio ficam abaixo de 75% (${resistencias(d)}).`);
    if (d.falta > j.falta + 0.5) p.push(`Passam a faltar ${Math.round(d.falta - j.falta)} pontos de atributo para usar tudo.`);
    if ((d.espiritoLivre || 0) < Math.min(0, j.espiritoLivre || 0) - 0.5) p.push(`Passam a faltar ${Math.round(Math.min(0, j.espiritoLivre || 0) - d.espiritoLivre)} de Espírito.`);
    let graves = p.length; // o que desliga ou enfraquece a build; o resto é só aviso
    const novas = new Set(Mecanicas.ler(lista(r.item.linhas)).map(x => x.nome)), lig = ligadasMinhas()[e.slot];
    const arv = Mecanicas.acumula(nosMeus()), semUso = lista(r.item.linhas).filter(l => Mecanicas.foraDaArvore(l, arv));
    if (semUso.length) p.push(`A sua árvore não aproveita "${semUso.join('", "')}".`);
    const mec = mecanicasMinhas();
    for (const l of lista(r.item.linhas)) { const m = Mecanicas.semUso(l, mec); if (m) p.push(`"${l}" não serve: ${m}.`); }
    const perde = lig ? lig.linhas.filter(l => !novas.has(l.mecanica)) : [];
    graves += perde.length;
    for (const l of perde) p.push(`Perde "${l.linha}", que trabalha com ${juntar([...new Set(l.nos)])} na árvore.`);
    const cega = lista(meu.naoMede).find(x => x.onde === 'item' && x.slot === e.slot);
    if (cega && lista(cega.linhas).length) p.push(`A peça de hoje tem efeito que a conta não mede: ${lista(cega.linhas).join(' · ')}`);
    p.graves = graves;
    return p;
  }
  const pesoPeca = e => Math.log(Math.max(0.001, 1 + e.dano / 100)) + 0.3 * Math.log(Math.max(0.001, 1 + e.defesa / 100));
  function resultadoPeca(r) {
    const peso = pesoPeca;
    const l = lista(r.espacos).map(e => ({ ...e, v: peso(e.igualada || e), p: problemasDaPeca(r, e) })).sort((x, y) => (x.p.length > 0) - (y.p.length > 0) || y.v - x.v), ignora = lista(r.ignora);
    return [h('h3', {}, `${r.item.nome}${r.item.base && r.item.base !== r.item.nome ? ` (${r.item.base})` : ''}`), l.map(e => {
      const [tipo, t] = e.v > 0.005 ? (e.igualada && peso(e) <= 0.005 ? ['aviso', e.igualada.runas ? 'Só melhora com runas' : 'Só melhora com qualidade'] : e.p.length ? ['aviso', 'Melhora, mas confira'] : ['ok', 'Vale a pena']) : e.v < -0.005 ? ['erro', 'Piora'] : ['aviso', 'Dá quase na mesma'];
      const onde = /^Jewel/.test(e.slot) ? 'Encaixe de joia' : ESPACO_PT[e.slot] || e.slot;
      return h('div', { class: 'gema' }, h('p', {}, etiqueta(tipo, t), ' ', h('b', {}, onde), e.antes ? ` no lugar de ${e.antes.nome}` : ' (vazio hoje)'),
        h('p', {}, e.dano || e.defesa ? efeito(e) : 'Não muda dano nem vida efetiva.', h('small', {}, ` ${milhar(r.hoje.dps)} → ${milhar(e.depois.dps)} de dano/s · ${milhar(r.hoje.ehp)} → ${milhar(e.depois.ehp)} de vida efetiva · ${resistencias(e.depois)}`)),
        e.igualada ? h('p', {}, `Com ${juntar([e.igualada.runas ? 'as mesmas runas' : null, e.igualada.qualidade ? `${e.igualada.qualidade}% de qualidade` : null].filter(Boolean))} da peça de hoje: `, e.igualada.dano || e.igualada.defesa ? efeito(e.igualada) : 'dá na mesma', '. A nota acima usa este número.') : null,
        e.p.length ? h('ul', { class: 'linhas' }, e.p.map(x => h('li', { class: 'sai' }, x))) : null);
    }), ignora.length ? h('p', {}, etiqueta('aviso', 'Atenção'), ` A conta não mede ${ignora.length === 1 ? 'esta linha' : 'estas linhas'} da peça nova, então ela pode valer mais do que aparece: ${ignora.join(' · ')}`) : null,
      h('p', {}, h('small', {}, 'Medido sozinho na build como está hoje, sem as outras trocas sugeridas.'))];
  }
  // O que o Path of Building não entende nesta build: o número não conta, mas o jogo conta.
  function naoMedido() {
    const l = lista(meu.naoMede); if (!l.length) return null;
    const grupo = (onde, t) => {
      const m = new Map(); for (const x of l.filter(k => k.onde === onde)) { const c = m.get(x.nome) || { ...x, linhas: [] }; for (const t2 of lista(x.linhas)) if (!c.linhas.includes(t2)) c.linhas.push(t2); m.set(x.nome, c); }
      return m.size ? [h('h4', {}, t), h('ul', {}, [...m.values()].map(x => h('li', {}, h('b', {}, x.nome), x.vazio ? ': veio sem atributos no Path of Building, então não conta nada.' : [': ', h('small', { lang: 'en' }, x.linhas.join(' · '))])))] : null;
    };
    const n = new Set(l.map(x => x.onde + x.nome)).size;
    return h('details', { class: 'pecas' }, h('summary', {}, n === 1 ? '1 coisa que o cálculo não mede' : `${n} coisas que o cálculo não mede`), h('p', {}, 'O jogo usa estes efeitos, mas o dano e a vida efetiva daqui não contam com eles. Não descarte uma peça ou um ponto só porque o número não muda.'),
      grupo('item', 'Itens e joias'), grupo('ascensao', 'Ascensão'), grupo('arvore', 'Árvore'));
  }
  // Peças da build, antes ou depois da mudança, com o texto do jogo de cada uma.
  function pecasDe(r, depois) {
    const doNo = id => A.nos[id] && (A.nos[id].s || []).length ? { nome: noDe(id).n.trim(), linhas: noDe(id).s || [] } : null, daGema = n => G[n] ? { nome: n, linhas: [G[n].descricao || ''] } : null;
    const trocadas = new Map(lista(r.joias).map(j => [String(j.no), j.depois])), hab = r.habilidade;
    const naArvore = new Set(lista(depois ? r.arvore.depois : r.arvore.antes).map(x => String(x.id)));
    const doItem = i => i && /^Grilo /.test(i.nome || '') ? { ...i, nome: `${i.base} nova` } : i;
    return [...lista(r.itens).map(i => depois && i.acao === 'trocar' ? doItem(i.depois) : i.antes), ...lista(meu.itens2),
      ...lista(meu.joias).filter(j => naArvore.has(String(j.no))).map(j => depois && doItem(trocadas.get(String(j.no))) || j),
      ...[...naArvore].map(doNo), ...lista(depois ? r.ascensao.depois : r.ascensao.antes).map(doNo),
      daGema(depois ? hab.para : hab.de), ...lista(depois ? hab.suportesDepois : hab.suportesAntes).map(daGema),
      ...meu.habilidades.filter(x => x.gema !== hab.de).flatMap(x => [daGema(x.gema), ...lista(x.suportes).map(daGema)])].filter(x => x && x.nome);
  }
  const porPouco = 'É uma opção válida, mas não ganhou nos dois números com folga. O app fica com a versão de vida porque peças de escudo custam mais e o escudo só recarrega longe dos golpes.';
  const explicaVida1 = es => h('p', {}, h('b', {}, 'Chaos Inoculation: '), 'a vida máxima vira 1 e você fica imune a dano de caos e a sangramento. Quem aguenta os golpes é o escudo de energia', es > 0 ? ` (${milhar(es)})` : '', ', então toda vida no equipamento e na árvore vira escudo.');
  const deQuem = x => { const u = [...new Set(x.pecas)]; return u.length > 4 ? juntar([...u.slice(0, 3), `mais ${u.length - 3}`]) : juntar(u); };
  function oQueMuda(r, igual) {
    const tinha = new Set(lista(r.arvore.antes).map(x => String(x.id))), regras = lista(r.arvore.depois).filter(x => !tinha.has(String(x.id)) && A.nos[x.id] && A.nos[x.id].f & 2).map(x => noDe(x.id));
    const c = Mecanicas.comparar(pecasDe(r, false), pecasDe(r, true)), item = x => h('li', {}, h('b', {}, x.nome), ` (${deQuem(x)}): ${x.texto}.`), nova = G[r.habilidade.para];
    return h('section', { class: 'painel' }, h('h2', {}, 'O que muda no funcionamento'),
      r.habilidade.de !== r.habilidade.para ? h('p', {}, h('b', {}, r.habilidade.para), ` passa a ser quem mata no lugar de ${r.habilidade.de}.`, nova ? [' No jogo: ', descricaoGema(r.habilidade.para)] : null) : null,
      !c.novas.length && !c.perdidas.length ? h('p', {}, igual ? 'Nada: a build continua jogando do mesmo jeito. As trocas só reforçam o que já existe.' : 'Nenhuma mecânica entra ou sai com as outras trocas.') : null,
      regras.length ? h('p', {}, etiqueta('aviso', 'Atenção'), ` A árvore sugerida pega ${juntar(regras.map(x => x.n))}, que ${regras.length === 1 ? 'muda uma regra' : 'mudam regras'} da build. Leia antes de pegar: `, h('small', { lang: 'en' }, regras.map(x => (x.s || []).join(' · ')).join(' | '))) : null,
      c.fortes.length ? [h('h3', {}, 'Reforça'), h('ul', {}, c.fortes.map(item))] : null,
      c.novas.length ? [h('h3', {}, 'Passa a ter'), h('ul', {}, c.novas.map(item))] : null,
      c.perdidas.length ? [h('h3', {}, 'Deixa de ter'), h('ul', {}, c.perdidas.map(item))] : null,
      h('p', {}, h('small', {}, 'Lido do texto das peças que entram e saem.')));
  }
  function secundariaDe(r) {
    const s = r.secundaria; if (!s) return null;
    const auto = s.arma === 'auto', todas = lista(s.testadas).filter(x => x.dps > 0), melhor = todas[0], l = s.uso === 'chefe' ? todas : todas.filter(x => x.dps >= 0.4 * melhor.dps);
    if (!melhor) return auto ? null : h('section', { class: 'painel' }, h('h2', {}, 'Arma secundária'), h('p', {}, 'O app não conseguiu medir nenhuma habilidade dessa arma na sua build.'));
    if (auto && (melhor.dps < 0.6 * s.principal || melhor.falta > 60)) return null;
    const nome = OPC.armas[melhor.arma].nome, chefe = s.uso === 'chefe', aviso = [];
    const mec = [...new Set(lista(s.ocupada).flatMap(i => nomesMec(i.linhas)))];
    if (lista(s.ocupada).length && !melhor.sua) aviso.push(`Ela ocupa o lugar de ${juntar(s.ocupada.map(i => i.nome))}${mec.length ? `. Você perde: ${juntar(mec)}` : ''}.`);
    if (melhor.falta > 0) aviso.push(`Faltam ${Math.round(melhor.falta)} pontos de atributo para usar essa arma: conte com eles nos itens.`);
    const faz = x => juntar(nomesMec([(G[x.gema] || {}).descricao || '']));
    return h('section', { class: 'painel' }, h('h2', {}, auto ? `Ideia: ${nome.toLowerCase()} no conjunto II` : `Conjunto II: ${nome.toLowerCase()}`),
      h('p', {}, chefe ? `Comece a luta com uma destas e troque para ${r.habilidade.para}. Elas valem pelo efeito, não pelo dano:` : `${auto ? 'O seu conjunto II está vazio. ' : ''}Use para limpar mapas e troque para ${r.habilidade.para} nos chefes.${auto ? ` Se ${r.habilidade.para} já limpa bem, pode ignorar.` : ''}${auto && melhor.dps > 2 * s.principal ? ` O cálculo pode não medir tudo que ${r.habilidade.para} faz, então desconfie da diferença.` : ''}`),
      h('ul', {}, l.map(x => h('li', {}, icone(x.gema), h('b', {}, x.gema), x.arma !== melhor.arma ? ` (${OPC.armas[x.arma].nome.toLowerCase()})` : '', chefe ? `: ${faz(x) || 'veja o texto no jogo'}. ` : `: cerca de ${milhar(x.dps)} de dano por segundo na sua árvore. `, lista(x.suportes).length ? `Suportes: ${juntar(x.suportes)}.` : '', G[x.gema] ? h('div', {}, h('small', {}, h('q', { lang: 'en' }, G[x.gema].descricao))) : null))),
      chefe ? null : h('p', {}, h('small', {}, `${r.habilidade.para} marca ${milhar(s.principal)}. O dano é contra um alvo só; em mapas, o que conta é a área.`)),
      !chefe && lista(s.ocupada).length && !melhor.sua ? h('p', {}, h('b', {}, 'Minha sugestão: '), melhor.dps < s.principal ? `só vale se limpar mapa for o que te incomoda hoje, porque ${r.habilidade.para} bate mais forte e você abre mão do que está no conjunto II.` : `vale testar: nesta conta ela bate mais que ${r.habilidade.para}, mas você abre mão do que está no conjunto II.`) : null,
      aviso.map(t => h('p', {}, etiqueta('aviso', 'Atenção'), ' ', t)),
      melhor.sua ? h('p', {}, 'A conta usou uma arma que você já tem.') : lista(melhor.itens).map((i, n) => h('div', { class: 'gema' }, h('b', {}, i.base + ' raro'), h('ul', { class: 'linhas' }, lista(i.linhas).map(t => h('li', {}, t))), buscarItem(n ? 'Weapon 2' : 'Weapon 1', i, true, 0, null, 'Secundaria'))));
  }
  // Vida 1: explica o pacote quando ele entra, e mostra a conta quando ele perde ou não funciona.
  function vida1De(r) {
    const v = r.vida1 || {}, f = r.depoisDeTudo, linha = x => `${milhar(x.dps)} de dano e ${milhar(x.ehp)} de vida efetiva`, jaTinha = meu.atual && meu.atual.vida === 1;
    if (r.saiuCI) return h('section', { class: 'painel' }, h('h2', {}, 'Chaos Inoculation sai'), h('p', {}, `A ${r.ascensao.para} paga as habilidades com vida (Sanguimancy), e com 1 de vida ${r.habilidade.para} não sai. Por isso a sugestão volta a usar vida.`));
    if (r.usaVida1) return h('section', { class: 'painel' }, h('h2', {}, jaTinha ? 'Vida 1: continua' : 'Esta versão joga com 1 de vida'), explicaVida1(f.es), v.outro ? h('p', {}, `Sem Chaos Inoculation seriam ${linha(v.outro)}. Com ele: ${linha(f)}.`) : null, jaTinha ? null : h('p', {}, etiqueta('aviso', 'Atenção'), ' É um pacote: troque as peças de vida pelas de escudo antes de pegar o Chaos Inoculation. Sozinho, ele só deixa você com 1 de vida.'));
    if (v.motivo === 'custo') return h('section', { class: 'painel' }, h('h2', {}, 'E com 1 de vida (Chaos Inoculation)?'), h('p', {}, `Não dá com ${r.habilidade.para}: a ${r.ascensao.para} paga as habilidades com vida, e 1 de vida não cobre o custo.`, r.ascensao.para === 'Blood Mage' ? ' A saída é a Reap, que vem do cajado Reaping Staff e custa zero: escolha Cajado e Reap acima para ver.' : ''));
    if (v.testado) return h('section', { class: 'painel' }, h('h2', {}, 'E com 1 de vida (Chaos Inoculation)?'), h('p', {}, `O app montou o pacote inteiro: ${linha(v.testado)}. Com vida: ${linha(f)}. ${v.perto ? porPouco : 'No equilíbrio entre dano e defesa, ficou a versão com vida.'}`));
    return null;
  }
  // Os cinco caminhos na mesma régua (motor/combinar.js). O recomendado é o que rende mais, e não sempre "tudo junto".
  const caminhosDe = r => estado.modo === 'melhorar' && r.soItens && r.antes && typeof r.antes.nota === 'number' ? Combinar.comparar({ hoje: r.antes, itens: r.soItens, gemas: (r.caminhos || {}).gemas, arvore: (r.caminhos || {}).arvore, tudo: r.depoisDeTudo }) : null;
  const resumoCaminho = (r, id) => ({ hoje: r.antes, itens: r.soItens, tudo: r.depoisDeTudo })[id] || (r.caminhos || {})[id];
  function painelCaminhos(r, c) {
    if (!c) return null;
    const p = x => x === null || x === undefined ? 'sem base para comparar' : `${x >= 0 ? '+' : ''}${x.toFixed(1).replace('.', ',')}%`, m = c.lista.find(x => x.id === c.melhor), g = (r.caminhos || {}).gemas, av = (r.caminhos || {}).arvore, mesmo = x => !!x && !!m && !x.falhou && Math.round(x.dps) === Math.round(m.dps) && Math.round(x.ehp) === Math.round(m.ehp);
    const sai = g ? lista(g.suportesAntes).filter(x => !lista(g.suportesDepois).includes(x)) : [], entra = g ? lista(g.suportesDepois).filter(x => !lista(g.suportesAntes).includes(x)) : [];
    const ids = l => new Set(lista(l).map(x => String(x.id))), A0 = av ? ids(av.antes) : new Set(), A1 = av ? ids(av.depois) : new Set(), nomesNo = s => [...new Set([...s].filter(id => A.nos[id] && A.nos[id].f & 3).map(id => noDe(id).n))];
    const tira = nomesNo(new Set([...A0].filter(x => !A1.has(x)))), pega = nomesNo(new Set([...A1].filter(x => !A0.has(x))));
    return h('section', { class: 'painel' }, h('h2', {}, 'O que rende mais: um caminho só ou tudo junto?'),
      h('p', {}, h('b', {}, c.melhor === 'hoje' ? 'Ficar como está. ' : `${m.nome}. `), c.melhor === 'hoje' ? 'Nenhum caminho que o app calculou melhora o personagem.' : c.melhor === 'tudo' ? 'Fazer as três coisas rende mais do que qualquer uma sozinha.' : mesmo(c.lista.find(x => x.id === 'tudo')) ? 'Somar as outras mudanças dá o mesmo resultado, então basta esta.' : 'Aqui, somar as outras mudanças não compensa: elas atrapalham o que este caminho ganha.'),
      h('div', { class: 'rola' }, h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['Caminho', 'Dano/s', 'Vida efetiva', 'Situação'].map(t => h('th', {}, t)))), h('tbody', {}, c.lista.map(x => h('tr', x.id === c.melhor ? { class: 'melhor' } : {}, h('td', {}, x.nome), h('td', {}, x.falhou ? '' : `${milhar(x.dps)}${x.id === 'hoje' ? '' : ` (${p(x.dano)})`}`), h('td', {}, x.falhou ? '' : `${milhar(x.ehp)}${x.id === 'hoje' ? '' : ` (${p(x.defesa)})`}`), h('td', {}, x.id === c.melhor ? 'recomendado' : x.motivo || (x.id === 'hoje' ? 'referência' : mesmo(x) ? 'mesmo resultado' : 'melhora, mas menos'))))))),
      sai.length || entra.length ? h('p', {}, h('b', {}, 'Só gemas: '), `sai ${juntar(sai) || 'nada'}; entra ${juntar(entra) || 'nada'}.`, meu && meu.eco && sai.includes(meu.eco.suporte) ? ` Atenção: a conta não vê as repetições de ${meu.eco.suporte}. Com elas, o ganho desta troca seria de ${p(100 * (g.dps / Math.max(1, meu.eco.estimado) - 1))}, e não ${p(100 * (g.dps / Math.max(1, meu.eco.conta) - 1))}.` : null) : null, tira.length || pega.length ? h('p', {}, h('b', {}, 'Só árvore: '), `sai ${juntar(tira) || 'só pontos pequenos'}; entra ${juntar(pega) || 'só pontos pequenos'}.`) : null,
      c.parcial ? h('p', {}, etiqueta('aviso', 'Atenção'), ' Um dos caminhos não terminou. A escolha vale só entre os que aparecem com número.') : null);
  }
  function avisoDesligadas(r) {
    const l = lista(r.desligadas), N = { Str: 'Força', Dex: 'Destreza', Int: 'Inteligência' }; if (!l.length || estado.modo !== 'melhorar') return null;
    return h('p', {}, etiqueta('info', 'Repare'), ` ${l.map(x => x.separados ? `${x.gema} pede ${juntar(Object.entries(x.falta || {}).map(([k, v]) => `${v.pede} de ${N[k]}`))}${lista(x.conjuntos).length > 1 ? ' ao mesmo tempo que os outros atributos, e nenhum conjunto de armas cumpre tudo sozinho' : ''}` : `${x.gema} pede ${x.pede} de ${N[x.atributo]}, e você tem ${Math.round(x.tem)}`).join('; ')}. ${l.length === 1 ? 'Esta gema não funciona' : 'Estas gemas não funcionam'} hoje no jogo, e o app não gastou pontos para ${l.length === 1 ? 'ligá-la' : 'ligá-las'}. O Path of Building e o poe.ninja continuam contando com ${l.length === 1 ? 'ela' : 'elas'}; aqui, não${l.some(x => x.dano < 0) ? `: por isso o seu dano aparece ${fmt(Math.abs(l.reduce((s, x) => s + (x.dano || 0), 0)))}% menor do que lá` : ''}.`);
  }
  function lidoResumo(r, igual, titulo, pdf) {
    const cam = caminhosDe(r), a = r.antes, f = cam ? resumoCaminho(r, cam.melhor) : r.depoisDeTudo, si = estado.modo === 'melhorar' ? r.soItens : null, hp = habPrincipal(meu), pc = (x, y) => y > 0 ? ` (${x >= y ? '+' : ''}${Math.round(100 * (x / y - 1))}%)` : '';
    const eb = igual || si ? null : estadoBase(), rb = eb && eb.estado === 'pronto' ? eb.mudanca : null, b = rb ? rb.depoisDeTudo : null, ve = veredito(a, f, b, r.habilidade, igual, hp.gema);
    const colunas = [['Hoje', a], ...(r.planos ? [['Itens custo-benefício', r.planos.custo.depois], ['Itens de alto investimento', r.planos.alto.depois]] : si ? [['Só com itens e joias', si]] : []), [r.planos ? 'Custo-benefício, com joias, passivas e suportes' : si ? 'Com passivas e suportes também' : 'Depois de tudo', r.depoisDeTudo], ...(b ? [[`Só melhorando ${hp.gema}`, b]] : [])];
    return [estado.modo === 'melhorar' && !pdf ? [blocoTrocado(), blocoOfertas(), blocoPedidos(), avisoRegua(), avisoEco(), blocoParried()] : null, h('section', { class: 'painel destaque veredito' }, h('small', { class: 'ouro' }, titulo.toUpperCase()), h('h2', {}, etiqueta(ve.tipo, { ok: 'Sim', aviso: 'Atenção', erro: 'Não' }[ve.tipo]), ' ', ve.titulo),
      h('div', { class: 'numeros' }, colunas.map(([n, x], i) => h('div', {}, h('small', {}, n), h('b', {}, milhar(x.dps)), 'dano/s' + (i ? pc(x.dps, a.dps) : ''), h('b', {}, milhar(x.ehp)), 'vida efetiva' + (i ? pc(x.ehp, a.ehp) : '')))),
      ve.porque.slice(1).map(t => h('p', {}, t)), r.planos ? h('button', { class: 'principal', onclick: () => { estado.abaLido = 'itens'; desenhar(); window.scrollTo(0, 0); } }, 'Comparar os itens') : null,
      eb && !b ? (eb.estado === 'fila' || eb.estado === 'calculando' ? h('p', {}, `Ainda calculando quanto renderia só melhorar ${hp.gema}; a resposta pode mudar quando terminar.`) : eb.estado === 'carregando' ? null : h('button', { onclick: () => { mudancas.delete(chaveMudanca(pedidoBase())); pedirBase(); desenhar(); } }, `Comparar com só melhorar ${hp.gema}`)) : null),
    avisoDesligadas(r), painelCaminhos(r, cam), comoFunciona(), ligacoesDe(r.ligacoes), vida1De(r), oQueMuda(r, igual), secundariaDe(r)];
  }
  function lidoFazer(r, igual) {
    const melhorar = estado.modo === 'melhorar', hp = habPrincipal(meu), eb = igual || melhorar ? null : estadoBase(), rb = eb && eb.estado === 'pronto' ? eb.mudanca : null;
    const painel = h('section', { class: 'painel' }, h('h2', {}, melhorar ? 'Passivas e suportes que ainda rendem mais' : igual ? 'O que fazer' : `O que fazer para mudar para ${r.habilidade.para}`), melhorar ? h('p', {}, 'Opcional: só depois dos itens. A ascensão não muda.') : null, passosDe(r, !melhorar));
    return [painel, rb ? opcao(`O que fazer para só melhorar ${hp.gema}`, null, false, () => passosDe(rb, true)) : null];
  }
  // Joias que pegam pontos longe da árvore. O número já desconta os pontos que saem para pagar.
  function blocoAlcance(a, preco) {
    if (!a || !a.testadas) return null; const l = lista(a.joias), nomes = x => lista(x).map(p => p.nome).join(', '), m = a.melhor;
    return h('section', { class: 'painel' }, h('h2', {}, 'Joias que alcançam pontos distantes'),
      h('p', {}, `O app testou ${a.testadas} combinações de From Nothing e Controlled Metamorphosis. O ganho já desconta os pontos que saem da árvore para pagar.`),
      !l.length ? h('p', {}, m && m.nome ? `Nenhuma compensou. A que chegou mais perto, ${m.nome} (${m.versao}), daria ${sinal(m.dano)} de dano e ${sinal(m.defesa)} de vida efetiva.` : 'Nenhuma compensou nesta build.') : l.slice(0, 3).map(j => h('div', { class: 'gema' },
        h('div', {}, h('b', {}, `${j.nome} · ${j.versao}`), preco(j) !== null && preco(j) !== undefined ? ` · a partir de ${div(preco(j))}, varia com o keystone ou o anel` : '', ' ', efeito(j)), h('p', {}, h('b', {}, 'Pega: '), nomes(j.pega)), h('p', {}, h('b', {}, `Sai para pagar (${j.pontos} pontos${j.caminho ? `, ${j.caminho} só para chegar ao encaixe` : ''}): `), nomes(j.tira)), j.sai ? h('p', {}, h('b', {}, 'Joia que sai do encaixe: '), j.sai) : null)),
      l.slice(0, 3).some(j => lista(j.pega).some(p => /from Mana|on Low Mana/.test(lista(p.linhas).join(' ')))) ? h('p', {}, etiqueta('aviso', 'Atenção'), ' Parte do ganho vem de pontos que usam a mana como defesa ou pedem mana sobrando. Se a sua mana vive no fim, o ganho cai.') : null,
      l.length ? h('p', {}, h('small', {}, 'O keystone ou o anel precisa ser exatamente o que está escrito: outra versão da mesma joia não alcança estes pontos. Conferido no cálculo, ainda não testado dentro do jogo.')) : null);
  }
  function blocoJoias(r) {
    const l = lista(r.joias); if (!lista(meu.joias).length && !l.length) return null;
    return h('section', { class: 'painel' }, h('h2', {}, 'Joias'), !l.length ? h('p', {}, 'Mantém as de hoje: nenhuma troca compensou.') : l.map(j => h('div', { class: 'gema' }, h('div', {}, j.antes ? [h('span', { class: 'sai' }, j.antes.nome), ' → '] : null, h('b', { class: 'entra' }, j.tipo === 'raro' ? `${j.depois.base} rara` : `${j.depois.nome} (${j.depois.base})`), ` · ${j.tipo === 'raro' ? 'preço varia' : div(j.preco)} `, efeito(j)),
      h('p', {}, h('small', {}, j.antes ? 'A de hoje: ' + lista(j.antes.linhas).join(' · ') : 'O encaixe está vazio.')), h('ul', { class: 'linhas' }, lista(j.depois.linhas).map(t => h('li', {}, t))), porqueDe(j), buscarItem('Joia', j.depois, j.tipo === 'raro', j.preco))),
      h('p', {}, h('small', {}, 'Ficam de fora as joias únicas, as de raio e as que têm efeito que o cálculo não entende: elas podem ser o que liga a build.')));
  }
  // Por que a peça entra: que mecânica da build ela serve, e o que se perde com a que sai.
  function porqueDe(i) {
    const d = Mecanicas.ler(lista((i.depois || {}).linhas)), a = Mecanicas.ler(lista((i.antes || {}).linhas)), ids = new Set(d.map(x => x.id)), perde = a.filter(x => !ids.has(x.id));
    return d.length || perde.length ? h('div', { class: 'porque' }, d.length ? h('small', {}, `Serve para: ${juntar(d.map(x => x.nome.toLowerCase()))}. `) : null, perde.length ? h('small', { class: 'sai' }, `Perde com a que sai: ${juntar(perde.map(x => x.nome.toLowerCase()))}.`) : null) : null;
  }
  function lidoItens(r, igual) {
    const hp = habPrincipal(meu), melhorar = estado.modo === 'melhorar', eb = igual || melhorar ? null : estadoBase(), rb = eb && eb.estado === 'pronto' ? eb.mudanca : null;
    if (melhorar && r.planos) return [blocoPeca(), avisoAtributos(), arvoreLida(), tabelaPlanos(r), blocoUnicos(r), blocoApice(r), blocoJoias(r), blocoAlcance(r.alcance, j => j.preco)];
    const ids = [...lista(r.arvore && r.arvore.depois).map(x => x.id), ...lista(r.ascensao && r.ascensao.depois)];
    return [ids.length ? arvoreLida(Mecanicas.acumula(nosDe(ids)), [], 'O que a árvore sugerida acumula') : null, tabelaItens(r, rb, igual || melhorar, r.ascensao.de === r.ascensao.para ? r.habilidade.para : `${r.habilidade.para} (${r.ascensao.para})`, igual ? hp.gema : r.habilidade.para, eb), blocoJoias(r), blocoAlcance(r.alcance, j => j.preco),
      lista(r.depois).length ? opcao('Opções mais caras', null, false, () => h('ul', {}, r.depois.map(i => h('li', {}, h('b', {}, i.nome), ` (${ESPACO_PT[i.slot].toLowerCase()}) · ${div(i.preco)} `, efeito(i))))) : null];
  }
  function lidoNumeros(r, igual) {
    const a = r.antes, hp = habPrincipal(meu), eb = igual || estado.modo === 'melhorar' ? null : estadoBase(), b = eb && eb.estado === 'pronto' ? eb.mudanca.depoisDeTudo : null;
    return [tabelaParametros(a, r.depoisDeTudo, b, r.habilidade.para, hp.gema, igual), h('section', { class: 'painel' }, h('h2', {}, 'Quanto cada etapa soma'), h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['Depois de mudar', 'Dano/s', 'Vida efetiva'].map(t => h('th', {}, t)))), h('tbody', {}, h('tr', {}, h('td', {}, 'Hoje'), h('td', {}, milhar(a.dps)), h('td', {}, milhar(a.ehp))), r.etapas.map(e => h('tr', {}, h('td', {}, e.nome), h('td', {}, milhar(e.dps)), h('td', {}, milhar(e.ehp)))))),
      h('p', {}, h('small', {}, `Antes e depois usam a mesma régua: um chefe, você parado e levando golpes.${igual ? ' Como a habilidade é a mesma, o app não tira pontos e suportes cujo efeito ele não consegue medir.' : ' Para a habilidade nova, o app não conta Rage, sangramento nem outros estados que a antiga causava; o dano real pode ser maior.'} Confira no jogo.`)))];
  }
  // Itens únicos, keystones e notáveis da ascensão: as peças que costumam ligar a build.
  function pecasChave() {
    const l = [...meu.itens, ...lista(meu.itens2), ...lista(meu.joias)].filter(x => x.raridade === 'UNIQUE').map(x => ({ nome: x.nome, tipo: 'item único', linhas: lista(x.linhas) }));
    for (const x of meu.nos) if (A.nos[x.id] && A.nos[x.id].f & 2) l.push({ nome: noDe(x.id).n, tipo: 'keystone', linhas: noDe(x.id).s || [] });
    for (const id of lista(meu.ascensaoNos)) if (A.nos[id] && A.nos[id].f & 1) l.push({ nome: noDe(id).n, tipo: 'ascensão', linhas: noDe(id).s || [] });
    if (!l.length) return null;
    return h('details', { class: 'pecas' }, h('summary', {}, l.length === 1 ? 'A peça que faz a ligação' : `As ${l.length} peças que fazem a ligação`), h('ul', {}, l.map(x => { const m = Mecanicas.ler(x.linhas); return h('li', {}, h('b', {}, x.nome), ` (${x.tipo})`, m.length ? ': ' + m.slice(0, 4).map(k => k.texto).join('; ') + '.' : '', h('div', {}, h('small', { lang: 'en' }, x.linhas.slice(0, 6).join(' · ')))); })));
  }
  // Texto oficial da habilidade, em português (PoE2DB). O motor continua lendo o texto em inglês; sem a tradução, mostra o inglês.
  function descricaoGema(nome) {
    const pt = (window.GEMAS_PT || {})[nome];
    return pt ? h('q', { lang: 'pt-BR' }, pt.descricao) : h('q', { lang: 'en' }, (G[nome] || {}).descricao || '');
  }
  // O papel de cada habilidade, para a sugestão partir do porquê da build.
  function comoFunciona() {
    const hp = habPrincipal(meu), i = meu.impale; if (!hp || !hp.papel) return null;
    const dos = (...p) => [...new Set(meu.habilidades.filter(x => p.includes(x.papel) && !x.desligada && !(x.papel === 'congela' && !lista(x.suportes).length) && x.gema !== hp.gema).map(x => x.gema))];
    const item = (t, ...c) => h('li', {}, h('b', {}, t), ' ', ...c), congela = dos('congela'), extrai = dos('extrai'), move = dos('move'), esconde = dos('esconde'), outras = dos('persistente', 'reforco', 'apoio');
    const dono = (meu.habilidades.find(x => x.papel === 'congela') || {}).papelItem;
    return h('section', { class: 'painel' }, h('h2', {}, 'Como esta build funciona'), h('ul', {},
      Cobertura.ler(meu).bloqueia ? item(`Quem mata: não sabemos.`, `${hp.gema} é só a mais provável entre as que o app sabe calcular.`) : item(`${hp.gema} é quem mata${hp.gatilho ? `, disparada por ${hp.gatilho}` : ''}.`, i ? `Cada golpe crava um Impale no alvo, que guarda cerca de ${milhar(i.guardado)} de dano. Ele só sai quando outro golpe seu o extrai, porque quem crava não extrai.` : G[hp.gema] ? descricaoGema(hp.gema) : 'É nela que as sugestões se concentram.'),
      i && i.eletrico ? item(`${i.eletrico} transforma em raio.`, 'Com esta arma, o Impale extraído vira dano de raio e explode com 40% do que guardou.') : null,
      i && i.espectral ? item("Maligaro's Workshop transforma em caos.", `O Impale também é Spectral: explode com 60% do que guardou, em dano de caos.${i.caos ? ' A Withering Disintegration aumenta esse dano em alvos com Wither.' : ''}`) : null,
      extrai.length ? item(`${extrai.join(' e ')}:`, 'extraem os Impales, com a Excision tirando um a mais por golpe.') : null,
      congela.length ? item(`${congela.join(' e ')}:`, `só abre a luta, congelando o chefe${dono ? ` com a ${dono}` : ''}${dono === "Winter's Bite" ? ', que também crava 5 Impales no alvo congelado' : ''}. O app não conta como dano e não sugere mudar.`) : null,
      esconde.length ? item(`${esconde.join(' e ')}:`, 'fazem os seus ataques contarem como vindos do Stealth, para emboscar o alvo.') : null,
      move.length ? item('Movimento:', move.join(', ') + '.') : null,
      outras.length ? item('Reforços:', outras.join(', ') + '.') : null, dos('companheiro').length ? item('Companheiro:', dos('companheiro').join(', ') + (dos('doCompanheiro').length ? `, que usa ${juntar(dos('doCompanheiro'))}` : '') + '.') : null, dos('recipiente').length ? item('Gemas que disparam ou guardam outras:', dos('recipiente').join(', ') + '.') : null, meu.habilidades.some(x => x.desligada) ? item('Desligadas no jogo:', juntar(meu.habilidades.filter(x => x.desligada).map(x => x.gema)) + '. Falta atributo para usar.') : null),
      hp.dps < 15000 && meu.nivel >= 85 ? h('p', {}, etiqueta('aviso', 'Atenção'), ` O cálculo só mede ${milhar(hp.dps)} de dano por segundo em ${hp.gema}. Builds de auras, gatilhos e aliados quase não aparecem na conta: use as sugestões de defesa e desconfie das de dano.`) : null,
      pecasChave(), naoMedido(),
      i ? h('p', {}, h('small', {}, 'O Path of Building ainda não calcula Impale. Esta parte é uma estimativa do app, com as regras do PoE2DB e supondo 10 facas acertando o chefe por uso e uns 10 Impales extraídos por segundo, um pouco mais se você ataca mais rápido. Use para comparar opções, não como o dano exato do jogo.')) : null);
  }
  // Compara com o que a pessoa ganharia só melhorando a build que já tem, 
  function pedidoBase() {
    const hp = habPrincipal(meu);
    // O mesmo cálculo do Melhorar: o outro, em ordem fixa (gemas, árvore, itens), dava um número menor e fazia mudar de build parecer melhor do que é.
    return hp && OPC.armas[meu.arma] && meu.ascensao ? { id: meu.id, asc: meu.ascensao, arma: meu.arma, gema: hp.gema, foco: 'itens' } : null;
  }
  function pedirBase() {
    const b = pedidoBase(), d = b && mudancas.get(chaveMudanca(b));
    if (!b || d && ['pronto', 'fila', 'calculando'].includes(d.estado)) return;
    mudancas.set(chaveMudanca(b), { estado: 'fila', segundos: 0 }); consultarMudanca(b, true);
  }
  function estadoBase() {
    const b = pedidoBase(); if (!b) return null;
    const k = chaveMudanca(b);
    if (!mudancas.has(k)) { mudancas.set(k, { estado: 'carregando' }); consultarMudanca(b, false); }
    return mudancas.get(k);
  }
  const META_VIDA = 25000; // a mesma meta de vida efetiva que o otimizador usa no endgame
  function veredito(a, f, b, hab, igual, atual) {
    if (Cobertura.ler(meu).bloqueia) return { tipo: 'aviso', titulo: 'Não dá para dizer se compensa: falta parte do dano de hoje', ficar: false, porque: ['', Cobertura.aviso(meu).texto, `O que dá para comparar é a defesa: ${milhar(a.ehp)} de vida efetiva hoje e ${milhar(f.ehp)} depois.`] };
    const rd = f.dps / Math.max(1, a.dps), re = f.ehp / Math.max(1, a.ehp), pct = x => `${x >= 1 ? '+' : ''}${Math.round(100 * (x - 1))}%`;
    const nota = (x, y) => Math.log(Math.max(1, x.dps) / Math.max(1, y.dps)) + 0.8 * Math.log(Math.max(1, x.ehp) / Math.max(1, y.ehp));
    let tipo, titulo, ficar = false;
    if (rd >= 0.97 && re >= 0.97 && nota(f, a) > 0.05) [tipo, titulo] = ['ok', igual ? 'Dá para melhorar' : 'Vale a pena mudar'];
    else if (rd <= 1.03 && re <= 1.03 && nota(f, a) < -0.05) [tipo, titulo] = ['erro', 'Vale mais ficar como está: a mudança piora'];
    else if (Math.abs(nota(f, a)) <= 0.05) [tipo, titulo] = ['aviso', igual ? 'A sua build já está perto do máximo que o app encontra' : 'Dá quase na mesma'];
    else [tipo, titulo] = ['aviso', rd > re ? 'Depende: ganha dano, mas perde defesa' : 'Depende: ganha defesa, mas perde dano'];
    const porque = [`Contra a sua build de hoje: ${pct(rd)} de dano e ${pct(re)} de vida efetiva.`];
    if (b && !igual) {
      const n = nota(f, b);
      ficar = n <= 0.1;
      if (n < -0.1) { if (tipo !== 'erro') [tipo, titulo] = ['aviso', 'É possível, mas melhorar a build atual rende mais']; porque.push(`Só melhorando ${atual}, você chegaria a ${milhar(b.dps)} de dano e ${milhar(b.ehp)} de vida efetiva.`); }
      else if (n <= 0.1 && tipo === 'ok') [tipo, titulo] = ['aviso', 'Melhora, mas não precisa mudar: melhorar a atual dá quase o mesmo'];
      if (n >= -0.1) porque.push(`${n > 0.1 ? 'Ganha de' : 'Empata com'} só melhorar ${atual} (${milhar(b.dps)} de dano e ${milhar(b.ehp)} de vida efetiva).`);
    }
    const outra = meu.habilidades.filter(x => x.papel !== 'congela').sort((x, y) => y.dps - x.dps)[0];
    if (outra && outra.gema !== hab.para && outra.gema !== hab.de && outra.dps > a.dps * 1.05) porque.push(`Repare: hoje a sua ${outra.gema} já marca ${milhar(outra.dps)} de dano por segundo, mais que a principal. Se é com ela que você joga, escolha ela em Mudar minha build para comparar.`);
    if (meu.impale && hab.de !== hab.para) porque.push(`Compare com cuidado: o dano de hoje inclui a estimativa de Impale e de várias facas no alvo. O de ${hab.para} conta um acerto por uso, então na prática pode ser maior.`);
    if (f.ehp < META_VIDA) porque.push(`A vida efetiva fica em ${milhar(f.ehp)}, abaixo dos ${milhar(META_VIDA)} que o app usa como meta para o endgame: cuidado com golpes fortes.`);
    const gasta = x => ((x.det || {}).custoMana || 0) * ((x.det || {}).velocidade || 0), mana = (f.det || {}).mana || 0;
    if (gasta(f) > mana / 8 && gasta(f) > 1.5 * gasta(a)) porque.push(`Gasta cerca de ${milhar(gasta(f))} de mana por segundo e você tem ${milhar(mana)}: garanta recuperação de mana ou frasco antes de trocar.`);
    if (f.falta > 0) porque.push(`${Math.round(f.falta) === 1 ? 'Falta 1 ponto' : `Faltam ${Math.round(f.falta)} pontos`} de atributo para usar tudo: inclua nos itens.`);
    if (ficar) porque.push(`Em O que fazer estão os dois caminhos: melhorar ${atual} e mudar.`);
    return { tipo, titulo, porque, ficar };
  }
  const PARAMETROS = [['Dano', [['Dano por segundo', 'dps'], ['Dano médio por golpe', 'golpe'], ['Usos por segundo', 'velocidade', 2], ['Chance de acertar', 'acerto', 0, '%'], ['Chance de crítico', 'critico', 1, '%'], ['Multiplicador de crítico', 'multCritico', 2, '×'], ['Dano guardado em cada Impale', 'impale'], ['Custo de mana', 'custoMana', 0, '', -1]]],
    ['Defesa', [['Vida efetiva', 'ehp'], ['Vida', 'vida'], ['Escudo de energia', 'es'], ['Mana', 'mana'], ['Armadura', 'armadura'], ['Evasão', 'evasao'], ['Chance de evitar golpes', 'evitar', 0, '%'], ['Chance de desviar (Deflect)', 'desvio', 0, '%'], ['Chance de bloquear', 'bloqueio', 0, '%'], ['Vida recuperada por segundo', 'regenVida']]],
    ['Maior golpe que aguenta', [['Físico', 'golpeFisico'], ['Fogo', 'golpeFogo'], ['Frio', 'golpeFrio'], ['Raio', 'golpeRaio'], ['Caos', 'golpeCaos']]],
    ['Resistências', [['Fogo', 'fogo', 0, '%'], ['Frio', 'frio', 0, '%'], ['Raio', 'raio', 0, '%'], ['Caos', 'caos', 0, '%']]],
    ['Atributos e movimento', [['Força', 'forca'], ['Destreza', 'destreza'], ['Inteligência', 'inteligencia'], ['Velocidade de movimento', 'movimento', 2, '×']]]];
  function tabelaParametros(a, f, b, nomeNova, nomeAtual, igual) {
    const val = (x, c) => { const v = x && (x[c] ?? (x.det || {})[c]); return typeof v === 'number' && Number.isFinite(v) ? v : null; };
    const mostra = (v, casas, un) => v === null ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: casas || 0 }) + (un || '');
    const corpo = PARAMETROS.map(([grupo, linhas]) => {
      const l = linhas.map(([nome, c, casas, un, sentido]) => {
        const x = val(a, c), y = val(f, c), z = val(b, c); if (x === null && y === null || !x && !y) return null;
        const passo = 0.5 * 10 ** -(casas || 0), muda = x === null || y === null || Math.abs(y - x) < passo ? 0 : Math.sign(y - x) * (sentido || 1);
        return h('tr', {}, h('td', {}, nome), h('td', {}, mostra(x, casas, un)), h('td', {}, h('b', {}, mostra(y, casas, un))), h('td', { class: muda > 0 ? 'entra' : muda < 0 ? 'sai' : '' }, muda > 0 ? 'melhora' : muda < 0 ? 'piora' : 'igual', muda && x > 0 && un !== '%' ? ` (${y >= x ? '+' : ''}${Math.round(100 * (y / x - 1))}%)` : ''), b ? h('td', {}, mostra(z, casas, un)) : null);
      }).filter(Boolean);
      return l.length ? [h('tr', { class: 'grupo' }, h('th', { colspan: b ? 5 : 4 }, grupo)), l] : null;
    });
    return h('section', { class: 'painel' }, h('h2', {}, 'Todos os parâmetros'), h('div', { class: 'rola' }, h('table', { class: 'tabela parametros' },
      h('thead', {}, h('tr', {}, ['', 'Hoje', igual ? 'Depois' : `Com ${nomeNova}`, 'Resultado', ...(b ? [`Só melhorando ${nomeAtual}`] : [])].map(t => h('th', {}, t)))), h('tbody', {}, corpo))));
  }
  function passosDe(r, comItens) {
    const hab = r.habilidade, sAntes = lista(hab.suportesAntes), sDepois = lista(hab.suportesDepois), meus = new Set(lista(hab.meus));
    const antes = new Set(lista(r.arvore.antes).map(x => String(x.id))), depois = new Set(lista(r.arvore.depois).map(x => String(x.id)));
    const aAntes = new Set(lista(r.ascensao.antes).map(String)), aDepois = new Set(lista(r.ascensao.depois).map(String));
    const so = (x, y) => [...x].filter(id => !y.has(id)), cl = { classe: meu.classe };
    const tira = so(antes, depois), poe = so(depois, antes), aTira = so(aAntes, aDepois), aPoe = so(aDepois, aAntes);
    const trocas = trocasDe(r);
    const troca = (esq, dir) => h('div', { class: 'troca' }, h('div', {}, h('h3', { class: 'sai' }, 'Tirar'), esq), h('div', {}, h('h3', { class: 'entra' }, 'Colocar'), dir));
    const passos = [];
    if (hab.de !== hab.para) passos.push([`Troque a habilidade: ${hab.de || '—'} → ${hab.para}`, h('p', {}, icone(hab.de, true), hab.de ? ' → ' : '', icone(hab.para, true)), h('p', {}, hab.jaTem ? 'Você já tem esta gema: passe os suportes abaixo para ela.' : `Consiga a gema ${hab.para}. O cálculo usa ela no nível ${hab.nivel}.`)]);
    const sSai = sAntes.filter(s => !sDepois.includes(s)), sEntra = sDepois.filter(s => !sAntes.includes(s));
    if (sSai.length || sEntra.length) passos.push([`Suportes de ${hab.para}`, h('div', {}, troca(h('ul', {}, sSai.length ? sSai.map(s => h('li', {}, icone(s), s)) : h('li', {}, 'nenhum')), h('ul', {}, sEntra.map(s => h('li', {}, icone(s), h('b', {}, s), meus.has(s) ? ' (você já tem)' : '')))), h('p', {}, 'A lista final: ', h('b', {}, sDepois.join(', ')), '.'))]);
    if (r.linhagem) passos.push([`Compre o suporte de linhagem ${r.linhagem.gema}`, h('p', {}, `Entra no lugar de ${r.linhagem.sai}: ${sinal(r.linhagem.dano)} de dano por ${div(r.linhagem.preco)}. Já está na lista de suportes acima.`)]);
    if (aTira.length || aPoe.length) passos.push([r.ascensao.de === r.ascensao.para ? 'Redistribua a ascensão' : `Mude a ascensão: ${r.ascensao.de || '—'} → ${r.ascensao.para}`, h('div', {}, r.ascensao.de === r.ascensao.para ? null : h('p', {}, 'O jogo permite trocar de ascensão dentro da mesma classe. Confira no jogo as condições e o custo antes de devolver os pontos.'), troca(aTira.length ? listaNos(aTira, cl) : h('p', {}, 'nada'), listaNos(aPoe, cl)))]);
    if (tira.length || poe.length) passos.push([r.arvoreModo === 'refazer' ? `Refaça a árvore: tire ${tira.length} pontos e pegue ${poe.length}` : `Ajuste a árvore: tire ${tira.length} pontos e pegue ${poe.length}`, h('div', {},
      r.arvoreModo === 'refazer' ? h('p', {}, 'Ajustar a árvore atual rendia bem menos, por isso ela muda quase toda. Os pontos próprios de cada conjunto de armas viram pontos comuns.') : null,
      mapaMudanca(antes, depois, meu.classe), troca(listaNos(tira, cl), listaNos(poe, cl)),
      r.atributos ? h('p', {}, `Nos nós "Atributo", a divisão final é: ${r.atributos.Str} em Força, ${r.atributos.Dex} em Destreza e ${r.atributos.Int} em Inteligência.`) : null)]);
    if (comItens && trocas.length) passos.push([trocas.length === 1 ? 'Troque este item' : `Troque estes ${trocas.length} itens, nesta ordem`, h('div', {}, h('ol', {}, trocas.map(i => h('li', {}, h('b', {}, ESPACO_PT[i.slot] + ': '), imagemPeca(i.antes, true), h('span', { class: 'sai' }, i.antes ? i.antes.nome : 'vazio'), ' → ', imagemPeca(i.tipo === 'raro' ? { base: i.depois.base, raro: true } : i.depois, true), h('span', { class: 'entra' }, nomeNovo(i)), ' · ', precoItem(i), ' ', efeito(i)))), h('p', {}, 'Os atributos e a busca de cada um estão em Itens e joias.'), gastoDe(r))]);
    if (comItens && lista(r.joias).length) passos.push([`Troque ${r.joias.length === 1 ? 'uma joia' : r.joias.length + ' joias'}`, h('ul', {}, r.joias.map(j => h('li', {}, imagemPeca(j.antes, true), h('span', { class: 'sai' }, j.antes ? j.antes.nome : 'encaixe vazio'), ' → ', imagemPeca(j.tipo === 'raro' ? { base: j.depois.base, raro: true } : j.depois, true), h('span', { class: 'entra' }, j.tipo === 'raro' ? `${j.depois.base} rara` : j.depois.nome), ' ', efeito(j))))]);
    if (!passos.length) passos.push(['Não precisa mudar nada', h('p', {}, 'O app não achou troca que melhore a sua build sem perder defesa. ')]);
    return h('div', {}, passos.map(([t, c], i) => h('div', { class: 'passo' }, h('span', { class: 'num' }, i + 1), h('div', {}, h('h3', {}, t), c))));
  }
  const trocasDe = r => lista(r.itens).filter(i => i.acao === 'trocar').sort((x, y) => (x.ordem || 0) - (y.ordem || 0));
  const nomeNovo = i => i.tipo === 'raro' ? `${i.depois.base} raro` : i.depois.nome + (i.depois.base ? ` (${i.depois.base})` : '');
  const precoItem = i => (i.tipo === 'seu' ? 'você já tem' : i.tipo === 'raro' ? 'raro, preço varia' : div(i.preco)) + (i.nivel > meu.nivel ? ` · nível ${i.nivel}` : '');
  const gastoDe = r => h('p', {}, r.gasto > 0 ? `Gasta ${div(r.gasto)}${r.linhagem ? `, já com ${div(r.linhagem.preco)} do suporte ${r.linhagem.gema}` : ''}.` : 'Não gasta Divines com itens únicos.', trocasDe(r).some(i => i.tipo === 'raro') ? ' Os itens raros são à parte.' : '');

  // Itens lado a lado: hoje, com a mudança e só melhorando a build atual.
  // Arma: o que a busca pede, medido contra a arma que a pessoa usa hoje.
  function armaDe(x, trocou) {
    const b = x && x.armaBusca, l = b ? lista(b.lista) : [];
    if (!b || (trocou && !b.sugerida)) return null;
    if (!l.length) return trocou ? { fisica: b.fisica, linha: b.linha, hoje: b.hoje, normal: b.sugerida, ampla: { niveis: 0, dps: b.sugerida.dps } } : { fisica: b.fisica, hoje: b.hoje, topo: true };
    return { base: b.base, critico: b.critico, fisica: b.fisica, linha: b.linha, hoje: b.hoje, normal: trocou ? b.sugerida : l[0], ampla: l[l.length - 1] };
  }
  const textoArma = a => `${a.base ? a.base + ' com ' : ''}${a.normal.dps} ou mais de dano${a.fisica ? ' físico' : ''} por segundo${a.critico ? `, ${a.critico}% ou mais de crítico` : ''}${a.normal.niveis ? ` e "${String(a.linha).replace(/\d+/, a.normal.niveis)}"` : ''}`;
  // "Quero trocar esta peça": a pessoa escolhe a peça; o app diz o mínimo que supera a dela e já monta a busca.
  const TOTAL_PT = { ar: 'de armadura na peça', ev: 'de evasão na peça', es: 'de escudo de energia na peça', pdps: 'de dano físico por segundo na arma', dps: 'de dano por segundo na arma' };
  function trocarPeca(x, slot, antes, soUnico, titulo = 'Quero trocar esta peça') {
    const p = x && antes && lista(x.procurar).find(k => k.slot === slot); if (!p) return null;
    const l = lista(p.linhas), tot = lista(p.total), u = p.unico, partes = []; marcarAtributos([p]);
    if (u) partes.push(h('h4', {}, `${u.nome} com valores melhores`), u.fixo ? h('p', {}, 'Os valores deste item único não variam: não há versão melhor dele.') : u.perfeito ? h('p', {}, 'A peça de hoje já tem os valores máximos.')
      : [h('p', {}, 'Mantém todas as interações. A busca pede iguais ou melhores:'), h('ul', { class: 'linhas' }, lista(u.linhas).map(k => h('li', {}, k.linha + (Number((k.linha.match(/\d+(\.\d+)?/) || [])[0]) < k.maximo ? ` (vai até ${fmt(k.maximo)})` : '')))), buscarItem(slot, { ...antes, nome: u.nome, base: u.base, procura: u }, false, Math.max(1, 2 * (precoDe(u) || 0)))]);
    if (!soUnico && p.semTroca) partes.push(h('p', {}, 'Não troque por uma rara: a build depende deste item único, e nem uma rara quase perfeita chega perto.'));
    if (!soUnico && (l.length || tot.length)) {
      const fica = l.filter(k => k.fica), outras = l.filter(k => !k.fica), perde = lista(p.semPedir);
      partes.push(u ? h('h4', {}, 'Trocar por uma peça rara') : null,
        p.fora ? h('p', { class: 'sai' }, `A peça de hoje tem uma defesa que a sua árvore não aproveita. A troca certa é por uma base que a árvore fortalece${p.exemplo ? `, como ${p.exemplo}` : ''}.`) : p.exemplo ? h('p', {}, h('small', {}, `Base que mais ajudou: ${p.exemplo}.`)) : null,
        perde.length ? h('p', { class: 'sai' }, h('small', {}, `${p.igual ? 'A busca não exige' : 'Você perde, e a conta não mede'}: ${perde.join(' · ')}`)) : null,
        h('p', {}, p.igual ? 'A peça de hoje já é muito boa: nem uma rara quase perfeita ganhou dela com folga. Só compensa uma parecida, com valores melhores.' : p.supera ? 'O mínimo para superar a peça de hoje nesta build: ' : 'A peça de hoje já é muito boa. Esta é a rara que chega mais perto: ', efeito(p)),
        fica.length ? [h('small', {}, 'Fica, porque a build usa'), h('ul', { class: 'linhas' }, fica.map(k => h('li', {}, k.linha)))] : null,
        h('small', {}, 'O ideal'), h('ul', { class: 'linhas' }, p.base ? h('li', {}, `Base ${p.base}`) : null, tot.map(t => h('li', {}, `${fmt(t.min)} ${TOTAL_PT[t.id]}`)), outras.map(k => h('li', {}, k.linha))),
        textoPedido(antes, p), buscarItem(slot, { ...antes, procura: p }, true, 0));
    }
    return partes.length ? h('details', { class: 'quero' }, h('summary', {}, titulo), partes) : null;
  }
  // O que liga cada peça de hoje à árvore ou à ascensão: linha que depende de pontos, e pontos que falam da própria peça.
  function ligadasMinhas() {
    return Mecanicas.ligadas(meu.itens, nosMeus());
  }
  // Três colunas: o que a pessoa usa, a melhor compra pelo preço e a de alto investimento. Dano primeiro nas duas.
  // Com dois conjuntos de armas, diz qual arma está na linha e qual fica como está.
  function qualArma(slot) {
    const hp = habPrincipal(meu), prep = meu && meu.habilidades.find(x => x.papel === 'congela' && x.papelItem), dele = prep && lista(meu.itens2).find(x => x.nome === prep.papelItem);
    if (slot !== 'Weapon 1' || !hp || !dele) return null;
    return h('div', {}, h('small', {}, `A do dano, usada pela ${hp.gema}. A ${dele.nome}, que congela o chefe, é outra e fica como está.`));
  }
  function tabelaPlanos(r) {
    buscarPrecos();
    const pl = r.planos, runas = { custo: marcarAtributos(lista(r.planos.custo.itens)), alto: marcarAtributos(lista(r.planos.alto.itens)) }, lig = ligadasMinhas(), travas = new Map(lista(pl.travadas).map(x => [x.slot, x.motivo]));
    const linhas = l => h('ul', { class: 'linhas' }, lista(l).map(x => h('li', {}, x)));
    const ligacao = slot => {
      const x = lig[slot]; if (!x) return null;
      return h('div', { class: 'ligada' }, x.linhas.map(l => h('small', {}, h('b', {}, 'Ligada à árvore: '), `"${l.linha}" trabalha com ${juntar([...new Set(l.nos)])}.`)), x.usam.map(n => h('small', {}, h('b', {}, `${n.nome} usa esta peça: `), h('q', { lang: 'en' }, n.linhas.find(l => /Equipped|Helmet|Armour|Gloves|Boots|Ring|Amulet|Belt|Shield|Focus|Quiver/.test(l)) || n.linhas.join(' · ')))));
    };
    const amarra = s => lista(pl.apice && pl.apice.amarras).find(a => a.slot === s && !/^Weapon/.test(s));
    const col = (id, i) => {
      const x = lista(pl[id].itens).find(k => k.slot === i.slot);
      if (!x) {
        const trava = travas.get(i.slot);
        return h('td', { class: 'mantem' }, h('b', {}, 'Mantém a de hoje'), h('div', {}, h('small', {}, amarra(i.slot) ? `Segura ${textoFalta(amarra(i.slot).falta)} que a build precisa. Para trocar, tem que repor em outras peças: veja "Máximo poder", abaixo.` : trava === 'arvore' ? 'A árvore depende desta peça única.' : trava === 'efeito' ? 'Esta peça única tem um efeito que a conta não mede.' : id === 'custo' ? 'Nenhum único de até 3 Div nem rara de atributos médios supera a sua com folga.' : 'Nem uma rara muito boa supera a sua.')), id === 'custo' ? trocarPeca(r, i.slot, i.antes) : null);
      }
      const raro = x.tipo === 'raro', fica = raro ? lista(x.linhas).filter(k => k.fica) : [], outras = raro ? lista(x.linhas).filter(k => !k.fica) : [], chave = `${i.slot}-${id}`;
      return h('td', {}, imagemNova(x), h('b', { class: 'entra' }, raro ? x.base || x.exemplo ? `${x.base || x.exemplo} (rara)` : 'Peça rara' : `${x.item.nome} (${x.item.base})`), h('div', {}, h('small', {}, raro ? (id === 'custo' ? (x.facil ? 'atributos médios, preço varia' : 'poucos atributos, mas altos') : x.quase ? 'quase perfeita, preço alto' : 'atributos altos, preço alto') : `${div(x.preco)} no poe.ninja${x.nivel > meu.nivel ? ` · nível ${x.nivel}` : ''}`)), h('div', {}, efeito(x)),
        raro ? [fica.length ? [h('small', {}, 'Fica, porque a build usa'), linhas(fica.map(k => k.linha))] : null, h('small', {}, 'O ideal'), linhas([...lista(x.total).map(k => `${fmt(k.min)} ${TOTAL_PT[k.id]}`), ...outras.map(k => k.linha)]), textoPedido(i.antes, x)] : [linhas(x.item.linhas), x.varia ? h('p', { class: 'sai' }, h('small', {}, 'Parte das linhas deste item é sorteada. O ganho vale para um com as linhas acima: confira antes de comprar.')) : null, porqueDe({ antes: i.antes, depois: x.item })],
        buscarItem(i.slot, raro ? { ...i.antes, tipo: x.item.tipo, sub: x.item.sub, procura: { linhas: x.linhas, total: x.total, base: x.base, exemplo: x.exemplo, reqMax: x.reqMax }, valorInicial: id === 'alto' ? 30 : x.facil ? 2 : 5 } : x.item, raro, x.preco, null, chave));
    };
    const total = (p, id) => h('td', {}, h('b', {}, `${milhar(p.depois.dps)} de dano/s`), h('div', {}, efeito({ dano: pct1(p.depois.dps, r.antes.dps), defesa: pct1(p.depois.ehp, r.antes.ehp) })), h('div', {}, h('small', {}, resistencias(p.depois))), h('div', {}, h('small', {}, `${p.gasto > 0 ? `${div(p.gasto)} em itens únicos` : 'Nenhum item único'}${p.raros ? ` · ${p.raros} ${p.raros === 1 ? 'rara à parte' : 'raras à parte'}` : ''}`)), Object.keys(runas[id]).length ? h('div', { class: 'sai' }, h('small', {}, `Reponha nas peças novas as runas de ${juntar(Object.keys(runas[id]).map(k => ATR_PT[k]))} que você usa hoje: com todas as trocas e sem elas, faltam ${textoFalta(runas[id])}.`)) : null);
    const ordem = id => lista(pl[id].itens).slice().sort((x, y) => x.ordem - y.ordem).map(x => ESPACO_PT[x.slot]);
    return h('section', { class: 'painel' }, h('h2', {}, 'Hoje, custo-benefício e alto investimento'),
      h('p', {}, 'Dano primeiro; depois resistências e vida efetiva. Fogo, frio e raio nunca ficam piores que hoje, nem atributos e Espírito; a de caos pode baixar um pouco.'),
      ['custo', 'alto'].map(id => ordem(id).length ? h('p', {}, h('b', {}, id === 'custo' ? 'Ordem de compra, custo-benefício: ' : 'Ordem de compra, alto investimento: '), ordem(id).join(' → ') + '.') : null),
      h('div', { class: 'rola' }, h('table', { class: 'tabela itens3' }, h('thead', {}, h('tr', {}, ['', 'Como está hoje', 'Custo-benefício', 'Alto investimento'].map(x => h('th', {}, x)))),
        h('tbody', {}, h('tr', {}, h('th', {}, 'Total'), h('td', {}, h('b', {}, `${milhar(r.antes.dps)} de dano/s`), h('div', {}, h('small', {}, `${milhar(r.antes.ehp)} de vida efetiva`)), h('div', {}, h('small', {}, resistencias(r.antes)))), total(pl.custo, 'custo'), total(pl.alto, 'alto')),
          lista(r.itens).map(i => h('tr', {}, h('th', {}, ESPACO_PT[i.slot] || i.slot, qualArma(i.slot)), h('td', {}, i.antes ? [imagemPeca(i.antes), h('b', {}, i.antes.nome), h('div', {}, h('small', {}, i.antes.base)), linhas(i.antes.linhas), ligacao(i.slot)] : 'vazio'), col('custo', i), col('alto', i)))))),
      h('p', {}, h('small', {}, 'O ganho de cada peça conta as que vêm antes na ordem de compra. Únicos: preço do poe.ninja. Raras: o app diz o que pedir, e "Achar a melhor para mim" mede os anúncios à venda na sua build.')));
  }
  // Únicos que superam a peça de hoje, em qualquer preço. As colunas mostram uma peça por espaço; aqui a pessoa escolhe o único e busca no mercado.
  function blocoUnicos(r) {
    const l = lista(r.planos.alto.unicos); if (!Array.isArray(r.planos.alto.unicos)) return null;
    const espacos = [...new Set(l.map(x => x.slot))], hoje = s => (lista(r.itens).find(i => i.slot === s) || {}).antes;
    return h('section', { class: 'painel' }, h('h2', {}, 'Itens únicos que superam os seus'),
      h('p', {}, l.length ? 'Todos os únicos com preço no poe.ninja foram medidos na sua build, um de cada vez, sem limite de preço. O ganho é trocando só aquela peça.' : 'Medi na sua build todos os únicos com preço no poe.ninja que cabem nela. Nenhum supera a peça que você usa hoje sem faltar atributo, Espírito ou muita resistência.'),
      espacos.map(s => h('details', {}, h('summary', {}, `${ESPACO_PT[s] || s}: ${l.filter(x => x.slot === s).map(x => `${x.item.nome} (${div(x.preco)})`).join(', ')}`), hoje(s) ? h('p', {}, h('small', {}, `Hoje: ${hoje(s).nome} (${hoje(s).base}).`)) : null,
        l.filter(x => x.slot === s).map((x, k) => h('div', { class: 'gema' }, imagemNova(x), h('b', { class: 'entra' }, `${x.item.nome} (${x.item.base})`), h('div', {}, h('small', {}, `${div(x.preco)} no poe.ninja${x.nivel > meu.nivel ? ` · nível ${x.nivel}` : ''}`)), h('div', {}, efeito(x)), x.repor ? h('p', { class: 'sai' }, `Com ele faltam ${fmt(x.repor)}% de resistência elemental. Reponha em outra peça antes de trocar.`) : null, h('ul', { class: 'linhas' }, lista(x.item.linhas).map(t => h('li', {}, t))),
          x.varia ? h('p', { class: 'sai' }, h('small', {}, 'Parte das linhas deste item é sorteada. O ganho vale para um com as linhas acima: confira antes de comprar.')) : null, buscarItem(s, x.item, false, x.preco, null, `${s}-unico${k}`))))));
  }
  // Máximo poder: o conjunto inteiro muda junto. Mostra cada jeito de fechar a conta de atributos e a ordem em que nada desliga.
  const RUNA_PT = { 'Greater Robust Rune': '+12 de Força', 'Greater Adept Rune': '+12 de Destreza', 'Greater Resolve Rune': '+12 de Inteligência' };
  const RE_ATR = /^\+\d+ to (Strength|Dexterity|Intelligence|all Attributes)|reduced Attribute Requirements/;
  function tituloApice(o, ops) {
    const arma = lista(o.itens).some(i => /^Weapon/.test(i.slot) && lista(i.item.linhas).some(l => RE_ATR.test(l)));
    const am = lista(r0(ops).amarras).filter(a => !/^Weapon/.test(a.slot)), sai = am.filter(a => lista(o.itens).some(i => i.slot === a.slot)), fica = am.filter(a => !sai.includes(a));
    return [sai.length ? `Sem ${juntar(sai.map(a => a.nome))}` : fica.length ? `Mantendo ${juntar(fica.map(a => a.nome))}` : null, am.length || arma ? (arma ? 'com atributo na arma' : 'arma de puro dano') : 'Conjunto completo'].filter(Boolean).join(', ');
  }
  const r0 = x => x || {};
  // Pede ao mercado só o atributo que fecha a conta: a folga do conjunto é descontada de quem dá mais.
  function exigirAtributos(o) {
    const a = o.atributos, folga = Object.fromEntries(Object.keys(ATR_PT).map(k => [k, Math.max(0, Math.floor(a.tem[k] - a.exige[k]))]));
    const linhas = lista(o.itens).flatMap(i => lista(i.linhas)).filter(x => RE_ATR.test(x.linha));
    for (const x of linhas) {
      const v = Number((x.linha.match(/\d+/) || [0])[0]), ks = Object.keys(ATR_PT).filter(k => daAtributo(x.linha, k) && a.exige[k] > 0);
      if (/reduced/.test(x.linha)) { x.precisa = v; continue; }
      delete x.precisa; if (!ks.length) continue;
      const tira = Math.min(v, ...ks.map(k => folga[k])); for (const k of ks) folga[k] -= tira;
      if (v - tira > 0) x.precisa = v - tira;
    }
    for (const x of lista(o.itens).flatMap(i => lista(i.linhas))) if (/to Level of all/.test(x.linha)) x.fica = true; // é o que faz a peça valer a troca
    const m = a.multArma || 1;
    for (const i of lista(o.itens)) { delete i.reqMax; if (m > 1 && /^Weapon/.test(i.slot) && i.tipo === 'raro') i.reqMax = Object.fromEntries(Object.keys(ATR_PT).map(k => [k, Math.ceil((Math.floor(a.tem[k]) + 1) / m - 1e-9) - 1])); }
  }
  function opcaoApice(r, o) {
    exigirAtributos(o);
    const a = o.atributos, nome = s => (ESPACO_PT[s] || s).toLowerCase(), hoje = s => (lista(r.itens).find(i => i.slot === s) || {}).antes, n0 = r0(o.nos && o.nos.antes), n1 = r0(o.nos && o.nos.depois);
    const fica = lista(r.itens).filter(i => i.antes && !lista(o.itens).some(x => x.slot === i.slot)), precisa = Object.keys(ATR_PT).filter(k => a.exige[k] > 0);
    const muda = Object.keys(ATR_PT).map(k => ({ k, d: (n1[k] || 0) - (n0[k] || 0) })), ganha = muda.filter(x => x.d > 0), perde = muda.filter(x => x.d < 0);
    const pontos = ganha.length ? `${fmt(ganha.reduce((s, x) => s + x.d, 0))} pontos de atributo: ${perde.length ? `tire de ${juntar(perde.map(x => `${ATR_PT[x.k]} (${-x.d})`))} e ` : ''}ponha em ${juntar(ganha.map(x => `${ATR_PT[x.k]} (${x.d})`))}. Cada um vale 5 e só custa ouro.` : null;
    const passo = s => s === 'arvore' ? 'pontos de atributo da árvore' : nome(s);
    const daPeca = i => lista(i.item.linhas).filter(l => RE_ATR.test(l));
    const peca = i => { const h0 = hoje(i.slot), raro = i.tipo === 'raro', ru = lista(o.runas).filter(x => x.slot === i.slot);
      return h('tr', {}, h('th', {}, ESPACO_PT[i.slot] || i.slot), h('td', {}, h0 ? [imagemPeca(h0), h('b', {}, h0.nome), h('div', {}, h('small', {}, h0.base))] : 'vazio'),
        h('td', {}, imagemNova(i), h('b', { class: 'entra' }, raro ? i.base || i.exemplo || /^Weapon/.test(i.slot) ? `${i.base || i.exemplo || i.item.base} (rara)` : 'Peça rara' : `${i.item.nome} (${i.item.base})`), h('div', {}, efeito(i), raro ? null : h('small', {}, ` ${div(i.preco)} no poe.ninja`)),
          h('ul', { class: 'linhas' }, raro ? [...lista(i.total).map(k => h('li', {}, `${fmt(k.min)} ${TOTAL_PT[k.id]}`)), ...lista(i.linhas).map(k => h('li', RE_ATR.test(k.linha) ? { class: 'repoe' } : {}, k.linha))] : lista(i.item.linhas).map(l => h('li', {}, l)), ru.map(x => h('li', { class: 'repoe' }, `Runa: ${x.runa} (${RUNA_PT[x.runa] || ''})${x.sai ? ` no lugar de ${x.sai}` : ''}`))),
          raro ? textoPedido(h0 || {}, i) : null,
          buscarItem(i.slot, raro ? { ...h0, tipo: i.item.tipo, sub: i.item.sub, procura: { linhas: i.linhas, total: i.total, base: i.base, reqMax: i.reqMax }, valorInicial: 100 } : i.item, raro, i.preco, null, `${i.slot}-apice`))); };
    return h('div', {}, h('p', {}, h('b', {}, `${milhar(o.depois.dps)} de dano/s`), ' ', efeito({ dano: pct1(o.depois.dps, r.antes.dps), defesa: pct1(o.depois.ehp, r.antes.ehp) }), h('small', {}, ` · ${resistencias(o.depois)}`)),
      h('p', {}, `Troca ${lista(o.itens).length} peças.`, fica.length ? ` Continua com ${juntar(fica.map(i => `${i.antes.nome} (${nome(i.slot)})`))}.` : ' Nenhuma de hoje fica.'),
      h('h3', {}, 'De onde vêm os atributos'),
      h('ul', {}, precisa.map(k => h('li', {}, h('b', {}, `${ATR_PT[k]}: `), `precisa de ${fmt(a.exige[k])}, fica com ${fmt(a.tem[k])} (hoje ${fmt(meu.atributos ? meu.atributos.tem[k] : r.antes[{ Str: 'forca', Dex: 'destreza', Int: 'inteligencia' }[k]])}).`)),
        lista(o.itens).filter(i => daPeca(i).length).map(i => h('li', { class: 'entra' }, `${ESPACO_PT[i.slot] || i.slot}: ${daPeca(i).join(' · ')}`)),
        lista(o.runas).map(x => h('li', { class: 'entra' }, `Runa ${x.naDeHoje ? 'na peça de hoje' : 'na peça nova'} (${nome(x.slot)}): ${x.runa}, ${RUNA_PT[x.runa] || ''}${x.sai ? `, no lugar de ${x.sai}` : ''}`)), pontos ? h('li', { class: 'entra' }, pontos) : null),
      lista(o.ordem).length ? [h('h3', {}, 'Ordem de troca'), h('ol', {}, o.ordem.map(x => h('li', {}, lista(x.trocas).length > 1 ? h('b', {}, 'Tudo de uma vez: ') : null, juntar(lista(x.trocas).map(passo)), h('small', {}, ` · ${milhar(x.dps)} de dano/s`)))), h('p', {}, h('small', {}, 'Nesta ordem nada desliga no caminho. Compre tudo antes de começar a trocar.'))] : null,
      h('div', { class: 'rola' }, h('table', { class: 'tabela itens3 apice' }, h('thead', {}, h('tr', {}, ['', 'Sai', 'Entra'].map(x => h('th', {}, x)))), h('tbody', {}, lista(o.itens).map(peca)))));
  }
  let apiceAtual = null;
  function blocoApice(r) {
    const ap = r.planos && r.planos.apice, ops = lista(ap && ap.opcoes); if (!ops.length) return null;
    const am = lista(ap.amarras).filter(a => !/^Weapon/.test(a.slot)), melhor = ops[0], soltas = am.filter(a => lista(melhor.itens).some(i => i.slot === a.slot)), tudo = lista(melhor.itens).length, usa = lista(r.itens).filter(i => i.antes).length;
    if (!ops.includes(apiceAtual)) apiceAtual = melhor;
    return h('section', { class: 'painel destaque' }, h('h2', {}, 'Máximo poder: trocando o conjunto todo'),
      h('p', {}, `Para chegar no topo, esta build troca ${tudo} das ${usa} peças. O atributo que sai junto com uma peça volta por outra, e a conta já está feita.`),
      am.length ? h('p', {}, am.map(a => `${a.nome} segura a build: sem reposição, faltam ${textoFalta(a.falta)}. `), soltas.length ? `No melhor conjunto ${soltas.length > 1 ? 'elas saem' : 'ela sai'}, com reposição.` : 'Mesmo assim, no melhor conjunto ela fica: repor custa mais dano do que a peça nova dá.') : null,
      ops.length > 1 ? h('div', { class: 'opcoes-apice', role: 'group', 'aria-label': 'Jeitos de montar' }, ops.map((o, k) => h('button', { 'aria-pressed': String(o === apiceAtual), class: o === apiceAtual ? 'principal' : '', onclick: () => { apiceAtual = o; desenhar(); } }, h('b', {}, tituloApice(o, ap)), h('br'), h('small', {}, `${milhar(o.depois.dps)} de dano/s · ${milhar(o.depois.ehp)} de vida efetiva${k === 0 ? ' · melhor' : ''}`)))) : null,
      opcaoApice(r, apiceAtual), h('p', {}, h('small', {}, 'São peças quase perfeitas, o teto da build: podem custar muito ou nem estar à venda. Se pegar uma peça com mais ou menos atributo que o pedido, cole ela em "Achou uma peça?" antes de trocar.')));
  }
  const pct1 = (x, y) => y > 0 ? Math.round(1000 * (x / y - 1)) / 10 : 0;
  const resistencias = x => { return [['fogo', x.fogo], ['frio', x.frio], ['raio', x.raio], ['caos', x.caos]].filter(k => typeof k[1] === 'number').map(([n, v]) => `${n} ${Math.round(v)}%`).join(' · '); };
  function tabelaItens(r, rb, igual, nova, atual, eb) {
    buscarPrecos();
    const linhas = i => h('ul', { class: 'linhas' }, lista(i.linhas).map(l => h('li', {}, l)));
    const col = (x, slot) => {
      const i = x && lista(x.itens).find(k => k.slot === slot);
      const ops = x && (lista(x.opcoes).find(o => o.slot === slot) || {}).lista, uma = lista(ops).filter(o => o.tipo !== 'raro').sort((m, n) => (m.preco > 10) - (n.preco > 10) || n.valor - m.valor)[0];
      const arma = slot === 'Weapon 1' ? armaDe(x, !!i && i.acao === 'trocar' && i.tipo === 'raro') : null;
      if (arma && arma.topo) return h('td', { class: 'mantem' }, h('b', {}, 'Mantém a de hoje'), h('div', {}, h('small', {}, `A sua tem ${arma.hoje} de dano${arma.fisica ? ' físico' : ''} por segundo. Para esta habilidade, o app não achou nenhuma rara realista que a supere.`)), trocarPeca(x, slot, i && i.antes));
      if (arma && i && i.acao !== 'trocar') return h('td', { class: 'mantem' }, h('b', {}, 'Mantém a de hoje'), h('div', {}, h('small', {}, `A sua tem ${arma.hoje} de dano${arma.fisica ? ' físico' : ''} por segundo, e o app não achou troca melhor de até ${x.porItem} Div. Só compensa uma rara com ${textoArma(arma)}. Costuma custar mais.`)),
        buscarItem(slot, i.antes, true, 0, arma), trocarPeca(x, slot, i.antes, true));
      if (!i || i.acao !== 'trocar') return h('td', { class: 'mantem' }, x ? 'Mantém o de hoje' : '—', uma ? h('div', {}, imagemPeca(uma.item, true), h('small', {}, 'Outra opção: '), h('b', {}, uma.item.nome), h('small', {}, ` · ${div(uma.preco)} `), efeito(uma), buscarItem(slot, uma.item, false, uma.preco)) : null, trocarPeca(x, slot, i && i.antes));
      return h('td', {}, imagemNova(i), h('b', { class: 'entra' }, nomeNovo(i)), h('div', {}, h('small', {}, precoItem(i))), h('div', {}, efeito(i)), linhas(i.depois), porqueDe(i), i.tipo === 'seu' ? null : arma ? h('div', {}, h('small', {}, `A busca pede ${textoArma(arma)}.`)) : null, buscarItem(slot, i.depois, i.tipo === 'raro', i.preco, i.tipo === 'raro' ? arma : null), i.tipo === 'raro' ? null : trocarPeca(x, slot, i.antes, false, 'Prefiro outra peça'));
    };
    const semBase = !igual && !rb, esperando = eb && ['fila', 'calculando', 'carregando'].includes(eb.estado);
    const total = x => h('td', {}, gastoDe(x));
    return h('section', { class: 'painel' }, h('h2', {}, igual ? 'Itens: hoje e depois' : 'Itens: hoje, mudando e só melhorando'),
      semBase ? h('p', {}, esperando ? `A coluna de só melhorar ${atual} ainda está calculando.` : `Para ver a coluna de só melhorar ${atual}, use o botão de comparar, na aba Resumo.`) : null,
      h('div', { class: 'rola' }, h('table', { class: 'tabela itens3' },
        h('thead', {}, h('tr', {}, ['', 'Como está hoje', igual ? `Melhorando ${atual}` : `Mudando para ${nova}`, ...(igual || semBase ? [] : [`Só melhorando ${atual}`])].map(t => h('th', {}, t)))),
        h('tbody', {}, lista(r.itens).map(i => h('tr', {}, h('th', {}, ESPACO_PT[i.slot] || i.slot, qualArma(i.slot)), h('td', {}, i.antes ? [imagemPeca(i.antes), h('b', {}, i.antes.nome), h('div', {}, h('small', {}, i.antes.base)), linhas(i.antes)] : 'vazio'), col(r, i.slot), igual || semBase ? null : col(rb, i.slot))),
          h('tr', {}, h('th', {}, 'Custo'), h('td', {}, '—'), total(r), igual || semBase ? null : total(rb))))),
      h('p', {}, h('small', {}, `O app testou ${r.itensTestados} opções, com únicos de até ${r.porItem} Div cada. "Mantém" quer dizer que nenhuma compensou naquele espaço. Para comprar, informe o valor e a moeda e clique em Buscar: o mercado oficial abre com tudo preenchido. Nos raros, a busca pede todos os atributos mostrados, com até 10% a menos.`)));
  }
  // O conteúdo só é montado ao abrir, porque o desenho da árvore precisa estar visível para ter tamanho.
  function opcao(titulo, selo, aberta, montar) {
    const corpo = h('div', {}), d = h('details', { class: 'painel opcao' }, h('summary', {}, h('h2', {}, titulo), selo), corpo);
    const encher = () => { if (d.open && !corpo.firstChild) corpo.append(montar()); };
    d.addEventListener('toggle', encher); if (aberta) { d.open = true; encher(); }
    return d;
  }
  // ---------- quanto vale meu item ----------
  // Moeda e único têm preço publicado no poe.ninja. Raro e mágico dependem dos atributos: o app monta a busca de parecidos e a pessoa vê os anúncios no mercado oficial.
  let quadroValor = null, precosTudo = null, listaTudo = null;
  function carregarValor() {
    listaTudo ??= window.MERCADO_TUDO ? Promise.resolve() : new Promise((ok, falha) => { const s = h('script', { src: 'dados/mercado-tudo.js' }); s.onload = ok; s.onerror = () => { s.remove(); listaTudo = null; falha(new Error('lista')); }; document.head.append(s); });
    if (precosTudo && Date.now() - precosTudo.em > 2 * 3600e3) precosTudo = null;
    const precosOk = precosTudo || location.protocol === 'file:' ? Promise.resolve(precosTudo) : fetch('/api/precos?tudo=1' + (estado.personagem ? '&id=' + estado.personagem : '')).then(r => r.ok ? r.json() : null).then(j => { precosTudo = j && j.itens && typeof j.itens === 'object' ? { ...j, em: Date.now() } : null; return precosTudo; }).catch(() => null);
    return Promise.all([listaTudo, precosOk]);
  }
  // Valor na moeda em que se negocia: abaixo de 1 Divine, em Chaos ou Exalted.
  function emMoeda(v) {
    const c = precosTudo && precosTudo.cambio; if (v >= 1 || !c) return div(v);
    const ch = v * c.chaos, ex = v * c.exalted;
    return ch >= 1 ? `${fmt(ch)} Chaos` : ex >= 0.1 ? `${fmt(ex)} Exalted` : 'menos de 0,1 Exalted';
  }
  // Enquanto você joga: o filtro com preços e a janelinha do Ctrl+C. Quem grava o arquivo e abre a janelinha é o servidor.
  const postar = async (rota, corpo) => { const r = await fetch(rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo || {}) }), j = await r.json(); if (!r.ok) throw new Error(j.erro || 'Não deu certo.'); return j; };
  function painelDrops() {
    const caixa = h('section', { class: 'painel peca valor drops' }, h('h2', {}, 'Enquanto você joga'), h('p', {}, 'Carregando…'));
    if (location.protocol === 'file:') { caixa.replaceChildren(h('h2', {}, 'Enquanto você joga'), h('p', {}, 'Abra o app pelo "Abrir PQP" para usar o filtro e a janelinha.')); return caixa; }
    let e = null, recado = null, recadoJ = null;
    const tentar = async (f, onde) => { try { await f(); } catch (err) { if (onde === 'j') recadoJ = [etiqueta('erro', 'Não deu certo'), ' ' + err.message]; else recado = [etiqueta('erro', 'Não deu certo'), ' ' + err.message]; } pintar(); };
    const mudar = (q, onde) => tentar(async () => { e = await postar('/api/drops', q); }, onde);
    const gerar = () => { recado = 'Buscando os preços e montando o filtro…'; pintar(); return tentar(async () => {
      const r = await postar('/api/filtro'); e = await (await fetch('/api/drops')).json();
      recado = [etiqueta('ok', 'Filtro pronto'), ` Liga ${r.liga}. Valem 1 Divine ou mais: ${r.conta.fortuna} tipos de item. Acima do seu mínimo: mais ${r.conta.alto + r.conta.minimo}.`,
        r.fora.length ? h('small', {}, ` Ficaram de fora, porque não confirmei o nome no jogo: ${r.fora.join(', ')}.`) : '', r.faltou ? h('small', {}, ` ${r.faltou} listas de preço não carregaram: gere de novo mais tarde.`) : '']; }); };
    function pintar() {
      if (!e) return;
      const min = h('input', { type: 'number', min: 0.1, step: 'any', value: e.minimo, onchange: x => { const v = Number(x.target.value); if (v >= 0.1) mudar({ minimo: v }); } });
      const junto = h('select', { onchange: x => mudar({ junto: x.target.value }) }, h('option', { value: '', selected: !e.junto }, 'Nenhum, só o do PQP'), e.filtros.map(f => h('option', { value: f, selected: f === e.junto }, f.replace(/\.filter$/i, ''))));
      const j = e.janelinha;
      caixa.replaceChildren(...[h('h2', {}, 'Enquanto você joga'),
        h('div', { class: 'ajustes' }, h('label', {}, 'Só me avise a partir de (em Exalted)', min)),
        h('h3', {}, '1. Filtro: o jogo mostra o que vale quando cai'),
        !e.temPasta ? h('p', {}, etiqueta('aviso', 'Pasta não encontrada'), ' Não achei a pasta do Path of Exile 2 em Documentos. Abra o jogo uma vez neste computador.') : [
          h('div', { class: 'ajustes' }, h('label', {}, 'Somar ao filtro que você já usa', junto), h('label', { class: 'linha' }, h('input', { type: 'checkbox', checked: e.esconder, onchange: x => mudar({ esconder: x.target.checked }) }), ' Esconder o que não chega ao mínimo nem em montes de 20')),
          h('button', { class: 'principal', onclick: gerar }, e.feito ? 'Atualizar os preços do filtro' : 'Criar o filtro'), e.feito ? h('small', {}, ` Feito em ${e.feito}.`) : '',
          recado ? h('p', { 'aria-live': 'polite' }, recado) : '',
          h('p', {}, h('small', {}, e.usandoPqp ? 'O jogo está usando o filtro do PQP. Depois de atualizar os preços, recarregue o filtro nas opções do jogo.' : 'Para usar: no jogo, abra Opções, procure Filtro de Itens e escolha PQP. O seu filtro antigo não é alterado.'))],
        h('h3', {}, '2. Janelinha: Ctrl+C no item e a resposta aparece'),
        h('p', {}, 'Mouse em cima do item, Ctrl+C, e aparece por cima do jogo: LEVA, CONFERE ou LARGA. Não precisa colar nada.'),
        h('button', { class: j.ligada ? '' : 'principal', onclick: () => mudar({ janelinha: !j.ligada }, 'j') }, j.ligada ? 'Desligar a janelinha' : 'Ligar a janelinha'), ' ', j.ligada ? etiqueta('ok', 'Ligada') : '',
        j.erro || recadoJ ? h('p', {}, recadoJ || [etiqueta('erro', 'Não deu certo'), ' ' + j.erro]) : '',
        h('p', {}, h('small', {}, 'O jogo precisa estar em janela ou janela sem borda. Moedas e únicos usam o preço do poe.ninja. Nos raros, ela busca os parecidos à venda no mercado e mostra quanto pedem: cada Ctrl+C faz até duas buscas, e o mercado aceita umas 30 a cada 5 minutos. A Grinding Gear Games diz que programas de fora não devem usar essa parte do site: o risco de o mercado bloquear a sua internet por um tempo é seu. A janelinha lê só o item que você copiou com o jogo na frente: não aperta tecla e não mexe no jogo.'))].flat(Infinity).filter(Boolean));
    }
    fetch('/api/drops').then(r => r.json()).then(j => { e = j; pintar(); }).catch(() => caixa.replaceChildren(h('h2', {}, 'Enquanto você joga'), h('p', {}, 'Não consegui falar com o app. Feche e abra o PQP de novo.')));
    return caixa;
  }
  function telaValor() {
    if (quadroValor) return quadroValor;
    const texto = h('textarea', { rows: 8, maxlength: 6000, spellcheck: 'false', 'aria-label': 'Texto do item copiado do jogo', placeholder: 'Clique aqui e aperte Ctrl+V' }), saida = h('div', { 'aria-live': 'polite' });
    let vez = 0;
    const avaliar = async () => {
      const eu = ++vez; if (!texto.value.trim()) { saida.replaceChildren(); return; }
      if (!window.MERCADO_TUDO || !precosTudo) saida.replaceChildren(h('p', {}, 'Buscando os preços…'));
      try { await carregarValor(); } catch { if (eu === vez) saida.replaceChildren(h('p', {}, etiqueta('erro', 'Não deu certo'), ' Não consegui abrir a lista de atributos. Tente de novo.')); return; }
      if (eu !== vez) return;
      let t; try { t = await emIngles(texto.value); } catch { if (eu === vez) saida.replaceChildren(h('p', {}, etiqueta('erro', 'Não deu certo'), ' Não consegui abrir a tradução do português. Tente de novo.')); return; }
      if (eu !== vez) return;
      try { saida.replaceChildren(...[avisoPt(t), resultadoValor(Valor.ler(t.texto, window.MERCADO_TUDO))].flat(Infinity).filter(Boolean)); }
      catch (err) { console.error(err); saida.replaceChildren(h('p', {}, etiqueta('erro', 'Não deu certo'), ' Não consegui ler este item.')); }
    };
    texto.addEventListener('input', avaliar);
    texto.addEventListener('focus', () => texto.select()); // o próximo Ctrl+V troca o item anterior
    quadroValor = h('div', {}, painelDrops(), h('section', { class: 'painel peca valor' }, h('h2', {}, 'Quanto vale meu item'),
      h('p', {}, 'No jogo, em inglês ou português: mouse em cima do item e Ctrl+C. Depois volte aqui e cole.'), texto, saida));
    carregarValor().catch(() => { /* tenta de novo ao colar */ });
    return quadroValor;
  }
  function resultadoValor(it) {
    if (it.erro) return h('p', {}, etiqueta('aviso', 'Não parece um item'), ' No jogo, passe o mouse no item, aperte Ctrl+C e cole aqui.');
    const unico = it.raridade === 'Unique', titulo = h('h3', {}, it.nome, it.base !== it.nome ? h('small', {}, ' · ' + it.base) : null, it.corrompido ? h('small', {}, ' · corrompido') : null);
    if (it.fechado) return [titulo, h('p', {}, etiqueta('aviso', 'Não identificado'), ' Identifique o item no jogo e copie de novo: o valor depende dos atributos.')];
    const v = Valor.precoPronto(it, precosTudo && precosTudo.itens), out = [titulo];
    if (v !== null) out.push(h('p', { class: 'preco' }, h('b', {}, emMoeda(v)), it.quantidade > 1 ? ` cada · ${fmt(it.quantidade)} valem ${emMoeda(v * it.quantidade)}` : ''), h('p', {}, h('small', {}, `Preço do poe.ninja, liga ${precosTudo.liga}.${unico ? ' É o preço comum dele: um com atributos muito altos pode valer bem mais.' : ''}`)));
    else if (!it.categoria || unico) out.push(h('p', {}, precosTudo ? 'O poe.ninja não tem preço para este item agora.' : 'Os preços do poe.ninja não carregaram.', ' Veja os anúncios no mercado:'));
    if (v !== null && !unico) return out;
    const usar = { mods: it.mods.map(m => m.marcado), totais: it.totais.map(() => !unico), res: it.res > 0 && !unico };
    const ir = h('a', { class: 'botao', target: '_blank', rel: 'noopener noreferrer' }, unico ? 'Ver anúncios ↗' : 'Ver itens parecidos ↗'), mais = h('a', { target: '_blank', rel: 'noopener noreferrer' }, 'Veio vazio? Buscar com menos exigência ↗'), aviso = h('small', {});
    let vez = 0;
    const montar = async () => { const eu = ++vez, liga = precosTudo && precosTudo.mercado, a = await linkMercado(Valor.busca(it, 'perto', usar), liga), b = await linkMercado(Valor.busca(it, 'folga', usar), liga); if (eu === vez) { ir.setAttribute('href', a); mais.setAttribute('href', b); } };
    for (const a of [ir, mais]) a.addEventListener('click', e => abrirNoNavegador(e, aviso));
    const caixa = (rotulo, marcado, mudar) => h('li', {}, h('label', {}, h('input', { type: 'checkbox', checked: marcado, onchange: e => { mudar(e.target.checked); montar(); } }), ' ', rotulo));
    const itens = [...it.totais.map((t, i) => caixa(`${fmt(t.valor)} ${t.nome}`, usar.totais[i], x => { usar.totais[i] = x; })),
      it.res ? caixa(`${fmt(it.res)}% de resistência somando fogo, frio e raio`, usar.res, x => { usar.res = x; }) : null,
      ...it.mods.map((m, i) => m.coberta || m.res || m.tipo === 'rune' ? null : caixa([m.linha, m.tipo === 'implicit' ? h('small', {}, ' (da base)') : null], usar.mods[i], x => { usar.mods[i] = x; }))].filter(Boolean);
    if (itens.length) out.push(h('p', {}, unico ? 'Marque um atributo para ver só os que têm valor parecido:' : 'A busca usa o que está marcado. Desmarque o que não importa:'), h('ul', { class: 'atributos' }, itens));
    if (it.semCodigo.length) out.push(h('p', {}, h('small', {}, `Ficou fora da busca: ${it.semCodigo.join(' · ')}`)));
    montar();
    out.push(h('div', { class: 'buscar' }, ir, itens.length ? h('small', {}, mais) : null, aviso));
    if (!unico) out.push(h('p', {}, h('small', {}, 'O mercado abre do mais barato para o mais caro. Compare os primeiros anúncios com o seu item: é o preço pedido, não o de venda fechada. Desconfie de um muito mais barato que os outros.')));
    return out;
  }
  // ---------- desenho principal ----------
  function irPara(aba) { estado.aba = aba; desenhar(); window.scrollTo({ top: $('abas').offsetTop - 8, behavior: 'smooth' }); }
  function desenhar() {
    if (estado.modo === 'valor') { $('abas').replaceChildren(); $('estilo').replaceChildren(); $('conteudo').replaceChildren(telaValor()); rodape(); return; }
    if (estado.modo !== 'zero') { desenharLido(); return; }
    $('estilo').replaceChildren();
    garantirBuild();
    const guia = guiaAtual(), p = perfil();
    const acD = guia ? analiseConjuntos(guia, p) : null;
    const abasVisiveis = ABAS.filter(([id]) => guia && (id !== 'conjuntos' || (acD && acD.alternativaVence)) && (id !== 'calculo' || (guia && guia.calculo)) && (id !== 'explica' || guia.explica) && (id !== 'escudeiro' || guia.ascensao === 'Knight') && (id !== 'set2' || (guia && guia.conjunto2)) && (id !== 'endgame' || (guia && guia.endgame)));
    if (guia && !abasVisiveis.some(([id]) => id === estado.aba)) estado.aba = 'agora';
    let n = 0;
    if (guia) n = achadosDoGuia(guia, p).filter(a => a.faseIdx === faseDoNivel(guia, p.nivel) && (a.nivel === 'erro' || a.nivel === 'aviso')).length;
    $('abas').replaceChildren(...abasVisiveis.map(([id, nome]) => h('button', { role: 'tab', 'aria-selected': estado.aba === id ? 'true' : 'false', onclick: () => irPara(id) }, nome, id === 'conflitos' && n ? h('span', { class: 'conta' }, n) : null)),
      guia ? botaoPdf(() => ({ titulo: [`${guia.classe} ${guia.ascensao}`, guia.gema, (OPC.armas[p.arma || guia.armaId] || {}).nome].filter(Boolean).join(' · '),
        abas: abasVisiveis.map(([id, nome]) => [nome, () => ({ agora: abaAgora, explica: abaExplica, escudeiro: abaEscudeiro, passos: abaPassos, arvore: abaArvore, conjuntos: abaConjuntos, equip: abaEquip, endgame: abaEndgame, set2: abaSet2, conflitos: abaConflitos, calculo: abaCalculo }[id](guia, p))]) })) : '');
    let corpo;
    try {
      corpo = !guia ? (p.arma ? telaCalculo() : semGuia()) : { agora: abaAgora, explica: abaExplica, escudeiro: abaEscudeiro, passos: abaPassos, arvore: abaArvore, conjuntos: abaConjuntos, equip: abaEquip, endgame: abaEndgame, set2: abaSet2, conflitos: abaConflitos, calculo: abaCalculo }[estado.aba](guia, p);
    } catch (err) { corpo = telaErro(err); }
    $('conteudo').replaceChildren(...[corpo].flat(Infinity).filter(Boolean));
    rodape();
  }
  function telaErro(err) {
    console.error(err);
    return [h('section', { class: 'painel' }, h('h2', {}, 'Algo deu errado ao montar esta tela'), h('p', {}, String(err && err.message || err)), h('button', { onclick: restaurar }, 'Restaurar padrão'))];
  }
  function desenharLido() {
    let corpo = [];
    $('abas').replaceChildren(); $('estilo').replaceChildren();
    try { if (meu) { montarEstilo(); corpo = telaLida(); } } catch (err) { corpo = telaErro(err); }
    $('conteudo').replaceChildren(...[corpo].flat(Infinity).filter(Boolean));
    rodape();
  }
  function rodape() {
    salvar();
    $('selo-dados').textContent = `Dados PoE2DB · patch ${A.patch} · baixados em ${A.baixadoEm.split('-').reverse().join('/')}`;
    $('rodape').replaceChildren(
      h('p', {}, avisoMigracao ? avisoMigracao + ' ' : '', salvamentoOk ? 'Seu progresso fica salvo neste navegador, separado por classe e ascensão.' : 'Atenção: este navegador não permite salvar. Seu progresso some ao fechar a página.'),
      h('p', {}, 'Árvore e gemas: ', linkExterno('https://poe2db.tw/us/', 'PoE2DB ↗'), ` (${A.licenca}) Atualize com os scripts da pasta "scripts" a cada patch.`),
      h('p', {}, 'Cálculo: ', linkExterno('https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2', 'Path of Building PoE2 ↗'), ' (MIT). Preços e personagens: ', linkExterno('https://poe.ninja/poe2', 'poe.ninja ↗'), '. Tradução do português: mercado oficial e ', linkExterno('https://github.com/Kvan7/Exiled-Exchange-2', 'Exiled Exchange 2 ↗'), ' (MIT). Lista completa em CREDITOS.md.'),
      h('p', {}, h('small', {}, `PQP ${window.VERSAO || ''} é feito por fãs, gratuito e não tem ligação com a Grinding Gear Games. Path of Exile, os nomes e as imagens do jogo pertencem a ela.`)),
      novaVersao ? h('p', { class: 'nova-versao' }, etiqueta('ok', `Saiu a versão ${novaVersao.versao}`), ' ', linkExterno(novaVersao.pagina, 'Baixar ↗'), ' Seus personagens e contas continuam.', novaVersao.manifesto ? [' ', botaoAtualizar()] : ' Descompacte por cima da pasta do app.') : '',
      h('button', { onclick: restaurar }, 'Restaurar padrão'), ' ', h('button', { onclick: () => window.print() }, 'Imprimir plano'));
  }
  // Aviso de versão nova: o servidor olha no GitHub uma vez a cada 6 horas. Sem internet ou com o app aberto como arquivo, não aparece nada.
  let novaVersao = null;
  // Baixa só o que mudou. O servidor confere cada arquivo antes de trocar; se algo falhar, nada muda.
  function botaoAtualizar() {
    const aviso = h('small', { 'aria-live': 'polite' }), b = h('button', { type: 'button', class: 'principal' }, 'Atualizar agora'), espera = ms => new Promise(r => setTimeout(r, ms));
    b.addEventListener('click', async () => {
      b.disabled = true; aviso.textContent = ' Vendo o que mudou…';
      try {
        await postar('/api/atualizar'); let s;
        for (;;) { await espera(700); s = await (await fetch('/api/atualizar')).json(); if (s.estado !== 'baixando') break; if (s.total) aviso.textContent = ` Baixando ${s.feitos} de ${s.total} arquivos…`; }
        if (s.estado !== 'pronto') throw new Error(s.erro || 'Não consegui atualizar.');
        aviso.textContent = ' Pronto. Reabrindo o app…'; await postar('/api/reabrir');
        for (let i = 0; i < 20; i++) { await espera(1000); try { if ((await fetch('/api/versao')).ok) { location.reload(); return; } } catch { /* ainda abrindo */ } }
        aviso.textContent = ' Atualizado. Feche a janela preta e abra o PQP de novo.';
      } catch (err) { b.disabled = false; aviso.textContent = ' ' + err.message; }
    });
    return h('span', {}, b, aviso);
  }
  if (location.protocol !== 'file:') fetch('/api/versao').then(r => r.ok ? r.json() : null).then(j => { if (j && j.nova) { novaVersao = j.nova; rodape(); } }).catch(() => { /* sem aviso */ });
  // PDF: todas as abas da tela, uma depois da outra, num arquivo que já baixa pronto. Dá para abrir no celular ou no tablet e ir acompanhando
  // sem trocar de janela. Os desenhos da árvore viram imagem. Quem faz o arquivo é o servidor, com o Edge ou o Chrome sem janela.
  const botaoPdf = conteudo => { const b = h('button', { type: 'button', class: 'pdf', title: 'Junta todas as abas num arquivo PDF, que vai para a pasta Downloads. Depois é só mandar para o celular ou tablet.' }, 'Gerar PDF');
    b.addEventListener('click', async () => { b.disabled = true; b.textContent = 'Gerando o PDF… uns 5 segundos'; try { await gerarPdf(conteudo()); } finally { b.disabled = false; b.textContent = 'Gerar PDF'; } }); return b; };
  async function gerarPdf({ titulo, abas }) {
    document.getElementById('impressao')?.remove();
    const partes = [];
    for (const [nome, fazer] of abas) {
      let corpo; try { corpo = fazer(); } catch (err) { console.error(err); corpo = h('p', {}, 'Esta parte não pôde ser montada.'); }
      partes.push(h('section', { class: 'pdf-aba' }, h('h1', { class: 'pdf-titulo' }, nome), ...[corpo].flat(Infinity).filter(Boolean)));
    }
    const caixa = h('div', { id: 'impressao' }, h('header', { class: 'pdf-capa' }, h('p', {}, 'PQP'), h('h1', {}, titulo), h('p', {}, h('small', {}, `Gerado em ${new Date().toLocaleDateString('pt-BR')} · patch ${A.patch}`))), ...partes);
    document.body.append(caixa);
    caixa.querySelectorAll('details').forEach(d => { d.open = true; });
    await new Promise(r => setTimeout(r, 400)); // deixa a árvore se desenhar (o desenho espera a página estar na frente)
    caixa.querySelectorAll('canvas').forEach(c => { try { if (c.width && c.height) c.replaceWith(h('img', { class: 'pdf-desenho', src: c.toDataURL('image/png'), alt: c.getAttribute('aria-label') || '' })); } catch { /* sem desenho */ } });
    caixa.querySelectorAll('section.peca, button, input, select, textarea, .dica-no').forEach(e => e.remove()); // o que é para clicar não serve no papel
    // As imagens das peças carregam só quando aparecem na tela; no PDF, todas têm de estar prontas antes de imprimir.
    const imgs = [...caixa.querySelectorAll('img')]; imgs.forEach(i => { i.loading = 'eager'; });
    await Promise.race([Promise.all(imgs.map(i => i.complete ? null : new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))), new Promise(r => setTimeout(r, 8000))]);
    const nome = `PQP - ${titulo}`;
    if (location.protocol !== 'file:') {
      const html = caixa.outerHTML; caixa.remove();
      try {
        const r = await fetch('/api/pdf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ titulo: nome, html }) });
        if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.erro || 'Não deu certo.'); }
        const url = URL.createObjectURL(await r.blob()), a = h('a', { href: url, download: nome.replace(/[\\/:*?"<>|]/g, ' ') + '.pdf' });
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60e3);
      } catch (err) { window.alert(`Não consegui gerar o PDF: ${err.message} Feche e abra o app de novo e tente outra vez.`); }
      return;
    }
    // Aberto como arquivo, sem o servidor: só resta a impressão do navegador ("Salvar como PDF").
    document.body.classList.add('imprimindo');
    const fim = () => { document.body.classList.remove('imprimindo'); caixa.remove(); window.removeEventListener('afterprint', fim); };
    window.addEventListener('afterprint', fim);
    window.print();
  }
  function restaurar() {
    if (!window.confirm('Apagar o progresso salvo de todas as classes e voltar ao padrão?')) return;
    try { localStorage.removeItem(CHAVE); } catch { /* sem armazenamento */ }
    estado = validarEstado(null); lido = meu = null; avisoMigracao = ''; tudo();
  }

  tudo();
  abrirGuardado();
})();
