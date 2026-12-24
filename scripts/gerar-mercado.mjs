// Gera dados/mercado.js: códigos dos atributos no mercado oficial, só para as linhas que o app sugere.
// Fonte: pob/Data/TradeSiteStats.lua (Path of Building). Rode de novo a cada atualização dele.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
const R = p => join(dirname(fileURLToPath(import.meta.url)), '..', p);
const modelo = l => l.replace(/\d+(\.\d+)?/g, '#').replace(/[+-](?=#)/g, '').toLowerCase().trim();
const textos = new Map();
for (const m of readFileSync(R('pob/Data/TradeSiteStats.lua'), 'utf8').matchAll(/\["id"\] = "explicit\.(stat_\d+)",\s*\["text"\] = "([^"]*)"/g)) { const t = modelo(m[2]); if (!textos.has(t)) textos.set(t, m[1]); }
const linhas = new Set();
for (const f of readdirSync(R('otimizador/escolhas'))) for (const m of readFileSync(R('otimizador/escolhas/' + f), 'utf8').matchAll(/Implicits: 0\\n([^"]*)"/g)) for (const l of m[1].split('\\n')) if (l) linhas.add(modelo(l));
// atributos de joia rara: os mesmos que o pob/grilo-joias.lua pode sugerir
for (const m of readFileSync(R('pob/Data/ModJewel.lua'), 'utf8').matchAll(/affix = "[^"]*", "([^"]+)", statOrder/g)) { const l = modelo(m[1].replace(/\(([\d.]+)-[\d.]+\)/g, '$1')); if (textos.has(l)) linhas.add(l); }
// dados antigos que o app já sabia buscar e que as builds de agora não usam
for (const l of ['+# to Spirit', 'Adds # to # Chaos Damage']) linhas.add(modelo(l));
const saida = {}, sem = [];
for (const l of [...linhas].sort()) {
  const g = textos.get(l), loc = textos.get(l + ' (local)');
  if (!g && !loc) { sem.push(l); continue; }
  saida[l] = { ...(g ? { g } : {}), ...(loc ? { l: loc } : {}) };
}
writeFileSync(R('dados/mercado.js'), '// Gerado por scripts/gerar-mercado.mjs — não edite à mão.\nwindow.MERCADO = ' + JSON.stringify(saida) + ';\n');
console.log(Object.keys(saida).length, 'atributos;', sem.length ? 'sem código: ' + sem.join(' | ') : 'todos com código');
// Todos os atributos, para a tela "Quanto vale meu item". g: códigos gerais; l: código local (o da própria peça);
// n: quantos números valem (2 = média de "# to #"); p: qual número da linha é o valor.
const tudo = {}, NUMS = /#|\d+(?:\.\d+)?/g, limpo = t => modelo(t.replace(/\\n/g, ' ').replace(/\\"/g, '"').replace(/\[([^\]|]+\|)?([^\]]+)\]/g, '$2')).replace(/\s+/g, ' ');
for (const m of readFileSync(R('pob/Data/TradeSiteStats.lua'), 'utf8').matchAll(/\["id"\] = "(explicit|implicit|enchant|desecrated|rune)\.([^"]+)",\s*\["text"\] = "((?:[^"\\]|\\.)*)"/g)) {
  let t = limpo(m[3]); const local = / \(local\)$/.test(t); t = t.replace(/ \(local\)$/, '');
  const ns = m[3].match(NUMS) || [], p = ns.indexOf('#'), x = tudo[t] ??= { n: p < 0 ? 0 : /^\D*# to #/.test(m[3]) ? 2 : 1, ...(p > 0 ? { p } : {}) }, id = m[1] === 'explicit' ? m[2] : m[1] + '.' + m[2], k = local ? 'l' : 'g', l = x[k] ??= [];
  const visto = l.some(a => a.replace(/^\w+\./, '') === m[2]); // o mesmo atributo em outra origem: vale o código comum
  if (m[1] === 'explicit' ? !l.includes(id) : !visto && !l.some(a => !/\./.test(a))) l.push(id);
}
writeFileSync(R('dados/mercado-tudo.js'), '// Gerado por scripts/gerar-mercado.mjs — não edite à mão.\nwindow.MERCADO_TUDO = ' + JSON.stringify(tudo) + ';\n');
console.log(Object.keys(tudo).length, 'atributos na lista completa');
