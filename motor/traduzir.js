// Grilo Build Lab — item copiado do jogo em português vira o texto em inglês que o resto do app (e o Path of Building) entende.
// D = window.TRADUCAO_PT (dados/traducao-pt.js): mods [[português, [[inglês, marca], ...]]], bases {pt: en}, unicos {pt: [en, base]}, classe {base: classe}.
(function (raiz) {
  const ehPortugues = t => /^(?:Raridade|Classe d[eo] Item)\s*:/mi.test(String(t || ''));
  const RARIDADE = { normal: 'Normal', 'mágico': 'Magic', 'mágica': 'Magic', raro: 'Rare', rara: 'Rare', 'único': 'Unique', 'única': 'Unique', gema: 'Gem', moeda: 'Currency' };
  // Rótulos das propriedades, como o jogo escreve em português.
  const PROP = { 'Nível do Item': 'Item Level', 'Qualidade': 'Quality', 'Dano Físico': 'Physical Damage', 'Dano Elemental': 'Elemental Damage', 'Dano Elétrico': 'Lightning Damage',
    'Dano de Raio': 'Lightning Damage', 'Dano de Frio': 'Cold Damage', 'Dano de Fogo': 'Fire Damage', 'Dano de Caos': 'Chaos Damage', 'Chance de Golpe Crítico': 'Critical Hit Chance',
    'Chance de Acerto Crítico': 'Critical Hit Chance', 'Ataques por Segundo': 'Attacks per Second', 'Armadura': 'Armour', 'Evasão': 'Evasion Rating', 'Escudo de Energia': 'Energy Shield',
    'Chance de Bloqueio': 'Block Chance', 'Tamanho da Pilha': 'Stack Size', 'Nível': 'Level', 'Espírito': 'Spirit', 'Encaixes': 'Sockets', 'Espaços de Patuás': 'Charm Slots',
    'Tempo de Recarga': 'Reload Time', 'Salvaguarda Rúnica': 'Runic Ward', 'Nota': 'Note', 'Raio': 'Radius', 'Limite': 'Limit' };
  const SOZINHA = { 'Corrompido': 'Corrupted', 'Sem Identificação': 'Unidentified', 'Espelhado': 'Mirrored', 'Não Modificável': 'Unmodifiable', 'Santificado': 'Sanctified',
    'Você não pode usar este item. Os efeitos serão ignorados.': 'You cannot use this item. Its stats will be ignored', 'Requisitos:': 'Requirements:' };
  const MARCA = { 'implícito': 'implicit', 'implicito': 'implicit', 'runa': 'rune', 'melhoria': 'enchant', 'encantamento': 'enchant', 'rompido': 'fractured', 'fraturado': 'fractured',
    'profanado': 'desecrated', 'criado': 'crafted', 'aumentado': 'augmented', 'mutado': 'mutated', implicit: 'implicit', rune: 'rune', enchant: 'enchant', fractured: 'fractured',
    desecrated: 'desecrated', crafted: 'crafted', augmented: 'augmented', mutated: 'mutated' };
  const ATR = { 'Força': 'Str', For: 'Str', Destreza: 'Dex', Des: 'Dex', 'Inteligência': 'Int', Int: 'Int' };
  const NUM = '([+-]?\\d+(?:[.,]\\d+)?)';
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let regras = null, dados = null;
  const preparar = D => {
    if (dados === D) return regras;
    dados = D; regras = D.mods.map(([pt, ops]) => [new RegExp('^' + esc(pt).replace(/#/g, NUM) + '$', 'i'), ops]);
    return regras;
  };
  const numero = v => v.replace(',', '.');
  // Põe os números lidos no texto em inglês, na mesma ordem. "+#" com valor já assinado não fica com sinal dobrado.
  const preencher = (en, v) => { let k = 0; return en.replace(/([+-]?)#/g, (_, s) => { const x = v[k++]; if (x === undefined) return s + '#'; return /^[+-]/.test(x) ? (s === '-' && x[0] === '-' ? x.slice(1) : x) : s + x; }); };
  // Entre as opções em inglês, a que vale nesta peça: a da arma numa arma, a local numa arma ou armadura, a de mapa só em mapa.
  const nota = (marca, en, peca) => (marca && marca === peca.tipo ? 8 : 0) + (marca === 'W' ? (peca.arma ? 6 : -6) : 0) + (marca === 'A' ? (peca.armadura ? 6 : -6) : 0)
    + (marca === 'L' ? (peca.arma || peca.armadura ? 4 : -4) : 0) + (marca && !['W', 'A', 'L'].includes(marca) && marca !== peca.tipo ? -8 : 0) + (/\b(?:Map|Waystone|Tablet)\b/.test(en) ? -3 : 0);
  function mod(l, R, peca) {
    for (const [re, ops] of R) {
      const m = re.exec(l); if (!m) continue;
      // Sem número no português, "#% chance to Intimidate" vira "Intimidate": é o mesmo atributo sem chance.
      const v = m.slice(1).map(numero), boas = ops.map(([en, marca]) => [preencher(en, v).replace(/^#%? chance to (\w)/, (_, c) => c.toUpperCase()), nota(marca, en, peca)]).filter(([t]) => !t.includes('#')).sort((a, b) => b[1] - a[1]);
      if (boas.length) return boas[0][0];
    }
    return null;
  }
  const semNumeros = l => l.replace(/(\d)\(-?[\d.,]+[-–]-?[\d.,]+\)/g, '$1').replace(/ — Valor não escalável$/, '');
  const baseDe = (n, D) => { const s = n.replace(/ (?:Superior|Excepcional|Excepcionais)$/, ''); return D.bases[s] || D.bases[n] || null; };
  const baseDentro = (n, D) => { let melhor = null; for (const pt of Object.keys(D.bases)) if (pt.length > (melhor ? melhor.length : 2) && n.includes(pt)) melhor = pt; return melhor ? D.bases[melhor] : null; };

  // Devolve { texto, faltou: [linhas que não achou em inglês] }.
  function paraIngles(texto, D) {
    const R = preparar(D), linhas = String(texto || '').replace(/\r/g, '').split('\n').map(l => l.trim());
    const out = [], faltou = [], peca = { tipo: '', arma: false, armadura: false };
    let bloco = 0, raridade = '', nomes = [], cabecalho = [];
    for (let i = 0; i < linhas.length; i++) {
      const l = linhas[i];
      if (/^-{4,}$/.test(l)) {
        if (bloco === 0) fecharCabecalho();
        bloco++; out.push(l); continue;
      }
      if (bloco === 0) { cabecalho.push(l); continue; }
      if (!l) { out.push(l); continue; }
      if (Object.hasOwn(SOZINHA, l)) { out.push(SOZINHA[l]); continue; }
      if (/^\{.*\}$/.test(l)) { out.push(/Implícit/i.test(l) ? '{ Implicit Modifier }' : /Melhoria|Encant/i.test(l) ? '{ Enchant Modifier }' : /Runa|Aument/i.test(l) ? '{ Rune Modifier }' : /Sufixo/i.test(l) ? '{ Suffix Modifier }' : '{ Prefix Modifier }'); continue; }
      const req = /^Requer:\s*(.+)$/.exec(l);
      if (req) { out.push('Requires: ' + req[1].replace(/N[íi]vel/g, 'Level').replace(/\b(Força|For|Destreza|Des|Inteligência|Int)\b/g, m => ATR[m])); continue; }
      const p = /^([^:]+?):\s*(.+)$/.exec(l);
      if (p && Object.hasOwn(PROP, p[1])) { out.push(`${PROP[p[1]]}: ${p[1] === 'Nota' ? p[2] : p[2].replace(/(\d),(\d)/g, '$1.$2')}`); continue; }
      const g = /^Concede Habilidade:\s*(.+)$/.exec(l);
      if (g) { const n = g[1].replace(/^N[íi]vel (\d+)\s*/, 'Level $1 '); out.push('Grants Skill: ' + n.replace(/(Level \d+ )?(.+)$/, (_, a, b) => (a || '') + (D.bases[b] || b))); continue; }
      // Atributo: tenta juntar até três linhas, como o jogo quebra os longos.
      let feito = false;
      for (let q = Math.min(3, linhas.length - i); q >= 1 && !feito; q--) {
        const parte = linhas.slice(i, i + q); if (parte.some(x => !x || /^-{4,}$/.test(x))) continue;
        let junta = parte.join(' '), marca = '';
        const mm = /\s\(([^()]+)\)$/.exec(junta);
        if (mm && Object.hasOwn(MARCA, mm[1].toLowerCase())) { marca = ` (${MARCA[mm[1].toLowerCase()]})`; junta = junta.slice(0, mm.index); }
        const en = mod(semNumeros(junta), R, peca);
        if (en) { out.push(en + marca); i += q - 1; feito = true; }
      }
      if (!feito) { out.push(l.normalize('NFD').replace(/[\u0300-\u036f]/g, '')); if (bloco > 0 && /\d|[A-ZÀ-Ú]/.test(l)) faltou.push(l); } // sem acento, o cálculo não estraga a letra
    }
    if (bloco === 0) fecharCabecalho();
    return { texto: out.map(l => l.trimEnd()).join('\n'), faltou };

    function fecharCabecalho() {
      let classePt = '';
      for (const l of cabecalho) {
        const c = /^Classe d[eo] Item:\s*(.+)$/i.exec(l), r = /^Raridade:\s*(.+)$/i.exec(l);
        if (c) classePt = c[1]; else if (r) raridade = RARIDADE[r[1].trim().toLowerCase()] || r[1]; else if (l) nomes.push(l);
      }
      // O nome de uma rara não muda a conta; sem acento, ele passa inteiro pelo cálculo ("Capa Fúria" vira "Capa Furia").
      let nome = nomes[0] || '', base = nomes[1] || '', baseEn = null, nomeEn = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (raridade === 'Unique' && D.unicos[nome]) { nomeEn = D.unicos[nome][0]; baseEn = baseDe(base, D) || D.unicos[nome][1]; }
      else if (nomes.length >= 2) baseEn = baseDe(base, D);
      else { baseEn = baseDe(nome, D) || baseDentro(nome, D); nomeEn = baseEn || nome; }
      if (!baseEn && base) faltou.push(base);
      const classe = (baseEn && D.classe[baseEn]) || (raridade === 'Gem' && D.classe[nomeEn]) || classePt;
      peca.tipo = classe.replace(/(?:ves|s)$/, m => m === 'ves' ? 'ff' : '').replace(/^Fo$|^Foci$/, 'Focus');
      peca.arma = /Swords|Axes|Maces|Bows|Crossbows|Wands|Staves|Quarterstaves|Sceptres|Spears|Flails|Daggers|Claws|Talismans|Traps/.test(classe);
      peca.armadura = /Body Armours|Helmets|Gloves|Boots|Shields|Bucklers|Foci/.test(classe);
      out.push(`Item Class: ${classe}`, `Rarity: ${raridade}`, nomeEn);
      if (nomes.length >= 2) out.push(baseEn || base);
    }
  }
  raiz.Traduzir = { ehPortugues, paraIngles };
  if (typeof module !== 'undefined') module.exports = raiz.Traduzir;
})(typeof window !== 'undefined' ? window : globalThis);
