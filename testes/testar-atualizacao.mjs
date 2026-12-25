// O botão de atualizar: troca só o que mudou, confere cada arquivo, protege os dados da pessoa e volta atrás se algo falhar. Uso: node testes/testar-atualizacao.mjs
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { rename } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { atualizar, caminhoServe, lerManifesto } from '../scripts/atualizar-app.mjs';
let ok = 0, falhas = 0; const conferir = (n, c) => { if (c) ok++; else { falhas++; console.log('FALHA', n); } };
const raiz = mkdtempSync(join(tmpdir(), 'pqp-at-')), sha = t => createHash('sha256').update(t).digest('hex');
const velho = { 'app/a.js': 'a1', 'dados/b.js': 'b1', 'otimizador/pers/eu.json': 'meu' }, novo = { 'app/a.js': 'a2', 'dados/b.js': 'b1', 'dados/novo ç.js': 'n' };
const voltar = () => { for (const [p, t] of Object.entries(velho)) { mkdirSync(join(raiz, p, '..'), { recursive: true }); writeFileSync(join(raiz, p), t); } rmSync(join(raiz, 'dados/novo ç.js'), { force: true }); };
const ler = p => readFileSync(join(raiz, p), 'utf8'), man = { versao: '9.9.9', arquivos: Object.fromEntries(Object.entries(novo).map(([p, t]) => [p, [sha(t), t.length]])) };
let pedidos = []; const buscar = troca => async u => { pedidos.push(u); if (u === 'M') return new Response(JSON.stringify(man)); const p = decodeURIComponent(u.slice(2)); return p in novo ? new Response(troca && p === troca ? 'x' : novo[p]) : new Response('', { status: 404 }); };
try {
  voltar(); const m = await lerManifesto('M', '9.9.9', raiz, buscar()); pedidos = [];
  const r = await atualizar({ manifesto: m, base: 'B/', raiz, buscar: buscar() });
  conferir('troca o que mudou', r.trocados === 2 && ler('app/a.js') === 'a2' && ler('dados/novo ç.js') === 'n');
  conferir('não baixa o que está igual', pedidos.length === 2 && !pedidos.some(u => u.includes('b.js')));
  conferir('dados da pessoa intactos', ler('otimizador/pers/eu.json') === 'meu'); conferir('guarda a versão anterior', ler('_anterior/app/a.js') === 'a1'); conferir('limpa a pasta de trabalho', !existsSync(join(raiz, '_atualizacao')));
  conferir('de novo: nada a fazer', (await atualizar({ manifesto: m, base: 'B/', raiz, buscar: buscar() })).trocados === 0);
  voltar(); let e = null; try { await atualizar({ manifesto: m, base: 'B/', raiz, buscar: buscar('app/a.js') }); } catch (x) { e = x; }
  conferir('arquivo adulterado: nada muda', e && ler('app/a.js') === 'a1' && !existsSync(join(raiz, 'dados/novo ç.js')));
  let n = 0; e = null; try { await atualizar({ manifesto: m, base: 'B/', raiz, buscar: buscar(), trocar: (a, b) => ++n === 2 ? Promise.reject(new Error('disco')) : rename(a, b) }); } catch (x) { e = x; }
  conferir('falha no meio da troca: volta tudo', e && ler('app/a.js') === 'a1' && !existsSync(join(raiz, 'dados/novo ç.js')));
  for (const p of ['../fora.js', 'a/../../b', 'C:/x', 'otimizador/pers/eu.json', 'runtime/node.exe', '.git/config', 'a\\b', '/abs', 'Otimizador/Pers/x']) conferir('recusa ' + p, !caminhoServe(raiz, p));
  for (const p of ['Guia do PQP.pdf', 'app/app.js', '.github/workflows/publicar.yml']) conferir('aceita ' + p, caminhoServe(raiz, p));
  e = null; try { await lerManifesto('M', '1.0.0', raiz, buscar()); } catch (x) { e = x; } conferir('versão trocada é recusada', !!e);
  mkdirSync(join(raiz, 'runtime')); conferir('Node.js novo pede o pacote inteiro', (await atualizar({ manifesto: { ...m, node: 'v0' }, base: 'B/', raiz, buscar: buscar() })).pacote === true);
} finally { rmSync(raiz, { recursive: true, force: true }); }
console.log(`${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
