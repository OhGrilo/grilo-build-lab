// Confere o controle de validade do Endgame numa pasta de mentira. Uso: node testes/testar-validade.js
const fs = require('fs'), os = require('os'), path = require('path');
const V = require('../otimizador/validade.js');
let ok = 0, falhas = 0;
const teste = (n, c, x) => { if (c) ok++; else { falhas++; console.log('FALHOU:', n, x === undefined ? '' : x); } };
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'pqp-validade-')), p = f => path.join(T, f);
const grava = (f, x) => { fs.mkdirSync(path.dirname(p(f)), { recursive: true }); fs.writeFileSync(p(f), typeof x === 'string' ? x : JSON.stringify(x)); };
const DIR = p('otimizador/escolhas'), ARMAS = ['bow', 'spear'].map(w => path.join(DIR, `Witch-Lich-${w}-_melhor.json`)), SAIDA = path.join(DIR, 'Witch-Lich-_endgame.json'), TMP = SAIDA + '.tmp';
const m = { dir: DIR, saida: SAIDA, armas: ARMAS };
const EG = (o = {}) => ({ calculadoEm: '2026-12-23', vencedor: { topo: { dps: 100, ehp: 50, falta: 0 } }, ficha: { req: { Str: 10, Dex: 0, Int: 157 }, atr: { Str: 12, Dex: 30, Int: 157 }, espiritoLivre: 0 }, ...o });
function montar() { // uma instalação completa e um lote válido
  fs.rmSync(T, { recursive: true, force: true });
  grava('dados/arvore.js', 'window.ARVORE = {"patch":"1.0.0C"};'); grava('dados/etiquetas.json', {}); grava('dados/ligacoes.json', {}); grava('otimizador/etapaA.json', {});
  for (const f of ['otimizar', 'ciclo', 'ligar', 'partes', 'unicos']) grava(`pob/grilo-${f}.lua`, 'local PESO_EHP = 0.8\n-- ' + f + '\n');
  grava('pob/Modules/CalcPerform.lua', 'x = 1\n'); grava('pob/Data/Gems.lua', 'y = 1\n');
  for (const a of ARMAS) grava(path.relative(T, a), { calculadoEm: '2026-12-23', vencedor: { gema: 'Snipe', dps: 90 } });
}
const entradas = () => Object.fromEntries(ARMAS.map(a => [path.basename(a), V.resumoArq(a)]));
const lote = (eg = EG()) => { const motor = V.motorAtual(T, true), e = entradas(); fs.writeFileSync(TMP, typeof eg === 'string' ? eg : JSON.stringify(eg)); return () => V.promover(DIR, [{ classe: 'Witch', asc: 'Lich', tmp: TMP, saida: SAIDA, entradas: e }], motor, T); };
const ver = () => { V.motorAtual(T, true); return V.conferir(m, 'Witch', 'Lich', T); };
const lanca = f => { try { f(); return null; } catch (e) { return e.message; } };

montar(); teste('sem manifesto: fechado', !ver().ok);
montar(); grava('otimizador/escolhas/Witch-Lich-_endgame.json', EG()); teste('resultado solto, sem manifesto: fechado', !ver().ok, ver().motivo);
montar(); lote()(); { const r = ver(); teste('lote completo: aceito', r.ok && r.eg.vencedor.topo.dps === 100, r.motivo); }
const recusa = (nome, mexe, re) => { montar(); lote()(); mexe(); const r = ver(); teste(nome + ': recusado, com o motivo', !r.ok && r.eg === null && re.test(r.motivo), r.motivo); };
recusa('build por arma ausente', () => fs.rmSync(ARMAS[0]), /falta a build por arma/);
recusa('arma esperada fora do lote', () => { const f = path.join(DIR, V.NOME), x = V.lerManifesto(DIR); delete x.ascensoes['Witch|Lich'].entradas['Witch-Lich-bow-_melhor.json']; fs.writeFileSync(f, JSON.stringify(x)); }, /faltou uma arma/);
recusa('segunda rodada no mesmo dia', () => grava(path.relative(T, ARMAS[1]), { calculadoEm: '2026-12-23', vencedor: { gema: 'Snipe', dps: 91 } }), /recalculada depois/);
recusa('resultado corrompido', () => fs.writeFileSync(SAIDA, '{"vencedor":'), /não é o do lote/);
recusa('resultado trocado', () => fs.writeFileSync(SAIDA, JSON.stringify(EG({ calculadoEm: '2026-12-24' }))), /não é o do lote/);
recusa('resultado apagado', () => fs.rmSync(SAIDA), /falta o arquivo/);
recusa('patch novo', () => grava('dados/arvore.js', 'window.ARVORE = {"patch":"1.0.1"};'), /1\.0\.0C.*1\.0\.1/);
recusa('peso da nota mudou', () => grava('pob/grilo-otimizar.lua', 'local PESO_EHP = 0.9\n-- otimizar\n'), /regras de cálculo/);
recusa('Path of Building mudou', () => grava('pob/Modules/CalcPerform.lua', 'x = 2\n'), /motor de cálculo/);
recusa('dados do Path of Building mudaram', () => grava('pob/Data/Gems.lua', 'y = 2\n'), /motor de cálculo/);
recusa('manifesto cortado', () => fs.writeFileSync(path.join(DIR, V.NOME), '{"formato":1,'), /ainda não foi calculado/);
recusa('manifesto incompleto', () => { const x = V.lerManifesto(DIR); x.completo = false; fs.writeFileSync(path.join(DIR, V.NOME), JSON.stringify(x)); }, /incompleto/);
montar(); lote()(); { const r = V.conferir({ ...m, armas: ARMAS }, 'Witch', 'Infernalist', T); teste('ascensão fora do lote: recusada sozinha', !r.ok && ver().ok, r.motivo); }
montar(); lote()(); grava('pob/grilo-otimizar.lua', 'local PESO_EHP = 0.8\r\n-- otimizar\r\n'); teste('só a quebra de linha mudou: continua aceito', ver().ok, ver().motivo);
// lote interrompido: os arquivos novos já estão no lugar, o manifesto novo não
montar(); lote()(); fs.writeFileSync(SAIDA, JSON.stringify(EG({ vencedor: { topo: { dps: 200, ehp: 60 } } }))); teste('lote interrompido no meio: fechado', !ver().ok, ver().motivo);
// promoção
montar(); teste('não promove resultado corrompido', /corrompido/.test(lanca(lote('{"venc'))));
montar(); teste('não promove build com atributo faltando', /mais atributo/.test(lanca(lote(EG({ ficha: { req: { Int: 157 }, atr: { Int: 32 } } })))));
montar(); teste('zerar o resumo não esconde a falta', /mais atributo/.test(lanca(lote(EG({ vencedor: { faltaAtributos: 0, topo: { dps: 100, ehp: 50, falta: 0 } }, ficha: { req: { Int: 157 }, atr: { Int: 32 }, falta: { Int: 0 } } })))));
montar(); teste('não promove sem ficha', /falta a ficha/.test(lanca(lote(EG({ ficha: undefined })))));
montar(); { const f = lote(); grava('pob/Data/Gems.lua', 'y = 3\n'); teste('não promove se o motor mudou durante o cálculo', /motor mudou/.test(lanca(f))); teste('e o que existia não foi tocado', !fs.existsSync(SAIDA)); }
montar(); { const f = lote(); grava(path.relative(T, ARMAS[0]), { vencedor: { dps: 1 } }); teste('não promove se uma entrada mudou durante o cálculo', /mudou durante/.test(lanca(f))); }
montar(); lote()(); const antes = fs.readFileSync(SAIDA, 'utf8'); lanca(lote('{')); teste('lote ruim não estraga o anterior', fs.readFileSync(SAIDA, 'utf8') === antes && ver().ok, ver().motivo);
// motor mudou, mas há declaração escrita de que o resultado antigo vale: só passa o que confere, um a um
{ const novo = () => grava('pob/grilo-ciclo.lua', 'local PESO_EHP = 0.8\n-- mudou\n'), O = require('../otimizador/ordem.js'), [id, t] = [...O.TRAVAS].find(([, x]) => x.nos.length === 3);
  const par = (x = {}) => { const de = V.lerManifesto(DIR).ascensoes['Witch|Lich'].motor.regras; novo(); grava('otimizador/compativel.json', { pares: [{ de, para: V.motorAtual(T, true).regras, nota: 'antigo', ...x }] }); };
  const passo = (...c) => ({ alvo: c[c.length - 1], caminho: c }), eg = (principal, ordem) => EG({ vencedor: { topo: { dps: 100, ehp: 50 }, principal, ordem } });
  montar(); lote()(); par(); teste('par declarado: aberto, com o aviso', ver().ok && ver().eg.aproveitado === 'antigo', ver().motivo);
  montar(); lote()(); par({ para: 'outro' }); teste('par de outro motor: fechado', !ver().ok);
  montar(); lote()(); par(); grava('pob/grilo-ligar.lua', '-- mudou de novo\n'); teste('mudou outra vez: fechado de novo', !ver().ok);
  montar(); lote(eg([id, ...t.nos.slice(1)], []))(); par(); teste('árvore com ponto trancado: fechado', !ver().ok && /trancado/.test(ver().motivo), ver().motivo);
  montar(); lote(eg([id, ...t.nos], [passo(t.nos[0]), passo(id), passo(t.nos[1]), passo(t.nos[2])]))(); par(); { const r = ver(), o = r.ok && r.eg.vencedor.ordem.map(p => p.alvo); teste('ordem errada: mostra a acertada, com os mesmos pontos', o && o[3] === id && o.length === 4 && r.eg.ordemAcertada, r.motivo || o); }
  montar(); lote(eg([id, ...t.nos], [passo(t.nos[0]), passo(id)]))(); par(); teste('ordem sem conserto: fechado', !ver().ok, ver().motivo);
  montar(); lote()(); par(); grava(path.relative(T, ARMAS[1]), { vencedor: { gema: 'Snipe', dps: 91 } }); teste('arma refeita que a declaração não conhece: fechado', !ver().ok && /recalculada depois/.test(ver().motivo));
  montar(); lote()(); par(); grava(path.relative(T, ARMAS[1]), { vencedor: { gema: 'Snipe', dps: 91 } }); { const f = p('otimizador/compativel.json'), c = JSON.parse(fs.readFileSync(f)); c.pares[0].entradas = { [path.basename(ARMAS[1])]: V.resumoArq(ARMAS[1]) }; fs.writeFileSync(f, JSON.stringify(c)); teste('arma refeita e declarada: aberto e avisado', ver().ok && /refeita/.test(ver().eg.aproveitado), ver().motivo); } }
// cálculo em partes: a melhor de todas é a melhor entre as partes, e um registro sozinho nunca vira resultado
{ const cd = (gema, nota, x = {}) => ({ gema, arma: 'bow', nota, dps: nota, ehp: 1, ...x }), parte = (...l) => ({ vencedor: { gema: l[0].gema, arma: 'bow', topo: { nota: l[0].nota } }, ficha: { de: l[0].gema }, candidatas: l });
  const j = V.juntarPartes([parte(cd('A', 20), cd('B', 19)), { erro: 'nenhuma' }, parte(cd('C', 22)), { medidas: [cd('D', 21)] }]);
  teste('partes: vence a melhor nota, com a ficha dela', j.eg && j.eg.vencedor.gema === 'C' && j.eg.ficha.de === 'C');
  teste('partes: a lista junta todas em ordem', j.eg && j.eg.candidatas.map(f => f.gema).join('') === 'CDAB');
  teste('partes: a melhor só no registro tem de ser medida de novo', V.juntarPartes([parte(cd('A', 20)), { medidas: [cd('D', 23)] }]).falta === 1);
  teste('partes: repetida fica uma vez, com vida 1 à parte', V.juntarPartes([parte(cd('A', 20)), parte(cd('A', 18), cd('A', 17, { vida1: true }))]).eg.candidatas.length === 2);
  teste('partes: nenhuma serviu', !!V.juntarPartes([{ erro: 'nenhuma' }]).erro);
  const m0 = { regras: 'a', pob: 'b', patch: 'c' }, n = V.nomeParte(m0, 'Witch', 'Lich', 'x.json', 'h');
  teste('partes: motor ou entrada diferente não reaproveita', n !== V.nomeParte({ ...m0, regras: 'z' }, 'Witch', 'Lich', 'x.json', 'h') && n !== V.nomeParte(m0, 'Witch', 'Lich', 'x.json', 'h2')); }
fs.rmSync(T, { recursive: true, force: true });
console.log(`validade: ${ok} ok, ${falhas} falhas`); process.exitCode = falhas ? 1 : 0;
