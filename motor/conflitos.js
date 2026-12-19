// Grilo Build Lab — verificador de conflitos, requisitos e atributos.
// Usa só os dados do PoE2DB (dados/gemas.js) e a rota calculada (motor/rota.js).
(function (raiz) {
  'use strict';
  const ELEMENTOS = ['Fire', 'Cold', 'Lightning', 'Chaos', 'Physical'];
  const PT = { Fire: 'fogo', Cold: 'frio', Lightning: 'raio', Chaos: 'caos', Physical: 'físico', Str: 'Força', Dex: 'Destreza', Int: 'Inteligência' };

  // Interpola um valor entre (nivelMin → vMin) e (nivelMax → vMax), limitado às pontas.
  function interpolar(nivel, n0, n1, v0, v1) {
    if (nivel <= n0) return v0;
    if (nivel >= n1) return v1;
    return Math.round(v0 + (v1 - v0) * (nivel - n0) / (n1 - n0));
  }

  // Requisito aproximado de uma gema no nível do personagem (a gema sobe junto até o limite).
  function requisitoNoNivel(g, nivel) {
    const r = { Str: 0, Dex: 0, Int: 0 };
    if (!g || !g.nivel) return r;
    const n = Math.max(nivel, g.nivel.min);
    if (g.forca) r.Str = interpolar(n, g.nivel.min, g.nivel.max, g.forca.min, g.forca.max);
    if (g.destreza) r.Dex = interpolar(n, g.nivel.min, g.nivel.max, g.destreza.min, g.destreza.max);
    if (g.inteligencia) r.Int = interpolar(n, g.nivel.min, g.nivel.max, g.inteligencia.min, g.inteligencia.max);
    return r;
  }

  // O suporte aceita esta habilidade? Lê a frase "Supports ..." do PoE2DB.
  function suporteAceita(sup, hab) {
    const s = sup.suporta || '';
    const tags = new Set([...(hab.tags || []), hab.tipo]);
    const motivo = [];
    if (/Crossbow Ammunition Skills/i.test(s) && !tags.has('Ammunition')) motivo.push('só funciona em munição de besta');
    else if (/Projectile (Attack )?Skills/i.test(s) && !tags.has('Projectile')) motivo.push('só funciona em habilidades de projétil');
    if (/Persistent Buff Skills/i.test(s) && !tags.has('Persistent')) motivo.push('só funciona em buffs persistentes');
    // Em lacaios, quem ataca é o lacaio: o suporte vale para os golpes dele.
    if (/Supports Attacks/i.test(s) && !tags.has('Attack') && !tags.has('Minion')) motivo.push('só funciona em ataques');
    if (/Skills with Cooldowns/i.test(s) && !hab.recarga) motivo.push('só funciona em habilidades com recarga');
    if (/Detonate after a delay/i.test(s) && !tags.has('Grenade')) motivo.push('só funciona em habilidades com pavio (granadas)');
    if (/(any Skill that Hits|Skills which Hit|Attacks which Hit|Attacks that Hit)/i.test(s) && hab.tipo === 'Buff' && !tags.has('Attack')) motivo.push('só funciona em habilidades que acertam');
    if (/Cannot Support Skills which reserve Spirit/i.test(s + ' ' + (sup.descricao || '')) && hab.espirito) motivo.push('não funciona em habilidades que reservam Espírito');
    return motivo;
  }

  // Penalidade elemental: "deal 50% less Cold and Fire Damage".
  function penalidades(sup) {
    const out = [];
    for (const e of sup.efeitos || []) {
      const m = e.match(/(\d+)% less ((?:\w+)(?: and \w+)*) Damage/);
      if (!m) continue;
      const els = m[2].split(' and ').filter(x => ELEMENTOS.includes(x));
      if (els.length) out.push({ pct: +m[1], elementos: els });
    }
    return out;
  }

  // Atributos fixos de um nó: "+10 to Dexterity", "+5 to Strength and Dexterity".
  function atributosDoNo(no) {
    const r = { Str: 0, Dex: 0, Int: 0 };
    for (const s of no.s || []) {
      const m = s.match(/^\+(\d+) to (Strength|Dexterity|Intelligence)(?: and (Strength|Dexterity|Intelligence))?$/);
      if (!m) continue;
      for (const a of [m[2], m[3]].filter(Boolean)) r[{ Strength: 'Str', Dexterity: 'Dex', Intelligence: 'Int' }[a]] += +m[1];
    }
    return r;
  }

  function habilidadesDaFase(guia, fase) {
    if (Array.isArray(fase.habilidades)) return fase.habilidades;
    // 'mesmas' = repete a fase anterior que tem lista.
    const i = guia.fases.indexOf(fase);
    for (let j = i - 1; j >= 0; j--) if (Array.isArray(guia.fases[j].habilidades)) return guia.fases[j].habilidades;
    return [];
  }

  // Verifica uma fase. Devolve lista de { nivel: 'erro'|'aviso'|'info', titulo, texto, fase }.
  function verificarFase(guia, fase, G, ctx) {
    const achados = [];
    const add = (nivel, titulo, texto) => achados.push({ nivel, titulo, texto, fase: fase.nome });
    const habs = habilidadesDaFase(guia, fase);
    const usados = new Map();
    let espirito = 0;
    for (const h of habs) {
      const g = G[h.gema];
      if (!g) { add('erro', h.gema + ': gema não encontrada', 'Rode o atualizador de gemas ou confira o nome no PoE2DB.'); continue; }
      const inicio = Math.max(g.nivel ? g.nivel.min : 1, h.a_partir || 1);
      if (inicio > fase.niveis[1]) add('erro', h.gema + ' ainda não existe nesta fase', `A gema pede nível ${inicio}, e a fase vai até o ${fase.niveis[1]}.`);
      if (g.arma && guia.armaTipos && !guia.armaTipos.includes(g.arma)) add('erro', h.gema + ' pede outra arma', `Exige ${g.arma}.`);
      if (g.espirito) espirito += g.espirito;
      const categorias = new Map();
      for (const nome of h.suportes || []) {
        const s = G[nome];
        if (!s) { add('erro', nome + ': suporte não encontrado', 'Confira o nome no PoE2DB.'); continue; }
        if (s.espirito) espirito += s.espirito;
        for (const m of suporteAceita(s, g)) add('erro', `${nome} não funciona em ${h.gema}`, `O suporte ${m}.`);
        for (const p of penalidades(s)) {
          const bate = p.elementos.filter(e => (g.tags || []).includes(e));
          if (bate.length) add(guia.gerado ? 'aviso' : 'erro', `${nome} corta o dano de ${h.gema}`, `${nome} dá ${p.pct}% menos dano de ${bate.map(e => PT[e]).join(' e ')}, e ${h.gema} é uma habilidade de ${bate.map(e => PT[e]).join(' e ')}.${guia.gerado ? ' O cálculo já desconta isso e mesmo assim o dano total ficou maior.' : ''}`);
        }
        if ((s.efeitos || []).some(e => /cannot inflict Elemental Ailments/i.test(e)) && /choque/i.test(h.papel || '')) add('erro', `${nome} impede o choque`, `${h.gema} é quem aplica o choque da build, e ${nome} impede ailments elementais.`);
        if (s.categoria) {
          if (categorias.has(s.categoria)) add('erro', `${h.gema}: dois suportes da mesma categoria`, `${categorias.get(s.categoria)} e ${nome} são da categoria ${s.categoria}. O jogo não permite os dois na mesma habilidade.`);
          categorias.set(s.categoria, nome);
        }
        if (s.nivelItem && s.nivelItem > fase.niveis[1]) add('aviso', `${nome} pode não ter caído ainda`, `Este suporte aparece a partir de áreas de nível ${s.nivelItem}; a fase vai até o ${fase.niveis[1]}.`);
        if (usados.has(nome)) add('aviso', `${nome} usado duas vezes`, `Está em ${usados.get(nome)} e em ${h.gema}. Cada suporte só pode ficar em uma habilidade: troque um deles.`);
        usados.set(nome, h.gema);
      }
    }
    if (guia.necessidades && guia.necessidades.choque && habs.some(h => h.gema === 'Herald of Thunder') && !habs.some(h => /choque/i.test(h.papel || '')))
      add('erro', 'Herald of Thunder sem fonte de choque', 'O Herald só ativa ao matar inimigos chocados. Inclua uma habilidade que choque.');
    // ctx.espirito = o que o jogador informou; ctx.espiritoMissoes = o que as missões dão até esta fase (estimativa).
    if (espirito) {
      if (Number.isFinite(ctx.espirito)) add(espirito > ctx.espirito ? 'erro' : 'info', `Espírito: ${espirito} reservado nesta fase`,
        espirito > ctx.espirito ? `Você tem ${ctx.espirito}. Desligue algo ou consiga mais Espírito.` : `Você tem ${ctx.espirito}: cabe.`);
      else if (Number.isFinite(ctx.espiritoMissoes)) add(espirito > ctx.espiritoMissoes ? 'aviso' : 'info', `Espírito: ${espirito} reservado nesta fase`,
        espirito > ctx.espiritoMissoes ? `As missões até aqui dão só ${ctx.espiritoMissoes}. Faltam ${espirito - ctx.espiritoMissoes}: use um item com Espírito (amuleto ou peitoral) ou deixe uma das gemas para depois.` : `As missões até aqui dão ${ctx.espiritoMissoes}: cabe.`);
      else add('info', `Espírito: ${espirito} reservado nesta fase`, 'Confira no painel do personagem quanto Espírito você tem.');
    }
    return achados;
  }

  // Necessidade de atributos no fim da fase (habilidade mais exigente + 5 por suporte do mesmo atributo).
  function necessidadeAtributos(guia, fase, G, nivel) {
    const r = { Str: 0, Dex: 0, Int: 0, quem: {} };
    for (const h of habilidadesDaFase(guia, fase)) {
      const g = G[h.gema];
      if (!g || (g.nivel && g.nivel.min > nivel)) continue;
      const req = requisitoNoNivel(g, nivel);
      for (const s of h.suportes || []) { const sg = G[s]; if (sg && sg.requisitoSuporte) req[sg.requisitoSuporte.atributo] += sg.requisitoSuporte.valor; }
      for (const a of ['Str', 'Dex', 'Int']) if (req[a] > r[a]) { r[a] = req[a]; r.quem[a] = h.gema; }
    }
    return r;
  }

  // Sugere como distribuir os nós "Attribute" já pegos para atender às gemas.
  function planoAtributos(classe, rotaAteAgora, necessidade, equipamento) {
    let livres = 0;
    const fixos = { Str: 0, Dex: 0, Int: 0 };
    for (const no of rotaAteAgora) {
      if (no.f & 8) livres++;
      const a = atributosDoNo(no);
      for (const k in fixos) fixos[k] += a[k];
    }
    const base = { Str: classe.for, Dex: classe.des, Int: classe.int };
    const eq = equipamento || { Str: 0, Dex: 0, Int: 0 };
    const falta = k => Math.max(0, necessidade[k] - base[k] - fixos[k] - (eq[k] || 0));
    const dist = { Str: 0, Dex: 0, Int: 0 };
    let resto = livres;
    for (const k of ['Str', 'Int', 'Dex']) { const n = Math.min(resto, Math.ceil(falta(k) / 5)); dist[k] = n; resto -= n; }
    dist.Dex += resto;
    const total = {}; const faltaFinal = {};
    for (const k in base) { total[k] = base[k] + fixos[k] + (eq[k] || 0) + dist[k] * 5; faltaFinal[k] = Math.max(0, necessidade[k] - total[k]); }
    return { livres, dist, total, falta: faltaFinal, base, fixos, eq };
  }

  const api = { verificarFase, necessidadeAtributos, planoAtributos, requisitoNoNivel, suporteAceita, penalidades, atributosDoNo, habilidadesDaFase, PT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Conflitos = api;
})(typeof window !== 'undefined' ? window : globalThis);
