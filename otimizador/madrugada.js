// Recálculo geral em etapas, com retomada: rode de novo o mesmo comando e ele continua de onde parou. Nada do app é tocado: tudo sai em otimizador/rec.
//   node otimizador/madrugada.js [--paralelo=22] [--ate=02:30]    (--ate: hora de parar de abrir buscas e passar para campanha e endgame)
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const D = __dirname, REC = path.join(D, 'rec'), NOVAS = path.join(D, 'novas'), CAMP = path.join(D, 'campanhas'), args = process.argv.slice(2);
const par = args.find(a => a.startsWith('--paralelo=')) || '--paralelo=22', ate = args.find(a => a.startsWith('--ate=')), log = t => { const l = new Date().toLocaleString('pt-BR') + ' ' + t; console.log(l); fs.appendFileSync(path.join(D, 'madrugada.log'), l + '\n'); };
if (!fs.existsSync(REC)) { fs.mkdirSync(REC); for (const f of fs.readdirSync(path.join(D, 'escolhas')).filter(f => f.endsWith('.json'))) fs.copyFileSync(path.join(D, 'escolhas', f), path.join(REC, f)); }
const env = { ...process.env, PQP_ESCOLHAS: REC };
const roda = (nome, a) => { log('começa: ' + nome); const t = Date.now(), r = spawnSync(process.execPath, a, { env, stdio: 'inherit' }); log(`acaba: ${nome}, ${Math.round((Date.now() - t) / 60000)} min, saída ${r.status}`); return r.status; };
const levar = de => { let n = 0; if (fs.existsSync(de)) for (const f of fs.readdirSync(de).filter(f => f.endsWith('.json'))) { fs.copyFileSync(path.join(de, f), path.join(REC, f)); n++; } log(`${n} resultados novos em ${path.basename(de)}`); };
const lista = path.join(D, 'recalcular-lista.js');
roda('buscas que descartaram a melhor', [lista, NOVAS, par]); roda('armas com regra especial', [lista, NOVAS, par, '--regras', ...(ate ? [ate] : [])]); levar(NOVAS);
roda('campanhas', [lista, CAMP, par, '--fases', '--todas']); levar(CAMP);
roda('endgame', [path.join(D, 'rodar-armas.js'), '--so-endgame', '--refazer', par]); log('fim');
