// Mede a mesma build com e sem cada defeito de item. Uso: node docs/evidencias-especialistas/impacto.js <pasta dos resultados originais>
// Linha da arma: monta uma copia temporaria do motor com a linha antiga ("increased Spell Damage"), mede e apaga a copia.
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const raiz = path.join(__dirname, '../..'), L = require(raiz + '/otimizador/lista.js'), D = path.resolve(process.argv[2]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pqp-impacto-')), antigo = 'grilo-impacto-tmp.lua', jobs = [];
let s = fs.readFileSync(raiz + '/pob/grilo-otimizar.lua', 'utf8');
for (const [a, b] of [['("%d%% more Spell Damage"):format(r(32 + 50 * f))', '("%d%% increased Spell Damage"):format(r(40 + 100 * f))'], ['("%d%% more Spell Damage"):format(r(20 + 28 * f))', '("%d%% increased Spell Damage"):format(r(30 + 70 * f))'],
  ['rawItem("Grilo Arma", base, DISPARO.reais(base, linhas, L))', 'rawItem("Grilo Arma", base, linhas)']]) { if (!s.includes(a)) throw new Error('o motor mudou: ' + a); s = s.replace(a, b); }
fs.writeFileSync(raiz + '/pob/' + antigo, s);
const poe = (nome, c, a, arq, lua, muda) => { const r = JSON.parse(fs.readFileSync(path.join(D, arq), 'utf8')); if (muda) muda(r.vencedor); const i = path.join(tmp, jobs.length + '.json'); fs.writeFileSync(i, JSON.stringify(r)); jobs.push({ nome, c, a, i, lua }); };
const GENESIS = /^(\+1 to Level of all Spell Skills|39% increased Spell Damage|29% increased Critical Spell Damage Bonus|12% increased Curse Magnitudes|20% increased Cast Speed|40% increased (Fire|Chaos|Cold|Lightning) Damage)$/;
const semGenesis = v => v.itensTopo.filter(x => /^Ring/.test(x.slot) && !x.unico).forEach(x => { x.raw = x.raw.split('\n').filter(l => !GENESIS.test(l)).join('\n'); });
for (const [c, a] of [['Duelist', 'Knight'], ['Witch', 'Infernalist'], ['Warrior', 'Titan']]) { const f = `${c}-${a}-_endgame.json`; poe(`${a} endgame, como estava`, c, a, f, 'grilo-otimizar.lua'); poe(`${a} endgame, anel sem as linhas impossiveis`, c, a, f, 'grilo-otimizar.lua', semGenesis); }
for (const [c, a, w] of [['Sorceress', 'Stormweaver', 'wand'], ['Witch', 'Infernalist', 'staff'], ['Duelist', 'Knight', 'wand']]) { const f = `${c}-${a}-${w}-_melhor.json`; poe(`${a} ${w}, linha antiga`, c, a, f, antigo); poe(`${a} ${w}, linha do jogo`, c, a, f, 'grilo-otimizar.lua'); }
Promise.all(jobs.map(j => new Promise(ok => { const p = spawn(L.LUAJIT, [j.lua, 'ficha', j.c, j.a, j.i, j.i + '.f'], { cwd: raiz + '/pob', stdio: 'ignore' }); p.on('close', () => { try { const f = JSON.parse(fs.readFileSync(j.i + '.f', 'utf8')); j.r = `dano ${Math.round(f.dps)}, defesa ${Math.round(f.ehp)}`; } catch { j.r = 'ERRO'; } ok(); }); })))
  .then(() => { for (const j of jobs) console.log(j.nome + ': ' + j.r); }).finally(() => { fs.rmSync(raiz + '/pob/' + antigo, { force: true }); fs.rmSync(tmp, { recursive: true, force: true }); });
