// Calcula a melhor build de cada arma em cada ascensão e monta os guias.
// Uso: node otimizador/rodar-armas.js [--refazer] [--completar] [--antes=pasta] [--paralelo=14] [--so-endgame] [--sem-endgame] [--armas=bow,staff] [Ascensão ...]
//      node otimizador/rodar-armas.js --fechar --para=pasta    refaz só o fechamento das builds que já existem (atributos, efeitos, ficha e guia), sem buscar
//      árvore nova, e grava em outra pasta. Os resultados de origem não são tocados. Pode parar e continuar: o que já está na pasta não é refeito.
// Depois das armas, calcula o endgame de cada ascensão: a build mais forte entre todas as já calculadas, com itens de topo.
// A build que já existe sempre entra na disputa. --completar refaz só o que falta nela; --antes põe também as de outra pasta.
'use strict';
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const V = require('./validade.js');
const { ASCENSOES, ARMA_NOME, LUAJIT, POB, DIR, arquivo, argumentos, arquivoEndgame, argumentosEndgame } = require('./lista.js');
const args = process.argv.slice(2);
const completar = args.includes('--completar'), refazer = completar || args.includes('--refazer');
const pasta = (args.find(a => a.startsWith('--antes=')) || '').slice(8);
const paralelo = Number((args.find(a => a.startsWith('--paralelo=')) || '').split('=')[1]) || Math.max(1, Math.floor(os.cpus().length * 0.45));
const so = args.filter(a => !a.startsWith('--')), soEndgame = args.includes('--so-endgame');
const soArmas = (args.find(a => a.startsWith('--armas=')) || '').slice(8).split(',').filter(Boolean);
const desde = Number((args.find(a => a.startsWith('--desde=')) || '').slice(8)) || 0; // para retomar uma leva interrompida
fs.mkdirSync(DIR, { recursive: true });
const fechar = args.includes('--fechar'), para = path.resolve((args.find(a => a.startsWith('--para=')) || '').slice(7) || '.');
if (fechar && (!args.some(a => a.startsWith('--para=')) || para === path.resolve(DIR))) { console.error('--fechar precisa de --para=pasta, diferente da pasta de origem'); process.exit(1); }
const fila = [];
if (fechar) {
  fs.mkdirSync(para, { recursive: true });
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.json') && !f.includes('_endgame'))) {
    if (fs.existsSync(path.join(para, f))) continue;
    let r; try { r = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch { continue; }
    if (!r.vencedor || (so.length && !so.includes(r.ascensao)) || (soArmas.length && !soArmas.includes(r.vencedor.arma))) continue;
    fila.push([r.classe, r.ascensao, r.escolha.arma, r.escolha.gema]);
  }
} else for (const arma of Object.keys(ARMA_NOME)) for (const [c, a] of ASCENSOES) {
  if (a === 'Abyssal Lich' || (so.length && !so.includes(a)) || (soArmas.length && !soArmas.includes(arma))) continue;
  if (desde && fs.existsSync(arquivo(c, a, arma, '*')) && fs.statSync(arquivo(c, a, arma, '*')).mtimeMs > desde) continue; // já refeita nesta leva
  if (!soEndgame && (refazer || !fs.existsSync(arquivo(c, a, arma, '*')))) fila.push([c, a, arma]);
}
// --com-habilidades: também as buscas de uma habilidade escolhida que existem na pasta de --antes (ex.: espada de duas mãos com Eviscerate)
if (args.includes('--com-habilidades') && pasta) for (const f of fs.readdirSync(path.resolve(pasta)).filter(f => f.endsWith('.json') && !/_melhor|_endgame|manifesto/.test(f))) {
  let r; try { r = JSON.parse(fs.readFileSync(path.join(path.resolve(pasta), f), 'utf8')); } catch { continue; }
  if (r.escolha && r.escolha.gema !== '*' && (!so.length || so.includes(r.ascensao)) && !fs.existsSync(arquivo(r.classe, r.ascensao, r.escolha.arma, r.escolha.gema))) fila.push([r.classe, r.ascensao, r.escolha.arma, r.escolha.gema]);
}
console.log('combinações na fila:', fila.length, 'ao mesmo tempo:', paralelo);
let feitas = 0; const ruins = [], total = fila.length;
function rodar([c, a, arma, gema = '*']) {
  return new Promise(ok => {
    const t0 = Date.now(), origem = arquivo(c, a, arma, gema), saida = fechar ? path.join(para, path.basename(origem)) : origem, tmp = saida + '.tmp';
    const antes = fechar ? [origem] : [saida, pasta && path.join(path.resolve(pasta), path.basename(saida))].filter(f => f && fs.existsSync(f));
    const p = spawn(LUAJIT, argumentos(c, a, arma, gema, tmp, antes, fechar ? 'fechar' : completar), { cwd: POB, stdio: 'ignore' });
    try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* segue na prioridade normal */ }
    const limite = setTimeout(() => p.kill(), 120 * 60 * 1000);
    p.on('close', code => {
      clearTimeout(limite);
      const bom = code === 0 && fs.existsSync(tmp);
      if (bom) fs.renameSync(tmp, saida); else { fs.rmSync(tmp, { force: true }); ruins.push(`${c}/${a}/${arma}/${gema}`); }
      console.log(`${++feitas}/${total} ${c}/${a}/${arma}${gema === '*' ? '' : '/' + gema}: ${bom ? 'ok' : 'FALHOU ' + code} em ${Math.round((Date.now() - t0) / 1000)} s`); ok();
    });
  });
}
(async () => {
  const operarios = Array.from({ length: paralelo }, async () => { while (fila.length) await rodar(fila.shift()); });
  await Promise.all(operarios);
  if (fechar || args.includes('--sem-endgame')) { console.log(ruins.length ? `${ruins.length} FALHARAM: ${ruins.join(', ')}` : 'nenhuma falha'); process.exitCode = ruins.length ? 1 : 0; return; }
  // Endgame: todas as builds já calculadas de cada ascensão disputam com itens de topo (a árvore se redistribui com ouro).
  // Quem já tem resultado válido não é refeito, a não ser com --refazer.
  const { conferirEndgame } = require('./lista.js');
  const filaE = ASCENSOES.filter(([c, a]) => a !== 'Abyssal Lich' && (!so.length || so.includes(a)) && (refazer || !conferirEndgame(c, a).ok));
  // O lote inteiro sai em arquivos provisórios. Só no fim, com as entradas e o motor conferidos, ele entra no lugar com o manifesto (validade.js).
  // Cada arquivo de build é uma parte. Parte pronta fica em _partes com a marca do motor e da entrada: se o cálculo parar, ele continua de onde estava.
  const motor = V.motorAtual(), prontas = [], PARTES = path.join(DIR, '_partes'); fs.mkdirSync(PARTES, { recursive: true });
  const lerParte = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const lotes = [];
  for (const [c, a] of filaE) {
    const saida = arquivoEndgame(c, a), prefixo = path.basename(arquivo(c, a, 'x', '*')).replace(/x-_melhor\.json$/, '');
    // As de caminho longo têm um código no lugar do nome (lista.js): por isso as de cada arma entram pelo endereço, não pelo começo do nome.
    const res = [...new Set([...Object.keys(ARMA_NOME).map(w => arquivo(c, a, w, '*')).filter(f => fs.existsSync(f)), ...fs.readdirSync(DIR).filter(f => f.startsWith(prefixo) && f.endsWith('.json') && !f.includes('_endgame')).map(f => path.join(DIR, f))])];
    const entradas = Object.fromEntries(res.map(f => [path.basename(f), V.resumoArq(f)])), faltam = Object.keys(ARMA_NOME).map(w => arquivo(c, a, w, '*')).filter(f => !res.includes(f));
    if (faltam.length) { ruins.push(`${c}/${a}/endgame (falta ${faltam.map(f => path.basename(f)).join(', ')})`); console.log(`endgame ${c}/${a}: não calculado, falta build por arma`); continue; }
    const partes = res.map(f => ({ de: f, arq: path.join(PARTES, V.nomeParte(motor, c, a, path.basename(f), entradas[path.basename(f)])) }));
    lotes.push({ classe: c, asc: a, saida, tmp: saida + '.lote', entradas, partes, abertas: 0, erros: [] });
  }
  const filaP = [];
  const pedir = (l, p) => { l.abertas++; filaP.push([l, p]); };
  // Fecha a ascensão quando a última parte termina. Se a melhor nota veio de uma parte que só tem as medidas, essa parte é refeita por inteiro.
  const fecharLote = l => {
    const lidas = l.partes.map(p => lerParte(p.arq));
    if (l.erros.length || lidas.includes(null)) { ruins.push(`${l.classe}/${l.asc}/endgame (${l.erros.join('; ') || 'parte ausente'})`); console.log(`endgame ${l.classe}/${l.asc}: FALHOU`); return; }
    const j = V.juntarPartes(lidas);
    if (j.falta !== undefined) return pedir(l, l.partes[j.falta]);
    const ruim = j.erro || V.defeito(j.eg);
    if (ruim) { ruins.push(`${l.classe}/${l.asc}/endgame (${ruim})`); console.log(`endgame ${l.classe}/${l.asc}: FALHOU ${ruim}`); return; }
    fs.writeFileSync(l.tmp, JSON.stringify(j.eg, null, 1)); prontas.push(l);
    console.log(`endgame ${l.classe}/${l.asc}: ok, ${j.eg.candidatas.length} candidatas, ${j.eg.vencedor.gema} ${j.eg.vencedor.arma}`);
  };
  for (const l of lotes) { for (const p of l.partes) if (!lerParte(p.arq)) pedir(l, p); }
  for (const l of lotes) { const j = V.juntarPartes(l.partes.map(p => lerParte(p.arq) || {})); if (j.falta !== undefined) pedir(l, l.partes[j.falta]); else if (!l.abertas) fecharLote(l); }
  let partesFeitas = 0;
  console.log('partes na fila:', filaP.length);
  const rodarP = ([l, p]) => new Promise(ok => {
    const t0 = Date.now(), tmp = p.arq + '.tmp', nome = path.basename(p.de);
    const x = spawn(LUAJIT, argumentosEndgame(l.classe, l.asc, tmp, [p.de]), { cwd: POB, stdio: 'ignore' });
    try { os.setPriority(x.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* segue na prioridade normal */ }
    const limite = setTimeout(() => x.kill(), 120 * 60 * 1000); // uma parte leva de 5 a 30 minutos
    x.on('close', code => {
      clearTimeout(limite);
      const bom = code === 0 && lerParte(tmp);
      if (bom) fs.renameSync(tmp, p.arq); else { fs.rmSync(tmp, { force: true }); l.erros.push(`${nome} saiu com ${code}`); }
      console.log(`parte ${++partesFeitas} ${l.classe}/${l.asc}/${nome}: ${bom ? 'ok' : 'FALHOU ' + code} em ${Math.round((Date.now() - t0) / 1000)} s, ${filaP.length} na fila`);
      if (!--l.abertas) fecharLote(l);
      ok();
    });
  });
  await new Promise(fim => { let ativas = 0; const mais = () => { while (ativas < paralelo && filaP.length) { ativas++; rodarP(filaP.shift()).then(() => { ativas--; mais(); }); } if (!ativas) fim(); }; mais(); });
  // Falha isolada não derruba as outras: a ascensão que falhou continua fechada, com o motivo, e as boas entram.
  if (prontas.length) try { V.promover(DIR, prontas, motor); console.log(prontas.length, 'ascensões no lugar, com manifesto'); } catch (e) { ruins.push('lote inteiro: ' + e.message); for (const i of prontas) fs.rmSync(i.tmp, { force: true }); }
  if (!process.env.PQP_ESCOLHAS) console.log(execFileSync(process.execPath, [path.join(__dirname, 'montar-guias.js')]).toString());
  console.log(ruins.length ? `${ruins.length} FALHARAM (ficou a build que já existia): ${ruins.join(', ')}` : 'nenhuma falha'); process.exitCode = ruins.length ? 1 : 0;
})();
