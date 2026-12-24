// Compara duas pastas de resultados e escreve o antes e depois de cada build. Só lê os resultados.
// Uso: node docs/evidencias-auditoria/comparar.js <pasta antiga> <pasta nova> [saída.md]
const fs = require("fs"), path = require("path");
const [, , A, N, saida] = process.argv;
const ler = (d, f) => { try { return JSON.parse(fs.readFileSync(path.join(d, f), "utf8")); } catch { return null; } };
const nomes = (d) => fs.readdirSync(d).filter((f) => f.endsWith(".json"));
const mediana = (l) => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const pct = (a, b) => (b / a - 1) * 100;
const f0 = (x) => Math.round(x).toLocaleString("pt-BR"), fp = (x) => (Number.isFinite(x) ? (x >= 0 ? "+" : "") + x.toFixed(0) + "%" : "sem base");
// O mesmo cálculo do script da auditoria.
const atributos = (d) => {
  const r = nomes(d).filter((f) => f.endsWith("_melhor.json")).map((f) => {
    const v = ler(d, f).vencedor;
    return { f, bruto: ["Str", "Dex", "Int"].reduce((s, k) => s + Math.max(0, v.req[k] - v.atr[k]), 0), salvo: v.faltaAtributos };
  });
  return { total: r.length, avisam: r.filter((x) => x.salvo > 0).length, divergem: r.filter((x) => x.bruto !== x.salvo).length, zeroMasFalta: r.filter((x) => x.bruto > 0 && !x.salvo).length, faltam: r.filter((x) => x.bruto > 0).map((x) => x.f + " (" + x.bruto + ")") };
};
const aA = atributos(A), aN = atributos(N);
const linhas = [];
for (const f of nomes(N).filter((f) => !/_endgame|manifesto/.test(f)).sort()) {
  const o = (ler(A, f) || {}).vencedor, n = ler(N, f).vencedor;
  const nome = f.replace(/-_melhor\.json$|\.json$/, "");
  linhas.push({ nome, arma: (n.arma || ""), escolhida: !f.endsWith("_melhor.json"), de: o && o.gema, para: n.gema, d0: o && o.dps, d1: n.dps, e0: o && o.ehp, e1: n.ehp });
}
const par = linhas.filter((l) => l.d0 && !l.escolhida);
const dd = par.map((l) => pct(l.d0, l.d1)), de = par.map((l) => pct(l.e0, l.e1));
const porArma = {};
for (const l of par) (porArma[l.arma] = porArma[l.arma] || []).push(l);
const S = [];
S.push("# Antes e depois, build por build", "", "Gerado por `docs/evidencias-auditoria/comparar.js`. Antes: resultados publicados na 0.3.2. Depois: recálculo de 24/12/2026. Dano e defesa são estimativas do Path of Building, sem teste no jogo.", "");
S.push("## Atributos, com o script da auditoria", "", "| Medida | Antes | Depois |", "|---|---:|---:|", `| Builds conferidas | ${aA.total} | ${aN.total} |`, `| Avisam que falta atributo | ${aA.avisam} | ${aN.avisam} |`, `| Conta final diferente do campo salvo | ${aA.divergem} | ${aN.divergem} |`, `| Dizem que não falta, mas falta | ${aA.zeroMasFalta} | ${aN.zeroMasFalta} |`, "");
if (aN.faltam.length) S.push("Ainda faltam: " + aN.faltam.join(", "), "");
S.push("## Resumo", "", `Builds comparadas: ${par.length}. Mudaram de habilidade: ${par.filter((l) => l.de !== l.para).length}. Dano, mediana: ${fp(mediana(dd))}. Defesa, mediana: ${fp(mediana(de))}. Dano subiu mais de 2%: ${dd.filter((x) => x > 2).length}. Caiu mais de 2%: ${dd.filter((x) => x < -2).length}.`, "");
S.push("| Arma | Builds | Dano, mediana | Defesa, mediana | Trocaram de habilidade |", "|---|---:|---:|---:|---:|");
for (const a of Object.keys(porArma).sort()) { const l = porArma[a]; S.push(`| ${a} | ${l.length} | ${fp(mediana(l.map((x) => pct(x.d0, x.d1))))} | ${fp(mediana(l.map((x) => pct(x.e0, x.e1))))} | ${l.filter((x) => x.de !== x.para).length} |`); }
S.push("", "## Todas as builds", "", "| Build | Habilidade | Dano antes | Dano depois | | Defesa antes | Defesa depois | |", "|---|---|---:|---:|---:|---:|---:|---:|");
for (const l of linhas) S.push(`| ${l.nome} | ${l.de && l.de !== l.para ? l.de + " para " + l.para : l.para} | ${l.d0 ? f0(l.d0) : "não havia"} | ${f0(l.d1)} | ${l.d0 ? fp(pct(l.d0, l.d1)) : ""} | ${l.e0 ? f0(l.e0) : ""} | ${f0(l.e1)} | ${l.e0 ? fp(pct(l.e0, l.e1)) : ""} |`);
const txt = S.join("\n") + "\n";
if (saida) fs.writeFileSync(saida, txt); 
console.log(txt.split("## Todas")[0]);
const ord = par.slice().sort((x, y) => pct(x.d0, x.d1) - pct(y.d0, y.d1));
console.log("maiores quedas:", ord.slice(0, 8).map((l) => `${l.nome} ${l.de}>${l.para} ${fp(pct(l.d0, l.d1))}`).join("; "));
console.log("maiores altas:", ord.slice(-8).map((l) => `${l.nome} ${l.de}>${l.para} ${fp(pct(l.d0, l.d1))}`).join("; "));
console.log("não existiam antes:", linhas.filter((l) => !l.d0).map((l) => l.nome).join(", ") || "nenhuma");
