// Leva um recálculo para o app sem perder build antiga melhor. Só copia arquivo; não calcula.
// Uso: node otimizador/aplicar-recalculo.js <pasta nova> [--gravar]     Sem --gravar, só mostra o que faria.
// A nova entra se passar na conferência de atributos e tiver nota maior (igual: entra só se trouxer a campanha nova). A antiga melhor fica inteira.
// O endgame novo só entra se todas as buscas da ascensão que ele usou também entraram e se render mais que o antigo.
'use strict';
const fs = require('fs'), path = require('path'), L = require('./lista.js'), nova = process.argv[2], gravar = process.argv.includes('--gravar'), velha = path.join(__dirname, 'escolhas');
if (!nova) { console.log('Diga a pasta com os resultados novos.'); process.exit(2); }
const ler = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } }, igual = (a, b) => JSON.stringify(a) === JSON.stringify(b), topo = j => Math.max(...(j.candidatas || []).map(c => c.falta > 0 ? -Infinity : c.nota)), conta = { nova: 0, campanha: 0, fica: 0, igual: 0, endgame: 0, endgameFica: 0 }, ficaram = new Set(), levar = f => { if (gravar) fs.copyFileSync(path.join(nova, f), path.join(velha, f)); };
const arqs = fs.readdirSync(nova).filter(f => f.endsWith('.json'));
for (const f of arqs.filter(f => !f.endsWith('_endgame.json') && !f.startsWith('_'))) {
  const a = ler(path.join(velha, f)), b = ler(path.join(nova, f)); if (!b || !b.vencedor) { console.log('sem vencedor, fica a antiga:', f); conta.fica++; continue; }
  if (a && igual(a, b)) { conta.igual++; continue; }
  if (a && a.vencedor && igual(a.vencedor, b.vencedor)) { conta.campanha++; levar(f); continue; }
  const na = a && a.vencedor ? L.comNota(a.vencedor) : -Infinity, nb = L.comNota(b.vencedor);
  if (!L.falta(b.vencedor) && Math.abs(nb - na) <= 1e-6) { conta.campanha++; levar(f); continue; }
  // A nota também conta rajada (alvo atordoado, congelado). Se a nova só ganha nisso e perde dano sustentado sem dar vida a mais (1%), a antiga fica.
  const ea = a && a.vencedor && L.comEfeitos(a.vencedor), eb = L.comEfeitos(b.vencedor), soRajada = ea && eb.dps < ea.dps && eb.ehp < 1.01 * ea.ehp;
  if (soRajada || L.falta(b.vencedor) || nb < na) { conta.fica++; ficaram.add(f.split('-').slice(0, 2).join('-')); console.log('a antiga rende mais, fica:', f); continue; }
  conta.nova++; levar(f);
}
for (const f of arqs.filter(f => f.endsWith('_endgame.json') && !f.startsWith('_'))) {
  const a = ler(path.join(velha, f)), b = ler(path.join(nova, f)), quem = f.split('-').slice(0, 2).join('-'); if (!b || !b.vencedor || a && igual(a, b)) continue;
  const melhor = !a || !a.vencedor || topo(b) >= topo(a) - 1e-6;
  if (!melhor || ficaram.has(quem)) { conta.endgameFica++; console.log('endgame antigo fica:', f, melhor ? '(uma busca dele não entrou)' : '(rende mais)'); continue; } conta.endgame++; levar(f);
}
// O manifesto novo só vale se todo resultado novo entrou: ele guarda a impressão digital de cada arquivo.
if (!conta.fica && !conta.endgameFica && fs.existsSync(path.join(nova, '_endgame-manifesto.json'))) levar('_endgame-manifesto.json');
console.log(gravar ? 'Gravado:' : 'Faria:', JSON.stringify(conta));
