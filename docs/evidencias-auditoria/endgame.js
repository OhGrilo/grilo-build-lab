// Tabela do endgame: antes (regras antigas) e agora. Uso: node docs/evidencias-auditoria/endgame.js <pasta antiga> <pasta nova>
const fs = require('fs'), path = require('path'); const [a, n] = process.argv.slice(2).map(p => path.resolve(p)); process.env.PQP_ESCOLHAS = n;
const L = require('../../otimizador/lista.js'), mil = x => (Math.round(x / 1e4) / 100).toFixed(2).replace('.', ',') + ' mi', k = x => Math.round(x / 1e3) + ' mil', med = l => l.sort((x, y) => x - y)[l.length >> 1];
const folga = [], eh = [], r1 = []; let fechadas = 0, medidas = 0;
console.log('| Ascensão | Regras antigas | Agora | Vida efetiva | Melhor com outra habilidade |\n|---|---|---|---:|---|');
for (const [c, asc] of L.ASCENSOES) { if (asc === 'Abyssal Lich') continue; const eg = L.lerEndgame(c, asc); if (!eg) { fechadas++; continue; }
  const v = eg.vencedor, o = JSON.parse(fs.readFileSync(path.join(a, path.basename(L.arquivoEndgame(c, asc))))).vencedor, s = eg.candidatas.find(x => x.gema !== v.gema && !(x.falta > 0)); medidas += eg.candidatas.length;
  folga.push(v.topo.dps / s.dps); eh.push(v.topo.ehp / o.topo.ehp); r1.push(v.topo.dps / o.topo.dps);
  console.log(`| ${asc} | ${o.gema}, ${o.arma}, ${mil(o.topo.dps)} | ${v.gema}, ${v.arma}${v.vida1 ? ' (1 de vida)' : ''}, ${mil(v.topo.dps)} | ${k(v.topo.ehp)} | ${s.gema}, ${s.arma}, ${mil(s.dps)} |`); }
console.log(`\nfechadas ${fechadas}; candidatas medidas ${medidas}; dano agora/antes, mediana ${med(r1).toFixed(2)}; defesa ${med(eh).toFixed(2)}; dano da vencedora/melhor de outra habilidade, mediana ${med(folga).toFixed(2)}, de ${folga[0].toFixed(2)} a ${folga.at(-1).toFixed(2)}`);
