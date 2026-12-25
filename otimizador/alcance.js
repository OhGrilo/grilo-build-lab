// Mede, na build de cada guia, as joias que pegam pontos longe da árvore (pob/grilo-alcance.lua). Um cálculo por vez, prioridade baixa, ~10 s cada.
// Uso: node otimizador/alcance.js [Ascensão ...]   Grava otimizador/alcance/<Classe>-<Ascensão>.json
'use strict';
const { spawnSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), V = require('./validade.js'), L = require('./lista.js'), { campanha } = require('./migrar.js');
const PASTA = path.join(__dirname, 'alcance'), arq = (c, a) => path.join(PASTA, path.basename(L.arquivoEndgame(c, a)).replace('-_endgame.json', '.json')), ler = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
// Só vale para a build de hoje: se ela mudou, não mostra.
function lerAlcance(c, a) { const r = ler(arq(c, a)), g = campanha(c, a); return r && g && r.entrada === V.resumoArq(g.f) ? r : null; }
module.exports = { lerAlcance };
if (require.main === module) {
  fs.mkdirSync(PASTA, { recursive: true }); os.setPriority(0, os.constants.priority.PRIORITY_LOW); const so = process.argv.slice(2); let ruim = 0; // os filhos herdam a prioridade
  for (const [c, a] of L.ASCENSOES) { if (a === 'Abyssal Lich' || (so.length && !so.includes(a)) || lerAlcance(c, a)) continue;
    const g = campanha(c, a), tmp = arq(c, a) + '.tmp', t0 = Date.now(), p = spawnSync(L.LUAJIT, ['grilo-otimizar.lua', 'alcance', c, L.ascCalculo(a), g.f, tmp], { cwd: L.POB, stdio: 'ignore', windowsHide: true, timeout: 300000 }), r = ler(tmp); fs.rmSync(tmp, { force: true });
    if (p.status || !r) { ruim++; console.log(a, 'FALHOU', p.status); continue; }
    const l = Array.isArray(r.joias) ? r.joias : []; fs.writeFileSync(arq(c, a), JSON.stringify({ ...r, joias: l, entrada: V.resumoArq(g.f), gema: g.r.vencedor.gema, arma: g.r.vencedor.arma }, null, 1) + '\n');
    console.log(`${a}: ${r.testadas} testes, ${l.length} compensam${l[0] ? `, melhor ${l[0].nome} (${l[0].versao}) dano ${l[0].dano}% defesa ${l[0].defesa}%` : ''}, ${Math.round((Date.now() - t0) / 1000)} s`); }
  process.exitCode = ruim ? 1 : 0;
}
