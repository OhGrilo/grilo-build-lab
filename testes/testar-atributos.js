// Confere se cada build pronta fecha os próprios requisitos, com uma conta à parte da do otimizador: os atributos que cada gema pede saem direto dos
// dados do Path of Building e são comparados com os que a ficha diz ter. Zerar ou apagar um campo da ficha também reprova.
// Uso: node testes/testar-atributos.js [pasta com os resultados] [--resumo]
const fs = require('fs'), path = require('path');
const R = p => path.join(__dirname, '..', p);
const args = process.argv.slice(2), DIR = args.find(a => !a.startsWith('--')) || require(R('otimizador/lista.js')).DIR, K = ['Str', 'Dex', 'Int'];
let ok = 0, falhas = 0; const porTipo = {};
const teste = (tipo, n, c, x) => { if (c) ok++; else { falhas++; porTipo[tipo] = (porTipo[tipo] || 0) + 1; if (porTipo[tipo] <= 6 && !args.includes('--resumo')) console.log('FALHOU:', tipo, '|', n, x === undefined ? '' : JSON.stringify(x)); } };
// Gemas do Path of Building: o que cada uma pede (0 a 100 por atributo) e o nível de personagem de cada nível da gema.
const GEMAS = {}, NIVEIS = {};
for (const b of fs.readFileSync(R('pob/Data/Gems.lua'), 'utf8').split(/\n\t\["Metadata\/Items\/Gems\//).slice(1)) {
  const c = (re) => (b.match(re) || [])[1], id = 'Metadata/Items/Gems/' + b.slice(0, b.indexOf('"'));
  GEMAS[id] = { nome: c(/\n\t\tname = "([^"]+)"/), efeito: c(/grantedEffectId = "([^"]+)"/), Str: +c(/reqStr = (\d+)/) || 0, Dex: +c(/reqDex = (\d+)/) || 0, Int: +c(/reqInt = (\d+)/) || 0 };
}
for (const f of fs.readdirSync(R('pob/Data/Skills'))) for (const b of fs.readFileSync(R('pob/Data/Skills/' + f), 'utf8').split(/\nskills\["/).slice(1)) {
  const l = {}; for (const m of b.matchAll(/\n\t\t\[(\d+)\] = \{([^\n]*)/g)) { const n = (m[2].match(/levelRequirement = (\d+)/) || [])[1]; if (n && !(m[1] in l)) l[m[1]] = +n; }
  NIVEIS[b.slice(0, b.indexOf('"'))] = l;
}
// Regra do jogo como o Path of Building a escreve (calcLib.getGemStatRequirement), refeita aqui.
const pede = (nivel, peso) => { if (!peso) return 0; const r = Math.round((5 + (nivel - 3) * 1.7) * Math.pow(peso / 100, 0.9)) + 4; return r < 8 ? 0 : r; };
const daGema = (id, nivel) => { const g = GEMAS[id], n = g && (NIVEIS[g.efeito] || {})[nivel]; return g && n !== undefined ? Object.fromEntries(K.map(k => [k, pede(n, g[k])])) : null; };
teste('dados', 'Enfeeble 20 pede 157 de Inteligência', (daGema('Metadata/Items/Gems/SkillGemEnfeeble', 20) || {}).Int === 157, daGema('Metadata/Items/Gems/SkillGemEnfeeble', 20));
const MAIOR = /requirements of gems can be satisi?fied by your highest attribute/i; // Gemling Legionnaire: o maior atributo vale para todas as gemas
globalThis.window = globalThis.window || {}; require(R('dados/arvore.js')); const ARV = window.ARVORE;
let pendentes = 0, builds = 0, semLer = 0;
for (const f of fs.readdirSync(DIR).filter(x => x.endsWith('.json') && !x.includes('-manifesto'))) {
  const res = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), v = res.vencedor; if (!v) continue; builds++;
  const fi = f.includes('_endgame') ? res.ficha : v.ficha;
  teste('sem ficha', f, fi && fi.req && fi.atr && Array.isArray(fi.gemas)); if (!fi || !Array.isArray(fi.gemas)) { continue; }
  const maior = ARV && [...v.principal, ...v.ascensao].some(id => ARV.nos[id] && (ARV.nos[id].s || []).some(l => MAIOR.test(l)));
  const tem = k => maior ? Math.max(...K.map(x => fi.atr[x] || 0)) : fi.atr[k] || 0;
  const falta = K.reduce((s, k) => s + Math.max(0, (fi.req[k] || 0) - (fi.atr[k] || 0)), 0);
  // "Equipment and Skill Gems have 4% reduced Attribute Requirements": o desconto sai dos pontos da árvore, não da ficha
  const desconto = [...v.principal, ...v.ascensao].reduce((s, id) => s + ((ARV.nos[id] || {}).s || []).reduce((t, l) => t + Number((l.match(/^Equipment and Skill Gems have (\d+)% reduced Attribute Requirements$/) || [])[1] || 0), 0), 0);
  const curtas = [];
  for (const g of [{ id: v.id, nivel: 20 }, ...(Array.isArray(v.buffs) ? v.buffs : []).map(b => ({ id: b.id, nivel: b.nivelGema }))]) {
    let q = daGema(g.id, g.nivel); if (q && desconto) q = Object.fromEntries(K.map(k => [k, Math.floor(q[k] * (100 - desconto) / 100 + 1e-9)])); if (!q) { semLer++; teste('nível da gema', f, g.nivel >= 1 && g.nivel <= 20 && GEMAS[g.id], g); continue; }
    for (const k of K) { if (q[k] > tem(k)) curtas.push([GEMAS[g.id].nome, g.nivel, k, q[k], tem(k)]); if (!maior) teste('ficha esconde o que a gema pede', `${f} ${GEMAS[g.id].nome} ${k}`, (fi.req[k] || 0) >= q[k], [q[k], fi.req[k]]); }
  }
  const aberta = falta > 0.01 || curtas.length > 0; if (fi.pendente) pendentes++;
  teste('requisito em aberto numa build dada como pronta', f, !aberta || fi.pendente, [falta, curtas[0]]);
  teste('resumo diferente da ficha', f, f.includes('_endgame') || (Math.abs((v.faltaAtributos || 0) - falta) < 0.02 && K.every(k => (v.req[k] || 0) === (fi.req[k] || 0) && (v.atr[k] || 0) === (fi.atr[k] || 0))), [v.faltaAtributos, falta]);
  for (const g of fi.auxiliares || []) teste('gema que junta carga acima dos atributos', f + ' ' + g.gema, g.nivel >= 1 && g.nivel <= g.nivelLegal, g);
  teste('Espírito', f, (fi.espiritoLivre || 0) >= 0, fi.espiritoLivre);
  teste('mesma quantidade de efeitos na ficha', f, fi.gemas.filter(g => g.papel === 'efeito').length === (Array.isArray(v.buffs) ? v.buffs : []).length);
  if (!f.includes('_endgame') && !v.ciclo) teste('dano da ficha', f, Math.abs(fi.dps - v.dpsComBuffs) <= 1e-6 * fi.dps + 1, [fi.dps, v.dpsComBuffs]);
  for (const [n, c] of [['segundo conjunto', res.conjunto2], ['terceiro conjunto', res.conjunto3]]) if (c && c.vale && c.melhor) { const x = c.ficha || c.melhor.ficha; teste(n + ' com requisito em aberto', f, x && K.every(k => (x.falta[k] || 0) <= 0.01), x && x.falta); }
}
console.log(`atributos: ${builds} builds, ${ok} ok, ${falhas} falhas, ${pendentes} marcadas como pendentes`, falhas ? porTipo : ''); process.exitCode = falhas ? 1 : 0;
