// PQP — motor de rota na árvore passiva.
// Funciona no navegador (window.Rota) e no Node (module.exports).
(function (raiz) {
  'use strict';

  // Nome e efeitos de um nó para a classe escolhida (algumas classes trocam nós).
  function noDaClasse(A, id, classe) {
    const base = A.nos[id];
    const troca = classe && classe.trocas[id];
    if (troca && A.substituicoes[troca]) return { ...base, n: A.substituicoes[troca].n, s: A.substituicoes[troca].s };
    return base;
  }

  // Nó de início da classe: tem classStartIndex com o índice da classe.
  function inicioDaClasse(A, classe) {
    return Object.keys(A.nos).find(id => (A.nos[id].c || []).includes(classe.i));
  }

  // Nós em que não se pode entrar: início de outra classe e nós de ascensão.
  function bloqueado(A, id, classe) {
    const n = A.nos[id];
    if (n.a) return true;
    if (n.c && !n.c.includes(classe.i)) return true;
    return false;
  }

  // Busca em largura a partir de todos os nós já alocados; devolve o caminho até o alvo.
  function caminho(A, alocados, alvo, classe, filtroBloqueio) {
    if (alocados.has(alvo)) return [];
    const bloq = filtroBloqueio || (id => bloqueado(A, id, classe));
    const anterior = new Map(), fila = [];
    for (const id of alocados) { anterior.set(id, null); fila.push(id); }
    for (let i = 0; i < fila.length; i++) {
      const u = fila[i];
      for (const v of A.nos[u].l) {
        if (anterior.has(v) || bloq(v)) continue;
        anterior.set(v, u);
        if (v === alvo) {
          const p = [v];
          let c = u;
          while (c !== null && !alocados.has(c)) { p.unshift(c); c = anterior.get(c); }
          return p;
        }
        fila.push(v);
      }
    }
    return null;
  }

  // Procura um nó pelo nome (já com as trocas da classe); restrito à ascensão se indicado.
  function acharPorNome(A, nome, classe, ascensaoId) {
    return Object.keys(A.nos).find(id => {
      const n = A.nos[id];
      if (ascensaoId ? n.a !== ascensaoId : !!n.a) return false;
      return noDaClasse(A, id, classe).n === nome;
    });
  }

  // Monta o plano: para cada alvo em ordem, o caminho mais curto a partir do que já foi pego.
  // Só aceita se cada nó encosta em algo já pego ou no começo liberado pelo Path Seeker ("Path of the ...").
  function caminhoDado(A, alocados, dado, alvo, asc) {
    if (!Array.isArray(dado) || !dado.map(String).includes(alvo) || alocados.has(alvo)) return null;
    const falta = new Set(dado.map(String).filter(x => !alocados.has(x))), ordem = [], tem = new Set(alocados);
    for (const x of falta) if (!A.nos[x] || (A.nos[x].a || undefined) !== asc) return null;
    for (let mudou = true; mudou && falta.size;) {
      mudou = false;
      for (const x of falta) if (A.nos[x].l.some(o => tem.has(o) || A.nos[o].a && /^Path of the /.test(A.nos[o].n))) { falta.delete(x); tem.add(x); ordem.push(x); mudou = true; }
    }
    return falta.size ? null : ordem;
  }
  // O PoE2DB não tem uma das ligações do Path of Building (37084-58815): chega a todos os nós pedidos por onde der.
  function caminhoPorTodos(A, alocados, dado, alvo, classe) {
    if (!Array.isArray(dado) || alocados.has(alvo)) return null;
    const tem = new Set(alocados), ordem = [];
    const falta = new Set(dado.map(String).filter(x => A.nos[x] && !A.nos[x].a && !tem.has(x)));
    while (falta.size) {
      let melhor = null;
      for (const x of falta) { const p = tem.has(x) ? [] : caminho(A, tem, x, classe); if (!p) return null; if (!melhor || p.length < melhor.p.length) melhor = { x, p }; }
      falta.delete(melhor.x); for (const y of melhor.p) { tem.add(y); ordem.push(y); }
    }
    return ordem.includes(alvo) ? ordem : null;
  }
  function planejar(A, nomeClasse, alvos) {
    const classe = A.classes.find(c => c.nome === nomeClasse);
    if (!classe) throw new Error('Classe não encontrada nos dados: ' + nomeClasse);
    const inicio = inicioDaClasse(A, classe);
    const alocados = new Set([inicio]);
    const passos = [];
    let total = 0;
    for (const alvo of alvos) {
      const id = (alvo.id != null && A.nos[alvo.id] && !A.nos[alvo.id].a) ? String(alvo.id) : acharPorNome(A, alvo.nome, classe);
      if (!id) { passos.push({ ...alvo, erro: 'Nó não encontrado nesta versão da árvore' }); continue; }
      // Guia calculado: segue o caminho exato do cálculo. Sem ele (ou se não ligar), procura o mais curto.
      const p = caminhoDado(A, alocados, alvo.caminho, id) || caminhoPorTodos(A, alocados, alvo.caminho, id, classe) || caminho(A, alocados, id, classe);
      if (!p) { passos.push({ ...alvo, erro: 'Sem caminho válido a partir do início da classe' }); continue; }
      p.forEach(x => alocados.add(x));
      total += p.length;
      passos.push({
        ...alvo, id, custo: p.length, acumulado: total,
        nos: p.map(x => ({ id: x, ...noDaClasse(A, x, classe) }))
      });
    }
    return { classe, inicio, passos, alocados, total };
  }

  // Ascensão: o nó inicial é gratuito; cada nó comprado custa 1 ponto de ascensão.
  function planejarAscensao(A, nomeClasse, ascensaoId, alvos) {
    const classe = A.classes.find(c => c.nome === nomeClasse);
    // Variante sem nós próprios nos dados (ex.: Witch3b, Abyssal Lich) usa os nós da ascensão base (Witch3, Lich).
    const temNos = id => Object.keys(A.nos).some(k => A.nos[k].a === id && (A.nos[k].f & 16));
    if (!temNos(ascensaoId) && /\d[a-z]$/.test(ascensaoId || '')) ascensaoId = ascensaoId.slice(0, -1);
    const inicio = Object.keys(A.nos).find(id => A.nos[id].a === ascensaoId && (A.nos[id].f & 16));
    if (!inicio) throw new Error('Ascensão não encontrada nos dados: ' + ascensaoId);
    const alocados = new Set([inicio]);
    const passos = [];
    let total = 0;
    const bloq = id => A.nos[id].a !== ascensaoId;
    for (const alvo of alvos) {
      const id = (alvo.id != null && A.nos[alvo.id] && A.nos[alvo.id].a === ascensaoId) ? String(alvo.id) : acharPorNome(A, alvo.nome, classe, ascensaoId);
      if (!id) { passos.push({ ...alvo, erro: 'Nó não encontrado nesta ascensão' }); continue; }
      // Guia calculado: segue o caminho do cálculo, com ou sem os pontos grátis no meio. Sem ele, procura o mais curto.
      const gratisNoCaminho = (alvo.livres || []).map(String).filter(x => !alocados.has(x));
      const p = caminhoDado(A, alocados, alvo.caminho, id, ascensaoId) || (alvo.caminho && caminhoDado(A, alocados, [...new Set([...gratisNoCaminho, ...alvo.caminho.map(String)])], id, ascensaoId)) || caminho(A, alocados, id, classe, bloq);
      if (!p) { passos.push({ ...alvo, erro: 'Sem caminho na ascensão' }); continue; }
      p.forEach(x => alocados.add(x));
      // nó gratuito (Weapon Mastery, Sanguimancy...) ou opção de um nó de escolha: não gasta ponto
      // ele pode ser o alvo ou estar no meio do caminho até outro (alvo.livres)
      const livres = new Set([...(alvo.livres || []).map(String), ...(alvo.gratis ? [id] : [])]);
      const custo = p.filter(x => !livres.has(String(x))).length;
      total += custo;
      passos.push({ ...alvo, id, custo, acumulado: total, nos: p.map(x => ({ id: x, ...A.nos[x] })) });
    }
    return { inicio, passos, alocados, total };
  }

  const api = { planejar, planejarAscensao, noDaClasse, inicioDaClasse, acharPorNome, caminho, bloqueado };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Rota = api;
})(typeof window !== 'undefined' ? window : globalThis);
