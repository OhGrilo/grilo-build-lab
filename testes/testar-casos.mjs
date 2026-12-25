// Casos obrigatórios medidos no personagem de teste, com o Path of Building: Greentusk no conjunto auxiliar e único repetido. Sem internet. (uns 40 s)
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), req = createRequire(import.meta.url), L = req('../otimizador/lista.js'), O = req('../motor/ofertas.js');
let ok = 0, falhas = 0; const teste = (n, c, x) => { if (c) ok++; else { falhas++; console.log('FALHA', n, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
const d = await mkdtemp(join(tmpdir(), 'pqp-casos-'));
try {
  // o personagem passa a ter um Heart of the Well (só pode usar um) no lugar da joia Plague Prism
  let xml = await readFile(join(RAIZ, 'testes/ficha/duelist-ma.xml'), 'utf8'); const coracao = l => ['Rarity: UNIQUE', 'Heart of the Well', 'Diamond', 'Limited to: 1', 'Implicits: 0', ...l].join('\n');
  const antes = xml; xml = xml.replace(/(<Item [^>]*>)\s*Rarity: RARE\s*\n\s*Plague Prism[\s\S]*?(<\/Item>)/, (_, a, b) => `${a}\n${coracao(['5% increased Skill Speed'])}\n${b}`); teste('a ficha recebeu o único', xml !== antes);
  await writeFile(join(d, 'x.xml'), xml);
  const an = (topo, linhas, slot) => ({ topo, linhas, corrompido: false, slot });
  const itens = [an('Rarity: Unique\nHeart of the Well\nDiamond\n--------\nItem Level: 82', ['6% increased Skill Speed', 'Gain 10% of Damage as Extra Chaos Damage']), an('Rarity: Rare\nTeste\nGold Amulet\n--------\nItem Level: 82', ['+3 to Level of all Melee Skills', '+1 to Strength'], 'Amulet')];
  await writeFile(join(d, 'p'), JSON.stringify({ ofertas: 'simular', principal: 'Eviscerate', itens }));
  const r = spawnSync(L.LUAJIT, ['grilo-otimizar.lua', 'anuncios', join(d, 'x.xml'), join(d, 'p'), join(d, 's')], { cwd: L.POB, encoding: 'utf8', stdio: ['ignore', 'ignore', 'pipe'], maxBuffer: 1e8, windowsHide: true, timeout: 240e3 });
  teste('a conta terminou', r.status === 0, r.stderr.slice(-300)); const s = JSON.parse(await readFile(join(d, 's'), 'utf8')); teste('o personagem voltou ao que era', s.voltou === true);
  const c = { nivel: s.nivel, falta0: s.falta0, objetivo: 'dano', minimos: {}, perdaVida: 10, ganhoMinimo: 1, travados: [], build: s.pecas, habilidades: [], comSuporte: [] };
  const e = s.itens[0].espacos.map(x => ({ no: (x.antes || {}).nome, r: O.avaliar(s.hoje, x, s.itens[0].item, c) })); console.log('  segundo Heart of the Well:', e.map(x => `no lugar de ${x.no}: ${x.r.classe}`).join(' | '));
  teste('único repetido: só entra no lugar do que já está lá', e.length === 3 && e.filter(x => x.no !== 'Heart of the Well').every(x => x.r.classe === 'fora' && x.r.motivos.some(m => /só pode ser usado/.test(m))) && !e.find(x => x.no === 'Heart of the Well').r.motivos.some(m => /só pode ser usado/.test(m)), e.map(x => [x.no, x.r.classe, x.r.motivos]));
  // Greentusk fica no terceiro conjunto e prepara o Parried: tirar o atributo que o sustenta tem de aparecer, mesmo que ele não esteja na mão agora
  const g = s.itens[1].espacos[0]; console.log('  sem a Astramentis, por conjunto:', JSON.stringify(Object.fromEntries(Object.entries(g.conjuntos).map(([k, x]) => [k, x.falta]))));
  teste('os três conjuntos de armas são conferidos', ['1', '2', '3'].every(k => g.conjuntos[k])); teste('Greentusk está no conjunto conferido', s.pecas.some(p => p.nome === 'Greentusk' && /Set 3/.test(p.slot))); teste('faltar atributo no conjunto da Greentusk impede "equipar agora"', Object.keys(g.conjuntos['3'].falta || {}).length > 0 && O.avaliar(s.hoje, g, s.itens[1].item, c).classe !== 'equipar', g.conjuntos['3']);
} finally { await rm(d, { recursive: true, force: true }); }
console.log(`casos no personagem: ${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
