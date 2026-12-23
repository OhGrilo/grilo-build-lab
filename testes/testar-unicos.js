// Únicos que mudam de um exemplar para outro: a versão escolhida e a busca do mercado têm de servir à build.
// Roda o Path of Building (cerca de 10 segundos). Uso: node testes/testar-unicos.js
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const L = require('../otimizador/lista.js');
let ok = 0, falhas = 0;
const confere = (c, t) => { if (c) ok++; else { falhas++; console.log('FALHOU:', t); } };
const casos = [['Duelist', 'Master at Arms', 'sword2', /Armour|Evasion/], ['Witch', 'Lich', 'staff', /Energy Shield/]];
const vistos = {};
for (const [c, a, arma, defesa] of casos) {
  const rel = `../otimizador/tu-${arma}.json`, sai = path.join(L.POB, rel);
  const r = spawnSync(L.LUAJIT, ['grilo-otimizar.lua', 'versoes', c, a, path.relative(L.POB, L.arquivo(c, a, arma, '*')), rel], { cwd: L.POB, stdio: 'ignore', windowsHide: true, timeout: 120e3 });
  if (r.status !== 0 || !fs.existsSync(sai)) { confere(false, `${a}: o cálculo não terminou`); continue; }
  const t = JSON.parse(fs.readFileSync(sai, 'utf8')); fs.rmSync(sai);
  const de = n => t.find(x => x.nome === n), lista = v => Array.isArray(v) ? v : [];
  for (const x of t) {
    confere(x.versao >= x.padrao - 1e-6, `${a} ${x.nome}: a versão escolhida é pior que a padrão`);
    confere(x.pontas >= x.versao - 1e-6, `${a} ${x.nome}: os valores escolhidos pioram`);
    confere(!lista(x.linhas).some(l => /\(Pre /.test(l)), `${a} ${x.nome}: versão antiga do jogo`);
    for (const b of lista(x.busca)) confere(b.id === undefined || /^explicit\.stat_\d+(\|\d+)?$/.test(b.id), `${a} ${x.nome}: código estranho ${b.id}`);
  }
  confere(lista(de('Mageblood').busca).filter(b => b.versao && b.id).reduce((s, b) => s + b.vezes, 0) === 4, `${a}: a busca do Mageblood pede os 4 Legacy`);
  confere(lista(de('Morior Invictus').busca).filter(b => b.versao).length === 3, `${a}: a busca do Morior Invictus pede as 3 linhas`);
  confere(lista(de("Atziri's Splendour").busca).some(b => b.versao && defesa.test(b.linha)), `${a}: o Atziri's Splendour vem na defesa da build`);
  vistos[a] = JSON.stringify(lista(de('Mageblood').busca).map(b => b.id));
}
confere(new Set(Object.values(vistos)).size === casos.length, 'builds diferentes pedem versões diferentes do Mageblood');
console.log(`Únicos: ${ok} verificações passaram, ${falhas} falharam.`);
process.exit(falhas ? 1 : 0);
