// O efeito no chefe (armadura quebrada, congelado, cego...) só pode ser creditado a quem o cria, nunca a quem o gasta ou espera por ele.
// Uso: node testes/testar-fontes.js [pasta de resultados]
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const raiz = path.join(__dirname, '..'), dir = path.resolve(process.argv[2] || process.env.PQP_ESCOLHAS || path.join(raiz, 'otimizador/escolhas'));
let ok = 0, ruim = 0; const teste = (n, c, x) => { if (c) ok++; else { ruim++; if (ruim <= 30) console.log('FALHOU:', n, x || ''); } };
// [efeito, habilidade, cria?] lido à mão no texto do jogo
const CASOS = [['quebra', 'Scavenged Plating', 0], ['quebra', 'Ravenous Swarm', 1], ['quebra', 'Smash to Smithereens', 1], ['quebra', 'Beetle Swarm', 1],
  ['congela', 'Snipe', 0], ['congela', 'Glacial Cascade', 0], ['congela', 'Combat Frenzy', 0], ['congela', 'Siphon Elements', 0], ['congela', 'Escape Shot', 1], ['congela', 'Freezing Trap', 1], ['congela', 'Wave of Frost', 1],
  ['eletrocuta', 'Voltaic Mark', 0], ['eletrocuta', 'Electrocuting Arrow', 1], ['eletrocuta', 'Moment of Vulnerability', 0], ['cega', 'Into The Shadows', 0], ['cega', 'Flash Grenade', 1], ['cega', 'Shroud', 1],
  ['atordoado', 'Vaulting Impact', 0], ['atordoado', 'Wind Blast', 1], ['prende', 'Combat Frenzy', 0], ['prende', 'Bone Cage', 1], ['prende', 'Eternal Screams', 0], ['maim', 'Rapid Assault', 1], ['wither', 'Wither', 1], ['hinder', 'Herald of Plague', 1]];
const PAD = { quebra: ['Breaks? Armour', '[Bb]reaking .-[Aa]rmour'], congela: ['Freez'], eletrocuta: ['Electrocut'], cega: ['[Bb]lind'], atordoado: ['Daz'], prende: ['%f[%a]Pin'], maim: ['Maim'], wither: ['Wither'], hinder: ['Hinder'] };
const ligar = fs.readFileSync(path.join(raiz, 'pob/grilo-ligar.lua'), 'utf8');
for (const [k, ps] of Object.entries(PAD)) for (const p of ps) teste('padrão igual ao do otimizador', ligar.includes(`"${p}"`), k + ' ' + p);
teste('o otimizador usa a regra', ligar.includes('grilo-fontes.lua') && !/not e\.corpo and acha\(o\.desc/.test(ligar));
const pecas = JSON.parse(fs.readFileSync(path.join(raiz, 'dados/etiquetas.json'), 'utf8')).pecas.filter(p => p.tipo === 'gema');
const texto = n => (pecas.find(p => p.nome === n) || { linhas: [{}] }).linhas[0].texto;
const lua = s => '"' + String(s).replace(/[\\"]/g, '\\$&').replace(/\r?\n/g, '\\n') + '"';
for (const [, n] of CASOS) teste('texto no catálogo', texto(n), n);
const exe = [process.env.LUAJIT, path.join(raiz, 'runtime/luajit/luajit.exe'), path.join(process.env.LOCALAPPDATA || '', 'Programs/LuaJIT/bin/luajit.exe')].find(e => e && fs.existsSync(e));
if (!exe) teste('LuaJIT encontrado', false);
else {
  const prog = 'local f = assert(loadfile("grilo-fontes.lua"))()\n' + CASOS.map(([e, n]) => `print(f(${lua(texto(n))}, {${PAD[e].map(lua)}}) and 1 or 0)`).join('\n');
  const r = execFileSync(exe, ['-'], { cwd: path.join(raiz, 'pob'), input: prog, encoding: 'utf8' }).trim().split(/\s+/);
  CASOS.forEach(([e, n, c], i) => teste('cria o efeito?', +r[i] === c, `${n} ${e}: esperado ${c}, veio ${r[i]}`));
}
// O que os dados do Path of Building proíbem a cada habilidade ou suporte (só se nenhuma parte dela puder)
const PROIBE = { congela: ['never_freeze', 'never_freeze_or_chill', 'active_skill_never_freeze_shock_ignite', 'cannot_inflict_elemental_ailments'], frio: ['never_chill', 'never_freeze_or_chill', 'cannot_inflict_elemental_ailments'], choque: ['never_shock', 'active_skill_never_freeze_shock_ignite', 'cannot_inflict_elemental_ailments'], queima: ['never_ignite', 'active_skill_never_freeze_shock_ignite', 'cannot_inflict_elemental_ailments'] };
const naoPode = new Set();
for (const f of fs.readdirSync(path.join(raiz, 'pob/Data/Skills'))) for (const m of fs.readFileSync(path.join(raiz, 'pob/Data/Skills', f), 'utf8').split('\nskills["').slice(1)) {
  const nome = (m.match(/\n\tname = "([^"]+)"/) || [])[1], partes = m.split('statDescriptionScope').slice(1); if (!nome || !partes.length) continue;
  for (const [e, ks] of Object.entries(PROIBE)) if (partes.every(x => ks.some(k => x.includes(`"${k}"`)))) naoPode.add(e + '|' + nome);
}
for (const x of ['congela|Glacial Cascade', 'congela|Snipe', 'congela|Elemental Focus', 'frio|Elemental Focus', 'choque|Elemental Focus']) teste('proibição lida dos dados', naoPode.has(x), x);
teste('Glacial Cascade ainda deixa lento', !naoPode.has('frio|Glacial Cascade'));
const falsas = new Set(CASOS.filter(c => !c[2]).map(c => c[0] + '|' + c[1])); let n = 0;
for (const f of fs.readdirSync(dir).filter(f => /\.json$/.test(f) && !/manifesto|\.lote/.test(f))) {
  const v = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).vencedor; if (!v) continue; n++;
  const pecasV = [v.gema, ...(v.suportes || []).map(x => x.nome || x)];
  for (const e of (v.ligacoes && v.ligacoes.estados) || []) for (const c of e.cria || []) if (c.tipo === 'habilidade' && c.nome === v.gema) { const p = pecasV.find(x => naoPode.has(e.id + '|' + x)); teste('efeito que a própria build proíbe', !p, `${f} ${e.id} ${v.gema}, por causa de ${p}`); }
  for (const e of (v.ligacoes && v.ligacoes.estados) || []) for (const c of e.cria || []) teste('efeito creditado a quem não cria', !(c.tipo === 'habilidade' && falsas.has(e.id + '|' + c.nome)), `${f} ${e.id} ${c.nome}`);
}
console.log(`fontes: ${n} builds, ${ok} ok, ${ruim} falhas`); process.exit(ruim ? 1 : 0);
