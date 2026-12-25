// Validade do Endgame: um resultado só aparece no app se foi calculado com o motor, o patch e as builds por arma que estão aqui agora.
// O manifesto (escolhas/_endgame-manifesto.json) é a última coisa gravada de um lote completo. Sem ele, ou se algo não bate, o Endgame daquela
// ascensão fica fechado, com o motivo. Datas não entram na conta: dois cálculos do mesmo dia eram indistinguíveis.
'use strict';
const fs = require('fs'), path = require('path'), { createHash } = require('crypto');
const RAIZ = path.join(__dirname, '..');
const FORMATO = 1, NOME = '_endgame-manifesto.json';
// As contas do endgame. Os outros módulos (mudar, planos, joias...) só rodam para personagem importado.
const REGRAS = ['grilo-otimizar.lua', 'grilo-ciclo.lua', 'grilo-ligar.lua', 'grilo-fontes.lua', 'grilo-afixos.lua', 'grilo-arvore.lua', 'grilo-partes.lua', 'grilo-unicos.lua'].map(f => 'pob/' + f)
  .concat('dados/etiquetas.json', 'dados/ligacoes.json', 'otimizador/etapaA.json');
const POB = ['pob/Modules', 'pob/Classes', 'pob/Data', 'pob/TreeData/1_0', 'pob/GameVersions.lua', 'pob/HeadlessWrapper.lua'];
// Quebra de linha não muda a conta, e o git troca LF por CRLF em alguns computadores.
const resumo = b => createHash('sha256').update(b.includes(13) ? Buffer.from(b.toString('latin1').replace(/\r\n/g, '\n'), 'latin1') : b).digest('hex').slice(0, 32);
const resumoArq = f => { try { return resumo(fs.readFileSync(f)); } catch { return null; } };
function lista(rel, raiz) {
  const p = path.join(raiz, rel); let st; try { st = fs.statSync(p); } catch { return []; }
  if (st.isFile()) return [rel];
  return fs.readdirSync(p).sort().flatMap(n => { const r = rel + '/' + n; return fs.statSync(path.join(raiz, r)).isDirectory() ? lista(r, raiz) : /\.(lua|json)$/.test(n) ? [r] : []; });
}
// A triagem conferida é a que o cálculo usa: com PQP_ESCOLHAS, ela fica ao lado da pasta (lista.js), e continua valendo quando vai para o lugar.
const TRIAGEM = 'otimizador/etapaA.json', real = (r, raiz) => r === TRIAGEM && raiz === RAIZ ? require('./lista.js').ETAPA_A : path.join(raiz, r);
const junto = (rels, raiz) => resumo(Buffer.from(rels.map(r => r + ' ' + resumoArq(real(r, raiz))).join('\n')));
const guardado = new Map();
// { regras, pob, patch } do que está instalado. Lê cerca de 60 MB: guarda por processo.
function motorAtual(raiz = RAIZ, novo = false) {
  if (!novo && guardado.has(raiz)) return guardado.get(raiz);
  let patch = 'desconhecido'; try { patch = (fs.readFileSync(path.join(raiz, 'dados/arvore.js'), 'utf8').slice(0, 2000).match(/"patch":"([^"]+)"/) || [])[1] || patch; } catch { /* fica desconhecido e não bate */ }
  const m = { regras: junto(REGRAS, raiz), pob: junto(POB.flatMap(r => lista(r, raiz)), raiz), patch }; guardado.set(raiz, m); return m;
}
const chave = (classe, asc) => classe + '|' + asc;
const lerManifesto = dir => { try { return JSON.parse(fs.readFileSync(path.join(dir, NOME), 'utf8')); } catch { return null; } };
// Uma saída do motor serve? Devolve o defeito, ou null.
function defeito(eg) {
  if (!eg || !eg.vencedor || !eg.vencedor.topo) return 'o arquivo não tem uma build pronta';
  const t = eg.vencedor.topo, f = eg.ficha;
  if (!(t.dps > 0) || !(t.ehp > 0)) return 'dano ou defesa sem número';
  if (!f || !f.req || !f.atr) return 'falta a ficha de atributos';
  if (['Str', 'Dex', 'Int'].some(k => Math.max(0, (f.req[k] || 0) - (f.atr[k] || 0)) > 0.01)) return 'a build pede mais atributo do que tem';
  if ((f.espiritoLivre || 0) < 0) return 'a build reserva mais Espírito do que tem';
  return null;
}
// Mudou uma regra da busca, mas o resultado antigo ainda vale? Só com declaração escrita (otimizador/compativel.json), que amarra o motor de antes ao de
// agora, e só para o resultado que passa, um a um, nas regras novas. Qualquer outra mudança no motor fecha tudo de novo. Quem não passa continua fechado.
function aproveita(e, a, eg, raiz, novas) {
  let l; try { l = JSON.parse(fs.readFileSync(path.join(raiz, 'otimizador/compativel.json'), 'utf8')).pares; } catch { return null; }
  const c = (l || []).find(x => x.de === e.motor.regras && x.para === a.regras); if (!c || !eg || !eg.vencedor) return null;
  const estranha = novas.find(([f, h]) => (c.entradas || {})[f] !== h); if (estranha) return { nao: 'uma build por arma foi recalculada depois: ' + estranha[0] };
  const O = require('./ordem.js'), v = eg.vencedor, asc = Array.isArray(v.ascensao) ? v.ascensao : [];
  if (!O.fimLegal(v)) return { nao: 'a árvore deste resultado tem um ponto trancado' };
  const ordem = O.religar(v.ordem || [], asc); if (!ordem) return { nao: 'a ordem de subida deste resultado não fecha com as regras de agora' };
  return { eg: { ...eg, vencedor: { ...v, ordem }, ordemAcertada: ordem !== v.ordem || undefined, aproveitado: c.nota + (novas.length ? ` ${novas.length === 1 ? 'Uma build por arma foi refeita' : novas.length + ' builds por arma foram refeitas'} depois e ainda não ${novas.length === 1 ? 'entrou' : 'entraram'} nesta disputa.` : '') } };
}
// Confere uma ascensão. { ok, motivo, eg }. m: { dir, saida, armas: arquivos esperados }
function conferir(m, classe, asc, raiz = RAIZ) {
  const nao = motivo => ({ ok: false, motivo, eg: null });
  const man = lerManifesto(m.dir);
  if (!man) return nao('o endgame ainda não foi calculado com esta versão');
  if (man.formato !== FORMATO || man.completo !== true || !man.ascensoes) return nao('o registro do cálculo está incompleto');
  const e = man.ascensoes[chave(classe, asc)]; if (!e) return nao('esta ascensão não está no lote calculado');
  const a = motorAtual(raiz);
  if (e.motor.patch !== a.patch) return nao(`calculado no patch ${e.motor.patch}, e os dados de agora são do ${a.patch}`);
  if (e.motor.pob !== a.pob) return nao('o motor de cálculo mudou depois deste resultado');
  const mudou = e.motor.regras !== a.regras, novas = []; // novas: builds por arma refeitas depois deste resultado
  for (const f of m.armas) if (!e.entradas[path.basename(f)]) return nao('faltou uma arma na conta: ' + path.basename(f));
  for (const [f, h] of Object.entries(e.entradas)) { const x = resumoArq(path.join(m.dir, f)); if (x !== h && x && mudou) novas.push([f, x]); else if (x !== h) return nao(x ? 'uma build por arma foi recalculada depois: ' + f : 'falta a build por arma ' + f); }
  let b; try { b = fs.readFileSync(m.saida); } catch { return nao('falta o arquivo do resultado'); }
  if (resumo(b) !== e.saida) return nao('o arquivo do resultado não é o do lote');
  let eg; try { eg = JSON.parse(b.toString('utf8')); } catch { return nao('o arquivo do resultado está corrompido'); }
  const d = defeito(eg); if (d) return nao(d);
  if (!mudou) return { ok: true, motivo: null, eg };
  const x = aproveita(e, a, eg, raiz, novas); if (!x) return nao('as regras de cálculo mudaram depois deste resultado');
  return x.nao ? nao(x.nao) : { ok: true, motivo: null, eg: x.eg };
}
// Põe um lote no lugar: primeiro os resultados, por último o manifesto. Se parar no meio, o manifesto velho não bate com os arquivos novos e eles ficam fechados.
// itens: [{ classe, asc, tmp, saida, entradas: { arquivo: resumo no começo do cálculo } }]; motor: o do começo do cálculo.
function promover(dir, itens, motor, raiz = RAIZ) {
  const agora = motorAtual(raiz, true);
  if (['regras', 'pob', 'patch'].some(k => agora[k] !== motor[k])) throw new Error('o motor mudou durante o cálculo: lote descartado');
  for (const i of itens) {
    let eg; try { eg = JSON.parse(fs.readFileSync(i.tmp, 'utf8')); } catch { throw new Error(`${i.classe}/${i.asc}: resultado ausente ou corrompido`); }
    const d = defeito(eg); if (d) throw new Error(`${i.classe}/${i.asc}: ${d}`);
    for (const [f, h] of Object.entries(i.entradas)) if (resumoArq(path.join(dir, f)) !== h) throw new Error(`${i.classe}/${i.asc}: ${f} mudou durante o cálculo`);
  }
  const velho = lerManifesto(dir), ascensoes = velho && velho.formato === FORMATO && velho.completo ? { ...velho.ascensoes } : {};
  for (const i of itens) { ascensoes[chave(i.classe, i.asc)] = { saida: resumoArq(i.tmp), entradas: i.entradas, motor }; fs.renameSync(i.tmp, i.saida); }
  const f = path.join(dir, NOME);
  fs.writeFileSync(f + '.tmp', JSON.stringify({ formato: FORMATO, completo: true, geradoEm: new Date().toISOString(), ascensoes }, null, 1)); fs.renameSync(f + '.tmp', f);
}
// O endgame de uma ascensão é medido em partes, uma por arquivo de build. Cada candidata é medida sozinha, então a melhor de todas é a melhor entre as partes.
// parte: a saída do motor { vencedor, candidatas, ... }, { erro } (nenhuma serviu) ou só as medidas { medidas: [...] } de um cálculo interrompido.
// Devolve { eg } pronto, { falta: i } quando a melhor nota está numa parte que só tem medidas (refazer essa parte por inteiro), ou { erro }.
const nomeParte = (m, classe, asc, arq, h) => resumo(Buffer.from([m.regras, m.pob, m.patch, classe, asc, arq, h].join('|'))).slice(0, 16) + '.json';
const chaveCandidata = f => [f.arma, f.gema, f.vida1 ? 1 : '', f.pacote || ''].join('|');
function juntarPartes(partes) {
  let melhor = -1, nota = -Infinity;
  partes.forEach((p, i) => { const n = p.medidas ? Math.max(-Infinity, ...p.medidas.map(f => f.nota)) : p.vencedor ? p.vencedor.topo.nota : -Infinity; if (n > nota) { nota = n; melhor = i; } });
  if (melhor < 0 || nota < -1e8) return { erro: 'nenhuma build com itens de topo' };
  if (partes[melhor].medidas) return { falta: melhor };
  const porChave = new Map();
  for (const f of partes.flatMap(p => p.medidas || p.candidatas || [])) { const k = chaveCandidata(f), x = porChave.get(k); if (!x || f.nota > x.nota) porChave.set(k, f); }
  return { eg: { ...partes[melhor], candidatas: [...porChave.values()].sort((x, y) => y.nota - x.nota) } };
}
module.exports = { nomeParte, chaveCandidata, juntarPartes, FORMATO, NOME, resumo, resumoArq, motorAtual, conferir, promover, defeito, lerManifesto, chave };
