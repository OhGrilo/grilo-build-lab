// Confere os itens que o PQP inventa para comparar as builds e as peças de topo do endgame:
// 1. toda linha dos itens-modelo existe na tabela de atributos do jogo para aquela base e não passa do máximo do nível;
// 2. nenhum item-modelo tem mais prefixos ou sufixos do que um raro aceita;
// 3. nenhuma peça rara de topo usa atributo que a base não dá, nem passa do limite de afixos dela.
// Uso: node testes/testar-modelo.js [pasta das escolhas] [motor .lua]
const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process");
const L = require("../otimizador/lista.js");
const raiz = path.join(__dirname, "..");
const pasta = path.resolve(process.argv[2] || path.join(raiz, "otimizador/escolhas"));
const motor = process.argv[3] || "grilo-otimizar.lua";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pqp-modelo-"));
const falhas = [];
const roda = (args) => { try { execFileSync(L.LUAJIT, [motor, ...args], { cwd: path.join(raiz, "pob"), maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { console.log("o motor não rodou:", String(e.stdout || "").slice(-400), String(e.stderr || "").slice(-600)); process.exit(1); } };

const saida = path.join(dir, "modelo.json");
roda(["modelo", saida]);
const modelo = JSON.parse(fs.readFileSync(saida, "utf8"));
// A ordem de leitura do Lua muda a cada execução: duas rodadas têm de dar as mesmas peças.
const saida2 = path.join(dir, "modelo2.json");
roda(["modelo", saida2]);
const resumo = (l) => l.map((i) => i.nivel + i.onde + i.base + i.linhas.map((x) => x.linha).join()).sort().join("\n");
if (resumo(modelo) !== resumo(JSON.parse(fs.readFileSync(saida2, "utf8")))) falhas.push("as peças mudam de uma execução para outra");
if (modelo.length < 1000) falhas.push(`só ${modelo.length} itens-modelo conferidos`);
let linhas = 0;
const visto = new Set();
const falha = (t) => { if (!visto.has(t)) { visto.add(t); falhas.push(t); } };
for (const i of modelo) {
  for (const l of i.linhas) {
    linhas++;
    if (!l.existe) { falha(`${i.onde} nível ${i.nivel} (${i.base}): "${l.linha}" não existe nessa base`); continue; }
    if (l.valor.some((v, k) => v > l.maximo[k])) falha(`${i.onde} nível ${i.nivel} (${i.base}): "${l.linha}" passa do máximo ${l.maximo.join("-")}`);
  }
  const n = i.conta;
  if (n.Prefix > i.limite.Prefix || n.Suffix > i.limite.Suffix || Object.keys(i.sobra || {}).length) falha(`${i.onde} nível ${i.nivel}: ${n.Prefix} prefixos e ${n.Suffix} sufixos não cabem num raro ${JSON.stringify(i.sobra)}`);
}
console.log(`itens-modelo: ${modelo.length} itens, ${linhas} linhas conferidas`);

// Base prêmio de evento, que não se compra nem se acha (prêmio de evento) não pode aparecer em guia nenhum.
const naoVende = new Set();
for (const f of fs.readdirSync(path.join(raiz, "pob/Data/Bases"))) for (const m of fs.readFileSync(path.join(raiz, "pob/Data/Bases", f), "utf8").matchAll(/name = "([^"]+)",([^]*?)\n\}/g)) if (/demigods = true/.test(m[2])) naoVende.add(m[1]);
for (const f of fs.readdirSync(pasta).filter((f) => f.endsWith(".json"))) { const t = fs.readFileSync(path.join(pasta, f), "utf8"); for (const n of naoVende) if (t.includes(`"${n}"`)) falha(`${f}: usa ${n}, prêmio de evento, que não se compra nem se acha`); }

const pecas = [];
for (const f of fs.readdirSync(pasta).filter((f) => f.endsWith("_endgame.json"))) {
  const r = JSON.parse(fs.readFileSync(path.join(pasta, f), "utf8"));
  for (const x of (r.vencedor && r.vencedor.itensTopo) || []) if (!x.unico) pecas.push({ de: f.replace("-_endgame.json", ""), slot: x.slot, base: x.base, linhas: x.linhas || [] });
}
if (pecas.length) {
  const ent = path.join(dir, "pecas.json"), sai = path.join(dir, "topo.json");
  fs.writeFileSync(ent, JSON.stringify(pecas));
  roda(["modelotopo", ent, sai]);
  for (const e of JSON.parse(fs.readFileSync(sai, "utf8"))) falha(e);
  console.log(`peças raras de topo: ${pecas.length} conferidas`);
}
fs.rmSync(dir, { recursive: true });
for (const f of falhas.slice(0, 40)) console.log("FALHA", f);
console.log(falhas.length ? `\n${falhas.length} falhas` : "\nItens-modelo e peças de topo: tudo existe no jogo.");
process.exit(falhas.length ? 1 : 0);
