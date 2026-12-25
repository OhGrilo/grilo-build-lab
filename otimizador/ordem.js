// Ordem de subida da árvore: cada passo precisa encostar no que já está pego, e ponto trancado (Path of the Renegade) só entra depois dos que o abrem.
// Serve para resultado antigo que está certo no fim, mas mandava pegar cedo demais. Só muda a ordem dos passos: nenhum ponto entra ou sai.
'use strict';
const fs = require('fs'), path = require('path');
const TRAVAS = new Map(Object.entries(JSON.parse(fs.readFileSync(path.join(__dirname, 'travas.json'), 'utf8')).travas).map(([id, t]) => [Number(id), t]));
const fechado = (id, tem, travas = TRAVAS) => travas.has(id) && !travas.get(id).nos.every(x => tem.has(x));
const tranca = (ordem, asc, travas = TRAVAS) => { const t = new Set((asc || []).map(Number)), cedo = []; for (const p of ordem || []) for (const id of p.caminho.map(Number)) { if (fechado(id, t, travas)) cedo.push(id); t.add(id); } return cedo; };
// O fim da build é legal? (a árvore pronta não pode ter ponto trancado)
const fimLegal = (v, travas = TRAVAS) => { const t = new Set([...(v.principal || []), ...(v.ascensao && Array.isArray(v.ascensao) ? v.ascensao : [])].map(Number)); return [...t].every(id => !fechado(id, t, travas)); };
let vizinhos = null;
function vizinhosDe(id) {
  if (!vizinhos) { const w = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../dados/arvore.js'), 'utf8'))(w); vizinhos = new Map(); const poe = (a, b) => { if (!vizinhos.has(a)) vizinhos.set(a, new Set()); vizinhos.get(a).add(b); }; for (const [a, n] of Object.entries(w.ARVORE.nos)) for (const b of n.l || []) { poe(+a, +b); poe(+b, +a); } }
  return vizinhos.get(id) || new Set();
}
// Devolve a ordem acertada, a mesma se já estava certa, ou null quando não existe ordem possível com estes passos.
function religar(ordem, asc, travas = TRAVAS, viz = vizinhosDe) {
  if (!tranca(ordem, asc, travas).length) return ordem;
  const tem = new Set((asc || []).map(Number)), comum = new Set(), falta = [...ordem], out = [];
  while (falta.length) {
    // o primeiro passo que já pode: encosta no que foi pego (o primeiro de todos sai do começo da classe) e não tem ponto trancado
    const i = falta.findIndex((p, k) => {
      const t = new Set(tem), ids = p.caminho.map(Number); let ok = true;
      for (const id of ids) { if (fechado(id, t, travas)) { ok = false; break; } t.add(id); }
      if (!ok) return false; if (k === 0 || !comum.size) return true;
      // um passo só pode ser adiantado quando o caminho dele não dependia do que ficou para trás
      const dep = new Set(falta.slice(0, k).flatMap(x => x.caminho.map(Number))); return !(ids.some(id => [...viz(id)].some(v => dep.has(v))) && !ids.some(id => [...viz(id)].some(v => comum.has(v))));
    });
    if (i < 0) return null;
    const [p] = falta.splice(i, 1); out.push(p); for (const id of p.caminho.map(Number)) { tem.add(id); comum.add(id); }
  }
  return tranca(out, asc, travas).length ? null : out;
}
module.exports = { TRAVAS, tranca, fimLegal, religar };
