// Refaz só o que precisa, numa pasta à parte: nada do que está publicado muda. Pode parar e continuar; o que já está na pasta é pulado.
//   node otimizador/recalcular-lista.js <pasta> [--paralelo=12] [--regras] [--fases [--todas]] [--so=Titan] [--memoria=2] [--listar]
// sem opção: as buscas que descartaram uma build mais forte. --regras: as outras armas com regra que muda o equipamento, só o que falta nelas.
// --fases: a campanha das builds dos guias, com o percurso escolhido pelo motor. --fases --todas: a de toda busca que ainda não tem esse percurso.
// --memoria: gigabytes livres que não podem ser usados. Sem essa folga, a próxima conta espera. --ate=02:15: depois dessa hora não começa outra.
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process'), L = require('./lista.js');
const args = process.argv.slice(2), pasta = args.find(a => !a.startsWith('--')), n = +((args.find(a => a.startsWith('--paralelo=')) || '=1').split('=')[1]), soLista = args.includes('--listar'), fases = args.includes('--fases'), regras = args.includes('--regras'), todas = args.includes('--todas'), folga = +((args.find(a => a.startsWith('--memoria=')) || '=2').split('=')[1]) * 2 ** 30;
if (!pasta || !(n >= 1)) { console.log('use: node otimizador/recalcular-lista.js <pasta> [--paralelo=12] [--fases] [--listar]'); process.exit(1); }
const nome = f => { const [c, a, w] = f.replace('-_melhor.json', '').split('-'); return { f, c, a, w }; }, todos = fs.readdirSync(L.DIR).filter(f => f.endsWith('-_melhor.json')).map(nome);
const ler = f => JSON.parse(fs.readFileSync(f, 'utf8'));
let lista;
const comRegra = x => ['sword2', 'mace2', 'bow', 'talisman', 'quarterstaff'].includes(x.w) || (x.a === 'DiscipleofVarashta' && x.w === 'staff');
if (fases && todas) lista = todos.map(x => ({ ...x, j: ler(path.join(L.DIR, x.f)) })).filter(x => x.j.vencedor && !(x.j.fases || []).some(f => f.por)).map(({ j, ...x }) => ({ ...x, asc: j.ascensao }));
else if (fases) {
  const w = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../guias/gerados.js'), 'utf8'))(w);
  lista = w.GUIAS.map(g => { const c = todos.filter(x => x.a === L.ascCalculo(g.ascensao).replace(/[^A-Za-z]/g, '')).map(x => ({ ...x, j: ler(path.join(L.DIR, x.f)) })).filter(x => x.j.vencedor && x.j.vencedor.gema === g.gema).sort((p, q) => L.comNota(q.j.vencedor) - L.comNota(p.j.vencedor))[0]; return c ? { f: c.f, c: c.c, a: c.a, w: c.w, asc: c.j.ascensao } : { falta: g.ascensao }; });
} else {
  const doc = fs.readFileSync(path.join(__dirname, '../docs/evidencias-mercado/buscas-com-build-descartada.md'), 'utf8').split('## Três')[0];
  const nomes = [...doc.matchAll(/^\| ([A-Za-z]+(?:sword2|sword1d|sword1|mace2)) \|/gm)].map(m => m[1]);
  lista = nomes.map(k => { const x = todos.find(t => t.a + t.w === k); return x ? { ...x, asc: ler(path.join(L.DIR, x.f)).ascensao } : { falta: k }; });
  if (regras) lista = todos.filter(x => comRegra(x) && !lista.some(y => y.f === x.f)).map(x => ({ ...x, asc: ler(path.join(L.DIR, x.f)).ascensao })).sort((p, q) => /sword2|mace2/.test(q.w) - /sword2|mace2/.test(p.w)); // Giant's Blood primeiro: foi onde o motor antigo mais perdia
}
const sem = lista.filter(x => x.falta), so = (args.find(a => a.startsWith('--so=')) || '').slice(5); lista = lista.filter((x, i) => !x.falta && lista.findIndex(y => y.f === x.f) === i && (!so || x.f.includes(so))); const sai = x => path.join(path.resolve(pasta), x.f), fila = lista.filter(x => !fs.existsSync(sai(x)));
console.log(`${lista.length} ${fases ? 'campanhas' : 'buscas'}, ${fila.length} por fazer, ${n} por vez.${sem.length ? ' Sem arquivo: ' + sem.map(x => x.falta).join(', ') : ''}`);
if (soLista) { for (const x of lista) console.log(' ', x.f); process.exit(sem.length ? 1 : 0); }
fs.mkdirSync(pasta, { recursive: true }); let erros = 0, vivas = 0;
const uma = x => new Promise(pronto => {
  const tmp = sai(x) + '.fazendo', t0 = Date.now(), base = path.join(L.DIR, x.f);
  const a = fases ? ['grilo-otimizar.lua', 'fases', x.c, x.asc, base, tmp, L.ETAPA_A] : L.argumentos(x.c, x.asc, x.w, '*', tmp, [base], regras);
  const p = spawn(L.LUAJIT, a, { cwd: L.POB, stdio: 'ignore', windowsHide: true }); try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
  p.on('close', cod => {
    let ok = false; try { const j = ler(tmp); if (!cod && !j.erro) { fs.writeFileSync(sai(x), JSON.stringify(fases ? { ...ler(base), fases: j.fases } : j)); ok = true; } } catch {}
    if (ok) fs.rmSync(tmp, { force: true }); else erros++;
    console.log(`${ok ? 'pronta' : 'FALHOU'} ${x.f} ${Math.round((Date.now() - t0) / 60000)} min`); pronto();
  });
});
const ate = (args.find(a => a.startsWith('--ate=')) || '').slice(6), limite = ate ? (() => { const d = new Date(), [h, m] = ate.split(':').map(Number); d.setHours(h, m, 0, 0); if (d < Date.now() - 6 * 36e5) d.setDate(d.getDate() + 1); return +d; })() : Infinity, passou = () => Date.now() > limite;
(async () => { await Promise.all(Array.from({ length: n }, async () => { while (fila.length && !passou()) { while (vivas && os.freemem() < folga + 0.6 * 2 ** 30) await new Promise(k => setTimeout(k, 15000)); const x = fila.shift(); if (!x) break; vivas++; await uma(x); vivas--; } })); console.log(fila.length ? fila.length + ' ficaram para depois' : 'fim da lista', erros ? erros + ' falharam' : 'nenhuma falha'); process.exit(erros ? 1 : 0); })();
