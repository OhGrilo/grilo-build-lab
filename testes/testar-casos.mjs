// Casos obrigatórios medidos no personagem de teste, com o Path of Building: Greentusk no conjunto auxiliar e único repetido. Sem internet. (uns 40 s)
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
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
  // Gema que pede mais atributo do que se tem está desligada no jogo: sai da conta mesmo quando somava dano, e o app diz quanto.
  const marca = '<Skill enabled="true" includeInFullDPS="nil" label="" mainActiveSkill="1" mainActiveSkillCalcs="1" set1="true" set2="true" set3="true"><Gem count="1" enableGlobal1="true" enableGlobal2="true" enabled="true" gemId="Metadata/Items/Gems/SkillGemDespair" level="20" nameSpec="Despair" quality="0" skillId="DespairPlayer" variantId="Despair"/></Skill>';
  const orig = await readFile(join(RAIZ, 'testes/ficha/duelist-ma.xml'), 'utf8'), fim = orig.lastIndexOf('</SkillSet>'); await writeFile(join(d, 'm.xml'), orig.slice(0, fim) + marca + orig.slice(fim)); await writeFile(join(d, 'o.xml'), orig);
  const ler = async n => { const q = await new Promise(ok => { const p = spawn(L.LUAJIT, ['grilo-otimizar.lua', 'personagem', join(d, n + '.xml'), join(d, n + '.json')], { cwd: L.POB, stdio: 'ignore', windowsHide: true, timeout: 120e3 }); p.on('close', status => ok({ status })); p.on('error', () => ok({ status: -1 })); }); return q.status === 0 ? JSON.parse(await readFile(join(d, n + '.json'), 'utf8')) : null; }, [com, sem] = await Promise.all([ler('m'), ler('o')]);
  teste('a gema sem atributo é desligada e avisada', com && com.desligadas.some(x => x.gema === 'Despair' && x.atributo === 'Int' && x.pede > x.tem), com && com.desligadas); teste('com ela ou sem ela, o personagem dá o mesmo número', com && sem && Math.abs(com.atual.dps - sem.atual.dps) < 1 && Math.abs(com.atual.ehp - sem.atual.ehp) < 1, com && [com.atual.dps, sem.atual.dps]);
  teste('quem não tem gema assim não recebe aviso', sem && sem.desligadas.length === 0);
  // Gatilho (Cast on X): quem age é a gema de dentro. A de gatilho nunca é a habilidade principal, e com a mesma habilidade em dois grupos vale o que mais causa dano.
  const g1 = (n, k) => `<Gem count="1" enableGlobal1="true" enableGlobal2="true" enabled="true" gemId="Metadata/Items/Gems/SkillGem${k}" level="1" nameSpec="${n}" quality="0" variantId="${k}"/>`.replace('level="1"', 'level="20"'), gr = l => `<Skill enabled="true" includeInFullDPS="nil" label="" mainActiveSkill="2" mainActiveSkillCalcs="2" set1="true" set2="true" set3="true">${l.join('')}</Skill>`;
  await writeFile(join(d, 'g.xml'), orig.slice(0, fim) + gr([g1('Cast on Elemental Ailment', 'CastOnElementalAilment'), g1('Living Bomb', 'LivingBomb')]) + orig.slice(fim)); const gat = await ler('g'), lb = gat && gat.habilidades.find(x => x.gatilho === 'Cast on Elemental Ailment');
  teste('gatilho mostra a gema que age', lb && lb.gema === 'Living Bomb' && !gat.habilidades.some(x => x.gema === 'Cast on Elemental Ailment'), gat && gat.habilidades.map(x => [x.gatilho, x.gema]));
  // Melhorar uma build de gatilho não pode desmontar o gatilho: era assim que toda sugestão zerava ou derrubava o dano.
  await writeFile(join(d, 'pg'), JSON.stringify({ principal: 'Living Bomb', gema: 'Living Bomb', asc: 'Master at Arms', arma: 'sword2', foco: 'itens', so: 'gemas', precos: {}, porItem: 10 })); const mg = spawnSync(L.LUAJIT, ['grilo-otimizar.lua', 'mudar', join(d, 'g.xml'), join(d, 'pg'), join(d, 'sg')], { cwd: L.POB, stdio: 'ignore', windowsHide: true, timeout: 120e3 }), cg = mg.status === 0 ? JSON.parse(await readFile(join(d, 'sg'), 'utf8')).caminho : null;
  console.log('  gatilho: remontar o grupo muda o dano em', cg && cg.remontada + '%'); teste('melhorar a build de gatilho mantém o gatilho', cg && cg.dps > 0 && Math.abs(cg.remontada) < 1, [mg.status, cg && cg.remontada, cg && cg.dps]);
  // Repetição de magia: 4 lançamentos a cada 5 s valem 0,8 por segundo; Spell Echo dobra os lançamentos. É estimativa e não entra no dano.
  // Medido: a mesma Comet, sem e com Spell Echo. O dano principal não soma a repetição; a estimativa dobra os lançamentos.
  { const abre = orig.indexOf('>', orig.lastIndexOf('<SkillSet')) + 1, com = async (n, sup) => { await writeFile(join(d, n + '.xml'), (orig.slice(0, abre) + gr([g1('Comet', 'Comet').replace('level="20"', 'level="14"'), ...sup]).replaceAll('="2"', '="1"') + orig.slice(fim)).replace(/mainSocketGroup="\d+"/, 'mainSocketGroup="1"')); return ler(n); };
    const [e0, e1] = await Promise.all([com('e0', []), com('e1', ['<Gem count="1" enableGlobal1="true" enableGlobal2="true" enabled="true" level="1" nameSpec="Spell Echo" quality="0"/>'])]), x = e1 && e1.eco;
    console.log('  repetição:', x && `${x.suporte}, conta ${Math.round(x.conta)}, com as repetições ${Math.round(x.estimado)}`);
    teste('magia sem repetição não ganha estimativa', e0 && e0.habilidades.find(h => h.principal).gema === 'Comet' && !e0.eco, e0 && [e0.eco, e0.habilidades.find(h => h.principal)]); teste('Spell Echo: estimativa de duas vezes, fora do dano principal', x && x.suporte === 'Spell Echo' && x.vezes === 1 && x.conta > 0 && Math.abs(x.estimado / x.conta - 2) < 0.02 && Math.abs(e1.atual.dps - x.conta) < 1, x); }
  // Parried: estimativa à parte, com os dois casos, vinda da Greentusk no terceiro conjunto
  const z = sem && sem.parried; console.log('  Parried:', z && `se dura ${z.seDura.toFixed(1)}%, se o golpe gasta ${z.seGasta.toFixed(1)}%`);
  teste('acha quem aplica o Parried', z && z.fontes.some(f => f.peca === 'Greentusk' && f.conjunto === 3)); teste('duas Greentusk somam a duração', z && z.dura > 3 && z.dura <= 6.01, z && z.dura);
  teste('os dois casos: 4 s de 50% a mais contra 0,75 s para aplicar', z && Math.abs(z.seDura - 100 * (z.dura / (z.dura + 0.75) * 1.5 - 1)) < 0.01 && z.seGasta < z.seDura); teste('a estimativa não entra no dano', z && Math.abs(z.dps - sem.atual.dps) < 1);
} finally { await rm(d, { recursive: true, force: true }); }
console.log(`casos no personagem: ${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
