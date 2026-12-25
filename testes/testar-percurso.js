// Com qual habilidade subir em cada fase da campanha: o percurso é escolhido inteiro. Usa notas medidas pelo Path of Building em três classes. (1 s)
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process'), L = require('../otimizador/lista.js');
const M = JSON.parse(fs.readFileSync(path.join(__dirname, 'ficha/fases-medidas.json'), 'utf8')), fonte = fs.readFileSync(path.join(L.POB, 'grilo-otimizar.lua'), 'utf8').replace(/\r/g, '');
let ok = 0, falhas = 0; const teste = (n, c, x) => { if (c) ok++; else { falhas++; console.log('FALHA', n, x === undefined ? '' : JSON.stringify(x)); } };
const ini = fonte.indexOf('DISPARO.TROCA_GEMA, DISPARO.TROCA_ARMA'), trecho = fonte.slice(ini, fonte.indexOf('\nend\n', ini) + 5); teste('a regra está no motor', ini > 0);
const lua = x => Array.isArray(x) ? '{' + x.map(lua).join(',') + '}' : x && typeof x === 'object' ? '{' + Object.entries(x).filter(([, v]) => v !== undefined).map(([k, v]) => `["${k}"]=${lua(v)}`).join(',') + '}' : JSON.stringify(x);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pqp-perc-'));
function percurso(fases, fim, k = 0) {
  const f = path.join(dir, 'p.lua'); fs.writeFileSync(f, `local DISPARO = {}\n${trecho}\nio.write(table.concat(DISPARO.percurso(${lua(fases)}, ${lua(fim)}, ${k}), ","))`);
  const r = spawnSync(L.LUAJIT, [f], { encoding: 'utf8', windowsHide: true }); if (r.status) throw new Error(r.stderr); return r.stdout.split(',').map((j, i) => fases[i][j - 1]);
}
try {
  for (const [nome, { fim, fases }] of Object.entries(M)) {
    const e = percurso(fases, fim), seq = e.map(x => x.gema), armas = [...e.map(x => x.arma), fim.arma]; console.log(' ', nome + ':', e.map(x => x.gema + ' ' + x.dps).join(' > '));
    teste(`${nome}: não volta a uma habilidade que já largou`, seq.every((g, i) => i === 0 || g === seq[i - 1] || !seq.slice(0, i).includes(g)), seq);
    teste(`${nome}: no máximo uma troca de tipo de arma`, armas.filter((a, i) => i && a !== armas[i - 1]).length <= 1, armas);
    teste(`${nome}: chega aos mapas já com a do fim`, seq[5] === fim.gema, seq);
  }
  const f = (gema, arma, nota, falta) => ({ gema, arma, nota, falta }), fim = { gema: 'F', arma: 'a' };
  teste('ganho claro vale a troca', percurso([[f('A', 'a', 8), f('B', 'a', 7)], [f('B', 'a', 11), f('A', 'a', 10)]], fim).map(x => x.gema).join('') === 'AB');
  teste('ganho pequeno não vale a troca', percurso([[f('A', 'a', 8), f('B', 'a', 7.5)], [f('B', 'a', 10.05), f('A', 'a', 10)]], fim).map(x => x.gema).join('') === 'AA');
  teste('com atributo faltando não é escolhida', percurso([[f('A', 'a', 12, { Str: 5 }), f('B', 'a', 7)]], fim)[0].gema === 'B');
  teste('se todas têm atributo faltando, ainda escolhe', percurso([[f('A', 'a', 12, { Str: 5 }), f('B', 'a', 7, { Str: 9 })]], fim)[0].gema === 'A');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(`percurso: ${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
