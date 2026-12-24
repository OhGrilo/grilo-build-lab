// A vencedora antiga, medida de novo com o motor corrigido, ganha da nova? Se ganhar dentro das regras, a busca perdeu uma build.
// Quem ganha e não ficou: ou falta atributo, ou é a versão com 1 de vida, que só vira recomendação com folga de 0,3 na nota e ganho em dano e defesa.
// Habilidade que junta recurso (Tempest Bell) aparece aqui sem o desconto da volta: compare só consigo mesma.
// Uso: node docs/evidencias-auditoria/velha-no-motor-novo.js <pasta antiga> <pasta nova> [quantas ao mesmo tempo]
const fs = require("fs"), path = require("path"), os = require("os"), { spawn } = require("child_process");
const L = require("../../otimizador/lista.js"), raiz = path.join(__dirname, "../.."), [, , A, N, P] = process.argv;
const nt = (v) => Math.log(v.dps + 1) + 0.8 * Math.log(Math.min(v.ehp, 1e5) + 1), T = fs.mkdtempSync(path.join(os.tmpdir(), "velha-")), J = [];
for (const f of fs.readdirSync(N).filter((f) => f.endsWith("_melhor.json"))) {
  const o = JSON.parse(fs.readFileSync(path.join(A, f))), n = JSON.parse(fs.readFileSync(path.join(N, f)));
  if (nt(n.vencedor) - nt(o.vencedor) < -0.1) J.push({ f, c: o.classe, a: o.ascensao, o: o.vencedor, n: n.vencedor });
}
const mede = (j, d, k) => new Promise((ok) => { const s = path.join(T, k + j.f); const p = spawn(L.LUAJIT, ["grilo-otimizar.lua", "ficha", j.c, L.ascCalculo(j.a), path.resolve(d, j.f), s], { cwd: raiz + "/pob", stdio: "ignore" }); p.on("close", () => { try { j[k] = JSON.parse(fs.readFileSync(s)); } catch { j[k] = null; } ok(); }); });
const fila = J.flatMap((j) => [[j, A, "fo"], [j, N, "fn"]]);
Promise.all(Array.from({ length: Number(P) || 6 }, async () => { while (fila.length) await mede(...fila.shift()); })).then(() => {
  fs.rmSync(T, { recursive: true, force: true });
  const falta = (x) => ["Str", "Dex", "Int"].reduce((s, k) => s + Math.max(0, ((x.req || {})[k] || 0) - ((x.atr || {})[k] || 0)), 0);
  const r = J.map((j) => (j.fo && j.fn ? { f: j.f.replace("-_melhor.json", ""), de: j.o.gema, para: j.n.gema, dif: nt(j.fo) - nt(j.fn), falta: falta(j.fo), esp: j.fo.espiritoLivre, gravado: [j.o.dps, j.o.ehp], velha: [j.fo.dps, j.fo.ehp], nova: [j.fn.dps, j.fn.ehp] } : { f: j.f, erro: true })).sort((a, b) => b.dif - a.dif);
  const R = (l) => l.map(Math.round).join("/");
  for (const x of r) console.log(x.erro ? x.f + " ERRO" : `${x.dif.toFixed(2)} ${x.f} ${x.de}>${x.para} falta ${x.falta} espirito ${x.esp} gravado ${R(x.gravado)} velha ${R(x.velha)} nova ${R(x.nova)}`);
  const b = r.filter((x) => !x.erro);
  console.log(`${r.length} medidas, ${r.length - b.length} com erro; a velha ainda ganha em ${b.filter((x) => x.dif > 0.02).length}, das quais ${b.filter((x) => x.dif > 0.02 && !x.falta && !(x.esp < 0)).length} dentro das regras`);
});
