// Grilo Build Lab — conjuntos de armas (Weapon Sets).
// Cada conjunto tem a sua própria distribuição dos pontos de conjunto, presa à árvore principal.
// O comparador mede, para cada variação do guia, quanto valor de passivas fica ativo nos mapas e nos chefes.
// É uma comparação de passivas úteis (pesos do guia), não uma simulação de dano.
(function (raiz) {
  'use strict';
  const Rota = raiz.Rota || (typeof require !== 'undefined' ? require('./rota.js') : null);

  const PESOS_FOCO = { mapas: { mapas: 0.7, chefes: 0.3 }, equilibrado: { mapas: 0.5, chefes: 0.5 }, chefes: { mapas: 0.3, chefes: 0.7 } };

  // Pontos de conjunto = pontos de passiva das missões que ficam fora da árvore principal.
  // Regra do jogo: os pontos das missões podem ir para a árvore principal OU ser distribuídos em cada conjunto.
  // Então só sobra para os conjuntos o que a árvore principal não usa, até o limite dos pontos de missão.
  function pontosDeConjunto({ missao, total, custoPrincipal, informado }) {
    const livres = Math.max(0, total - custoPrincipal);
    if (Number.isInteger(informado)) return { pontos: informado, estimado: false, missao, livres, total, custoPrincipal };
    return { pontos: Math.min(missao, livres), estimado: true, missao, livres, total, custoPrincipal };
  }

  // Rota de um conjunto: parte dos nós da árvore principal; para quando o orçamento acaba.
  function planejarConjunto(A, classe, base, alvos, orcamento) {
    const alocados = new Set(base);
    const passos = [];
    let gasto = 0;
    for (const alvo of alvos) {
      const id = Rota.acharPorNome(A, alvo.nome, classe);
      if (!id) { passos.push({ ...alvo, erro: 'Nó não encontrado nesta versão da árvore' }); continue; }
      if (alocados.has(id)) { passos.push({ ...alvo, id, custo: 0, acumulado: gasto, cabe: true, nos: [], jaNaPrincipal: base.has(id) }); continue; }
      const p = Rota.caminho(A, alocados, id, classe);
      if (!p) { passos.push({ ...alvo, erro: 'Sem caminho válido' }); continue; }
      const cabe = gasto + p.length <= orcamento;
      if (cabe) { p.forEach(x => alocados.add(x)); gasto += p.length; }
      passos.push({ ...alvo, id, custo: p.length, acumulado: cabe ? gasto : gasto + p.length, cabe, nos: p.map(x => ({ id: x, ...Rota.noDaClasse(A, x, classe) })) });
    }
    const nos = [...alocados].filter(x => !base.has(x));
    return { passos, gasto, nos };
  }

  // Nomes das gemas citadas num texto de combo.
  function gemasNoTexto(texto, nomes) { return nomes.filter(n => texto.includes(n)); }
  // Buffs persistentes (Herald, Wind Dancer) ficam ligados em qualquer conjunto.
  const persistente = g => !!g && (g.tags || []).includes('Persistent');

  // Modelo: cada habilidade fica presa a um conjunto (ou "todas" = sem conjunto fixo).
  // Ao usar a habilidade, o jogo troca sozinho para o conjunto dela, e valem as passivas desse conjunto.
  // Valor numa situação = soma, por habilidade, de (parte do dano dela naquela situação × valor das passivas do conjunto dela).
  function avaliar(A, guia, G, base, classe, ctx) {
    const cfg = guia.conjuntosArmas;
    if (!cfg) return null;
    const pesos = PESOS_FOCO[ctx.foco] || PESOS_FOCO.equilibrado;
    const fim = guia.fases[guia.fases.length - 1];
    const habsFim = (Array.isArray(fim.habilidades) ? fim.habilidades : (guia.fases.slice().reverse().find(f => Array.isArray(f.habilidades)) || {}).habilidades || []).map(h => h.gema);
    const combos = [['chefes', fim.combo || []], ['mapas', fim.comboMapas || []]];
    const resultados = cfg.variantes.map(v => {
      const achados = [];
      const conjuntos = v.conjuntos.map(c => {
        const rota = planejarConjunto(A, classe, base, c.alvos, ctx.pontos);
        const habs = c.habilidades === 'todas' ? habsFim.slice() : c.habilidades;
        const valor = { mapas: 0, chefes: 0 };
        for (const s of rota.passos) if (!s.erro && s.cabe) {
          const val = cfg.valor[s.nome] || { mapas: 0, chefes: 0 };
          valor.mapas += val.mapas; valor.chefes += val.chefes;
        }
        for (const gema of habs) {
          const g = G[gema];
          if (!g) { achados.push({ nivel: 'aviso', texto: `${gema}: gema sem dados.` }); continue; }
          if (g.arma && !(c.armaTipos || []).some(t => g.arma.includes(t))) achados.push({ nivel: 'erro', texto: `${gema} exige ${g.arma}, e o conjunto ${c.nome} usa ${c.arma}.` });
        }
        for (const s of rota.passos) if (s.erro) achados.push({ nivel: 'erro', texto: `Conjunto ${c.nome}: ${s.nome} — ${s.erro}.` });
        const fora = rota.passos.filter(s => !s.erro && !s.cabe);
        if (fora.length) achados.push({ nivel: 'info', texto: `Conjunto ${c.nome}: com ${ctx.pontos} pontos ficam de fora ${fora.map(s => s.nome).join(', ')}.` });
        return { ...c, habs, rota, valor };
      });
      // Conjuntos que podem ser usados numa situação (usos); sem "usos" = qualquer situação.
      const doUso = k => conjuntos.filter(c => !c.usos || c.usos.includes(k));
      for (const gema of habsFim) if (!persistente(G[gema]) && !conjuntos.some(c => c.habs.includes(gema))) achados.push({ nivel: 'erro', texto: `${gema} não está em nenhum conjunto.` });
      // Habilidade principal presa só a um conjunto de utilidade (arma que não é a de dano) perde o dano.
      for (const gema of cfg.principais || []) {
        const cs = conjuntos.filter(c => c.habs.includes(gema));
        if (cs.length && cs.every(c => c.utilidade)) achados.push({ nivel: 'erro', texto: `${gema} é habilidade principal e está só no conjunto ${cs.map(c => c.nome).join('/')}, que é de utilidade: ela vai sair com a arma errada e quase sem dano.` });
      }
      // Valor por situação, pela parte do dano de cada habilidade.
      const valor = { mapas: 0, chefes: 0 };
      for (const k of ['mapas', 'chefes']) {
        for (const [gema, parte] of Object.entries((cfg.uso || {})[k] || {})) {
          const cs = doUso(k).filter(c => c.habs.includes(gema));
          if (!cs.length) continue;
          valor[k] += parte * Math.max(...cs.map(c => c.valor[k]));
        }
        valor[k] = Math.round(valor[k] * 10) / 10;
      }
      // Trocas de arma dentro do combo: só quando a habilidade seguinte está presa a outro conjunto.
      let trocas = 0;
      for (const [k, linhas] of combos) {
        let atual = null;
        for (const linha of linhas) for (const gema of gemasNoTexto(linha, habsFim)) {
          if (persistente(G[gema])) continue;
          const cs = doUso(k).filter(c => c.habs.includes(gema));
          if (!cs.length || (atual && cs.includes(atual))) continue;
          if (atual) trocas++;
          atual = cs[0];
        }
      }
      if (trocas) achados.push({ nivel: 'info', texto: `No combo o jogo troca de arma sozinho ${trocas} vez(es), quando você aperta uma habilidade do outro conjunto. Cada troca leva um instante.` });
      if (v.trocaManual) achados.push({ nivel: 'info', texto: 'Aqui as habilidades não ficam presas: você troca de conjunto na mão (tecla de troca de armas) ao entrar na arena e ao sair.' });
      const precisaSegunda = !!v.custoExtra;
      const semSegunda = precisaSegunda && ctx.segundaArma === 'nao';
      if (semSegunda) achados.push({ nivel: 'aviso', texto: 'Precisa de uma segunda besta, e você disse que não vai ter.' });
      const pontuacao = valor.mapas * pesos.mapas + valor.chefes * pesos.chefes - trocas * (cfg.penalidadeTroca || 0);
      const erros = achados.filter(a => a.nivel === 'erro').length;
      return { ...v, conjuntos, valor, trocas, pontuacao: Math.round(pontuacao * 10) / 10, achados, valida: erros === 0, disponivel: erros === 0 && !semSegunda, precisaSegunda };
    });
    const ordenar = l => l.slice().sort((a, b) => b.pontuacao - a.pontuacao);
    const disponiveis = ordenar(resultados.filter(r => r.disponivel));
    const melhor = disponiveis[0] || null;
    const melhorUmaArma = ordenar(resultados.filter(r => r.disponivel && !r.precisaSegunda))[0] || null;
    const padrao = resultados.find(r => r.padrao) || resultados[0];
    const pct = (a, b) => b.pontuacao > 0 ? Math.round((a.pontuacao / b.pontuacao - 1) * 100) : (a.pontuacao > 0 ? 100 : 0);
    let veredito;
    if (!melhor) veredito = 'Nenhuma variação passou na verificação.';
    else if (ctx.pontos === 0) veredito = 'Ainda não sobra ponto para os conjuntos: a árvore principal usa todos. Fique com uma besta só por enquanto.';
    else if (!melhor.precisaSegunda || !melhorUmaArma) veredito = `Use "${melhor.nome}".`;
    else {
      const ganho = pct(melhor, melhorUmaArma);
      const minimo = cfg.ganhoMinimoSegundaArma || 10;
      veredito = ganho >= minimo
        ? `Use "${melhor.nome}": cerca de ${ganho}% mais valor que a melhor opção com uma besta só ("${melhorUmaArma.nome}"). Custa ${melhor.custoExtra.texto}.`
        : `Use "${melhorUmaArma.nome}". Com duas bestas o ganho seria só de ${ganho}%, pouco para pagar ${melhor.custoExtra.texto}.`;
    }
    const recomendada = melhor && melhor.precisaSegunda && melhorUmaArma && pct(melhor, melhorUmaArma) < (cfg.ganhoMinimoSegundaArma || 10) ? melhorUmaArma : melhor;
    const ganhoSegunda = melhor && melhor.precisaSegunda && melhorUmaArma ? pct(melhor, melhorUmaArma) : null;
    // Alternativa de armas só vence quando a recomendação usa mais de um conjunto.
    const alternativaVence = !!recomendada && recomendada.conjuntos.length > 1 && ctx.pontos > 0;
    return { pontos: ctx.pontos, foco: ctx.foco, pesos, resultados, melhor: recomendada, melhorGeral: melhor, melhorUmaArma, padrao, veredito, ganhoSegunda, alternativaVence };
  }

  const api = { pontosDeConjunto, planejarConjunto, avaliar, PESOS_FOCO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Conjuntos = api;
})(typeof window !== 'undefined' ? window : globalThis);
