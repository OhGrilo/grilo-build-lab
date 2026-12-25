// Antes e depois de um recálculo, por ascensão. Não troca nada: só compara duas pastas de resultados.
// Uso: node otimizador/comparar-recalculo.js <pasta nova> [pasta antiga]   (a antiga é a do app)
// Regra de troca: a nova só entra se a nota for maior e a build passar pela mesma conferência de atributos. A antiga melhor e válida fica.
'use strict';
const fs = require('fs'), path = require('path'), L = require('./lista.js'), nova = process.argv[2], velha = process.argv[3] || path.join(__dirname, 'escolhas');
if (!nova) { console.log('Diga a pasta com os resultados novos.'); process.exit(2); }
const n = x => Math.round(x).toLocaleString('pt-BR'), pc = (a, b) => b > 0 ? (a / b - 1 >= 0 ? '+' : '') + (100 * (a / b - 1)).toFixed(1).replace('.', ',') + '%' : 'sem percentual', ler = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const linhas = []; let trocas = 0;
for (const f of fs.readdirSync(nova).filter(f => f.endsWith('_melhor.json'))) {
  const a = ler(path.join(velha, f)), b = ler(path.join(nova, f)); if (!b || !b.vencedor) continue; const [classe, asc, arma] = f.split('-'), y = b.vencedor, eb = L.comEfeitos(y), x = a && a.vencedor, ea = x && L.comEfeitos(x);
  const na = x ? L.comNota(x) : -Infinity, nb = L.comNota(y), falta = L.falta(y), entra = !falta && nb > na + 1e-6, d = (b.decisoes || []).find(z => x && z.gema === x.gema && (z.pacote || '') === (x.pacote || ''));
  if (entra) trocas++;
  const motivo = falta ? 'fica a antiga: a nova pede atributo que falta' : !entra ? 'fica a antiga: rende igual ou mais' : !x ? 'não havia resultado' : x.gema !== y.gema ? `${y.gema} rende mais com ${y.pacote ? 'a regra especial' : 'a árvore nova'}${d ? `; ${x.gema}: ${d.motivo}` : ''}` : 'mesma habilidade, árvore ou suportes melhores';
  linhas.push([classe, asc, arma, x ? x.gema : 'nenhuma', y.gema, ea ? n(ea.dps) : '-', n(eb.dps), ea ? pc(eb.dps, ea.dps) : '-', ea ? n(ea.ehp) : '-', n(eb.ehp), 'sem preço: peças raras comuns', motivo]);
}
console.log('| Classe | Ascensão | Arma | Habilidade anterior | Nova habilidade | DPS anterior | Novo DPS | Ganho | Vida efetiva anterior | Nova vida efetiva | Custo estimado | Motivo |\n|' + '---|'.repeat(12));
for (const l of linhas) console.log('| ' + l.join(' | ') + ' |'); console.log(`\n${linhas.length} buscas comparadas, ${trocas} trocariam.`);
