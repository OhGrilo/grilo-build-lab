// Peça e árvore juntas, no personagem de teste: sai a Astramentis e entra um amuleto de dano a que falta pouco atributo.
// Com muito atributo faltando nada resolve; com pouco, trocar pontos da árvore resolve; e nenhum deles vira "equipar agora". Sem internet. (uns 30 s)
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), req = createRequire(import.meta.url), L = req('../otimizador/lista.js'), O = req('../motor/ofertas.js');
let ok = 0, falhas = 0; const teste = (n, c, x) => { if (c) ok++; else { falhas++; console.log('FALHA', n, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
const d = await mkdtemp(join(tmpdir(), 'pqp-ia-'));
try {
  const amuleto = (str, dex) => ({ topo: 'Rarity: Rare\nTeste\nGold Amulet\n--------\nItem Level: 82', linhas: ['+3 to Level of all Melee Skills', '45% increased Critical Damage Bonus', `+${str} to Strength`, `+${dex} to Dexterity`], corrompido: false, slot: 'Amulet' });
  const casos = [[1, 1], [40, 60], [51, 70], [51, 75], [60, 81], [70, 90]];
  await writeFile(join(d, 'p'), JSON.stringify({ ofertas: 'simular', principal: 'Eviscerate', itens: casos.map(c => amuleto(...c)) }));
  const r = spawnSync(L.LUAJIT, ['grilo-otimizar.lua', 'anuncios', join(RAIZ, 'testes/ficha/duelist-ma.xml'), join(d, 'p'), join(d, 's')], { cwd: L.POB, encoding: 'utf8', stdio: ['ignore', 'ignore', 'pipe'], maxBuffer: 1e8, windowsHide: true, timeout: 240e3 });
  teste('a conta terminou', r.status === 0, r.stderr.slice(-300)); const s = JSON.parse(await readFile(join(d, 's'), 'utf8'));
  teste('o personagem voltou ao que era', s.voltou === true); if (/item e árvore/.test(r.stderr)) teste('erro na medição', false, r.stderr.slice(-300));
  const c = { nivel: s.nivel, falta0: s.falta0, objetivo: 'dano', minimos: {}, perdaVida: 10, ganhoMinimo: 1, travados: [], build: s.pecas, habilidades: [], comSuporte: [] };
  const l = s.itens.map((x, i) => O.avaliarAnuncio(x, { id: 'a' + i, ...amuleto(...casos[i]) }, s.hoje, c));
  l.forEach((x, i) => console.log(`  +${casos[i][0]} Força +${casos[i][1]} Destreza: ${x.classe} ${(x.dano || 0).toFixed(1)}% | ${(x.depende || []).map(y => y.texto).join(' ') || (x.motivos || []).join(' ')} ${(x.duvidas || []).join(' ')} | ${x.resolve ? `troca ${x.resolve.quantos} de ${x.resolve.de} por ${x.resolve.para}: ${x.resolve.dano.toFixed(1)}%` : 'sem saída pela árvore'}`));
  teste('Astramentis fora sem atributo nunca é "equipar agora"', l[0].classe !== 'equipar' && l[0].depende.some(x => x.tipo === 'atributo') && !l[0].resolve);
  teste('faltando pouco, a árvore resolve e o app diz quantos pontos', l.some(x => x.classe === 'guardar' && x.resolve && x.resolve.quantos > 0 && x.resolve.dano > 0));
  teste('peça que depende da árvore nunca entra nos cartões', l.filter(x => x.resolve).every(x => x.classe === 'guardar'));
} finally { await rm(d, { recursive: true, force: true }); }
console.log(`item e árvore: ${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
