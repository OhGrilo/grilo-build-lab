// Quantas ascensões têm a mesma habilidade vencedora em cada arma, e quanto o vencedor abre sobre a melhor alternativa com outra habilidade.
// Aviso, não erro. Uso: node docs/evidencias-auditoria/concentracao.js <pasta>
const fs = require("fs"), d = process.argv[2], por = {};
for (const f of fs.readdirSync(d).filter((f) => f.endsWith("_melhor.json"))) {
  const j = JSON.parse(fs.readFileSync(d + "/" + f)), v = j.vencedor, w = j.escolha.arma;
  const outro = (j.finais || []).filter((x) => x.gema !== v.gema).sort((a, b) => b.nota - a.nota)[0];
  (por[w] = por[w] || []).push({ g: v.gema, folga: outro && outro.dps ? (v.dps / outro.dps - 1) * 100 : null, outro: outro && outro.gema });
}
for (const w of Object.keys(por).sort()) {
  const c = {}; por[w].forEach((x) => (c[x.g] = (c[x.g] || 0) + 1));
  const [g, n] = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  const fl = por[w].filter((x) => x.g === g && x.folga !== null).map((x) => x.folga).sort((a, b) => a - b), o = {}; por[w].filter((x) => x.g === g).forEach((x) => (o[x.outro] = (o[x.outro] || 0) + 1));
  console.log(`| ${w} | ${g} | ${n}/${por[w].length} | ${fl.length ? fl[Math.floor(fl.length / 2)].toFixed(0) + "%" : "sem finalista de outra habilidade"} | ${Object.entries(o).sort((a, b) => b[1] - a[1])[0][0]} |`);
}
