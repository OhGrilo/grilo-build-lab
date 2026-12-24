// Regra de equipar: build que usa uma peça que só um ponto de regra libera (varinha na mão da aljava, duas armas de duas
// mãos, cetro com talismã, granada fora da besta, mãos vazias) tem de ter esse ponto na árvore, na ordem e dentro do total.
// O Path of Building calcula o dano mesmo sem o ponto, por isso a conferência é aqui.
// Uso: node testes/testar-pacotes.js [pasta das escolhas]
const fs = require("fs"), path = require("path");
const pasta = path.resolve(process.argv[2] || path.join(__dirname, "../otimizador/escolhas"));
const PONTO = { gigante: 32349, arqueiro: 55208, selvagem: 61942, granadeiro: 33420, palma: 64601, parceria: 41861, maldicao: 47759, instrumentos: 20701 };
const falhas = [];
let builds = 0, comPacote = 0;
const base = (v, slot) => { const l = v.itens || v.equipamento || []; const i = (Array.isArray(l) ? l : Object.values(l)).find((x) => x && x.slot === slot); return i ? String(i.base || "") : ""; };
function confere(v, onde) {
  builds++;
  const principal = new Set([...(v.principal || []), ...(v.ascensao || [])]), ordem = new Set([...(v.ordem || []), ...(v.ordemAsc || [])].flatMap((o) => o.caminho || []));
  const precisa = (chave, porque) => {
    if (!principal.has(PONTO[chave])) falhas.push(`${onde}: ${porque}, mas a árvore não tem o ponto ${PONTO[chave]}`);
    else if (ordem.size && !ordem.has(PONTO[chave])) falhas.push(`${onde}: ${porque}, mas o ponto ${PONTO[chave]} não está na ordem mostrada`);
  };
  if (v.pacote) { comPacote++; if (!PONTO[v.pacote]) falhas.push(`${onde}: pacote desconhecido ${v.pacote}`); else precisa(v.pacote, `usa o pacote ${v.pacote}`); }
  const mao2 = base(v, "Weapon 2");
  if (v.arma === "bow" && /Wand/.test(mao2)) precisa("arqueiro", "arco com varinha");
  if ((v.arma === "sword2" || v.arma === "mace2") && mao2) precisa("gigante", "arma de duas mãos com outra peça na segunda mão");
  if (v.arma === "talisman" && /Sceptre/.test(mao2)) precisa("selvagem", "talismã com cetro");
  if (v.arma === "staff" && mao2) precisa("instrumentos", "cajado com outra peça na segunda mão");
}
for (const f of fs.readdirSync(pasta).filter((f) => /_(melhor|endgame)\.json$/.test(f))) {
  const r = JSON.parse(fs.readFileSync(path.join(pasta, f), "utf8"));
  if (r.vencedor) confere(r.vencedor, f.replace(".json", ""));
  for (const x of r.finais || []) if (x.principal) confere(x, `${f.replace(".json", "")} (finalista ${x.gema}${x.pacote ? ", " + x.pacote : ""})`);
}
console.log(`${builds} builds conferidas, ${comPacote} com ponto de regra`);
for (const x of falhas.slice(0, 40)) console.log("FALHA", x);
console.log(falhas.length ? `\n${falhas.length} falhas` : "Toda peça liberada por um ponto de regra vem com o ponto.");
process.exit(falhas.length || !builds ? 1 : 0);
