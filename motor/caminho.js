// O caminho completo de quem começa sem nada: campanha, primeiro farm, a troca de build e o endgame, numa lista só.
// Lê o guia pronto; não calcula. Usado na tela e em testes/testar-caminho.js.
(function (raiz) {
  'use strict';
  const n = v => Math.round(v || 0).toLocaleString('pt-BR'), lista = x => Array.isArray(x) ? x : [];
  const CUSTO = { campanha: 'Nada: use o que cair e o que o vendedor da cidade trocar', mapas: 'Peças raras comuns, sem item único', farm: 'Compre na ordem da lista, com o que o farm render', meio: 'Uma peça por vez, começando pela que mais rende', fim: 'Alto: itens de topo, sem limite de preço', maximo: 'O mais caro de tudo: suportes de linhagem são raros' };
  // Por que a habilidade desta fase é esta. ini: a de antes; fim: a da build pronta.
  function motivo(f, antes, fim) {
    const p = f.principal; if (!p) return null; const c = f.contra;
    if (antes && antes !== p.gema) return p.gema === fim ? `Troque ${antes} por ${p.gema} nesta fase: é a habilidade da build pronta e já rende o mesmo ou mais.` : `Troque ${antes} por ${p.gema}: rende mais neste nível.`;
    if (p.gema !== fim) return c && c.dps > 0 ? `Ainda não use ${fim}: neste nível ela dá ${n(c.dps)} de dano, contra ${n(p.dps)} desta.` : `${fim}, a da build pronta, ainda não abriu ou ainda rende menos.`;
    return null;
  }
  function montar(guia) {
    const linhas = [], fim = guia.gema; let antes = null, asc = 0;
    lista(guia.fases).forEach((f, i) => {
      const p = lista(f.habilidades).find(h => h.papel === 'Dano principal'), ini = lista(f.habilidades).find(h => h.inicio), ultimo = i === guia.fases.length - 1;
      asc = f.pontosAsc !== undefined ? f.pontosAsc : asc;
      linhas.push({ etapa: f.nome, niveis: `${f.niveis[0]} a ${f.niveis[1]}`, tipo: f.niveis[0] >= 65 ? 'mapas' : 'campanha', inicio: ini ? ini.gema : null, habilidade: p ? p.gema : null, suportes: p ? lista(p.suportes) : [], arma: f.arma || guia.arma, ascensao: asc, passivas: lista(f.passivas).length, dps: p ? p.dps : 0, ehp: f.ehp || null,
        custo: f.niveis[0] >= 65 ? CUSTO.mapas : CUSTO.campanha, porque: motivo({ principal: p, contra: f.contra }, antes, fim) });
      if (p) antes = p.gema; if (ultimo && f.ehp === undefined && guia.calculo) linhas[linhas.length - 1].ehp = guia.calculo.ehp;
    });
    const e = guia.endgame, m = e && e.migracao;
    if (m && m.fecha) { const k = m.trocarDepois || 0, usar = m.compras.slice(0, k).filter(c => c.usarJa), x = k ? m.compras[k - 1] : null;
      if (k) linhas.push({ etapa: 'Farm até poder trocar', niveis: '90', tipo: 'farm', habilidade: fim, suportes: [], arma: guia.arma, ascensao: asc, dps: x ? x.farm.dps : m.farm.dps, ehp: x ? x.farm.ehp : m.farm.ehp, custo: CUSTO.farm, porque: usar.length ? `Já use: ${usar.map(c => c.nome).join(', ')}. O resto você compra e guarda.` : 'Nenhuma peça da build nova ajuda a de hoje: compre e guarde.' });
      linhas.push({ etapa: 'Troca de build', niveis: '90', tipo: 'farm', habilidade: e.gema, suportes: lista(e.suportes), arma: e.arma, ascensao: asc, dps: m.fim.dps, ehp: m.fim.ehp, custo: `${k ? `${k} ${k === 1 ? 'compra feita' : 'compras feitas'}, mais o` : 'Peças raras comuns da build nova e o'} ouro para tirar ${m.pontos.sai} pontos`, porque: k ? `Só troque depois da compra ${k} (${x.nome}): antes disso a build nova é mais fraca que a sua.` : 'Já compensa trocar com itens comuns.' });
    } else if (m) linhas.push({ etapa: 'Troca de build', niveis: '90', tipo: 'farm', habilidade: null, suportes: [], arma: e.arma, ascensao: asc, dps: 0, ehp: null, custo: '', porque: 'O app não achou uma sequência segura. Fique na build de hoje.' });
    if (e) {
      // Meio do caminho: metade das trocas de item que faltam depois da troca de build. Números já calculados, peça por peça.
      const esc = lista(e.escada), K = m && m.fecha ? m.trocarDepois || 0 : 0, troca = m && m.fecha && lista(m.compras).length, total = troca ? m.compras.length : esc.length, k = K + Math.ceil((total - K) / 2), ini = e.escadaInicio;
      const meio = k > K && k < total ? troca ? { nome: m.compras[k - 1].nome, ...m.compras[k - 1].nova } : e.mesma && ini ? { nome: esc[k - 1].unico || esc[k - 1].base, dps: ini.dps * (1 + esc[k - 1].dano / 100), ehp: ini.ehp * (1 + esc[k - 1].defesa / 100) } : null : null;
      const base = { niveis: '90', habilidade: e.gema, suportes: lista(e.suportes), arma: e.arma, ascensao: asc };
      if (meio) linhas.push({ ...base, etapa: 'Intermediária', tipo: 'meio', dps: meio.dps, ehp: meio.ehp, custo: CUSTO.meio, porque: `${k} de ${total} trocas de item feitas, até ${meio.nome}.` });
      const lin = e.linhagem && lista(e.linhagem.trocas).length && e.linhagem.antes ? e.linhagem : null;
      linhas.push({ ...base, etapa: 'Build final', tipo: 'fim', dps: lin ? lin.antes.dps : e.dps, ehp: lin ? lin.antes.ehp : e.ehp, custo: CUSTO.fim, porque: `${esc.length} trocas de item, na ordem da aba Endgame.` });
      if (lin) linhas.push({ ...base, etapa: 'Investimento máximo', tipo: 'maximo', dps: e.dps, ehp: e.ehp, suportes: lista(e.suportes).map(x => { const t = lin.trocas.find(y => y.sai === x); return t ? t.entra : x; }), custo: CUSTO.maximo, porque: `Entram os suportes de linhagem: ${lin.trocas.map(t => `${t.entra} no lugar de ${t.sai}`).join('; ')}.` });
    }
    return linhas;
  }
  const api = { montar, motivo }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Caminho = api;
})(typeof window !== 'undefined' ? window : globalThis);
