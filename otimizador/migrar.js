// Calcula o caminho da build da campanha até a do endgame, só onde elas são diferentes. Não refaz nenhuma busca: usa os dois resultados que já existem.
// Uso: node otimizador/migrar.js [--paralelo=3] [Ascensão ...]   Grava otimizador/migracao/<Classe>-<Ascensão>.json
'use strict';
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), V = require('./validade.js'), L = require('./lista.js');
const PASTA = path.join(__dirname, 'migracao'), nome = (c, a) => path.basename(L.arquivoEndgame(c, a)).replace('-_endgame.json', '.json');
const ler = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const igual = (a, b) => a.arma === b.arma && a.gema === b.gema && !!a.vida1 === !!b.vida1 && (a.pacote || '') === (b.pacote || '');
// A build que o guia mostra: a de maior nota entre as armas.
function campanha(c, a) { return Object.keys(L.ARMA_NOME).map(w => ({ f: L.arquivo(c, a, w, '*'), r: ler(L.arquivo(c, a, w, '*')) })).filter(x => x.r && x.r.vencedor).sort((x, y) => L.comNota(y.r.vencedor) - L.comNota(x.r.vencedor))[0]; }
// O caminho calculado serve para os dois resultados de hoje? Se um deles mudou, não mostra.
function lerMigracao(c, a) { const m = ler(path.join(PASTA, nome(c, a))), g = campanha(c, a); return m && g && m.entradas && m.entradas.campanha === V.resumoArq(g.f) && m.entradas.endgame === V.resumoArq(L.arquivoEndgame(c, a)) ? m : null; }
module.exports = { campanha, igual, lerMigracao, PASTA };
if (require.main === module) (async () => {
  const args = process.argv.slice(2), so = args.filter(x => !x.startsWith('--')), n = Number((args.find(x => x.startsWith('--paralelo=')) || '').slice(11)) || 3; fs.mkdirSync(PASTA, { recursive: true });
  const fila = L.ASCENSOES.filter(([c, a]) => a !== 'Abyssal Lich' && (!so.length || so.includes(a))), t0 = Date.now(); let ruim = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (fila.length) {
    const [c, a] = fila.shift(), g = campanha(c, a), e = L.conferirEndgame(c, a).eg; if (!g || !e || igual(g.r.vencedor, e.vencedor)) { console.log(a, g && e ? 'a mesma build' : 'sem resultado'); continue; }
    const saida = path.join(PASTA, nome(c, a)), eg = saida + '.eg', tmp = saida + '.tmp'; fs.writeFileSync(eg, JSON.stringify(e)); // com a ordem de subida já acertada
    let erro = ''; const cod = await new Promise(ok => { const p = spawn(L.LUAJIT, ['grilo-otimizar.lua', 'migrar', c, L.ascCalculo(a), g.f, eg, tmp], { cwd: L.POB, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] }); p.stderr.on('data', d => { erro += d; }); p.on('close', ok); p.on('error', () => ok(1)); });
    fs.rmSync(eg, { force: true }); const r = ler(tmp); fs.rmSync(tmp, { force: true });
    if (cod || !r) { ruim++; console.log(a, 'FALHOU', erro.slice(-400)); continue; }
    fs.writeFileSync(saida, JSON.stringify({ ...r, entradas: { campanha: V.resumoArq(g.f), endgame: V.resumoArq(L.arquivoEndgame(c, a)) }, calculadoEm: new Date().toISOString().slice(0, 10) }, null, 1) + '\n');
    console.log(a, r.fecha ? 'fecha' : 'NÃO fecha: ' + r.pendente.join(' / '), '| troca depois da compra', r.trocarDepois, '| farm', Math.round(r.farm.dps), Math.round(r.farm.ehp), '| nova', Math.round(r.nova.dps), Math.round(r.nova.ehp), '| no fim da troca', Math.round(r.depoisDaTroca.dps), Math.round(r.depoisDaTroca.ehp), '| pontos', JSON.stringify({ ...r.arvore, tirar: undefined, pegar: undefined }), Math.round((Date.now() - t0) / 1000) + 's');
  } }));
  process.exitCode = ruim ? 1 : 0;
})();
